/**
 * Missions d'ingénierie géotechnique (NF P 94-500) et structure type de leur rapport.
 * `guidance` est donné à l'IA : ce que doit contenir la section.
 * Structures à faire valider et ajuster par l'équipe technique.
 */
export type SectionTemplate = { key: string; title: string; guidance: string };

export type Mission = {
  key: string;
  /** Libellé court, ex. « G2 AVP ». */
  label: string;
  /** Libellé complet, ex. « Étude géotechnique de conception – Phase avant-projet ». */
  name: string;
  /** Étape de la NF P 94-500. */
  stage: string;
  summary: string;
  sections: SectionTemplate[];
};

const CONTEXTE: SectionTemplate = {
  key: "contexte",
  title: "Contexte et objet de la mission",
  guidance:
    "Client et intervenants, projet concerné, mission confiée (classification NF P 94-500) et ses limites, objectifs du rapport.",
};

const DOCUMENTS: SectionTemplate = {
  key: "documents",
  title: "Documents et données d'entrée",
  guidance: "Plans et documents communiqués (avec indice et date), données disponibles, hypothèses de projet transmises.",
};

const SITE_PROJET: SectionTemplate = {
  key: "site-projet",
  title: "Description du site et du projet",
  guidance:
    "Localisation, topographie, occupation actuelle, avoisinants ; caractéristiques du projet (emprise, niveaux, sous-sols, descentes de charges si connues).",
};

const RESERVES: SectionTemplate = {
  key: "reserves",
  title: "Réserves et limites de la mission",
  guidance:
    "Limites liées au caractère ponctuel des investigations et à la phase de la mission, conditions de validité du rapport, missions géotechniques à enchaîner selon la NF P 94-500.",
};

const INVESTIGATIONS: SectionTemplate = {
  key: "investigations",
  title: "Investigations géotechniques",
  guidance:
    "Programme réalisé (sondages, essais en place, essais de laboratoire), implantation, dates, matériels, normes d'essai, éventuels écarts au programme.",
};

const MODELE: SectionTemplate = {
  key: "modele-geotechnique",
  title: "Modèle géologique et géotechnique",
  guidance:
    "Contexte géologique, succession lithologique rencontrée, caractéristiques géotechniques retenues par couche (valeurs mesurées et valeurs de calcul), incertitudes.",
};

const HYDRO: SectionTemplate = {
  key: "hydrogeologie",
  title: "Contexte hydrogéologique",
  guidance:
    "Niveaux d'eau relevés (dates, conditions), fluctuations prévisibles, niveaux EB / EH / EE retenus et leurs justifications, incertitudes.",
};

const SISMICITE: SectionTemplate = {
  key: "sismicite",
  title: "Sismicité",
  guidance: "Zone de sismicité réglementaire, catégorie d'importance de l'ouvrage, classe de sol, risque de liquéfaction.",
};

const RISQUES: SectionTemplate = {
  key: "risques",
  title: "Aléas et risques géotechniques",
  guidance:
    "Risques identifiés (retrait-gonflement des argiles, cavités, mouvements de terrain, inondation, pollution…) et leurs conséquences pour le projet.",
};

export const MISSIONS: Mission[] = [
  {
    key: "G1-ES",
    label: "G1 ES",
    name: "Étude géotechnique préalable – Phase étude de site",
    stage: "Étape 1 – Étude géotechnique préalable",
    summary: "Première identification des risques géotechniques du site, avant tout projet précis.",
    sections: [
      CONTEXTE,
      DOCUMENTS,
      { ...SITE_PROJET, title: "Description du site" },
      {
        key: "enquete-documentaire",
        title: "Enquête documentaire",
        guidance: "Cartes géologiques, bases de données (BSS, Géorisques), historique du site, retours d'expérience locaux.",
      },
      INVESTIGATIONS,
      { ...MODELE, title: "Premier modèle géologique", guidance: "Modèle géologique préliminaire et ses incertitudes." },
      RISQUES,
      {
        key: "suite",
        title: "Recommandations pour la suite",
        guidance: "Investigations et missions à prévoir pour les étapes suivantes.",
      },
      RESERVES,
    ],
  },
  {
    key: "G1-PGC",
    label: "G1 PGC",
    name: "Étude géotechnique préalable – Phase principes généraux de construction",
    stage: "Étape 1 – Étude géotechnique préalable",
    summary: "Premiers principes de construction adaptés au site, pour un projet encore peu défini.",
    sections: [
      CONTEXTE,
      DOCUMENTS,
      SITE_PROJET,
      INVESTIGATIONS,
      MODELE,
      HYDRO,
      RISQUES,
      {
        key: "principes",
        title: "Principes généraux de construction",
        guidance:
          "Grandes options envisageables pour les fondations, les terrassements, les soutènements, les niveaux bas et l'amélioration des sols, avec leurs avantages, inconvénients et incertitudes.",
      },
      {
        key: "suite",
        title: "Recommandations pour la suite",
        guidance: "Investigations complémentaires et mission G2 à prévoir.",
      },
      RESERVES,
    ],
  },
  {
    key: "G2-AVP",
    label: "G2 AVP",
    name: "Étude géotechnique de conception – Phase avant-projet",
    stage: "Étape 2 – Étude géotechnique de conception",
    summary: "Modèle géotechnique, hypothèses et prédimensionnement des ouvrages géotechniques.",
    sections: [
      CONTEXTE,
      DOCUMENTS,
      SITE_PROJET,
      INVESTIGATIONS,
      MODELE,
      HYDRO,
      SISMICITE,
      {
        key: "fondations",
        title: "Fondations",
        guidance:
          "Solutions de fondation envisageables et solution recommandée, niveau d'assise, prédimensionnement (portance, tassements) selon les normes retenues, dispositions constructives.",
      },
      {
        key: "niveaux-bas",
        title: "Dallages et planchers bas",
        guidance: "Dallage sur terre-plein ou plancher porté, préparation de la plate-forme, modules de déformation, tassements.",
      },
      {
        key: "terrassements",
        title: "Terrassements et soutènements",
        guidance:
          "Conditions de terrassement, réutilisation des matériaux (classes GTR), talus provisoires, soutènements, rabattement de nappe, impact sur les avoisinants.",
      },
      {
        key: "eau",
        title: "Protection contre l'eau des ouvrages enterrés",
        guidance: "Drainage, cuvelage ou parois étanches selon les niveaux d'eau retenus.",
      },
      RISQUES,
      {
        key: "suite",
        title: "Recommandations pour la suite",
        guidance: "Investigations complémentaires, points à approfondir en phase G2 PRO.",
      },
      RESERVES,
    ],
  },
  {
    key: "G2-PRO",
    label: "G2 PRO",
    name: "Étude géotechnique de conception – Phase projet",
    stage: "Étape 2 – Étude géotechnique de conception",
    summary: "Dimensionnement des ouvrages géotechniques du projet et synthèse des hypothèses.",
    sections: [
      CONTEXTE,
      DOCUMENTS,
      SITE_PROJET,
      INVESTIGATIONS,
      MODELE,
      HYDRO,
      SISMICITE,
      {
        key: "fondations",
        title: "Fondations – Dimensionnement",
        guidance: "Choix constructif, notes de calcul (portance, tassements, efforts), dispositions constructives et tolérances.",
      },
      {
        key: "niveaux-bas",
        title: "Dallages et planchers bas",
        guidance: "Dimensionnement et conditions de réalisation des niveaux bas.",
      },
      {
        key: "terrassements",
        title: "Terrassements, soutènements et gestion de l'eau",
        guidance: "Dimensionnement des soutènements, phasage, rabattement, protection contre l'eau.",
      },
      {
        key: "avoisinants",
        title: "Avoisinants et suivi",
        guidance: "Impact sur les avoisinants, seuils, auscultation et méthode observationnelle le cas échéant.",
      },
      {
        key: "quantites",
        title: "Quantités et estimation",
        guidance: "Quantités des ouvrages géotechniques et estimation des coûts si demandées.",
      },
      RESERVES,
    ],
  },
  {
    key: "G2-DCE-ACT",
    label: "G2 DCE/ACT",
    name: "Étude géotechnique de conception – Phase DCE / ACT",
    stage: "Étape 2 – Étude géotechnique de conception",
    summary: "Documents géotechniques du dossier de consultation et assistance à la passation des marchés.",
    sections: [
      CONTEXTE,
      DOCUMENTS,
      {
        key: "dce",
        title: "Documents géotechniques du DCE",
        guidance: "Contenu géotechnique du CCTP, synthèse des hypothèses à communiquer aux entreprises, prescriptions.",
      },
      {
        key: "analyse-offres",
        title: "Analyse des offres",
        guidance: "Analyse technique des offres pour la partie géotechnique, variantes, points de vigilance.",
      },
      {
        key: "mise-au-point",
        title: "Mise au point des marchés",
        guidance: "Points géotechniques à préciser avant signature des marchés de travaux.",
      },
      RESERVES,
    ],
  },
  {
    key: "G3",
    label: "G3",
    name: "Étude et suivi géotechniques d'exécution",
    stage: "Étape 3 – Études géotechniques de réalisation (entreprise)",
    summary: "Études d'exécution et suivi des ouvrages géotechniques, pour le compte de l'entreprise.",
    sections: [
      CONTEXTE,
      DOCUMENTS,
      MODELE,
      {
        key: "etude-execution",
        title: "Étude géotechnique d'exécution",
        guidance: "Dimensionnement d'exécution, méthodes, phasage, notes de calcul, seuils d'alerte.",
      },
      {
        key: "suivi",
        title: "Suivi géotechnique d'exécution",
        guidance: "Observations en cours de travaux, écarts au modèle, adaptations, mesures d'auscultation.",
      },
      {
        key: "dossier-final",
        title: "Synthèse et dossier des ouvrages exécutés",
        guidance: "Ce qui a été réalisé, comparaison avec les prévisions, éléments pour le DOE.",
      },
      RESERVES,
    ],
  },
  {
    key: "G4",
    label: "G4",
    name: "Supervision géotechnique d'exécution",
    stage: "Étape 3 – Études géotechniques de réalisation (maître d'ouvrage)",
    summary: "Supervision de l'étude et du suivi d'exécution (G3), pour le compte du maître d'ouvrage.",
    sections: [
      CONTEXTE,
      DOCUMENTS,
      {
        key: "supervision-etude",
        title: "Supervision de l'étude d'exécution",
        guidance: "Avis sur les hypothèses, méthodes et dimensionnements de la G3.",
      },
      {
        key: "supervision-suivi",
        title: "Supervision du suivi d'exécution",
        guidance: "Avis sur les observations, adaptations et mesures, conformité au modèle géotechnique.",
      },
      {
        key: "avis",
        title: "Avis et conclusions",
        guidance: "Synthèse des avis, points en suspens, recommandations au maître d'ouvrage.",
      },
      RESERVES,
    ],
  },
  {
    key: "G5",
    label: "G5",
    name: "Diagnostic géotechnique",
    stage: "Diagnostic (à toute étape)",
    summary: "Étude ciblée d'un ou plusieurs éléments géotechniques (ouvrage existant, sinistre…).",
    sections: [
      { ...CONTEXTE, guidance: "Demandeur, élément étudié, motif du diagnostic et limites strictes de la mission." },
      DOCUMENTS,
      {
        key: "constats",
        title: "Constats et observations",
        guidance: "Visite, désordres observés, historique, éléments recueillis.",
      },
      INVESTIGATIONS,
      {
        key: "diagnostic",
        title: "Analyse et diagnostic",
        guidance: "Interprétation, causes probables, hypothèses écartées.",
      },
      {
        key: "recommandations",
        title: "Conclusions et recommandations",
        guidance: "Solutions ou investigations recommandées, urgence éventuelle.",
      },
      RESERVES,
    ],
  },
];

export const DEFAULT_MISSION = "G2-AVP";

export function getMission(key: string): Mission {
  return MISSIONS.find((m) => m.key === key) ?? MISSIONS.find((m) => m.key === DEFAULT_MISSION)!;
}
