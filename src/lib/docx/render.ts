import "server-only";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Mission } from "@/lib/missions";
import { buildReportXml, type DocxSection } from "@/lib/docx/report-xml";

/**
 * Rapport Word : la trame Fondasol de la mission (templates/<trame>.docx, préparée par
 * scripts/docx/prepare_template.py) remplie par scripts/docx/render.py (docxtpl, Python).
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

export async function renderReportDocx({
  mission,
  title,
  sections,
  author,
  documentId,
}: {
  mission: Mission;
  title: string;
  sections: DocxSection[];
  author: string | null;
  documentId: string;
}): Promise<Buffer> {
  if (!mission.docxTemplate) throw new DocxRenderError(`Pas de trame Word pour la mission ${mission.label}.`);
  const template = path.join(root, "templates", mission.docxTemplate);
  const { body, toc } = buildReportXml(sections, mission, await chapterModel(template));

  const payload = JSON.stringify({
    template,
    // Balises de la trame que CYRANO sait remplir ; les autres affichent « [à compléter] ».
    context: {
      nav_Job_Description: title || "Rapport sans titre",
      ing_name: author ?? undefined,
      UUID: documentId,
    },
    replacements: { "@@CORPS@@": body, "@@SOMMAIRE@@": toc },
  });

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
    child.stdin.end(payload, "utf8");
  });
}
