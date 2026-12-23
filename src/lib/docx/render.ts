import "server-only";
import { spawn } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import JSZip from "jszip";
import type { Mission } from "@/lib/missions";
import { AFTER_TITLE_ANCHOR, TITLE_ANCHOR } from "@/lib/docx/anchors";
import { buildReportXml, escapeXml, type DocxSection } from "@/lib/docx/report-xml";

/**
 * Rapport Word : la trame Fondasol de la mission (templates/<trame>.docx, préparée par
 * scripts/docx/prepare_template.py). Ses balises (page de garde…) sont remplies par scripts/docx/render.py
 * (docxtpl, Python), puis le corps et le sommaire sont insérés ici à la place des marqueurs.
 *
 * Python : PYTHON_BIN s'il est défini, sinon l'environnement .venv du projet s'il existe,
 * sinon « python » (Windows) ou « python3 ». Dépendances : scripts/docx/requirements.txt.
 */

export const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** Délai au-delà duquel le rendu est abandonné. */
const TIMEOUT_MS = 30_000;

const root = process.cwd();

function pythonBin(): string {
  if (process.env.PYTHON_BIN) return process.env.PYTHON_BIN;
  const venv = process.platform === "win32" ? path.join(root, ".venv", "Scripts", "python.exe") : path.join(root, ".venv", "bin", "python");
  if (existsSync(venv)) return venv;
  return process.platform === "win32" ? "python" : "python3";
}

const chapterModels = new Map<string, Promise<string>>();

/** Modèle de titre de chapitre de la trame (relu à chaque rendu en développement, quand la trame change). */
function chapterModel(template: string): Promise<string> {
  if (process.env.NODE_ENV !== "production") return readFile(`${template}.chapter.xml`, "utf8");
  let model = chapterModels.get(template);
  if (!model) {
    model = readFile(`${template}.chapter.xml`, "utf8");
    chapterModels.set(template, model);
    model.catch(() => chapterModels.delete(template));
  }
  return model;
}

export class DocxRenderError extends Error {}

type Context = Record<string, string | undefined>;

/**
 * Trame avec ses balises remplies (docxtpl), marqueurs @@CORPS@@, @@SOMMAIRE@@ et @@TITRE@@ encore en place.
 * Ne dépend pas du contenu ni du titre du rapport : gardée en mémoire, Python n'est pas relancé à chaque frappe.
 */
const shells = new Map<string, Promise<Buffer>>();
const MAX_SHELLS = 50;

function shell(template: string, context: Context): Promise<Buffer> {
  // La date de la trame dans la clé : une trame préparée de nouveau est relue sans redémarrer.
  const key = JSON.stringify([template, statSync(template).mtimeMs, context]);
  let cached = shells.get(key);
  if (cached) {
    shells.delete(key); // le plus récent en dernier
  } else {
    cached = runPython(template, context);
    cached.catch(() => shells.delete(key));
    if (shells.size >= MAX_SHELLS) shells.delete(shells.keys().next().value!);
  }
  shells.set(key, cached);
  return cached;
}

function runPython(template: string, context: Context): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    // Pas de traçage de fichiers pour le build : l'application tourne depuis le dossier du projet (next start).
    const child = spawn(/*turbopackIgnore: true*/ pythonBin(), [path.join(root, "scripts", "docx", "render.py")], {
      stdio: ["pipe", "pipe", "pipe"],
      env: { ...process.env, PYTHONIOENCODING: "utf-8" },
      windowsHide: true,
    });
    const out: Buffer[] = [];
    let err = "";
    const timer = setTimeout(() => child.kill(), TIMEOUT_MS);

    child.stdout.on("data", (chunk: Buffer) => out.push(chunk));
    child.stderr.on("data", (chunk: Buffer) => (err += chunk.toString("utf8")));
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(new DocxRenderError(`Python introuvable (${pythonBin()}) : ${error.message}`));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(Buffer.concat(out));
      else reject(new DocxRenderError(err.trim().split("\n").slice(-3).join("\n") || `Rendu Word interrompu (code ${code}).`));
    });
    child.stdin.end(JSON.stringify({ template, context }), "utf8");
  });
}

/** Le titre, inséré après docxtpl (dans la page de garde, les en-têtes et pieds de page). */
const TITLE_MARKER = "@@TITRE@@";

/**
 * Signets autour du titre de la page de garde (début du titre, paragraphe suivant), exportés dans le PDF :
 * l'aperçu y superpose le titre en cours de frappe.
 */
function markTitle(xml: string): string {
  const at = xml.indexOf(TITLE_MARKER);
  if (at < 0) return xml;
  const mark = (name: string, id: number) => `<w:bookmarkStart w:id="${id}" w:name="${name}"/><w:bookmarkEnd w:id="${id}"/>`;
  const run = Math.max(xml.lastIndexOf("<w:r>", at), xml.lastIndexOf("<w:r ", at));
  const next = xml.indexOf("</w:pPr>", xml.indexOf("</w:p>", at));
  if (run < 0 || next < 0) return xml;
  const after = next + "</w:pPr>".length;
  return (
    xml.slice(0, run) + mark(TITLE_ANCHOR, 899_001) + xml.slice(run, after) + mark(AFTER_TITLE_ANCHOR, 899_002) + xml.slice(after)
  );
}

/** Remplace le paragraphe qui contient chaque marqueur, et lui seul, par le WordprocessingML donné. */
function replaceMarkers(xml: string, replacements: Record<string, string>): string {
  for (const [marker, replacement] of Object.entries(replacements)) {
    const pattern = new RegExp(`<w:p[ >](?:(?!<w:p[ >]).)*?${marker}.*?</w:p>`, "s");
    if (!pattern.test(xml)) throw new DocxRenderError(`Marqueur absent de la trame : ${marker}`);
    xml = xml.replace(pattern, () => replacement);
  }
  return xml;
}

export async function renderReportDocx({
  mission,
  title,
  sections,
  author,
  documentId,
  forPreview = false,
}: {
  mission: Mission;
  title: string;
  sections: DocxSection[];
  author: string | null;
  documentId: string;
  /** Pour l'aperçu (converti aussitôt en PDF) : fichier non compressé, plus rapide à produire. */
  forPreview?: boolean;
}): Promise<Buffer> {
  if (!mission.docxTemplate) throw new DocxRenderError(`Pas de trame Word pour la mission ${mission.label}.`);
  const template = path.join(root, "templates", mission.docxTemplate);
  const [{ body, toc }, base] = await Promise.all([
    chapterModel(template).then((model) => buildReportXml(sections, mission, model)),
    // Balises de la trame que CYRANO sait remplir ; les autres affichent « [à compléter] ».
    shell(template, { nav_Job_Description: TITLE_MARKER, ing_name: author ?? undefined, UUID: documentId }),
  ]);

  const zip = await JSZip.loadAsync(base);
  const part = zip.file("word/document.xml");
  if (!part) throw new DocxRenderError("Trame Word invalide : word/document.xml absent.");
  zip.file("word/document.xml", markTitle(replaceMarkers(await part.async("string"), { "@@CORPS@@": body, "@@SOMMAIRE@@": toc })));
  const titleXml = escapeXml(title || "Rapport sans titre");
  for (const file of zip.file(/^word\/(document|header\d*|footer\d*)\.xml$/)) {
    const xml = await file.async("string");
    if (xml.includes(TITLE_MARKER)) zip.file(file.name, xml.replaceAll(TITLE_MARKER, () => titleXml));
  }
  return zip.generateAsync({ type: "nodebuffer", compression: forPreview ? "STORE" : "DEFLATE", mimeType: DOCX_MIME });
}
