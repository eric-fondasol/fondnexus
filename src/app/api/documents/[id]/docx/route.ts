import { z } from "zod";
import { db } from "@/lib/db";
import { getUserOrNull } from "@/lib/session";
import { getMission } from "@/lib/missions";
import { DOCX_MIME, DocxRenderError, renderReportDocx } from "@/lib/docx/render";
import { OfficeUnavailableError, docxToPdf, officeAvailable } from "@/lib/docx/office";

export const maxDuration = 60;

const Section = z.object({
  id: z.string().max(100),
  key: z.string().max(200),
  title: z.string().max(500),
  content: z.string().max(200_000),
  visible: z.boolean(),
});
const Body = z.object({ title: z.string().max(500), sections: z.array(Section).max(300) });

/**
 * Rapport Word rempli à partir de la trame Fondasol de la mission.
 * POST : à partir de l'état affiché par l'éditeur (aperçu en temps réel, sans attendre l'enregistrement) ;
 *   ?format=pdf : converti en PDF par LibreOffice pour l'aperçu fidèle (503 + X-Office: missing s'il est absent).
 * GET : à partir du rapport enregistré, en téléchargement.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/documents/[id]/docx">) {
  const user = await getUserOrNull();
  if (!user) return new Response("Non authentifié", { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new Response("Rapport invalide", { status: 400 });

  const { id } = await ctx.params;
  const doc = await db.document.findFirst({ where: { id, ownerId: user.id }, select: { id: true, missionType: true } });
  if (!doc) return new Response("Rapport introuvable", { status: 404 });

  const format = new URL(req.url).searchParams.get("format") === "pdf" ? "pdf" : "docx";
  return render({ ...parsed.data, missionType: doc.missionType, documentId: doc.id, author: user.name }, format, false);
}

export async function GET(_req: Request, ctx: RouteContext<"/api/documents/[id]/docx">) {
  const user = await getUserOrNull();
  if (!user) return new Response("Non authentifié", { status: 401 });

  const { id } = await ctx.params;
  const doc = await db.document.findFirst({
    where: { id, ownerId: user.id },
    include: { sections: { orderBy: { position: "asc" } } },
  });
  if (!doc) return new Response("Rapport introuvable", { status: 404 });

  return render(
    { title: doc.title, sections: doc.sections, missionType: doc.missionType, documentId: doc.id, author: user.name },
    "docx",
    true,
  );
}

async function render(
  input: { title: string; sections: z.infer<typeof Section>[]; missionType: string; documentId: string; author: string | null },
  format: "docx" | "pdf",
  download: boolean,
) {
  const mission = getMission(input.missionType);
  if (!mission.docxTemplate) return new Response(`Pas de trame Word pour la mission ${mission.label}.`, { status: 404 });
  if (format === "pdf" && !officeAvailable()) {
    return new Response(new OfficeUnavailableError().message, { status: 503, headers: { "X-Office": "missing" } });
  }
  try {
    const docx = await renderReportDocx({ mission, ...input, forPreview: format === "pdf" });
    const file = format === "pdf" ? await docxToPdf(docx) : docx;
    const filename = `${(input.title || "Rapport").replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 120)}.${format}`;
    return new Response(new Uint8Array(file), {
      headers: {
        "Content-Type": format === "pdf" ? "application/pdf" : DOCX_MIME,
        "Cache-Control": "no-store",
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(filename)}`,
      },
    });
  } catch (error) {
    console.error("Rendu Word", error);
    const message =
      error instanceof DocxRenderError
        ? error.message
        : format === "pdf"
          ? `La conversion en PDF a échoué : ${error instanceof Error ? error.message : String(error)}`
          : "Le rendu Word a échoué.";
    return new Response(message, { status: 500 });
  }
}
