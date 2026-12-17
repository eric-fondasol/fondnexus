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
import { restrictToParentElement, restrictToVerticalAxis } from "@dnd-kit/modifiers";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVerticalIcon } from "lucide-react";
import { buildSectionMarkdown } from "@/lib/report";
import { cn } from "@/lib/utils";
import type { SectionState } from "./workspace";

const PROSE = "report-page prose prose-sm max-w-none prose-h1:text-2xl prose-h2:mt-8 prose-h2:text-lg";

/**
 * Volet droit : aperçu du rapport, reconstruit à chaque modification.
 * Les sections se réordonnent par glisser-déposer (poignée à gauche de chaque section, ou clavier :
 * Tab jusqu'à la poignée, Espace pour saisir, flèches pour déplacer, Espace pour poser).
 */
export function PreviewPanel({
  headerMarkdown,
  sections,
  missionLabel,
  onReorder,
}: {
  headerMarkdown: string;
  sections: SectionState[];
  missionLabel: string;
  onReorder: (orderedIds: string[]) => void;
}) {
  const dndId = useId();
  const sensors = useSensors(
    // Un petit déplacement est nécessaire avant de saisir : un simple clic reste un clic.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const ids = sections.map((s) => s.id);
    onReorder(arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))));
  };

  return (
    <div className="p-5 lg:p-6">
      <div className="mb-4">
        <div className="eyebrow">En temps réel</div>
        <h2 className="mt-1 font-heading text-xl font-extrabold tracking-tight">Aperçu du rapport</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Glissez une section par sa poignée <GripVerticalIcon className="inline size-3.5 align-[-2px]" /> pour changer son
          ordre.
        </p>
      </div>
      <article className="overflow-hidden rounded-md bg-white shadow-[0_1px_0_rgba(18,20,23,.04),0_18px_40px_-24px_rgba(18,20,23,.45)] ring-1 ring-foreground/5">
        {/* Bandeau de page aux couleurs Fondasol */}
        <div className="flex items-center justify-between border-b-4 border-brand px-10 py-4">
          <span className="font-heading text-sm font-extrabold tracking-[0.12em] uppercase">Fondasol</span>
          <span className="font-mono text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
            Mission {missionLabel}
          </span>
        </div>
        <div className="px-10 pt-10 pb-10">
          <Markdown className={PROSE} markdown={headerMarkdown} />
          <DndContext
            id={dndId}
            sensors={sensors}
            collisionDetection={closestCenter}
            modifiers={[restrictToVerticalAxis, restrictToParentElement]}
            onDragEnd={onDragEnd}
            accessibility={{
              screenReaderInstructions: {
                draggable: "Espace pour saisir la section, flèches pour la déplacer, Espace pour la poser, Échap pour annuler.",
              },
              announcements: {
                onDragStart: ({ active }) => `Section ${position(sections, active.id)} saisie.`,
                onDragOver: ({ active, over }) =>
                  over ? `Section ${position(sections, active.id)} au-dessus de la position ${position(sections, over.id)}.` : "",
                onDragEnd: ({ over }) => (over ? `Section posée en position ${position(sections, over.id)}.` : "Section posée."),
                onDragCancel: () => "Déplacement annulé.",
              },
            }}
          >
            <SortableContext items={sections.map((s) => s.id)} strategy={verticalListSortingStrategy}>
              <div className="mt-2">
                {sections.map((s, i) => (
                  <SortableSection key={s.id} section={s} index={i} />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        </div>
      </article>
    </div>
  );
}

function position(sections: SectionState[], id: string | number) {
  return sections.findIndex((s) => s.id === id) + 1;
}

function SortableSection({ section, index }: { section: SectionState; index: number }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: section.id,
  });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        "group/section relative -mx-4 rounded-lg px-4 transition-[background-color,box-shadow]",
        "hover:bg-muted/40",
        isDragging && "z-10 bg-white shadow-[0_18px_40px_-18px_rgba(18,20,23,.5)] ring-2 ring-brand",
      )}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Déplacer la section ${index + 1} : ${section.title}`}
        className={cn(
          "absolute top-[1.85rem] -left-7 grid h-8 w-6 cursor-grab touch-none place-items-center rounded-md text-muted-foreground opacity-60 transition-opacity outline-none",
          "group-hover/section:opacity-100 hover:bg-brand-soft hover:text-brand-ink focus-visible:opacity-100 focus-visible:ring-3 focus-visible:ring-ring/50",
          isDragging && "cursor-grabbing bg-brand-soft text-brand-ink opacity-100",
        )}
      >
        <GripVerticalIcon className="size-4" />
      </button>
      <Markdown className={PROSE} markdown={buildSectionMarkdown(section, index)} />
    </div>
  );
}

/** Rendu Markdown mémoïsé : seules les sections modifiées sont recalculées. */
const Markdown = memo(function Markdown({ markdown, className }: { markdown: string; className?: string }) {
  return (
    <div className={className}>
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{markdown}</ReactMarkdown>
    </div>
  );
});
