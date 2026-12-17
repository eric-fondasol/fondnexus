"use client";

import { ScanSearchIcon } from "lucide-react";
import { MISSIONS, type Mission } from "@/lib/missions";
import { cn } from "@/lib/utils";

/** « Étape 3 – Études géotechniques de réalisation (entreprise) » → numéro, intitulé, précision. */
function parseStage(stage: string) {
  const m = /^Étape (\d+) – (.+?)(?: \((.+)\))?$/.exec(stage);
  if (m) return { step: m[1], title: m[2], detail: m[3] };
  const [title, detail] = stage.split(/ \((.+)\)$/);
  return { step: null, title, detail };
}

type Group = { detail?: string; missions: Mission[] };
type Stage = { key: string; step: string | null; title: string; detail?: string; groups: Group[] };

/**
 * Étapes de la frise. Une même étape peut réunir plusieurs groupes de missions :
 * l'étape 3 couvre G3 (entreprise) et G4 (maître d'ouvrage), menées en parallèle.
 */
function buildStages(): Stage[] {
  const stages: Stage[] = [];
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

const STAGES = buildStages();

/** Le nom sans l'intitulé de l'étape, déjà affiché par le jalon : « … – Phase projet » → « Phase projet ». */
function shortName(name: string) {
  const parts = name.split(" – ");
  return parts.length > 1 ? parts.at(-1)! : name;
}

/**
 * Volet gauche : choix de la mission (NF P 94-500), présentées en frise :
 * chaque étape est un jalon, ses missions s'accrochent au trait.
 */
export function MissionPanel({
  selected,
  onSelect,
  disabled,
}: {
  selected: string;
  onSelect: (key: string) => void;
  disabled: boolean;
}) {
  return (
    <nav className="p-4" aria-label="Mission">
      <div className="px-2">
        <div className="eyebrow">NF P 94-500</div>
        <h2 className="mt-1 font-heading text-xl font-extrabold tracking-tight">Mission</h2>
      </div>

      <ol className="mt-5 space-y-5">
        {STAGES.map((stage, index) => {
          const lastStage = index === STAGES.length - 1;
          const current = stage.groups.some((g) => g.missions.some((m) => m.key === selected));
          return (
            <li key={stage.key} className="relative">
              {/* Trait de la frise : du jalon jusqu'au jalon suivant (ou jusqu'à la dernière mission) */}
              <span
                aria-hidden
                className={cn(
                  "absolute top-8 left-[15px] w-0.5 bg-border",
                  lastStage ? "bottom-0" : "-bottom-5",
                  current && "bg-brand/60",
                )}
              />
              {/* Jalon de l'étape */}
              <div className="relative flex items-start gap-3">
                <span
                  className={cn(
                    "z-10 grid size-8 shrink-0 place-items-center rounded-full bg-ink font-heading text-sm font-extrabold text-white ring-4 ring-card",
                    current && "bg-brand-fill text-ink shadow-[0_8px_18px_-8px_rgba(235,93,19,.9)]",
                  )}
                >
                  {stage.step ?? <ScanSearchIcon className="size-4" strokeWidth={2.5} />}
                </span>
                <div className="min-w-0 pt-1.5">
                  <p className={cn("font-heading text-[13px] leading-tight font-bold", current && "text-brand-ink")}>
                    {stage.title}
                  </p>
                  {stage.detail && <Chip>{stage.detail}</Chip>}
                </div>
              </div>

              {/* Missions de l'étape, par groupe */}
              <ul className="mt-2 ml-[15px] space-y-0.5 pl-4">
                {stage.groups.flatMap((group, g) => [
                  group.detail && (
                    <li key={`detail-${g}`} className={cn("relative pt-1 pb-0.5", g > 0 && "mt-2")}>
                      <Chip className="mt-0">{group.detail}</Chip>
                    </li>
                  ),
                  ...group.missions.map((m) => {
                    const active = m.key === selected;
                    const lastOfStage = g === stage.groups.length - 1 && m === group.missions.at(-1);
                    return (
                      <li key={m.key} className="relative">
                        {/* Fin de la frise : le trait s'arrête à la branche de la dernière mission */}
                        {lastOfStage && lastStage && (
                          <span aria-hidden className="absolute top-[calc(50%+1px)] -bottom-px -left-[17px] w-1 bg-card" />
                        )}
                        {/* Branche reliant la mission au trait */}
                        <span aria-hidden className={cn("absolute top-1/2 -left-4 h-0.5 w-3 -translate-y-1/2 bg-border", active && "bg-brand")} />
                        <button
                          type="button"
                          onClick={() => onSelect(m.key)}
                          disabled={disabled && !active}
                          aria-current={active ? "true" : undefined}
                          title={m.summary}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50",
                            active && "bg-brand-soft text-brand-ink ring-1 ring-brand/30 hover:bg-brand-soft",
                          )}
                        >
                          <span
                            className={cn(
                              "w-[5.25rem] shrink-0 rounded-md bg-secondary py-0.5 text-center font-mono text-[11px] font-semibold whitespace-nowrap",
                              active && "bg-brand-fill text-ink",
                            )}
                          >
                            {m.label}
                          </span>
                          <span className={cn("min-w-0 text-[12.5px] leading-snug", active ? "font-semibold" : "text-muted-foreground")}>
                            {shortName(m.name)}
                          </span>
                        </button>
                      </li>
                    );
                  }),
                ])}
              </ul>

            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function Chip({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "mt-1 inline-block rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-muted-foreground",
        className,
      )}
    >
      {children}
    </span>
  );
}
