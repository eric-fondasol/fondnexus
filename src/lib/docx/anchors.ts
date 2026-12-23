/**
 * Signets de position d'une section dans le Word (« h » : son titre, « c » : le début de son texte,
 * « k » : le titre du chapitre qu'elle ouvre), exportés
 * dans le PDF de l'aperçu : l'aperçu y superpose le texte en cours de frappe, sans attendre le nouveau PDF.
 * Lettres et chiffres seulement : LibreOffice déforme les autres caractères dans les noms du PDF.
 */
export function sectionAnchor(kind: "h" | "c" | "k", sectionId: string): string {
  return `cy${kind}${sectionId.replace(/[^A-Za-z0-9]/g, "").slice(0, 32)}`;
}

/** Signet de la fin du corps du rapport (avant les annexes). */
export const END_ANCHOR = "cyend";

/** Signets du titre du rapport sur la page de garde, et du paragraphe qui le suit. */
export const TITLE_ANCHOR = "cytitle";
export const AFTER_TITLE_ANCHOR = "cytitleafter";
