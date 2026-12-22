"use client";

import { CheckIcon, CircleAlertIcon, EyeOffIcon, Loader2Icon, PanelLeftCloseIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Mission } from "@/lib/missions";
import { shortMissionName } from "@/lib/mission-stages";
import { groupSections } from "@/lib/report-structure";
import { cn } from "@/lib/utils";
import type { SectionState } from "./workspace";

/** Identifiant DOM d'un bloc du volet central, cible du sommaire. */
export const outlineAnchor = (target: string) => `outline-${target}`;

/**
 * Volet gauche : le type de document (fixé à la création) et le sommaire du rapport.
 * Un clic amène le bloc correspondant du volet central et l'ouvre ;
 * le bloc visible est mis en évidence pendant le défilement.
 */
export function OutlinePanel({
  mission,
  title,
  normsCount,
  sections,
  generating,
  errors,
  active,
  onJump,
  onCollapse,
}: {
  mission: Mission;
  title: string;
  normsCount: number;
  sections: SectionState[];
  generating: string | null;
  errors: Record<string, string>;
  /** Cible actuellement visible : "projet", "normes" ou l'id d'une section. */
  active: string | null;
  onJump: (target: string) => void;
  /** Replier le volet (absent dans le tiroir des petits écrans). */
  onCollapse?: () => void;
}) {
  // Avancement et numérotation : seulement les sections affichées dans le rapport.
  const shown = sections.filter((s) => s.visible);
  const filled = shown.filter((s) => s.content.trim()).length;
  const progress = shown.length ? Math.round((filled / shown.length) * 100) : 0;
  const groups = groupSections(sections, mission);

  return (
    <nav className="px-4 pt-3 pb-4 sm:pt-5 lg:pt-6" aria-label="Sommaire du rapport">
      {/* En-tête aligné sur celui de l'aperçu : titre à gauche, bouton de repli en haut à droite */}
      <div className="flex items-start justify-between gap-2 px-2">
        <div>
          <div className="eyebrow">Plan du rapport</div>
          <h2 className="mt-1 font-heading text-xl font-extrabold tracking-tight">Sommaire</h2>
        </div>
        {onCollapse && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onCollapse}
            aria-label="Replier le sommaire"
            title="Replier le sommaire"
            className="text-muted-foreground"
          >
            <PanelLeftCloseIcon />
          </Button>
        )}
      </div>

      <div className="mt-4 rounded-xl bg-secondary px-3 py-3">
        <div className="eyebrow">Type de document</div>
        <div className="mt-1.5 flex items-center gap-2">
          <span className="shrink-0 rounded-md bg-brand-fill px-2 py-0.5 font-mono text-[11px] font-semibold text-ink">
            {mission.label}
          </span>
          <span className="min-w-0 text-[13px] leading-snug font-semibold">{shortMissionName(mission.name)}</span>
        </div>
        <p className="mt-1.5 text-[11.5px] leading-snug text-muted-foreground">{mission.stage}</p>
      </div>

      <ul className="mt-4 space-y-0.5">
        <OutlineItem target="projet" active={active} onJump={onJump} hint={title || "Sans titre"}>
          Projet
        </OutlineItem>
        <OutlineItem
          target="normes"
          active={active}
          onJump={onJump}
          hint={normsCount ? `${normsCount} norme(s) retenue(s)` : "Aucune norme retenue"}
        >
          Normes et référentiel
        </OutlineItem>
      </ul>

      <div className="mt-5 px-2">
        <div className="flex items-baseline justify-between">
          <span className="eyebrow">Sections</span>
          <span className="eyebrow tabular">
            {filled}/{shown.length}
          </span>
        </div>
        <div
          className="mt-1.5 h-1 overflow-hidden rounded-full bg-secondary"
          role="progressbar"
          aria-label="Sections rédigées"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-brand-fill transition-[width] duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {groups.map((group, g) => (
        <div key={`${group.chapter?.key ?? "rapport"}-${g}`} className={cn(group.chapter && "mt-3")}>
          {group.chapter && (
            <div
              className={cn(
                "flex items-start gap-2 px-2 pb-1 font-heading text-[11.5px] leading-snug font-extrabold tracking-tight uppercase",
                group.letter ? "text-ink" : "text-muted-foreground line-through decoration-muted-foreground/50",
              )}
            >
              <span className="w-4 shrink-0 text-brand">{group.letter ?? "–"}</span>
              <span className="min-w-0">{group.chapter.title}</span>
            </div>
          )}
          <ol className={cn("space-y-0.5", !group.chapter && "mt-2")}>
            {group.sections.map(({ section: s, number }) => {
              const done = !!s.content.trim() && s.visible;
              const isGenerating = generating === s.id;
              const failed = !!errors[s.id];
              const isActive = active === s.id;
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => onJump(s.id)}
                    aria-current={isActive ? "location" : undefined}
                    className={cn(
                      "flex w-full items-start gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                      isActive && "bg-brand-soft text-brand-ink hover:bg-brand-soft",
                    )}
                  >
                    <span
                      className={cn(
                        "mt-px grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-secondary px-1 font-mono text-[10px] font-bold tabular",
                        done && "bg-brand-fill text-ink",
                      )}
                    >
                      {number ?? "–"}
                    </span>
                    <span
                      className={cn(
                        "min-w-0 flex-1 text-[12.5px] leading-snug",
                        isActive ? "font-semibold" : done ? "" : "text-muted-foreground",
                        !s.visible && "line-through decoration-muted-foreground/50",
                      )}
                    >
                      {s.title}
                    </span>
                    <span className="mt-0.5 shrink-0">
                      {isGenerating ? (
                        <Loader2Icon className="size-3.5 animate-spin text-brand" aria-label="Rédaction en cours" />
                      ) : failed ? (
                        <CircleAlertIcon className="size-3.5 text-destructive" aria-label="Erreur de rédaction" />
                      ) : !s.visible ? (
                        <EyeOffIcon className="size-3.5 text-muted-foreground" aria-label="Masquée du rapport" />
                      ) : done ? (
                        <CheckIcon className="size-3.5 text-brand" strokeWidth={3} aria-label="Rédigée" />
                      ) : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </nav>
  );
}

function OutlineItem({
  target,
  active,
  onJump,
  hint,
  children,
}: {
  target: string;
  active: string | null;
  onJump: (target: string) => void;
  hint: string;
  children: React.ReactNode;
}) {
  const isActive = active === target;
  return (
    <li>
      <button
        type="button"
        onClick={() => onJump(target)}
        aria-current={isActive ? "location" : undefined}
        className={cn(
          "w-full rounded-lg px-2 py-1.5 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
          isActive && "bg-brand-soft text-brand-ink hover:bg-brand-soft",
        )}
      >
        <span className="block font-heading text-[13px] font-bold leading-tight">{children}</span>
        <span className="mt-0.5 block truncate text-[11.5px] text-muted-foreground">{hint}</span>
      </button>
    </li>
  );
}
