import type { Mission } from "@/lib/missions";
import type { NormRef } from "@/lib/norms";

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

/** Une section numérotée selon sa place dans le rapport (index à partir de 0). */
export function buildSectionMarkdown(section: Pick<ReportSection, "title" | "content">, index: number): string {
  return `## ${index + 1}. ${section.title}\n\n${section.content.trim() || "_Section à rédiger._"}`;
}

/** Assemble le rapport en Markdown, dans l'ordre : en-tête, référentiel normatif, sections affichées. */
export function buildReportMarkdown(state: ReportState, mission: Mission): string {
  const shown = state.sections.filter((s) => s.visible);
  return [buildReportHeaderMarkdown(state, mission), ...shown.map(buildSectionMarkdown)].join("\n\n");
}
