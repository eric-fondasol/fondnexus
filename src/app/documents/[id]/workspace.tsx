"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckIcon,
  CircleAlertIcon,
  CircleDashedIcon,
  EyeIcon,
  ListTreeIcon,
  Loader2Icon,
  PanelLeftOpenIcon,
  PanelRightOpenIcon,
  PenLineIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { getMission } from "@/lib/missions";
import type { NormRef } from "@/lib/norms";
import { buildReportHeaderMarkdown } from "@/lib/report";
import { clearSectionChat, reorderSections, syncStructure, updateDocument, updateSection } from "../actions";
import { useAutosave, type SaveStatus } from "./use-autosave";
import { toSectionState, type SectionState } from "./section-state";
import { usePanelPref, usePanelWidth } from "./use-panel-pref";
import { OutlinePanel, outlineAnchor } from "./outline-panel";
import { ProjectFields } from "./project-fields";
import { NormsEditor } from "./norms-editor";
import { SectionsEditor } from "./sections-editor";
import { PreviewPanel } from "./preview-panel";

export type { SectionState };

export type WorkspaceInitial = {
  title: string;
  brief: string;
  missionKey: string;
  norms: NormRef[];
  sections: SectionState[];
};

const ERROR_MARKER = "\n\u0000ERREUR:";

/**
 * Espace de rédaction en trois volets :
 * sommaire (gauche) · projet, normes et sections (centre) · aperçu du rapport (droite).
 * Le type de document (mission) est choisi à la création du rapport.
 * L'état est tenu ici ; chaque modification est enregistrée automatiquement.
 */
export function Workspace({ documentId, initial }: { documentId: string; initial: WorkspaceInitial }) {
  const [title, setTitle] = useState(initial.title);
  const [brief, setBrief] = useState(initial.brief);
  const [norms, setNorms] = useState(initial.norms);
  const [sections, setSections] = useState(initial.sections);
  const [generating, setGenerating] = useState<string | null>(null);
  const [sectionErrors, setSectionErrors] = useState<Record<string, string>>({});
  /** Section dont la discussion attend une réponse de l'IA. */
  const [chatting, setChatting] = useState<string | null>(null);
  const [chatErrors, setChatErrors] = useState<Record<string, string>>({});
  const [structureBusy, setStructureBusy] = useState(false);
  const autosave = useAutosave();

  const mission = getMission(initial.missionKey);
  const headerMarkdown = useMemo(() => buildReportHeaderMarkdown({ title, norms }, mission), [title, norms, mission]);

  // --- Champs du rapport -------------------------------------------------
  const editTitle = (value: string) => {
    setTitle(value);
    autosave.schedule("title", () => updateDocument(documentId, { title: value }));
  };
  const editBrief = (value: string) => {
    setBrief(value);
    autosave.schedule("brief", () => updateDocument(documentId, { brief: value }));
  };
  const editNorms = (value: NormRef[]) => {
    setNorms(value);
    autosave.schedule("norms", () => updateDocument(documentId, { norms: value }));
  };

  // --- Sections ----------------------------------------------------------
  const patchSectionLocal = useCallback((id: string, patch: Partial<SectionState>) => {
    setSections((list) => list.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }, []);

  const editSection = (id: string, patch: Partial<Pick<SectionState, "mode" | "notes" | "content" | "visible">>) => {
    patchSectionLocal(id, patch);
    for (const [field, value] of Object.entries(patch)) {
      autosave.schedule(`section:${id}:${field}`, () => updateSection(documentId, id, { [field]: value }));
    }
  };

  /**
   * Nouvel ordre des sections affichées (glisser-déposer dans l'aperçu), enregistré comme le reste.
   * Les sections masquées, absentes de l'aperçu, gardent leur place dans la liste complète.
   */
  const reorderVisible = (visibleIds: string[]) => {
    const next = [...visibleIds];
    const orderedIds = sections.map((s) => (s.visible ? next.shift()! : s.id));
    const byId = new Map(sections.map((s) => [s.id, s]));
    setSections(orderedIds.map((id) => byId.get(id)!));
    autosave.schedule("order", () => reorderSections(documentId, orderedIds));
  };

  const visibleSections = useMemo(() => sections.filter((s) => s.visible), [sections]);

  /**
   * Envoie un message dans la discussion d'une section ; la réponse de l'IA s'affiche au fil de l'eau.
   * En cas d'échec, la discussion revient à son état précédent et le message est rendu à l'ingénieur.
   */
  const sendChat = async (id: string, message: string): Promise<boolean> => {
    const before = sections.find((s) => s.id === id)?.chat ?? [];
    const question = { role: "user" as const, content: message };
    const withAnswer = (content: string) => [...before, question, { role: "assistant" as const, content }];

    await autosave.flush();
    setChatting(id);
    setChatErrors((errors) => {
      const next = { ...errors };
      delete next[id];
      return next;
    });
    patchSectionLocal(id, { chat: withAnswer("") });

    const fail = (reason: string) => {
      patchSectionLocal(id, { chat: before });
      setChatErrors((e) => ({ ...e, [id]: reason }));
      return false;
    };

    try {
      const res = await fetch(`/api/documents/${documentId}/sections/${id}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      if (!res.ok || !res.body) return fail((await res.text().catch(() => "")) || `Envoi impossible (${res.status}).`);
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let text = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        text += value;
        const markerAt = text.indexOf(ERROR_MARKER);
        if (markerAt >= 0) return fail(text.slice(markerAt + ERROR_MARKER.length));
        patchSectionLocal(id, { chat: withAnswer(text) });
      }
      patchSectionLocal(id, { chat: withAnswer(text.trim()) });
      return true;
    } catch (error) {
      return fail(error instanceof Error ? error.message : "L'envoi a échoué.");
    } finally {
      setChatting(null);
    }
  };

  const clearChat = async (id: string) => {
    if (!confirm("Effacer toute la discussion de cette section ? Le texte rédigé et vos notes sont conservés.")) return;
    await clearSectionChat(documentId, id);
    patchSectionLocal(id, { chat: [] });
  };

  /** Rédige une section avec l'IA ; le texte arrive au fil de l'eau dans l'aperçu. */
  const generateSection = async (id: string): Promise<boolean> => {
    await autosave.flush();
    setGenerating(id);
    setSectionErrors((errors) => {
      const next = { ...errors };
      delete next[id];
      return next;
    });
    patchSectionLocal(id, { content: "" });

    try {
      const res = await fetch(`/api/documents/${documentId}/sections/${id}/generate`, { method: "POST" });
      if (!res.ok || !res.body) throw new Error(`La rédaction n'a pas pu démarrer (${res.status}).`);
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let text = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        text += value;
        const markerAt = text.indexOf(ERROR_MARKER);
        if (markerAt >= 0) {
          patchSectionLocal(id, { content: text.slice(0, markerAt) });
          setSectionErrors((e) => ({ ...e, [id]: text.slice(markerAt + ERROR_MARKER.length) }));
          return false;
        }
        patchSectionLocal(id, { content: text });
      }
      patchSectionLocal(id, { content: text.trim() });
      return true;
    } catch (error) {
      setSectionErrors((e) => ({ ...e, [id]: error instanceof Error ? error.message : "La rédaction a échoué." }));
      return false;
    } finally {
      setGenerating(null);
    }
  };

  /** Rédige l'une après l'autre les sections en mode IA encore vides. */
  const generateEmptySections = async () => {
    const targets = sections.filter((s) => s.visible && s.mode !== "MANUAL" && !s.content.trim()).map((s) => s.id);
    for (const id of targets) {
      const ok = await generateSection(id);
      if (!ok) break;
    }
  };

  /**
   * Crée les sections du type de document (rapport sans structure), ou ajoute celles qui manquent
   * à un rapport créé avec une ancienne structure (rien n'est supprimé).
   */
  const initStructure = async () => {
    if (structureBusy) return;
    setStructureBusy(true);
    try {
      await autosave.flush();
      const updated = await syncStructure(documentId);
      setSections(updated.map(toSectionState));
    } finally {
      setStructureBusy(false);
    }
  };

  // --- Volets repliables (tablette et grand écran) ------------------------
  // Le volet central reste toujours ouvert. Par défaut : sommaire ouvert ;
  // aperçu ouvert sur grand écran, replié sur tablette (manque de place).
  const [outlinePref, setOutlinePref] = usePanelPref("outline");
  const [previewPref, setPreviewPref] = usePanelPref("preview");
  const outlineShown = outlinePref !== "closed";

  // Largeur de l'aperçu, réglable par la poignée sur son bord gauche (par défaut : moitié de l'espace).
  const gridRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLElement>(null);
  const [previewWidth, setPreviewWidth] = usePanelWidth("preview");
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const width = dragWidth ?? previewWidth;

  const RAIL = "3rem";
  const previewTrack = (left: string) =>
    width === null
      ? "minmax(0,1fr)"
      : // Le volet central garde au moins 26rem, même si la fenêtre a rétréci depuis le réglage.
        `minmax(${PREVIEW_MIN_WIDTH}px, min(${width}px, calc(100% - ${left} - ${CENTER_MIN_REM}rem)))`;
  const leftLg = outlineShown ? "16rem" : RAIL;
  const leftXl = outlineShown ? "17rem" : RAIL;
  const columns = {
    "--cols-lg": `${leftLg} minmax(0,1fr) ${previewPref === "open" ? previewTrack(leftLg) : RAIL}`,
    "--cols-xl": `${leftXl} minmax(0,1fr) ${previewPref === "closed" ? RAIL : previewTrack(leftXl)}`,
  } as React.CSSProperties;

  /** Bornes de la largeur de l'aperçu, d'après la place disponible. */
  const clampPreview = (value: number) => {
    const grid = gridRef.current;
    if (!grid) return value;
    const left = (grid.firstElementChild as HTMLElement | null)?.getBoundingClientRect().width ?? 0;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const max = grid.getBoundingClientRect().width - left - CENTER_MIN_REM * rem;
    return Math.max(PREVIEW_MIN_WIDTH, Math.min(value, max));
  };

  const startResize = (event: React.PointerEvent<HTMLDivElement>) => {
    const grid = gridRef.current;
    if (!grid || event.button !== 0) return;
    event.preventDefault();
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    const right = grid.getBoundingClientRect().right;
    const widthAt = (e: PointerEvent) => clampPreview(right - e.clientX);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    const move = (e: PointerEvent) => setDragWidth(widthAt(e));
    const end = (e: PointerEvent) => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", end);
      handle.removeEventListener("pointercancel", end);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      if (e.type === "pointerup") setPreviewWidth(widthAt(e));
      setDragWidth(null);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
  };

  /** Clavier : flèche gauche élargit l'aperçu, flèche droite le rétrécit, Origine revient à la largeur par défaut. */
  const resizeWithKeyboard = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 96 : 32;
    const current = previewRef.current?.getBoundingClientRect().width ?? PREVIEW_MIN_WIDTH;
    if (event.key === "ArrowLeft") setPreviewWidth(clampPreview(current + step));
    else if (event.key === "ArrowRight") setPreviewWidth(clampPreview(current - step));
    else if (event.key === "Home") setPreviewWidth(null);
    else return;
    event.preventDefault();
  };
  // Aperçu « par défaut » : la largeur décide, donc on s'en remet au CSS (pas d'écart au premier rendu).
  const previewPanelClass =
    previewPref === "open" ? "lg:block" : previewPref === "closed" ? "lg:hidden" : "lg:hidden xl:block";
  const previewRailClass =
    previewPref === "open" ? "lg:hidden" : previewPref === "closed" ? "lg:flex" : "lg:flex xl:hidden";

  // --- Petits écrans ----------------------------------------------------
  /** Sous 1280 px, un seul volet à la fois : la rédaction ou l'aperçu. */
  const [view, setView] = useState<"edit" | "preview">("edit");
  /** Sous 1024 px, le sommaire s'ouvre dans un tiroir. */
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [pendingJump, setPendingJump] = useState<string | null>(null);
  /** Cible choisie dans le tiroir : le défilement attend la fin de sa fermeture (page inerte tant qu'il est ouvert). */
  const drawerJump = useRef<string | null>(null);

  // --- Sommaire ----------------------------------------------------------
  const contentRef = useRef<HTMLElement>(null);
  const [activeTarget, setActiveTarget] = useState<string | null>("projet");
  const targets = useMemo(() => ["projet", "normes", ...sections.map((s) => s.id)], [sections]);
  /** Cible d'un clic dans le sommaire : elle reste en évidence jusqu'à la fin du défilement qu'il déclenche. */
  const jumpLock = useRef<{ target: string; timer: number } | null>(null);

  // Bloc visible : le dernier dont le haut a dépassé le haut du volet central.
  useEffect(() => {
    const root = contentRef.current;
    if (!root) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      if (jumpLock.current) return;
      const top = root.getBoundingClientRect().top + 96;
      let current = targets[0];
      for (const target of targets) {
        const el = document.getElementById(outlineAnchor(target));
        if (el && el.getBoundingClientRect().top <= top) current = target;
      }
      // Tout en bas : le dernier bloc, même s'il n'atteint pas le haut.
      if (root.scrollTop + root.clientHeight >= root.scrollHeight - 4) current = targets.at(-1)!;
      setActiveTarget(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    // Fin d'un défilement déclenché par le sommaire : le suivi reprend.
    const onScrollEnd = () => {
      if (!jumpLock.current) return;
      clearTimeout(jumpLock.current.timer);
      jumpLock.current = null;
    };
    root.addEventListener("scroll", onScroll, { passive: true });
    root.addEventListener("scrollend", onScrollEnd);
    return () => {
      root.removeEventListener("scroll", onScroll);
      root.removeEventListener("scrollend", onScrollEnd);
      cancelAnimationFrame(frame);
    };
  }, [targets]);

  // Clic dans le sommaire depuis l'aperçu : le volet de rédaction doit être affiché avant de défiler.
  useEffect(() => {
    if (!pendingJump || view !== "edit") return;
    const frame = requestAnimationFrame(() => jumpTo(pendingJump));
    setPendingJump(null);
    return () => cancelAnimationFrame(frame);
  }, [pendingJump, view]);

  const jumpFromOutline = (target: string) => {
    if (outlineOpen) {
      drawerJump.current = target;
      setView("edit");
      setOutlineOpen(false);
      return;
    }
    if (view === "edit") {
      jumpTo(target);
    } else {
      setView("edit");
      setPendingJump(target);
    }
  };

  /**
   * Amène le bloc en haut du volet central et l'ouvre s'il est replié.
   * Seul le volet central défile (scrollIntoView ferait aussi défiler la page).
   */
  const jumpTo = (target: string) => {
    const root = contentRef.current;
    const el = document.getElementById(outlineAnchor(target));
    if (!root || !el) return;
    const trigger = el.querySelector<HTMLElement>("[data-outline-trigger]");
    const opening = trigger?.getAttribute("aria-expanded") === "false";
    if (opening) trigger!.click();
    trigger?.focus({ preventScroll: true });

    setActiveTarget(target);
    if (jumpLock.current) clearTimeout(jumpLock.current.timer);
    // Filet de sécurité si aucun défilement n'a lieu (bloc déjà en place) : pas d'événement scrollend.
    const timer = window.setTimeout(() => (jumpLock.current = null), 1500);
    jumpLock.current = { target, timer };

    const scroll = () => {
      const top = root.scrollTop + el.getBoundingClientRect().top - root.getBoundingClientRect().top - 20;
      root.scrollTo({ top, behavior: "smooth" });
    };
    // Un bloc qu'on ouvre s'agrandit en 200 ms : avant, le volet n'est pas assez haut pour l'amener en haut.
    if (opening) window.setTimeout(scroll, 220);
    else scroll();
  };

  return (
    <div
      ref={gridRef}
      style={columns}
      className={cn(
        // Mobile : barre (sommaire, onglets) puis un seul volet.
        "grid h-[calc(100dvh-4rem)] grid-cols-1 grid-rows-[auto_minmax(0,1fr)]",
        // Tablette et grand écran : trois colonnes, sommaire et aperçu repliables.
        "lg:grid-cols-[var(--cols-lg)] lg:grid-rows-[minmax(0,1fr)] xl:grid-cols-[var(--cols-xl)]",
      )}
    >
      <aside className="hidden min-h-0 border-r border-border bg-card lg:block">
        {outlineShown ? (
          <div className="h-full overflow-y-auto">
            <OutlinePanel
              mission={mission}
              title={title}
              normsCount={norms.length}
              sections={sections}
              generating={generating}
              errors={sectionErrors}
              active={activeTarget}
              onJump={jumpFromOutline}
              onCollapse={() => setOutlinePref("closed")}
            />
          </div>
        ) : (
          <PanelRail
            label="Sommaire"
            actionLabel="Déplier le sommaire"
            icon={PanelLeftOpenIcon}
            onOpen={() => setOutlinePref("open")}
            className="flex border-r-2"
          />
        )}
      </aside>

      {/* Barre des petits écrans : sommaire (tiroir) et choix du volet */}
      <div className="flex items-center gap-2 border-b border-border bg-card px-3 py-2 lg:hidden">
        <Button type="button" variant="outline" size="sm" onClick={() => setOutlineOpen(true)} aria-haspopup="dialog">
          <ListTreeIcon />
          Sommaire
        </Button>
        <div role="tablist" aria-label="Volet affiché" className="ml-auto flex rounded-lg bg-secondary p-0.5">
          {(
            [
              { value: "edit", label: "Rédaction", icon: PenLineIcon },
              { value: "preview", label: "Aperçu", icon: EyeIcon },
            ] as const
          ).map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={view === value}
              onClick={() => setView(value)}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1 text-sm font-medium text-muted-foreground transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                view === value && "bg-card text-foreground shadow-xs",
              )}
            >
              <Icon className="size-4" />
              {label}
            </button>
          ))}
        </div>
      </div>

      <Dialog
        open={outlineOpen}
        onOpenChange={setOutlineOpen}
        onOpenChangeComplete={(open) => {
          const target = drawerJump.current;
          drawerJump.current = null;
          if (!open && target) jumpTo(target);
        }}
      >
        <DialogContent
          className="top-0 left-0 h-dvh w-[min(20rem,88vw)] max-w-none translate-x-0 translate-y-0 overflow-y-auto rounded-none p-0 sm:max-w-none data-open:slide-in-from-left data-closed:slide-out-to-left"
          aria-label="Sommaire du rapport"
        >
          <OutlinePanel
            mission={mission}
            title={title}
            normsCount={norms.length}
            sections={sections}
            generating={generating}
            errors={sectionErrors}
            active={activeTarget}
            onJump={jumpFromOutline}
          />
        </DialogContent>
      </Dialog>

      <section
        ref={contentRef}
        className={cn("overflow-y-auto px-3 py-4 sm:px-5 sm:py-5 lg:px-6 lg:py-6", view === "preview" && "hidden lg:block")}
      >
        <div className="mb-5 flex items-end justify-between gap-3 px-1">
          <div>
            <div className="eyebrow">Mission {mission.label}</div>
            <h2 className="mt-1 font-heading text-xl font-extrabold tracking-tight">Contenu du rapport</h2>
          </div>
          <SaveIndicator status={autosave.status} />
        </div>
        <div className="space-y-5">
          <div id={outlineAnchor("projet")} className="scroll-mt-5">
            <ProjectFields title={title} brief={brief} onTitle={editTitle} onBrief={editBrief} />
          </div>
          <div id={outlineAnchor("normes")} className="scroll-mt-5">
            <NormsEditor
              documentId={documentId}
              norms={norms}
              onChange={editNorms}
              onSuggested={setNorms}
              beforeSuggest={autosave.flush}
            />
          </div>
          <SectionsEditor
            sections={sections}
            mission={mission}
            generating={generating}
            errors={sectionErrors}
            chatting={chatting}
            chatErrors={chatErrors}
            onSendChat={sendChat}
            onClearChat={clearChat}
            onEdit={editSection}
            onGenerate={generateSection}
            onGenerateEmpty={generateEmptySections}
            onInitStructure={initStructure}
            structureBusy={structureBusy}
          />
        </div>
      </section>

      <aside
        ref={previewRef}
        className={cn("relative min-h-0 border-border bg-secondary lg:block lg:border-l", view === "edit" && "hidden")}
      >
        {/* Poignée de redimensionnement, sur le bord gauche (grands écrans, aperçu ouvert) */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Largeur de l'aperçu (double-clic : largeur par défaut)"
          aria-valuenow={width ?? undefined}
          tabIndex={0}
          title="Glisser pour régler la largeur de l'aperçu · double-clic : largeur par défaut"
          onPointerDown={startResize}
          onDoubleClick={() => setPreviewWidth(null)}
          onKeyDown={resizeWithKeyboard}
          className={cn(
            "group/resize absolute inset-y-0 -left-1.5 z-20 hidden w-3 cursor-col-resize touch-none outline-none",
            previewPanelClass,
          )}
        >
          <span
            aria-hidden
            className={cn(
              "absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-brand opacity-0 transition-opacity group-hover/resize:opacity-100 group-focus-visible/resize:opacity-100",
              dragWidth !== null && "opacity-100",
            )}
          />
        </div>
        <div className={cn("h-full overflow-y-auto", previewPanelClass)}>
          <PreviewPanel
            documentId={documentId}
            title={title}
            headerMarkdown={headerMarkdown}
            sections={visibleSections}
            mission={mission}
            onReorder={reorderVisible}
            onCollapse={() => setPreviewPref("closed")}
          />
        </div>
        <PanelRail
          label="Aperçu"
          actionLabel="Déplier l'aperçu"
          icon={PanelRightOpenIcon}
          onOpen={() => setPreviewPref("open")}
          className={cn("hidden border-l-2", previewRailClass)}
        />
      </aside>
    </div>
  );
}

/** Largeur minimale de l'aperçu (px) et du volet central (rem) quand on règle l'aperçu. */
const PREVIEW_MIN_WIDTH = 320;
const CENTER_MIN_REM = 26;

/** Volet replié : une fine colonne, cliquable en entier, pour le rouvrir. */
function PanelRail({
  label,
  actionLabel,
  icon: Icon,
  onOpen,
  className,
}: {
  label: string;
  actionLabel: string;
  icon: typeof CheckIcon;
  onOpen: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={actionLabel}
      title={actionLabel}
      className={cn(
        // Aux couleurs Fondasol : orange clair, liseré orange côté volet central, orange Groupe au survol.
        "group/rail h-full w-full flex-col items-center gap-3 border-brand bg-brand-soft py-4 text-brand-ink transition-colors outline-none hover:bg-brand-fill hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
        className,
      )}
    >
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand text-white shadow-[0_6px_14px_-6px_rgba(235,93,19,.9)] transition-colors group-hover/rail:bg-ink">
        <Icon className="size-4" />
      </span>
      <span className="font-mono text-[11px] font-bold tracking-[0.14em] uppercase [writing-mode:vertical-rl]">
        {label}
      </span>
    </button>
  );
}

const SAVE_STATUS: Record<SaveStatus, { label: string; icon: typeof CheckIcon; className: string }> = {
  saved: { label: "Enregistré", icon: CheckIcon, className: "text-muted-foreground" },
  pending: { label: "Modifications en attente…", icon: CircleDashedIcon, className: "text-muted-foreground" },
  saving: { label: "Enregistrement…", icon: Loader2Icon, className: "text-muted-foreground [&>svg]:animate-spin" },
  error: { label: "Erreur d'enregistrement", icon: CircleAlertIcon, className: "text-destructive" },
};

function SaveIndicator({ status }: { status: SaveStatus }) {
  const { label, icon: Icon, className } = SAVE_STATUS[status];
  return (
    <span role="status" className={cn("flex items-center gap-1.5 text-xs font-medium", className)}>
      <Icon className="size-3.5" />
      {label}
    </span>
  );
}
