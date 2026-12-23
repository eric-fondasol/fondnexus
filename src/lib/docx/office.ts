import "server-only";
import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * Conversion Word → PDF pour l'aperçu fidèle : LibreOffice, gardé ouvert par scripts/docx/office_server.py
 * (lancé avec le Python de LibreOffice, qui contient le pont UNO). Démarré au premier aperçu, relancé s'il
 * s'arrête ; une conversion prend moins d'une seconde une fois LibreOffice ouvert.
 *
 * LibreOffice : LIBREOFFICE_PROGRAM (son dossier program) s'il est défini, sinon l'emplacement habituel
 * (C:\Program Files\LibreOffice\program sous Windows). Absent : l'aperçu se rabat sur le rendu du navigateur.
 */

const root = process.cwd();
const isWindows = process.platform === "win32";
const TIMEOUT_MS = 60_000;
/** Démarrage : le premier lancement crée le profil LibreOffice. */
const START_TIMEOUT_MS = 180_000;

function programDir(): string | null {
  const candidates = [process.env.LIBREOFFICE_PROGRAM];
  if (isWindows) {
    candidates.push("C:\\Program Files\\LibreOffice\\program", "C:\\Program Files (x86)\\LibreOffice\\program");
  } else {
    candidates.push("/usr/lib/libreoffice/program");
    try {
      // Paquets officiels : /opt/libreoffice26.8/program…
      for (const dir of readdirSync("/opt").filter((d) => d.startsWith("libreoffice")).sort().reverse()) {
        candidates.push(path.join("/opt", dir, "program"));
      }
    } catch {}
  }
  return candidates.find((dir) => dir && existsSync(path.join(dir, isWindows ? "soffice.exe" : "soffice"))) ?? null;
}

/**
 * Hors Windows : dossiers de polices donnés à LibreOffice, pour la charte (Gill Sans MT).
 * OFFICE_FONTS_DIR s'il est défini ; sous WSL, les polices de Windows.
 */
function extraFonts(): string {
  return [process.env.OFFICE_FONTS_DIR, "/mnt/c/Windows/Fonts"].filter((d): d is string => !!d && existsSync(d)).join(":");
}

export function officeAvailable(): boolean {
  const dir = programDir();
  return !!dir && existsSync(path.join(dir, isWindows ? "python.exe" : "python"));
}

type Office = { child: ChildProcess; ready: Promise<{ port: number }>; token: string };

// Un seul LibreOffice par processus Node (globalThis : survit au rechargement du code en développement).
const globalOffice = globalThis as unknown as { cyranoOffice?: Office };

function startOffice(): Office {
  const dir = programDir();
  if (!dir) throw new OfficeUnavailableError();
  const token = randomBytes(16).toString("hex");
  const child = spawn(
    /*turbopackIgnore: true*/ path.join(dir, isWindows ? "python.exe" : "python"),
    [path.join(root, "scripts", "docx", "office_server.py")],
    {
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
      env: {
        ...process.env,
        OFFICE_SOFFICE: path.join(dir, isWindows ? "soffice.exe" : "soffice"),
        OFFICE_PROFILE: path.join(os.tmpdir(), "cyrano-libreoffice"),
        OFFICE_TOKEN: token,
        PYTHONIOENCODING: "utf-8",
        ...(isWindows ? {} : { SAL_USE_VCLPLUGIN: "svp", OFFICE_FONTS: extraFonts() }),
      },
    },
  );

  const ready = new Promise<{ port: number }>((resolve, reject) => {
    let out = "";
    let err = "";
    const timer = setTimeout(() => reject(new Error("LibreOffice n'a pas démarré à temps.")), START_TIMEOUT_MS);
    child.stdout!.on("data", (chunk: Buffer) => {
      out += chunk.toString("utf8");
      const match = out.match(/READY (\d+)/);
      if (match) {
        clearTimeout(timer);
        resolve({ port: Number(match[1]) });
      }
    });
    child.stderr!.on("data", (chunk: Buffer) => (err = (err + chunk.toString("utf8")).slice(-2000)));
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(err.trim().split("\n").slice(-3).join("\n") || `Service LibreOffice arrêté (code ${code}).`));
    });
  });

  const office: Office = { child, ready, token };
  child.on("exit", () => {
    if (globalOffice.cyranoOffice === office) globalOffice.cyranoOffice = undefined;
  });
  ready.catch(() => {
    if (globalOffice.cyranoOffice === office) globalOffice.cyranoOffice = undefined;
    // Entrée standard fermée : le service ferme LibreOffice puis s'arrête (kill seul laisserait LibreOffice ouvert).
    child.stdin?.end();
    setTimeout(() => child.kill(), 5000).unref();
  });
  return office;
}

export class OfficeUnavailableError extends Error {
  constructor() {
    super("LibreOffice n'est pas installé sur le serveur : l'aperçu fidèle n'est pas disponible.");
  }
}

/** Le .docx converti en PDF par LibreOffice (sommaire mis à jour, avec ses numéros de page). */
export async function docxToPdf(docx: Buffer): Promise<Buffer> {
  globalOffice.cyranoOffice ??= startOffice();
  const office = globalOffice.cyranoOffice;
  const { port } = await office.ready;
  const res = await fetch(`http://127.0.0.1:${port}/pdf`, {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream", "X-Token": office.token },
    body: new Uint8Array(docx),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error((await res.text()) || `Conversion PDF refusée (${res.status}).`);
  return Buffer.from(await res.arrayBuffer());
}
