import { chaptered } from "./chaptered";
import type { Mission } from "./missions";

/**
 * G2 AVP selon la trame Fondasol (trame_g2avp_141026) : chapitres A à O.
 * Une section = un sous-chapitre de la trame (A.1, A.2…) ; les titres de niveau inférieur
 * sont donnés dans `guidance` comme plan, pour que le texte les reprenne en sous-titres (###).
 * Les doublons de la trame sont fusionnés (Données hydrogéologiques, Conditions générales de
 * terrassements, Lithologie et géomécanique). Les chapitres F à M (une solution de fondation chacun)
 * sont facultatifs. À valider par l'équipe technique.
 */

/** Rappel ajouté aux sections qui restituent des résultats : l'IA ne doit rien en inventer. */
const DONNEES = "Section factuelle : restituer uniquement les résultats et données fournis par l'ingénieur, sans en inventer.";

export const G2_AVP: Mission = {
  key: "G2-AVP",
  label: "G2 AVP",
  name: "Étude géotechnique de conception – Phase avant-projet",
  stage: "Étape 2 – Étude géotechnique de conception",
  summary: "Modèle géotechnique, hypothèses et prédimensionnement des ouvrages géotechniques.",
  docxTemplate: "g2-avp.docx",
  ...chaptered([
    {
      key: "presentation",
      title: "Présentation de notre mission",
      sections: [
        {
          key: "elements-contrat",
          title: "Éléments du contrat",
          guidance: "Client, maître d'ouvrage et intervenants, référence de la commande ou du devis, objet de l'étude.",
        },
        {
          key: "mission-nf-p94-500",
          title: "Mission selon la norme NF P94-500",
          guidance:
            "Mission confiée (G2 AVP, étude géotechnique de conception phase avant-projet), son contenu et ses limites selon la NF P94-500, missions qui la précèdent et qui doivent la suivre.",
        },
        {
          key: "prestations-conjointes",
          title: "Prestations conjointes réalisées pour le projet",
          guidance:
            "Autres prestations menées pour le même projet (diagnostic environnemental, étude hydrogéologique, etc.), par Fondasol ou par d'autres sociétés.",
        },
        {
          key: "documents-disposition",
          title: "Documents à notre disposition pour cette étude",
          guidance:
            "Plan : ### Documents préalables (plans et documents communiqués, avec émetteur, indice et date, de préférence en tableau pour la traçabilité) ; ### Autres sources d'information ; ### Données manquantes (calage altimétrique, descentes de charges, surcharges sur niveaux bas… non fournis).",
        },
        {
          key: "description-projet",
          title: "Description du projet",
          guidance:
            "Plan : ### Caractéristiques générales du projet et des ouvrages ; ### Premiers éléments de descente de charge du projet ; ### Classe géotechnique ; ### Catégorie géotechnique et de durée d'utilisation ; ### Catégorie d'importance vis-à-vis du risque sismique.",
        },
        {
          key: "programme-investigations",
          title: "Programme d'investigations",
          guidance: `Plan : ### Investigations in situ (sondages, essais en place, dates, matériels, implantation) ; ### Essais en laboratoire. ${DONNEES}`,
        },
      ],
    },
    {
      key: "site",
      title: "Caractéristiques générales du site",
      sections: [
        {
          key: "description-generale",
          title: "Description générale",
          guidance: "Plan : ### Situation et topographie ; ### Le site et son environnement (occupation actuelle, avoisinants, accès).",
        },
        {
          key: "enquete-documentaire",
          title: "Résultats de l'enquête documentaire",
          guidance:
            "Plan : ### Contexte géologique général ; ### Données géotechniques d'archive (hors Fondasol) ; ### Risques naturels connus (Géorisques : retrait-gonflement, cavités, inondation, sismicité…) ; ### Éléments relatifs à l'historique du site.",
        },
      ],
    },
    {
      key: "investigations",
      title: "Synthèse des investigations",
      sections: [
        { key: "lithologie", title: "Lithologie", guidance: `Succession des formations rencontrées, profondeurs et épaisseurs par sondage, interprétation géologique. ${DONNEES}` },
        {
          key: "donnees-geomecaniques",
          title: "Données géomécaniques",
          guidance: `Résultats des essais en place par formation (pressiomètre : pression limite pl, module EM ; pénétromètre : qc, qd), valeurs minimales, maximales et représentatives. ${DONNEES}`,
        },
        { key: "essais-phicometriques", title: "Essais phicométriques", guidance: `Résultats des essais phicométriques (angle de frottement, cohésion) et leur exploitation. ${DONNEES}` },
        {
          key: "archives-fondasol",
          title: "Données d'archives FONDASOL",
          guidance: `Données d'études Fondasol antérieures à proximité, et leur cohérence avec les résultats du site. ${DONNEES}`,
        },
        {
          key: "donnees-solscore",
          title: "Données statistiques SOLSCORE",
          guidance: `Statistiques SOLSCORE sur les formations rencontrées et leur comparaison avec les mesures du site. ${DONNEES}`,
        },
        {
          key: "essais-laboratoire",
          title: "Essais et analyses en laboratoire",
          guidance: `Plan : ### Essais géotechniques ; ### Analyses d'agressivité des sols et des eaux vis-à-vis du béton ; ### Essais d'identification ; ### Essais de cisaillement ; ### Essais œdométriques. ${DONNEES}`,
        },
        {
          key: "donnees-hydrogeologiques",
          title: "Données hydrogéologiques",
          guidance: `Plan : ### Niveaux d'eau (relevés, dates, conditions météorologiques, fluctuations possibles, niveaux à retenir) ; ### Données sur la perméabilité des sols. ${DONNEES}`,
        },
        {
          key: "risque-sismique",
          title: "Données liées au risque sismique",
          guidance: "Plan : ### Classe de sol sismique ; ### Paramètres de calcul liés au séisme (zone de sismicité, catégorie d'importance, accélération) ; ### Évaluation du risque de liquéfaction en cas de séisme (selon zone et catégorie d'importance).",
        },
        {
          key: "reconnaissances-fondation",
          title: "Reconnaissances de fondation",
          guidance: `Fondations des existants reconnues (méthode, niveaux d'assise, état). Si la reconnaissance est faite par sondages destructifs, préciser que la méthode reste peu précise. ${DONNEES}`,
        },
      ],
    },
    {
      key: "principes",
      title: "Principes de construction envisageables pour les ouvrages géotechniques",
      sections: [
        {
          key: "aleas-site",
          title: "Contraintes spécifiques du site / identification des aléas géotechniques",
          guidance: "Aléas géotechniques identifiés (hétérogénéités, remblais, eau, retrait-gonflement, cavités, avoisinants…) et leurs conséquences sur le projet.",
        },
        { key: "calage-altimetrique", title: "Calage altimétrique du projet", guidance: "Calage du projet par rapport au terrain naturel et aux niveaux d'eau, conséquences sur les terrassements et les fondations." },
        {
          key: "travaux-preparatoires",
          title: "Travaux préparatoires",
          guidance: "Déboisage, démolitions, fouilles archéologiques, création d'accès : ce qui s'applique au site et les précautions géotechniques associées.",
        },
        {
          key: "eaux-souterraines-pluviales",
          title: "Dispositions vis-à-vis des eaux souterraines et pluviales",
          guidance:
            "Plan : ### Drainage de la plate-forme, épuisement des fouilles, en phase travaux ; ### Dispositions pour les parties non enterrées en phase service ; ### Dispositions pour les parties enterrées en phase service.",
        },
        {
          key: "modes-fondations",
          title: "Modes de fondations envisageables",
          guidance: "Solutions de fondation envisageables compte tenu du contexte géotechnique et du projet, avantages et limites de chacune, solution(s) à étudier dans les chapitres suivants.",
        },
        { key: "niveaux-bas", title: "Structures de niveaux bas envisageables", guidance: "Dallage sur terre-plein ou plancher porté : solutions envisageables et conditions." },
        { key: "assises-chaussee", title: "Assises de chaussée", guidance: "Principes pour l'assise des voiries et parkings (arase, partie supérieure des terrassements, couche de forme)." },
        {
          key: "retrait-gonflement",
          title: "Dispositions vis-à-vis des terrains sensibles au retrait-gonflement",
          guidance: "Exposition au retrait-gonflement des argiles et dispositions constructives associées (profondeur d'ancrage, végétation, eaux pluviales).",
        },
        { key: "zig", title: "Première approche de la Zone d'Influence Géotechnique (ZIG)", guidance: "Première définition de la ZIG du projet et ouvrages avoisinants concernés." },
      ],
    },
    {
      key: "terrassements",
      title: "Étude des terrassements, soutènements et épuisement des fouilles",
      sections: [
        { key: "stabilite-generale", title: "Stabilité générale du site", guidance: "Stabilité d'ensemble du site en l'état et après projet." },
        {
          key: "remblais",
          title: "Ouvrages en remblais",
          guidance:
            "Plan : ### Stabilité et tassements (pentes et stabilité des talus, poinçonnement-portance, tassements, durée de consolidation) ; ### Principes généraux de mise en œuvre.",
        },
        { key: "talus-deblai", title: "Talus en déblai", guidance: "Plan : ### Talus provisoires ; ### Talus définitifs (pentes, protections, conditions)." },
        {
          key: "soutenements",
          title: "Soutènements",
          guidance: "Types de soutènement envisageables. Plan : ### Maquette géotechnique (paramètres par couche) ; ### Contraintes de frottement axial pour les tirants.",
        },
        {
          key: "conditions-terrassements",
          title: "Conditions générales de terrassements",
          guidance:
            "Plan : ### Classification des sols (GTR ; DIN 18196 et DIN 18300 pour le Luxembourg) ; ### Généralités (moyens, sensibilité à l'eau, traficabilité) ; ### Conditions de réutilisation des matériaux du site.",
        },
        { key: "suivi-instrumentation", title: "Suivi / instrumentation", guidance: "Suivi et instrumentation recommandés en phase travaux (avoisinants, soutènements, niveaux d'eau)." },
        {
          key: "rabattement",
          title: "Rabattement de l'eau dans la fouille et drainage de la plateforme",
          guidance: "Besoin et principe de rabattement ou d'épuisement, débits à estimer, stabilité du fond de fouille (soulèvement, boulance, renard).",
        },
      ],
    },
    {
      key: "fond-superficielles",
      title: "Étude des fondations superficielles",
      optional: true,
      sections: [
        { key: "fs-type-niveaux", title: "Type et niveaux d'assise des fondations", guidance: "Type de fondations superficielles (semelles isolées, filantes) et horizon et niveau d'assise retenus." },
        {
          key: "fs-modele",
          title: "Modèle et hypothèses géotechniques",
          guidance: "Plan : ### Modèle géotechnique pour les fondations (couches, épaisseurs, paramètres) ; ### Contraintes de calcul pour les fondations (ELS, ELU) selon la NF P94-261.",
        },
        { key: "fs-ebauche", title: "Ébauches dimensionnelles – première approche des tassements", guidance: "Prédimensionnement des fondations pour les charges connues et première estimation des tassements." },
        {
          key: "fs-dispositions",
          title: "Première approche des dispositions constructives et des sujétions d'exécution",
          guidance: "Plan : ### Dimensions minimales – dispositions en cas de niveaux décalés ; ### Conditions de réalisation des fondations.",
        },
      ],
    },
    {
      key: "fond-puits",
      title: "Étude des fondations semi-profondes par puits",
      optional: true,
      sections: [
        { key: "fp-niveaux", title: "Niveaux d'assise des fondations", guidance: "Horizon et niveau d'assise des puits." },
        {
          key: "fp-modele",
          title: "Modèle et hypothèses géotechniques",
          guidance: "Plan : ### Modèle géotechnique pour les fondations ; ### Contraintes de calcul pour les fondations.",
        },
        { key: "fp-ebauche", title: "Ébauches dimensionnelles – première approche des tassements", guidance: "Prédimensionnement des puits et première estimation des tassements." },
        {
          key: "fp-dispositions",
          title: "Première approche des dispositions constructives et des sujétions d'exécution",
          guidance: "Plan : ### Dimensions minimales – dispositions en cas de niveaux décalés ; ### Conditions de réalisation des fondations (venues d'eau, éboulements, blindage).",
        },
      ],
    },
    {
      key: "fond-radier",
      title: "Étude des fondations par radier général",
      optional: true,
      sections: [
        { key: "fr-niveau", title: "Niveau d'assise du radier", guidance: "Niveau et horizon d'assise du radier." },
        {
          key: "fr-modele",
          title: "Modèle et hypothèses géotechniques – Ébauche dimensionnelle",
          guidance: "Plan : ### Modèle géotechnique ; ### Contraintes de calcul pour la fondation par radier ; ### Première approche des tassements.",
        },
        {
          key: "fr-dispositions",
          title: "Première approche des dispositions constructives et des sujétions d'exécution",
          guidance: "Préparation du fond de forme, sous-pressions, phasage.",
        },
      ],
    },
    {
      key: "fond-pieux",
      title: "Étude des fondations profondes par pieux",
      optional: true,
      sections: [
        { key: "pi-type", title: "Type et caractéristiques de pieux", guidance: "Type de pieux envisageables (classe et catégorie selon la NF P94-262) et justification du choix." },
        { key: "pi-modele", title: "Modèle et hypothèses géotechniques", guidance: "Modèle géotechnique pour les pieux, frottements axiaux unitaires et terme de pointe par couche." },
        {
          key: "pi-ebauche",
          title: "Ébauche dimensionnelle",
          guidance: "Plan : ### Prise en compte d'efforts particuliers (frottement négatif, poussées latérales) ; ### Reprise des efforts axiaux (longueurs et diamètres, horizon d'ancrage) ; ### Reprise des efforts transversaux.",
        },
        {
          key: "pi-dispositions",
          title: "Première approche des dispositions constructives et des sujétions d'exécution",
          guidance: "Conditions de forage et de bétonnage, présence d'eau, contrôles.",
        },
      ],
    },
    {
      key: "fond-micropieux",
      title: "Étude des fondations profondes par micropieux",
      optional: true,
      sections: [
        { key: "mp-type", title: "Type et caractéristiques de micropieux", guidance: "Type de micropieux envisageables (type I à IV) et justification du choix." },
        { key: "mp-modele", title: "Modèles et hypothèses géotechniques", guidance: "Modèle géotechnique et frottements axiaux unitaires par couche." },
        {
          key: "mp-ebauche",
          title: "Ébauche dimensionnelle",
          guidance: "Plan : ### Prise en compte d'efforts particuliers ; ### Reprise des efforts axiaux (longueurs, diamètres de forage, horizon d'ancrage).",
        },
        {
          key: "mp-dispositions",
          title: "Première approche des dispositions constructives et des sujétions d'exécution",
          guidance: "Conditions de forage et d'injection, contrôles.",
        },
      ],
    },
    {
      key: "dallages",
      title: "Étude de l'assise des dallages",
      optional: true,
      sections: [
        { key: "da-donnees", title: "Données d'entrée", guidance: "Charges sur dallage, tolérances, usage des locaux." },
        { key: "da-support", title: "Préparation du support – nature et qualité de la couche de forme", guidance: "Préparation de l'arase et nature de la couche de forme." },
        { key: "da-objectifs", title: "Objectifs visés et ébauche dimensionnelle de la couche de forme", guidance: "Objectifs de portance (EV2, rapport EV2/EV1) et épaisseur de couche de forme." },
        { key: "da-modules", title: "Modules de déformation des sols", guidance: "Modules de déformation retenus par couche pour le calcul des dallages." },
        { key: "da-tassements", title: "Première approche des tassements", guidance: "Tassements estimés sous les charges de dallage." },
        {
          key: "da-dispositions",
          title: "Première approche des dispositions constructives et sujétions d'exécution",
          guidance: "Sensibilité à l'eau, protection de l'arase, réception de la plate-forme.",
        },
      ],
    },
    {
      key: "inclusions-rigides",
      title: "Amélioration de sol par inclusions rigides",
      optional: true,
      sections: [
        { key: "ir-principe", title: "Principe et fonctionnement de l'amélioration de sol", guidance: "Principe des inclusions rigides et du matelas de répartition, intérêt pour le projet." },
        { key: "ir-ancrage", title: "Longueur et horizon d'ancrage des inclusions", guidance: "Horizon d'ancrage et ordre de grandeur des longueurs." },
        { key: "ir-hypotheses", title: "Hypothèses de calcul", guidance: "Hypothèses géotechniques et de charges pour le dimensionnement (recommandations ASIRI)." },
        { key: "ir-principes", title: "Principes généraux", guidance: "Matelas de répartition, conception et contrôles." },
      ],
    },
    {
      key: "chaussees",
      title: "Étude de l'assise des chaussées",
      optional: true,
      sections: [
        { key: "ch-donnees", title: "Données d'entrée", guidance: "Trafic, structure de chaussée envisagée, données du site." },
        { key: "ch-pst", title: "Contexte PST/Arase – nature et qualité de la couche de forme", guidance: "Classe de PST et d'arase, couche de forme nécessaire (selon le GTR et le guide LCPC-SETRA)." },
        {
          key: "ch-dispositions",
          title: "Première approche des dispositions constructives et des recommandations d'exécution",
          guidance: "Traitement éventuel des sols, drainage, protection de l'arase.",
        },
      ],
    },
    {
      key: "avoisinants",
      title: "Première approche des dispositions particulières vis-à-vis des avoisinants",
      sections: [
        {
          key: "avoisinants",
          title: "Dispositions vis-à-vis des avoisinants",
          guidance: "Avoisinants dans la ZIG, risques liés aux terrassements, soutènements et fondations, dispositions préventives (référés préventifs, reconnaissances, suivi).",
        },
      ],
    },
    {
      key: "suites",
      title: "Suites à donner",
      sections: [
        { key: "remarques-generales", title: "Remarques générales", guidance: "Limites de la mission G2 AVP et conditions de validité du rapport." },
        { key: "aleas-particuliers", title: "Aléas particuliers identifiés", guidance: "Rappel des aléas géotechniques particuliers identifiés et de leur traitement." },
        { key: "investigations-complementaires", title: "Besoins en investigations complémentaires", guidance: "Investigations complémentaires à prévoir et leur objectif." },
        {
          key: "missions-complementaires",
          title: "Missions d'ingénierie complémentaires proposées",
          guidance: "Plan : ### En phase PRO (APD au Luxembourg) ; ### En phase de soumission ; ### En phase EXE.",
        },
        {
          key: "projet-ouvrages-avp",
          title: "Projet des ouvrages géotechniques phase AVP et aléas identifiés",
          guidance: "Synthèse des ouvrages géotechniques retenus en phase AVP et des aléas associés.",
        },
        { key: "donnees-g2-pro", title: "Données d'entrée nécessaires pour la mission G2 PRO", guidance: "Données à transmettre pour la mission G2 PRO (APD au Luxembourg)." },
        { key: "enchainement-missions", title: "Enchaînement des missions normalisées", guidance: "Rappel de l'enchaînement des missions d'ingénierie géotechnique selon la NF P94-500." },
      ],
    },
  ]),
};
