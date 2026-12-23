# CYRANO

> Dépôt `fondnexus`. Le domaine de production `fondgenius.fondasol.fr` garde l'ancien nom tant qu'il n'est pas renommé.

Outil interne de rédaction de documents professionnels assistée par IA.
L'IA interroge d'abord l'utilisateur (entretien guidé), puis rédige le document à partir
de ses réponses, sans inventer d'informations : ce qui manque est signalé par `[À COMPLÉTER : …]`.

## Stack

- Next.js 16 (App Router, Cache Components), TypeScript, Tailwind CSS
- PostgreSQL (image pgvector) + Prisma 7
- Auth.js v5, connexion Microsoft Entra ID
- Claude via Microsoft Foundry (`@anthropic-ai/foundry-sdk`), ou l'API Claude directe en développement

## Démarrage en local

```bash
npm install
docker compose up -d                 # PostgreSQL sur le port 5433
cp .env.example .env.local           # puis remplir les valeurs
echo 'DATABASE_URL="postgresql://fondnexus:fondnexus@localhost:5433/fondnexus?schema=public"' > .env   # pour la CLI Prisma
npx prisma migrate dev               # crée les tables
npm run dev                          # http://localhost:4200
```

### Microsoft Entra ID

Créer une inscription d'application dans le tenant du groupe :
- URI de redirection (Web), connexion et retour de déconnexion :
  - `http://localhost:4200/api/auth/callback/microsoft-entra-id` et `http://localhost:4200/deconnecte`
  - `https://fondgenius.fondasol.fr/api/auth/callback/microsoft-entra-id` et `https://fondgenius.fondasol.fr/deconnecte`
- `AUTH_URL` : `http://localhost:4200` en local, `https://fondgenius.fondasol.fr` en production ;
- renseigner `AUTH_MICROSOFT_ENTRA_ID_ID`, `AUTH_MICROSOFT_ENTRA_ID_SECRET` et
  `AUTH_MICROSOFT_ENTRA_ID_ISSUER` (avec l'ID du tenant, pour n'accepter que les comptes du groupe) ;
- `AUTH_SECRET` : `npx auth secret`.

### Modèle d'IA (Microsoft Foundry)

1. Dans Microsoft Foundry, déployer le modèle Claude voulu (par défaut `claude-opus-5-5`) et,
   pour le mécanisme de secours, `claude-opus-5`.
2. Renseigner `ANTHROPIC_FOUNDRY_RESOURCE` (nom de la ressource).
3. Authentification : soit `ANTHROPIC_FOUNDRY_API_KEY`, soit rien et Entra ID est utilisé
   (`az login` en local, identité managée en production, avec un rôle d'accès à la ressource).

Pour développer sans Foundry : `AI_PROVIDER="anthropic"` et une clé API Claude
(ou `ant auth login`).

### Rapport Word (aperçu et export)

L'aperçu Word et le téléchargement remplissent la trame Fondasol de la mission (`templates/g2-avp.docx`)
avec Python et docxtpl. Sur le serveur (Windows), une fois :

```powershell
cd C:\apps\fondnexus
python -m venv .venv
.venv\Scripts\pip install -r scripts\docx\requirements.txt
```

CYRANO utilise `.venv` s'il existe (sinon `python`, ou la variable `PYTHON_BIN`).

L'aperçu fidèle (page de garde, objets flottants, vraie pagination, sommaire avec numéros de page) est un
PDF produit par LibreOffice, gardé ouvert par `scripts/docx/office_server.py` et démarré au premier aperçu :
installer LibreOffice sur le serveur (emplacement par défaut `C:\Program Files\LibreOffice`, sinon
`LIBREOFFICE_PROGRAM` = son dossier `program`). LibreOffice met en page avec les polices du serveur :
y installer celles de la charte (Gill Sans MT) pour un rendu identique à Word. Sans LibreOffice,
l'aperçu est approché (rendu dans le navigateur).
Quand les métiers modifient la trame, la préparer de nouveau :
`.venv\Scripts\python scripts\docx\prepare_template.py <trame Fondasol .docx> templates\g2-avp.docx`.

## Organisation du code

| Chemin | Rôle |
|---|---|
| `src/lib/ai/client.ts` | Seul point d'accès au modèle (Foundry ou Anthropic), secours en cas de refus, messages d'erreur |
| `src/lib/ai/interview.ts` | Génération des questions de l'entretien (sortie structurée) |
| `src/lib/ai/drafting.ts` | Rédaction du document en streaming |
| `src/lib/document-types.ts` | Types de document proposés et contenu attendu pour chacun |
| `src/app/documents/actions.ts` | Actions serveur : création, réponses, tours de questions, sauvegarde |
| `src/app/api/documents/[id]/draft/route.ts` | Endpoint de rédaction en streaming |
| `src/auth.ts`, `src/proxy.ts` | Connexion Entra ID et protection de toutes les pages |
| `src/lib/docx/`, `scripts/docx/`, `templates/` | Rapport Word : trame Fondasol remplie (docxtpl), aperçu dans le volet de droite |
| `prisma/schema.prisma` | Modèle de données |

## Feuille de route

- [x] **Module 1 – Rédaction guidée** : type de document, entretien en plusieurs tours, rédaction en streaming, édition Markdown
- [ ] **Module 2 – Éditeur et export** : éditeur riche, régénération d'une section, export Word (.docx) et PDF
- [ ] **Module 3 – Évaluation** : notation (structure, cohérence, argumentation, conformité aux normes) et suggestions
- [ ] **Module 4 – Base de connaissances** : import de documents internes (normes, modèles), recherche vectorielle (pgvector) utilisée pendant l'entretien et la rédaction
