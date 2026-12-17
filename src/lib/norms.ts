/**
 * Catalogue des normes et textes proposés à la sélection.
 * À faire valider et compléter par l'équipe technique (éditions en vigueur, textes internes).
 */
export type NormCatalogEntry = { code: string; title: string; group: string };

/** Norme retenue pour un rapport (stockée dans Document.norms). */
export type NormRef = {
  code: string;
  title: string;
  /** catalogue : cochée par l'utilisateur ; ia : proposée par l'IA ; libre : saisie à la main. */
  origin: "catalogue" | "ia" | "libre";
  /** Justification donnée par l'IA. */
  reason?: string;
};

export const NORM_CATALOG: NormCatalogEntry[] = [
  { group: "Missions", code: "NF P 94-500", title: "Missions d'ingénierie géotechnique – Classification et spécifications" },

  { group: "Eurocode 7 et application nationale", code: "NF EN 1997-1", title: "Eurocode 7 – Calcul géotechnique – Partie 1 : Règles générales" },
  { group: "Eurocode 7 et application nationale", code: "NF EN 1997-2", title: "Eurocode 7 – Calcul géotechnique – Partie 2 : Reconnaissance des terrains et essais" },
  { group: "Eurocode 7 et application nationale", code: "NF P 94-261", title: "Justification des ouvrages géotechniques – Fondations superficielles" },
  { group: "Eurocode 7 et application nationale", code: "NF P 94-262", title: "Justification des ouvrages géotechniques – Fondations profondes" },
  { group: "Eurocode 7 et application nationale", code: "NF P 94-281", title: "Justification des ouvrages géotechniques – Ouvrages de soutènement – Murs" },
  { group: "Eurocode 7 et application nationale", code: "NF P 94-282", title: "Justification des ouvrages géotechniques – Ouvrages de soutènement – Écrans" },
  { group: "Eurocode 7 et application nationale", code: "NF P 94-270", title: "Ouvrages de soutènement – Remblais renforcés et massifs en sol cloué" },

  { group: "Séisme", code: "NF EN 1998-1", title: "Eurocode 8 – Partie 1 : Règles générales, actions sismiques et règles pour les bâtiments" },
  { group: "Séisme", code: "NF EN 1998-5", title: "Eurocode 8 – Partie 5 : Fondations, ouvrages de soutènement et aspects géotechniques" },
  { group: "Séisme", code: "Arrêté du 22 octobre 2010", title: "Classification et règles de construction parasismique applicables aux bâtiments de la classe dite « à risque normal »" },

  { group: "DTU", code: "NF DTU 13.11", title: "Fondations superficielles" },
  { group: "DTU", code: "NF DTU 13.2", title: "Fondations profondes pour le bâtiment" },
  { group: "DTU", code: "NF DTU 13.3", title: "Dallages – Conception, calcul et exécution" },
  { group: "DTU", code: "NF DTU 14.1", title: "Travaux de cuvelage" },
  { group: "DTU", code: "NF DTU 20.1", title: "Ouvrages en maçonnerie de petits éléments – Parois et murs" },

  { group: "Terrassements", code: "NF P 11-300", title: "Classification des matériaux utilisables dans la construction des remblais et des couches de forme d'infrastructures routières (GTR)" },

  { group: "Reconnaissances et essais", code: "NF EN ISO 14688-1", title: "Reconnaissance et essais géotechniques – Dénomination, description et classification des sols" },
  { group: "Reconnaissances et essais", code: "NF EN ISO 22475-1", title: "Méthodes de prélèvement et mesurages piézométriques" },
  { group: "Reconnaissances et essais", code: "NF EN ISO 22476-1", title: "Essais en place – Essai de pénétration au cône électrique (CPT/CPTU)" },
  { group: "Reconnaissances et essais", code: "NF EN ISO 22476-4", title: "Essais en place – Essai pressiométrique Ménard" },

  { group: "Réglementation", code: "Arrêté du 22 juillet 2020", title: "Retrait-gonflement des argiles – Contenu des études géotechniques (loi ELAN)" },
];

export function normKey(code: string) {
  return code.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Lecture tolérante de Document.norms (JSON). */
export function parseNorms(value: unknown): NormRef[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (n): n is NormRef =>
      typeof n === "object" && n !== null && typeof n.code === "string" && typeof n.title === "string",
  );
}
