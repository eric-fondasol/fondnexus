import { db } from "@/lib/db";
import { getUserOrNull } from "@/lib/session";
import { getMission } from "@/lib/missions";
import { parseNorms } from "@/lib/norms";
import { parseChat } from "@/lib/chat";
import { streamSection } from "@/lib/ai/section";
import { describeAIError } from "@/lib/ai/client";

// Une section longue peut prendre plusieurs minutes.
export const maxDuration = 600;

/** Marqueur ajouté en fin de flux quand la rédaction échoue (lu par le client). */
const ERROR_MARKER = "\n\u0000ERREUR:";

/**
 * Rédige une section avec l'IA et renvoie le texte au fil de l'eau (text/plain).
 * La section est enregistrée une fois la rédaction terminée, même si
 * l'utilisateur a quitté la page entre-temps.
 */
export async function POST(_req: Request, ctx: RouteContext<"/api/documents/[id]/sections/[sectionId]/generate">) {
  const user = await getUserOrNull();
  if (!user) return new Response("Non authentifié", { status: 401 });

  const { id, sectionId } = await ctx.params;
  const doc = await db.document.findFirst({
    where: { id, ownerId: user.id },
    include: { sections: { orderBy: { position: "asc" } } },
  });
  const section = doc?.sections.find((s) => s.id === sectionId);
  if (!doc || !section) return new Response("Section introuvable", { status: 404 });

  const mission = getMission(doc.missionType);
  const template = mission.sections.find((s) => s.key === section.key);

  const draft = streamSection({
    mission,
    title: doc.title,
    brief: doc.brief,
    norms: parseNorms(doc.norms),
    section: {
      key: section.key,
      title: section.title,
      guidance: template?.guidance ?? "",
      notes: section.notes,
      discussion: section.mode === "CHAT" ? parseChat(section.chat) : [],
    },
    // Les sections masquées sortent du rapport : l'IA ne s'en sert pas pour la cohérence.
    otherSections: doc.sections.filter((s) => s.id !== sectionId && s.visible).map((s) => ({ title: s.title, content: s.content })),
  });

  const encoder = new TextEncoder();
  let clientConnected = true;

  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (text: string) => {
        if (!clientConnected) return;
        try {
          controller.enqueue(encoder.encode(text));
        } catch {
          clientConnected = false;
        }
      };

      let content = "";
      try {
        for await (const chunk of draft) {
          content += chunk;
          send(chunk);
        }
        await db.section.update({ where: { id: sectionId }, data: { content: content.trim() } });
        await db.document.update({ where: { id }, data: { updatedAt: new Date() } });
      } catch (error) {
        console.error("Rédaction de section impossible", error);
        send(`${ERROR_MARKER}${describeAIError(error)}`);
      } finally {
        if (clientConnected) controller.close();
      }
    },
    cancel() {
      // L'utilisateur a quitté la page : on continue pour enregistrer la section.
      clientConnected = false;
    },
  });

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}
