"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { MISSIONS, getMission, type Mission } from "@/lib/missions";
import { parseNorms, type NormRef } from "@/lib/norms";
import { suggestNorms } from "@/lib/ai/norms";
import { describeAIError } from "@/lib/ai/client";

/** Document de l'utilisateur connecté (lève une erreur sinon). */
async function getOwnedDocument(documentId: string) {
  const user = await requireUser();
  const doc = await db.document.findFirst({
    where: { id: documentId, ownerId: user.id },
    include: { sections: { orderBy: { position: "asc" } } },
  });
  if (!doc) throw new Error("Document introuvable.");
  return doc;
}

/** Crée un rapport vide du type choisi (mission NF P 94-500) et ouvre l'espace de rédaction. */
export async function createReport(missionKey: string) {
  const user = await requireUser();
  if (!MISSIONS.some((m) => m.key === missionKey)) throw new Error("Type de document inconnu.");
  const mission = getMission(missionKey);
  const doc = await db.document.create({
    data: {
      ownerId: user.id,
      title: "Nouveau rapport",
      missionType: mission.key,
      sections: {
        create: mission.sections.map((s, position) => ({
          key: s.key,
          title: s.title,
          position,
          visible: shownByDefault(mission, s.key),
        })),
      },
    },
  });
  redirect(`/documents/${doc.id}`);
}

const NormSchema = z.object({
  code: z.string().trim().min(1).max(120),
  title: z.string().trim().max(300),
  origin: z.enum(["catalogue", "ia", "libre"]),
  reason: z.string().max(1000).optional(),
});

const DocumentPatch = z.object({
  title: z.string().trim().max(200).optional(),
  brief: z.string().max(20000).optional(),
  norms: z.array(NormSchema).max(100).optional(),
});

/** Sauvegarde automatique des champs du rapport. */
export async function updateDocument(documentId: string, patch: z.input<typeof DocumentPatch>) {
  await getOwnedDocument(documentId);
  const data = DocumentPatch.parse(patch);
  await db.document.update({ where: { id: documentId }, data });
}

const SectionPatch = z.object({
  mode: z.enum(["AI", "MANUAL", "CHAT"]).optional(),
  notes: z.string().max(50000).optional(),
  content: z.string().max(200000).optional(),
  visible: z.boolean().optional(),
});

/** Sauvegarde automatique d'une section. */
export async function updateSection(documentId: string, sectionId: string, patch: z.input<typeof SectionPatch>) {
  const doc = await getOwnedDocument(documentId);
  if (!doc.sections.some((s) => s.id === sectionId)) throw new Error("Section introuvable.");
  await db.section.update({ where: { id: sectionId }, data: SectionPatch.parse(patch) });
  await db.document.update({ where: { id: documentId }, data: { updatedAt: new Date() } });
}

/** Efface la discussion avec l'IA d'une section (le texte rédigé et les notes sont conservés). */
export async function clearSectionChat(documentId: string, sectionId: string) {
  const doc = await getOwnedDocument(documentId);
  if (!doc.sections.some((s) => s.id === sectionId)) throw new Error("Section introuvable.");
  await db.section.update({ where: { id: sectionId }, data: { chat: [] } });
}

/** Nouvel ordre des sections (glisser-déposer dans l'aperçu) : la liste complète des identifiants, dans l'ordre voulu. */
export async function reorderSections(documentId: string, orderedIds: string[]) {
  const doc = await getOwnedDocument(documentId);
  const ids = z.array(z.string()).parse(orderedIds);
  const current = new Set(doc.sections.map((s) => s.id));
  if (ids.length !== current.size || new Set(ids).size !== ids.length || !ids.every((id) => current.has(id))) {
    throw new Error("Ordre des sections invalide : rechargez la page.");
  }
  await db.$transaction([
    ...ids.map((id, position) => db.section.update({ where: { id }, data: { position } })),
    db.document.update({ where: { id: documentId }, data: { updatedAt: new Date() } }),
  ]);
}

/** Les sections des chapitres facultatifs (ex. une solution de fondation) sont créées masquées. */
function shownByDefault(mission: Mission, sectionKey: string): boolean {
  const chapter = mission.sections.find((s) => s.key === sectionKey)?.chapter;
  return !mission.chapters?.find((c) => c.key === chapter)?.optional;
}

/**
 * Met un rapport existant à la structure actuelle de sa mission, sans rien supprimer :
 * les sections manquantes sont ajoutées (masquées si leur chapitre est facultatif), dans l'ordre du modèle ;
 * les sections qui n'y figurent plus restent, à la fin, avec leur contenu.
 */
export async function syncStructure(documentId: string) {
  const doc = await getOwnedDocument(documentId);
  const mission = getMission(doc.missionType);
  const existing = new Map(doc.sections.map((s) => [s.key, s]));
  const templateKeys = new Set(mission.sections.map((s) => s.key));
  const leftovers = doc.sections.filter((s) => !templateKeys.has(s.key));

  await db.$transaction([
    ...mission.sections.map((t, position) =>
      existing.has(t.key)
        ? db.section.update({ where: { id: existing.get(t.key)!.id }, data: { title: t.title, position } })
        : db.section.create({
            data: { documentId, key: t.key, title: t.title, position, visible: shownByDefault(mission, t.key) },
          }),
    ),
    ...leftovers.map((s, i) =>
      db.section.update({ where: { id: s.id }, data: { position: mission.sections.length + i } }),
    ),
  ]);

  return db.section.findMany({ where: { documentId }, orderBy: { position: "asc" } });
}

/** Normes proposées par l'IA, ajoutées à la sélection actuelle (rien n'est retiré). */
export async function suggestNormsAction(
  documentId: string,
): Promise<{ norms: NormRef[]; added: number } | { error: string }> {
  const doc = await getOwnedDocument(documentId);
  try {
    const suggested = await suggestNorms({ mission: getMission(doc.missionType), title: doc.title, brief: doc.brief });
    const current = parseNorms(doc.norms);
    const known = new Set(current.map((n) => n.code.toLowerCase()));
    const additions = suggested.filter((n) => !known.has(n.code.toLowerCase()));
    // Une norme déjà cochée reçoit la justification de l'IA si elle n'en avait pas.
    const reasons = new Map(suggested.map((n) => [n.code.toLowerCase(), n.reason]));
    const norms = [
      ...current.map((n) => ({ ...n, reason: n.reason ?? reasons.get(n.code.toLowerCase()) })),
      ...additions,
    ];
    await db.document.update({ where: { id: documentId }, data: { norms } });
    return { norms, added: additions.length };
  } catch (error) {
    console.error("Proposition de normes impossible", error);
    return { error: describeAIError(error) };
  }
}

export async function deleteDocument(documentId: string) {
  await getOwnedDocument(documentId);
  await db.document.delete({ where: { id: documentId } });
  revalidatePath("/");
  redirect("/");
}
