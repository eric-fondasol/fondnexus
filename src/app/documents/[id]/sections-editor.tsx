"use client";

import {
  ChevronDownIcon,
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  CircleAlertIcon,
  LayoutListIcon,
  Loader2Icon,
  PenLineIcon,
  SparklesIcon,
  WandSparklesIcon,
} from "lucide-react";
import { useState } from "react";
import type { Mission } from "@/lib/missions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import type { SectionState } from "./workspace";
import { COLLAPSE_ANIMATION, Chevron } from "./panel";

/**
 * Sections du rapport, selon la mission. Chacune se remplit :
 * - avec l'IA : l'ingénieur donne ses notes, l'IA rédige (texte modifiable ensuite) ;
 * - en saisie libre : l'ingénieur écrit directement le texte.
 */
export function SectionsEditor({
  sections,
  mission,
  generating,
  errors,
  onEdit,
  onGenerate,
  onGenerateEmpty,
  onInitStructure,
}: {
  sections: SectionState[];
  mission: Mission;
  generating: string | null;
  errors: Record<string, string>;
  onEdit: (id: string, patch: Partial<Pick<SectionState, "mode" | "notes" | "content">>) => void;
  onGenerate: (id: string) => void;
  onGenerateEmpty: () => void;
  /** Crée les sections de la mission (rapport sans structure). */
  onInitStructure: () => void;
}) {
  const busy = generating !== null;
  const emptyAiCount = sections.filter((s) => s.mode === "AI" && !s.content.trim()).length;
  const filledCount = sections.filter((s) => s.content.trim()).length;
  const guidance = new Map(mission.sections.map((s) => [s.key, s.guidance]));
  /** Sections ouvertes : aucune au chargement, tout est replié (les nouvelles sections aussi). */
  const [opened, setOpened] = useState<ReadonlySet<string>>(() => new Set());
  const setOpen = (id: string, open: boolean) =>
    setOpened((set) => {
      const next = new Set(set);
      if (open) next.add(id);
      else next.delete(id);
      return next;
    });
  const allCollapsed = sections.every((s) => !opened.has(s.id));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3 px-1">
        <div>
          <div className="eyebrow">
            Étape 3 · {filledCount}/{sections.length} rédigée(s)
          </div>
          <h3 className="mt-1 font-heading text-lg font-bold tracking-tight">Sections du rapport {mission.label}</h3>
        </div>
        <div className="flex flex-wrap gap-2">
          {sections.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpened(allCollapsed ? new Set(sections.map((s) => s.id)) : new Set())}
              className="text-muted-foreground"
            >
              {allCollapsed ? <ChevronsUpDownIcon /> : <ChevronsDownUpIcon />}
              {allCollapsed ? "Tout déplier" : "Tout replier"}
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={onGenerateEmpty}
            disabled={busy || emptyAiCount === 0}
            className="bg-card"
          >
            <WandSparklesIcon />
            Rédiger les {emptyAiCount} section(s) vide(s)
          </Button>
        </div>
      </div>

      {sections.length === 0 && (
        <Empty className="rounded-2xl border border-dashed bg-card">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <LayoutListIcon />
            </EmptyMedia>
            <EmptyTitle>Ce rapport n&apos;a pas encore de sections</EmptyTitle>
            <EmptyDescription>La structure dépend de la mission choisie à gauche.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button type="button" variant="brand" onClick={onInitStructure}>
              Créer la structure {mission.label}
            </Button>
          </EmptyContent>
        </Empty>
      )}

      {sections.map((s, i) => {
        const isGenerating = generating === s.id;
        const filled = !!s.content.trim();
        return (
          <Collapsible key={s.id} open={opened.has(s.id)} onOpenChange={(open) => setOpen(s.id, open)}>
            <Card className={cn("gap-0 rounded-2xl py-0", isGenerating && "ring-2 ring-brand")}>
              <CollapsibleTrigger className="group/trigger flex w-full items-start gap-3 rounded-2xl px-5 py-4 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                <span
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-full bg-secondary font-mono text-xs font-bold tabular",
                    filled && "bg-brand-fill text-ink",
                  )}
                >
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 pt-1">
                  <span className="block font-heading font-bold leading-tight">{s.title}</span>
                  {/* Replié : un résumé de l'état ; ouvert : la consigne de la section */}
                  <span className="mt-1 block text-xs text-muted-foreground group-data-panel-open/trigger:hidden">
                    {isGenerating
                      ? "Rédaction en cours…"
                      : errors[s.id]
                        ? "Erreur de rédaction"
                        : filled
                          ? "Rédigée"
                          : "À rédiger"}
                    {" · "}
                    {s.mode === "AI" ? "Avec l'IA" : "Saisie libre"}
                  </span>
                  {guidance.get(s.key) && (
                    <span className="mt-1 hidden text-xs text-muted-foreground group-data-panel-open/trigger:block">
                      {guidance.get(s.key)}
                    </span>
                  )}
                </span>
                <Chevron />
              </CollapsibleTrigger>

              <CollapsibleContent className={COLLAPSE_ANIMATION}>
                <div className="space-y-3 px-5 pt-0 pb-5">
                  <div className="flex flex-wrap items-center gap-2 pl-10">
                    <ToggleGroup
                      variant="outline"
                      size="sm"
                      spacing={0}
                      value={[s.mode]}
                      onValueChange={(value: string[]) =>
                        value[0] && onEdit(s.id, { mode: value[0] as SectionState["mode"] })
                      }
                      disabled={isGenerating}
                      aria-label="Mode de rédaction"
                      className="bg-background"
                    >
                      <ToggleGroupItem value="AI" className="data-pressed:bg-brand-soft data-pressed:text-brand-ink">
                        <SparklesIcon />
                        Avec l&apos;IA
                      </ToggleGroupItem>
                      <ToggleGroupItem
                        value="MANUAL"
                        className="data-pressed:bg-brand-soft data-pressed:text-brand-ink"
                      >
                        <PenLineIcon />
                        Saisie libre
                      </ToggleGroupItem>
                    </ToggleGroup>
                  </div>
                  {s.mode === "AI" ? (
                    <>
                      <div className="grid gap-1.5">
                        <Label htmlFor={`notes-${s.id}`}>Vos notes pour l&apos;IA</Label>
                        <p className="text-xs text-muted-foreground">
                          Données, résultats, décisions, points à mettre en avant. L&apos;IA n&apos;invente pas ce qui
                          manque.
                        </p>
                        <Textarea
                          id={`notes-${s.id}`}
                          value={s.notes}
                          onChange={(e) => onEdit(s.id, { notes: e.target.value })}
                          rows={4}
                          className="bg-background"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="brand"
                          onClick={() => onGenerate(s.id)}
                          disabled={busy}
                          className="h-9 px-3.5"
                        >
                          {isGenerating ? <Loader2Icon className="animate-spin" /> : <SparklesIcon />}
                          {isGenerating ? "Rédaction en cours…" : filled ? "Réécrire avec l'IA" : "Rédiger avec l'IA"}
                        </Button>
                        {filled && !isGenerating && <Badge className="bg-brand-soft text-brand-ink">Rédigée</Badge>}
                      </div>
                      {filled && !isGenerating && (
                        <Collapsible>
                          <CollapsibleTrigger className="group/trigger flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
                            <ChevronDownIcon className="size-4 transition-transform group-data-panel-open/trigger:rotate-180" />
                            Retoucher le texte rédigé
                          </CollapsibleTrigger>
                          <CollapsibleContent>
                            <Textarea
                              value={s.content}
                              onChange={(e) => onEdit(s.id, { content: e.target.value })}
                              rows={10}
                              aria-label={`Texte de la section ${s.title}`}
                              className="mt-2 bg-background font-mono text-xs"
                            />
                          </CollapsibleContent>
                        </Collapsible>
                      )}
                    </>
                  ) : (
                    <div className="grid gap-1.5">
                      <Label htmlFor={`content-${s.id}`}>Texte de la section</Label>
                      <p className="text-xs text-muted-foreground">
                        Markdown accepté (### sous-titre, listes, tableaux).
                      </p>
                      <Textarea
                        id={`content-${s.id}`}
                        value={s.content}
                        onChange={(e) => onEdit(s.id, { content: e.target.value })}
                        rows={8}
                        className="bg-background"
                      />
                    </div>
                  )}

                  {errors[s.id] && (
                    <Alert variant="destructive">
                      <CircleAlertIcon />
                      <AlertDescription>{errors[s.id]}</AlertDescription>
                    </Alert>
                  )}
                </div>
              </CollapsibleContent>
            </Card>
          </Collapsible>
        );
      })}
    </div>
  );
}
