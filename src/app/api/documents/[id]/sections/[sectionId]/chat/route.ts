import { z } from "zod";
import { db } from "@/lib/db";
import { getUserOrNull } from "@/lib/session";
import { getMission } from "@/lib/missions";
import { parseNorms } from "@/lib/norms";
import { CHAT_MAX_MESSAGES, CHAT_MESSAGE_MAX, parseChat, type ChatMessage } from "@/lib/chat";
import { streamSectionChat } from "@/lib/ai/section-chat";
import { describeAIError } from "@/lib/ai/client";

export const maxDuration = 300;

/** Marqueur ajouté en fin de flux quand la réponse échoue (lu par le client), comme pour la rédaction. */
const ERROR_MARKER = "\n\u0000ERREUR:";

const Body = z.object({ message: z.string().trim().min(1).max(CHAT_MESSAGE_MAX) });

/**
 * Envoie un message de l'ingénieur dans la discussion d'une section et renvoie
 * la réponse de l'IA au fil de l'eau (text/plain). Le message et la réponse sont
 * enregistrés ensemble une fois la réponse complète (rien n'est enregistré en cas d'échec).
 */
export async function POST(req: Request, ctx: RouteContext<"/api/documents/[id]/sections/[sectionId]/chat">) {
  const user = await getUserOrNull();
  if (!user) return new Response("Non authentifié", { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new Response("Message invalide", { status: 400 });

  const { id, sectionId } = await ctx.params;
  const doc = await db.document.findFirst({
    where: { id, ownerId: user.id },
    include: { sections: { orderBy: { position: "asc" } } },
  });
  const section = doc?.sections.find((s) => s.id === sectionId);
  if (!doc || !section) return new Response("Section introuvable", { status: 404 });

  const history = parseChat(section.chat);
  if (history.length + 2 > CHAT_MAX_MESSAGES) {
    return new Response("Discussion trop longue : effacez-la pour en commencer une nouvelle.", { status: 400 });
  }
  const question: ChatMessage = { role: "user", content: parsed.data.message };

  const mission = getMission(doc.missionType);
  const template = mission.sections.find((s) => s.key === section.key);
  const reply = streamSectionChat({
    mission,
    title: doc.title,
    brief: doc.brief,
    norms: parseNorms(doc.norms),
    section: {
      key: section.key,
      title: section.title,
      guidance: template?.guidance ?? "",
      notes: section.notes,
      content: section.content,
    },
    otherSections: doc.sections
      .filter((s) => s.id !== sectionId && s.visible)
      .map((s) => ({ title: s.title, content: s.content })),
    messages: [...history, question],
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

      let answer = "";
      try {
        for await (const chunk of reply) {
          answer += chunk;
          send(chunk);
        }
        // Relit la discussion au moment d'enregistrer : un effacement fait entre-temps n'est pas écrasé.
        const current = await db.section.findUnique({ where: { id: sectionId }, select: { chat: true } });
        const chat: ChatMessage[] = [...parseChat(current?.chat), question, { role: "assistant", content: answer.trim() }];
        await db.section.update({ where: { id: sectionId }, data: { chat } });
        await db.document.update({ where: { id }, data: { updatedAt: new Date() } });
      } catch (error) {
        console.error("Discussion avec l'IA impossible", error);
        send(`${ERROR_MARKER}${describeAIError(error)}`);
      } finally {
        if (clientConnected) controller.close();
      }
    },
    cancel() {
      // L'utilisateur a quitté la page : on termine pour enregistrer l'échange.
      clientConnected = false;
    },
  });

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}
