import { MISSIONS, type Mission } from "@/lib/missions";

/**
 * Missions regroupées par étape de la NF P 94-500, pour les présenter dans l'ordre du processus.
 * Une même étape peut réunir plusieurs groupes de missions :
 * l'étape 3 couvre G3 (entreprise) et G4 (maître d'ouvrage), menées en parallèle.
 */

export type MissionGroup = { detail?: string; missions: Mission[] };
export type MissionStage = { key: string; step: string | null; title: string; detail?: string; groups: MissionGroup[] };

/** « Étape 3 – Études géotechniques de réalisation (entreprise) » → numéro, intitulé, précision. */
function parseStage(stage: string) {
  const m = /^Étape (\d+) – (.+?)(?: \((.+)\))?$/.exec(stage);
  if (m) return { step: m[1], title: m[2], detail: m[3] };
  const [title, detail] = stage.split(/ \((.+)\)$/);
  return { step: null, title, detail };
}

function buildStages(): MissionStage[] {
  const stages: MissionStage[] = [];
  for (const [stage, missions] of Map.groupBy(MISSIONS, (m) => m.stage)) {
    const { step, title, detail } = parseStage(stage);
    const key = step ?? title;
    const existing = stages.find((s) => s.key === key);
    if (existing) existing.groups.push({ detail, missions });
    else stages.push({ key, step, title, groups: [{ detail, missions }] });
  }
  // Une étape à un seul groupe affiche sa précision sous son titre (ex. Diagnostic « à toute étape »).
  for (const s of stages) {
    if (s.groups.length === 1) {
      s.detail = s.groups[0].detail;
      s.groups[0].detail = undefined;
    }
  }
  return stages;
}

export const MISSION_STAGES = buildStages();

/** Le nom sans l'intitulé de l'étape : « … – Phase projet » → « Phase projet ». */
export function shortMissionName(name: string) {
  const parts = name.split(" – ");
  return parts.length > 1 ? parts.at(-1)! : name;
}
