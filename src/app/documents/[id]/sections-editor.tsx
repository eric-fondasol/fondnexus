"use client";

import {
  ChevronDownIcon,
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  CircleAlertIcon,
  EyeIcon,
  EyeOffIcon,
  LayoutListIcon,
  Loader2Icon,
  MessagesSquareIcon,
  PenLineIcon,
  SparklesIcon,
  WandSparklesIcon,
} from "lucide-react";
import { useState } from "react";
import type { Mission } from "@/lib/missions";
import { groupSections } from "@/lib/report-structure";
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
import { outlineAnchor } from "./outline-panel";
import { SectionChat } from "./section-chat";

const MODE_LABEL: Record<SectionState["mode"], string> = {
  AI: "Avec l'IA",
  CHAT: "Discussion avec l'IA",
  MANUAL: "Saisie libre",
};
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
  chatting,
  chatErrors,
  onSendChat,
  onClearChat,
  onEdit,
  onGenerate,
  onGenerateEmpty,
  onInitStructure,
  structureBusy,
}: {
  sections: SectionState[];
  mission: Mission;
  generating: string | null;
  errors: Record<string, string>;
  /** Section dont la discussion attend une réponse de l'IA. */
  chatting: string | null;
  chatErrors: Record<string, string>;
  onSendChat: (id: string, message: string) => Promise<boolean>;
  onClearChat: (id: string) => void;
  onEdit: (id: string, patch: Partial<Pick<SectionState, "mode" | "notes" | "content" | "visible">>) => void;
  onGenerate: (id: string) => void;
  onGenerateEmpty: () => void;
  /** Crée les sections de la mission, ou ajoute celles qui manquent (ancienne structure). */
  onInitStructure: () => void;
  structureBusy: boolean;
}) {
  // L'IA ne traite qu'une demande à la fois : rédaction ou réponse dans une discussion.
  const busy = generating !== null || chatting !== null;
  // Les sections masquées sortent du rapport : elles ne comptent ni dans l'avancement, ni dans la rédaction groupée.
  const shown = sections.filter((s) => s.visible);
  const hiddenCount = sections.length - shown.length;
  const emptyAiCount = shown.filter((s) => s.mode !== "MANUAL" && !s.content.trim()).length;
  const filledCount = shown.filter((s) => s.content.trim()).length;
  /** Sections regroupées par chapitre, avec leur numéro dans le rapport (null si masquée). */
  const groups = groupSections(sections, mission);
  /** Rapport créé avec une ancienne structure : des sections du modèle actuel manquent. */
  const missingCount =
    sections.length > 0 ? mission.sections.filter((t) => !sections.some((s) => s.key === t.key)).length : 0;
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
            Étape 3 · {filledCount}/{shown.length} rédigée(s)
            {hiddenCount > 0 && ` · ${hiddenCount} masquée(s)`}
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
            <EmptyDescription>La structure dépend du type de document ({mission.label}).</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button type="button" variant="brand" onClick={onInitStructure} disabled={structureBusy}>
              Créer la structure {mission.label}
            </Button>
          </EmptyContent>
        </Empty>
      )}

      {missingCount > 0 && (
        <Alert className="rounded-2xl border-brand/40 bg-brand-soft">
          <LayoutListIcon />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3 text-ink">
            <span>
              Ce rapport suit une ancienne structure {mission.label} : {missingCount} section(s) de la trame actuelle
              manquent. Les ajouter ne supprime rien ; les sections actuelles restent, avec leur contenu.
            </span>
            <Button type="button" variant="brand" size="sm" onClick={onInitStructure} disabled={structureBusy || busy}>
              {structureBusy && <Loader2Icon className="animate-spin" />}
              Mettre à jour la structure
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {groups.map((group, g) => (
        <section
          key={`${group.chapter?.key ?? "rapport"}-${g}`}
          aria-label={group.chapter?.title}
          className={cn("space-y-4", group.chapter && g > 0 && "pt-4")}
        >
          {group.chapter && (
            <ChapterHeader
              letter={group.letter}
              title={group.chapter.title}
              visible={group.letter !== null}
              disabled={busy}
              onToggle={() => {
                const show = group.letter === null;
                for (const { section } of group.sections) {
                  if (section.visible !== show) onEdit(section.id, { visible: show });
                }
              }}
            />
          )}
          {group.sections.map(({ section: s, number }) => {
            const isGenerating = generating === s.id;
            const filled = !!s.content.trim();
            return (
              <Collapsible
                key={s.id}
                id={outlineAnchor(s.id)}
                className="scroll-mt-5"
                open={opened.has(s.id)}
                onOpenChange={(open) => setOpen(s.id, open)}
              >
                <Card
                  className={cn(
                    "relative gap-0 rounded-2xl py-0",
                    isGenerating && "ring-2 ring-brand",
                    !s.visible && "border-dashed bg-card/60 shadow-none",
                  )}
                >
                  {/* Afficher ou masquer la section dans le rapport (hors du déclencheur : pas de bouton dans un bouton) */}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => onEdit(s.id, { visible: !s.visible })}
                    aria-pressed={!s.visible}
                    aria-label={
                      s.visible ? `Masquer « ${s.title} » du rapport` : `Afficher « ${s.title} » dans le rapport`
                    }
                    title={s.visible ? "Masquer cette section du rapport" : "Afficher cette section dans le rapport"}
                    className={cn(
                      "absolute top-4 right-13 z-10 text-muted-foreground",
                      !s.visible && "bg-secondary text-foreground",
                    )}
                  >
                    {s.visible ? <EyeIcon /> : <EyeOffIcon />}
                  </Button>
                  <CollapsibleTrigger
                    data-outline-trigger
                    className="group/trigger flex w-full items-start gap-3 rounded-2xl px-5 py-4 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <span
                      className={cn(
                        "grid h-7 min-w-7 shrink-0 place-items-center rounded-full bg-secondary px-1.5 font-mono text-xs font-bold tabular",
                        filled && s.visible && "bg-brand-fill text-ink",
                      )}
                    >
                      {number ?? <EyeOffIcon className="size-3.5 text-muted-foreground" aria-label="Masquée" />}
                    </span>
                    <span className="min-w-0 flex-1 pt-1 pr-10">
                      <span
                        className={cn(
                          "block font-heading font-bold leading-tight",
                          !s.visible && "text-muted-foreground",
                        )}
                      >
                        {s.title}
                      </span>
                      {/* Replié : un résumé de l'état ; ouvert : la consigne de la section */}
                      <span className="mt-1 block text-xs text-muted-foreground group-data-panel-open/trigger:hidden">
                        {!s.visible && "Masquée du rapport · "}
                        {isGenerating
                          ? "Rédaction en cours…"
                          : errors[s.id]
                            ? "Erreur de rédaction"
                            : filled
                              ? "Rédigée"
                              : "À rédiger"}
                        {" · "}
                        {MODE_LABEL[s.mode]}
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
                          disabled={isGenerating || chatting === s.id}
                          aria-label="Mode de rédaction"
                          className="bg-background"
                        >
                          <ToggleGroupItem
                            value="AI"
                            className="data-pressed:bg-brand-soft data-pressed:text-brand-ink"
                          >
                            <SparklesIcon />
                            Avec l&apos;IA
                          </ToggleGroupItem>
                          <ToggleGroupItem
                            value="CHAT"
                            className="data-pressed:bg-brand-soft data-pressed:text-brand-ink"
                          >
                            <MessagesSquareIcon />
                            Discuter avec l&apos;IA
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
                      {s.mode === "CHAT" ? (
                        <>
                          <SectionChat
                            sectionTitle={s.title}
                            messages={s.chat}
                            waiting={chatting === s.id}
                            busy={busy}
                            error={chatErrors[s.id]}
                            filled={filled}
                            generating={isGenerating}
                            onSend={(message) => onSendChat(s.id, message)}
                            onClear={() => onClearChat(s.id)}
                            onGenerate={() => onGenerate(s.id)}
                          />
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
                      ) : s.mode === "AI" ? (
                        <>
                          <div className="grid gap-1.5">
                            <Label htmlFor={`notes-${s.id}`}>Vos notes pour l&apos;IA</Label>
                            <p className="text-xs text-muted-foreground">
                              Données, résultats, décisions, points à mettre en avant. L&apos;IA n&apos;invente pas ce
                              qui manque.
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
                              {isGenerating
                                ? "Rédaction en cours…"
                                : filled
                                  ? "Réécrire avec l'IA"
                                  : "Rédiger avec l'IA"}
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
        </section>
      ))}
    </div>
  );
}

/** En-tête de chapitre (rapport en chapitres) : lettre, titre, et afficher / masquer tout le chapitre. */
function ChapterHeader({
  letter,
  title,
  visible,
  disabled,
  onToggle,
}: {
  letter: string | null;
  title: string;
  visible: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center gap-3 border-b-2 border-brand/70 px-1 pb-2">
      <span
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-lg font-heading text-sm font-extrabold",
          visible ? "bg-ink text-white" : "bg-secondary text-muted-foreground",
        )}
      >
        {letter ?? <EyeOffIcon className="size-4" aria-label="Chapitre masqué" />}
      </span>
      <h4
        className={cn(
          "min-w-0 flex-1 font-heading text-base font-extrabold tracking-tight",
          !visible && "text-muted-foreground",
        )}
      >
        {title}
        {!visible && <span className="ml-2 text-xs font-medium">· masqué du rapport</span>}
      </h4>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onToggle}
        disabled={disabled}
        aria-label={
          visible ? `Masquer le chapitre « ${title} » du rapport` : `Afficher le chapitre « ${title} » dans le rapport`
        }
        className="text-muted-foreground"
      >
        {visible ? <EyeOffIcon /> : <EyeIcon />}
        {visible ? "Masquer le chapitre" : "Afficher le chapitre"}
      </Button>
    </div>
  );
}
