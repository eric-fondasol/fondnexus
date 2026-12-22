import type { Mission } from "@/lib/missions";
import type { NormRef } from "@/lib/norms";
import { groupSections } from "@/lib/report-structure";

/** État du rapport côté client, utilisé pour l'aperçu (et plus tard l'export). */
export type ReportSection = { id: string; key: string; title: string; content: string; visible: boolean };

export type ReportState = {
  title: string;
  brief: string;
  norms: NormRef[];
  sections: ReportSection[];
};

/** En-tête du rapport : titre, mission, référentiel normatif. */
export function buildReportHeaderMarkdown(state: Pick<ReportState, "title" | "norms">, mission: Mission): string {
  return [
    `# ${state.title || "Rapport sans titre"}`,
    `**Mission ${mission.label}** – ${mission.name} (NF P 94-500)`,
    "## Référentiel normatif",
    state.norms.length
      ? state.norms.map((n) => `- **${n.code}** – ${n.title}`).join("\n")
      : "_Aucune norme sélectionnée._",
  ].join("\n\n");
}

/** Titre de chapitre (rapport en chapitres) : « ## A. Présentation de notre mission ». */
export function buildChapterMarkdown(letter: string, title: string): string {
  return `## ${letter}. ${title}`;
}

/**
 * Une section avec son numéro (« A.1 » ou « 3 »). Dans un rapport en chapitres, la section est
 * un titre de niveau 3 et ses propres sous-titres descendent d'un niveau (### → ####).
 */
export function buildSectionMarkdown(
  section: Pick<ReportSection, "title" | "content">,
  number: string,
  inChapter = false,
): string {
  const content = section.content.trim();
  const body = content ? (inChapter ? content.replace(/^(#{1,5}) /gm, "#$1 ") : content) : "_Section à rédiger._";
  return `${inChapter ? "###" : "##"} ${number}. ${section.title}\n\n${body}`;
}

/** Assemble le rapport en Markdown : en-tête, référentiel normatif, puis chapitres et sections affichées. */
export function buildReportMarkdown(state: ReportState, mission: Mission): string {
  const groups = groupSections(state.sections.filter((s) => s.visible), mission);
  const parts = [buildReportHeaderMarkdown(state, mission)];
  for (const group of groups) {
    if (group.chapter && group.letter) parts.push(buildChapterMarkdown(group.letter, group.chapter.title));
    for (const { section, number } of group.sections) {
      if (number) parts.push(buildSectionMarkdown(section, number, group.chapter !== null));
    }
  }
  return parts.join("\n\n");
}
