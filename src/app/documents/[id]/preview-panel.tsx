"use client";

import { memo, useId } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  restrictToParentElement,
  restrictToVerticalAxis,
} from "@dnd-kit/modifiers";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  FileTextIcon,
  GripVerticalIcon,
  PanelRightCloseIcon,
  ZapIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { buildChapterMarkdown, buildSectionMarkdown } from "@/lib/report";
import type { Mission } from "@/lib/missions";
import { chapterKeyOf, groupSections } from "@/lib/report-structure";
import { cn } from "@/lib/utils";
import { usePanelPref } from "./use-panel-pref";
import { WordPreview } from "./word-preview";
import type { SectionState } from "./workspace";

const PROSE =
  "report-page prose prose-sm max-w-none prose-h1:text-2xl prose-h2:mt-8 prose-h2:text-lg prose-h3:text-[15px] prose-h4:text-[13.5px]";

/**
 * Volet droit : aperçu du rapport, reconstruit à chaque modification. Pour une mission qui a une trame
 * Word Fondasol, deux vues : le Word rempli (par défaut) ou l'aperçu rapide (Markdown).
 * Dans l'aperçu rapide,
 * les sections se réordonnent par glisser-déposer (poignée à gauche de chaque section, ou clavier :
 * Tab jusqu'à la poignée, Espace pour saisir, flèches pour déplacer, Espace pour poser).
 */
export function PreviewPanel({
  documentId,
  title,
  headerMarkdown,
  sections,
  mission,
  onReorder,
  onCollapse,
}: {
  documentId: string;
  title: string;
  headerMarkdown: string;
  /** Sections affichées dans le rapport, dans l'ordre. */
  sections: SectionState[];
  mission: Mission;
  onReorder: (orderedIds: string[]) => void;
  /** Replier le volet (grands écrans ; sur mobile, l'aperçu est un onglet). */
  onCollapse: () => void;
}) {
  const dndId = useId();
  // Vue retenue dans le navigateur : « open » = Word, « closed » = aperçu rapide ; Word par défaut.
  const [viewPref, setViewPref] = usePanelPref("preview-word");
  const word = !!mission.docxTemplate && viewPref !== "closed";
  const sensors = useSensors(
    // Un petit déplacement est nécessaire avant de saisir : un simple clic reste un clic.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const groups = groupSections(sections, mission);
  const inChapters = !!mission.chapters?.length;
  const numbers = new Map(
    groups.flatMap((g) =>
      g.sections.map((s) => [s.section.id, s.number ?? ""] as const),
    ),
  );

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    // Une section se déplace à l'intérieur de son chapitre, pas d'un chapitre à l'autre.
    if (
      chapterKeyOf(groups, String(active.id)) !==
      chapterKeyOf(groups, String(over.id))
    )
      return;
    const ids = sections.map((s) => s.id);
    onReorder(
      arrayMove(
        ids,
        ids.indexOf(String(active.id)),
        ids.indexOf(String(over.id)),
      ),
    );
  };

  return (
    <div className="p-3 sm:p-5 lg:p-6">
      <div className="mb-4">
        {/* Bouton de repli en haut à gauche : côté du volet central, vers lequel l'aperçu se replie */}
        <div className="flex items-start gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onCollapse}
            aria-label="Replier l'aperçu"
            title="Replier l'aperçu"
            className="-ml-1.5 hidden text-muted-foreground lg:inline-flex"
          >
            <PanelRightCloseIcon />
          </Button>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
              <div>
                <div className="eyebrow">En temps réel</div>
                <h2 className="mt-1 font-heading text-xl font-extrabold tracking-tight">
                  Aperçu du rapport
                </h2>
              </div>
              {mission.docxTemplate && (
                <ToggleGroup
                  variant="outline"
                  size="sm"
                  spacing={0}
                  value={[word ? "word" : "rapide"]}
                  onValueChange={(value: string[]) =>
                    value[0] &&
                    setViewPref(value[0] === "word" ? "open" : "closed")
                  }
                  aria-label="Vue de l'aperçu"
                  className="bg-background"
                >
                  <ToggleGroupItem
                    value="word"
                    className="data-pressed:bg-brand-soft data-pressed:text-brand-ink"
                  >
                    <FileTextIcon />
                    Word
                  </ToggleGroupItem>
                  <ToggleGroupItem
                    value="rapide"
                    className="data-pressed:bg-brand-soft data-pressed:text-brand-ink"
                  >
                    <ZapIcon />
                    Aperçu rapide
                  </ToggleGroupItem>
                </ToggleGroup>
              )}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {word ? (
                "La trame Fondasol remplie avec vos sections : c'est le fichier que vous téléchargez."
              ) : (
                <>
                  Glissez une section par sa poignée{" "}
                  <GripVerticalIcon className="inline size-3.5 align-[-2px]" />{" "}
                  pour changer son ordre.
                </>
              )}
            </p>
          </div>
        </div>
      </div>
      {word ? (
        <WordPreview
          documentId={documentId}
          title={title}
          sections={sections}
        />
      ) : (
        <article className="overflow-hidden rounded-md bg-white shadow-[0_1px_0_rgba(18,20,23,.04),0_18px_40px_-24px_rgba(18,20,23,.45)] ring-1 ring-foreground/5">
          {/* Bandeau de page aux couleurs Fondasol */}
          <div className="flex items-center justify-between gap-3 border-b-4 border-brand px-5 py-4 sm:px-10">
            <span className="font-heading text-sm font-extrabold tracking-[0.12em] uppercase">
              Fondasol
            </span>
            <span className="font-mono text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
              Mission {mission.label}
            </span>
          </div>
          <div className="px-5 py-6 sm:px-10 sm:py-10">
            <Markdown className={PROSE} markdown={headerMarkdown} />
            <DndContext
              id={dndId}
              sensors={sensors}
              collisionDetection={closestCenter}
              modifiers={[restrictToVerticalAxis, restrictToParentElement]}
              onDragEnd={onDragEnd}
              accessibility={{
                screenReaderInstructions: {
                  draggable:
                    "Espace pour saisir la section, flèches pour la déplacer, Espace pour la poser, Échap pour annuler.",
                },
                announcements: {
                  onDragStart: ({ active }) =>
                    `Section ${position(sections, active.id)} saisie.`,
                  onDragOver: ({ active, over }) =>
                    over
                      ? `Section ${position(sections, active.id)} au-dessus de la position ${position(sections, over.id)}.`
                      : "",
                  onDragEnd: ({ over }) =>
                    over
                      ? `Section posée en position ${position(sections, over.id)}.`
                      : "Section posée.",
                  onDragCancel: () => "Déplacement annulé.",
                },
              }}
            >
              <SortableContext
                items={sections.map((s) => s.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="mt-2">
                  {groups.map((group, g) => (
                    <div key={`${group.chapter?.key ?? "rapport"}-${g}`}>
                      {group.chapter && group.letter && (
                        <Markdown
                          className={cn(PROSE, "mt-10")}
                          markdown={buildChapterMarkdown(
                            group.letter,
                            group.chapter.title,
                          )}
                        />
                      )}
                      {group.sections.map(({ section }) => (
                        <SortableSection
                          key={section.id}
                          section={section}
                          number={numbers.get(section.id) ?? ""}
                          inChapter={inChapters}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          </div>
        </article>
      )}
    </div>
  );
}

function position(sections: SectionState[], id: string | number) {
  return sections.findIndex((s) => s.id === id) + 1;
}

function SortableSection({
  section,
  number,
  inChapter,
}: {
  section: SectionState;
  number: string;
  inChapter: boolean;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: section.id,
  });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        "group/section relative -mx-4 rounded-lg px-4 transition-[background-color,box-shadow]",
        // Rapport en chapitres : la section commence par un titre ### sans marge haute (premier enfant).
        inChapter && "pt-5",
        "hover:bg-muted/40",
        isDragging &&
          "z-10 bg-white shadow-[0_18px_40px_-18px_rgba(18,20,23,.5)] ring-2 ring-brand",
      )}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Déplacer la section ${number} : ${section.title}`}
        className={cn(
          "absolute -left-5 grid h-8 w-5 sm:-left-7 sm:w-6 cursor-grab touch-none place-items-center rounded-md text-muted-foreground opacity-60 transition-opacity outline-none",
          inChapter ? "top-4" : "top-[1.85rem]",
          "group-hover/section:opacity-100 hover:bg-brand-soft hover:text-brand-ink focus-visible:opacity-100 focus-visible:ring-3 focus-visible:ring-ring/50",
          isDragging &&
            "cursor-grabbing bg-brand-soft text-brand-ink opacity-100",
        )}
      >
        <GripVerticalIcon className="size-4" />
      </button>
      <Markdown
        className={PROSE}
        markdown={buildSectionMarkdown(section, number, inChapter)}
      />
    </div>
  );
}

/** Rendu Markdown mémoïsé : seules les sections modifiées sont recalculées. */
const Markdown = memo(function Markdown({
  markdown,
  className,
}: {
  markdown: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{markdown}</ReactMarkdown>
    </div>
  );
});
