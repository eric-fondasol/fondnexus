"use client";

import { useCallback, useMemo, useState } from "react";
import { CheckIcon, CircleAlertIcon, CircleDashedIcon, Loader2Icon } from "lucide-react";
import { cn } from "@/lib/utils";
import { getMission } from "@/lib/missions";
import type { NormRef } from "@/lib/norms";
import { buildReportHeaderMarkdown } from "@/lib/report";
import { changeMission, reorderSections, updateDocument, updateSection } from "../actions";
import { useAutosave, type SaveStatus } from "./use-autosave";
import { MissionPanel } from "./mission-panel";
import { ProjectFields } from "./project-fields";
import { NormsEditor } from "./norms-editor";
import { SectionsEditor } from "./sections-editor";
import { PreviewPanel } from "./preview-panel";

export type SectionState = {
  id: string;
  key: string;
  title: string;
  mode: "AI" | "MANUAL";
  notes: string;
  content: string;
};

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
 * mission (gauche) · normes et sections (centre) · aperçu du rapport (droite).
 * L'état est tenu ici ; chaque modification est enregistrée automatiquement.
 */
export function Workspace({ documentId, initial }: { documentId: string; initial: WorkspaceInitial }) {
  const [title, setTitle] = useState(initial.title);
  const [brief, setBrief] = useState(initial.brief);
  const [missionKey, setMissionKey] = useState(initial.missionKey);
  const [norms, setNorms] = useState(initial.norms);
  const [sections, setSections] = useState(initial.sections);
  const [generating, setGenerating] = useState<string | null>(null);
  const [sectionErrors, setSectionErrors] = useState<Record<string, string>>({});
  const [missionBusy, setMissionBusy] = useState(false);
  const autosave = useAutosave();

  const mission = getMission(missionKey);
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

  const editSection = (id: string, patch: Partial<Pick<SectionState, "mode" | "notes" | "content">>) => {
    patchSectionLocal(id, patch);
    for (const [field, value] of Object.entries(patch)) {
      autosave.schedule(`section:${id}:${field}`, () => updateSection(documentId, id, { [field]: value }));
    }
  };

  /** Nouvel ordre des sections (glisser-déposer dans l'aperçu), enregistré comme le reste. */
  const reorder = (orderedIds: string[]) => {
    setSections((list) => {
      const byId = new Map(list.map((s) => [s.id, s]));
      return orderedIds.map((id) => byId.get(id)!);
    });
    autosave.schedule("order", () => reorderSections(documentId, orderedIds));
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
    const targets = sections.filter((s) => s.mode === "AI" && !s.content.trim()).map((s) => s.id);
    for (const id of targets) {
      const ok = await generateSection(id);
      if (!ok) break;
    }
  };

  // --- Mission -----------------------------------------------------------
  const selectMission = async (key: string, force = false) => {
    if ((key === missionKey && !force) || missionBusy) return;
    const next = getMission(key);
    const nextKeys = new Set(next.sections.map((s) => s.key));
    const lost = sections.filter((s) => !nextKeys.has(s.key) && (s.content.trim() || s.notes.trim()));
    if (
      lost.length > 0 &&
      !confirm(
        `Passer en ${next.label} supprimera ces sections et leur contenu :\n\n${lost.map((s) => `• ${s.title}`).join("\n")}\n\nContinuer ?`,
      )
    ) {
      return;
    }
    setMissionBusy(true);
    try {
      await autosave.flush();
      const updated = await changeMission(documentId, key);
      setMissionKey(key);
      setSections(updated.map(({ id, key, title, mode, notes, content }) => ({ id, key, title, mode, notes, content })));
    } finally {
      setMissionBusy(false);
    }
  };

  return (
    <div className="grid h-[calc(100dvh-4rem)] grid-cols-[17rem_minmax(0,1fr)_minmax(0,1fr)]">
      <aside className="overflow-y-auto border-r border-border bg-card">
        <MissionPanel selected={missionKey} onSelect={selectMission} disabled={missionBusy || generating !== null} />
      </aside>

      <section className="overflow-y-auto px-5 py-5 lg:px-6 lg:py-6">
        <div className="mb-5 flex items-end justify-between gap-3 px-1">
          <div>
            <div className="eyebrow">Mission {mission.label}</div>
            <h2 className="mt-1 font-heading text-xl font-extrabold tracking-tight">Contenu du rapport</h2>
          </div>
          <SaveIndicator status={autosave.status} />
        </div>
        <div className="space-y-5">
          <ProjectFields title={title} brief={brief} onTitle={editTitle} onBrief={editBrief} />
          <NormsEditor
            documentId={documentId}
            norms={norms}
            onChange={editNorms}
            onSuggested={setNorms}
            beforeSuggest={autosave.flush}
          />
          <SectionsEditor
            sections={sections}
            mission={mission}
            generating={generating}
            errors={sectionErrors}
            onEdit={editSection}
            onGenerate={generateSection}
            onGenerateEmpty={generateEmptySections}
            onInitStructure={() => selectMission(missionKey, true)}
          />
        </div>
      </section>

      <aside className="overflow-y-auto border-l border-border bg-secondary">
        <PreviewPanel headerMarkdown={headerMarkdown} sections={sections} missionLabel={mission.label} onReorder={reorder} />
      </aside>
    </div>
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
