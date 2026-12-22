# CYRANO : point d'étape du projet

> Dernière mise à jour : 16 décembre 2026.
> Dossier : `~/source/fondnexus` (le nom du dépôt et du package est encore `fondnexus`).
> Le nom de l'application est **CYRANO** (anciennement fondgenius).

## 1. À quoi sert l'application

CYRANO aide les ingénieurs géotechniciens de Fondasol à **rédiger leurs rapports de mission** au sens de la norme **NF P 94-500** (missions G1 à G5).

L'idée de départ vient de [DocNexus](https://docnexus.com/), un outil d'écriture assisté par IA qui pose des questions puis rédige un document. CYRANO n'en garde que l'esprit : l'écran est conçu pour le métier de la géotechnique, à la demande du chef de service.

### L'écran de rédaction, en trois volets

| Volet | Contenu |
|---|---|
| **Gauche : Mission** | Une frise des missions NF P 94-500 par étape : 1. Étude géotechnique préalable (G1 ES, G1 PGC) ; 2. Étude géotechnique de conception (G2 AVP, G2 PRO, G2 DCE/ACT) ; 3. Études géotechniques de réalisation (G3 côté entreprise, G4 côté maître d'ouvrage) ; Diagnostic (G5). Choisir une mission donne au rapport la structure de sections de cette mission. |
| **Centre : Contenu** | Trois cartes repliables, toutes fermées au chargement : **Projet** (titre et contexte) ; **Normes et référentiel** (catalogue à cocher, bouton « Proposer avec l'IA », saisie libre d'une autre référence) ; **Sections du rapport**. Chaque section se rédige soit **avec l'IA** (l'ingénieur donne ses notes, l'IA rédige, le texte reste modifiable), soit en **saisie libre**. |
| **Droite : Aperçu** | Le rapport assemblé en temps réel, présenté comme une page : bandeau Fondasol, titre, mission, référentiel normatif, puis les sections numérotées. On **réordonne les sections par glisser-déposer**, à la souris ou au clavier. |

- **Enregistrement automatique** : chaque modification est enregistrée en base, avec un indicateur « Enregistré ».
- **Règle de l'IA** : elle n'invente aucune donnée du projet. Ce qui manque est signalé par `[À COMPLÉTER : …]`.

## 2. Stack technique

- **Next.js 16.4** (App Router, Cache Components, `proxy.ts`), React 19, TypeScript.
- **UI** : Tailwind CSS 4 et **shadcn/ui** (style `base-nova`, composants Base UI). Le thème Fondasol est repris de **Fondacheck / Pilotage Compétences** (`~/source/fondacheckskill/fondaskill`) :
  - polices Montserrat (titres), Roboto (texte) et JetBrains Mono (sur-titres) ;
  - couleurs : anthracite `#393939`, orange Fondasol `#eb5d13`, orange Groupe `#f49d00` pour les boutons d'action (variante `brand` du bouton).
- **Glisser-déposer** : `@dnd-kit` (core, sortable, modifiers).
- **Rendu de l'aperçu** : `react-markdown` et `remark-gfm`, avec `@tailwindcss/typography`.
- **Base de données** : PostgreSQL 17 dans Docker (image pgvector), sur le **port hôte 5433** car le 5432 est déjà pris. Prisma 7.10 avec l'adaptateur `@prisma/adapter-pg`.
- **Authentification** : Auth.js v5 (`next-auth@beta`), **Microsoft Entra ID** (SSO), sessions JWT. La déconnexion est complète : elle ferme aussi la session Microsoft et renvoie vers `/deconnecte`.
- **IA** : Claude (`claude-opus-5-5`) via le SDK Anthropic. Le code gère deux fournisseurs, réglés par `AI_PROVIDER` : **Microsoft Foundry** (`foundry`, valeur actuelle) ou l'**API Claude directe** (`anthropic`). Sorties structurées avec Zod (proposition de normes) et rédaction des sections en flux continu.

## 3. Organisation du code

```
prisma/schema.prisma          User, Document (mission, contexte, normes en JSON), Section (clé, titre, position, mode IA/MANUAL, notes, contenu)
src/auth.ts                   Auth.js + Entra ID (claim oid, id_token gardé pour la déconnexion)
src/proxy.ts                  Redirige vers /login toute page protégée sans session
src/lib/missions.ts           Missions NF P 94-500 et modèle de sections de chacune
src/lib/norms.ts              Catalogue des normes (à valider par l'équipe technique)
src/lib/report.ts             Assemblage du rapport en Markdown (en-tête + sections)
src/lib/ai/                   Client IA (Foundry ou API directe), prompts, proposition de normes, rédaction d'une section
src/app/page.tsx              Accueil « Mes rapports »
src/app/documents/actions.ts  Server actions : création, mises à jour, changement de mission, réordonnancement, normes IA
src/app/documents/[id]/       Écran de rédaction : workspace, mission-panel (frise), project-fields, norms-editor, sections-editor, preview-panel
src/app/api/documents/[id]/sections/[sectionId]/generate/   Rédaction d'une section en flux (POST)
src/app/api/sign-out/         Déconnexion complète (Auth.js + Microsoft)
src/components/ui/            Composants shadcn (copiés depuis Fondaskill)
```

## 4. Ce qui a été fait (15 et 16 décembre 2026)

1. **Première version « à la DocNexus »** : création d'un document par questions-réponses avec l'IA, éditeur, SSO Entra et base PostgreSQL.
2. **SSO** :
   - application sur le **port 4200**, pour que l'URI de redirection Azure fonctionne ;
   - identifiants Entra repris du `.env.local` de `refonte-solscore` ;
   - correction de l'erreur `error=Configuration` : l'issuer ne doit pas finir par `/` ;
   - déconnexion avec redirection Microsoft, sur le modèle de Solscore.
3. **Refonte demandée par le chef** : écran en trois volets (mission, normes et sections, aperçu). L'ancien parcours par questions a été supprimé, avec la migration `20261215201610_rapports_par_mission`.
4. **Style Fondasol** : shadcn et Tailwind, thème et composants repris de Fondacheck, logo CYRANO (globe Fondasol et lignes de texte), pages de connexion et de déconnexion.
5. **Frise des missions** : jalons numérotés reliés par un trait. L'étape 3 est un seul jalon avec ses deux intervenants (entreprise, maître d'ouvrage). Badges de mission de largeur fixe, alignés sur les branches de la frise.
6. **Réordonnancement des sections** par glisser-déposer dans l'aperçu, enregistré en base. Un changement de mission conserve l'ordre choisi.
7. **Cartes repliables** au centre : chevrons à droite, tout fermé au chargement, boutons « Tout replier / Tout déplier ».

### Vérifié

- La vérification des types, le lint (`npm run lint`) et le build de production (`npm run build`) passent.
- **Rendu dans un navigateur headless**, avec une session de test signée localement : accueil, écran de rédaction, frise, glisser-déposer (ordre conservé après rechargement), cartes repliables.
- **Déconnexion** : redirection 303 vers Microsoft, refus d'une origine étrangère (403).

### Pas encore vérifié

- **Les appels à l'IA**, jamais exécutés : aucun accès Foundry n'est configuré (ni `ANTHROPIC_FOUNDRY_RESOURCE`, ni clé).
- **Le cycle complet de connexion Microsoft** de bout en bout. La redirection vers Microsoft fonctionne.

## 5. Où on en est / reste à faire

### Décisions en attente

- **Fournisseur d'IA** : on garde Microsoft Foundry, ou on passe à l'API Claude directe (`AI_PROVIDER="anthropic"` et une clé API) ? Sans l'un ou l'autre, les boutons IA ne fonctionnent pas.
- **Application Entra dédiée « fondgenius »** : le mail à l'assistance IT est rédigé. Pour l'instant, l'application réutilise l'inscription Azure de Solscore. URIs de redirection à déclarer :
  - `http://localhost:4200/api/auth/callback/microsoft-entra-id` et `http://localhost:4200/deconnecte` ;
  - `https://fondgenius.fondasol.fr/api/auth/callback/microsoft-entra-id` et `https://fondgenius.fondasol.fr/deconnecte`.
- **Renommer** le dépôt, le package et la base de `fondnexus` en `cyrano` ? Le domaine `fondgenius.fondasol.fr`, l'application Entra « fondgenius » et l'agent Copilot Studio « Fondgenius » gardent aussi l'ancien nom pour l'instant. Pour l'instant, seuls le titre et l'interface ont changé.
- **Premier commit git** : rien n'est encore commité (seul le commit initial de create-next-app existe).

### À faire valider par l'équipe technique

- Le **catalogue de normes** (`src/lib/norms.ts`) : éditions en vigueur, intitulés exacts, normes manquantes.
- La **structure des rapports** de chaque mission (`src/lib/missions.ts`), idéalement d'après de vrais rapports Fondasol.

### Fonctionnalités prévues

- **Export Word et PDF** du rapport, à la charte Fondasol.
- **Évaluation** d'un rapport par l'IA : relecture, cohérence, conformité à la mission.
- **Base de connaissances** (RAG) : anciens rapports et normes internes. La base PostgreSQL embarque déjà pgvector.
- Garder en mémoire les cartes ouvertes ou fermées par rapport (option).
- Mettre à jour le `README.md` : il décrit encore l'ancien parcours par questions.
- Déploiement sur `fondgenius.fondasol.fr` : `AUTH_URL`, secrets et base de production.

## 6. Lancer le projet en local

```bash
docker compose up -d            # PostgreSQL sur le port 5433
npx prisma migrate deploy       # applique les migrations
npm run dev                     # http://localhost:4200
```

- **Variables** :
  - `.env` sert au CLI Prisma (`DATABASE_URL`) ;
  - `.env.local` contient les secrets : `AUTH_SECRET`, les identifiants Entra et le fournisseur d'IA.
  - Le modèle est dans `.env.example`. Ne jamais commiter les fichiers `.env*`.
- **Port 4200** : il est aussi utilisé par le front de `refonte-solscore`. Arrêter l'un avant de lancer l'autre.
- **Feuille de style périmée** : si le style paraît ancien après une mise à jour, relancer `npm run dev`.
