import type { ChapterTemplate, Mission, SectionTemplate } from "./missions";

/** Définit une mission en chapitres : chaque section reçoit la clé de son chapitre. */
export function chaptered(
  chapters: (ChapterTemplate & { sections: Omit<SectionTemplate, "chapter">[] })[],
): Pick<Mission, "chapters" | "sections"> {
  return {
    chapters: chapters.map(({ key, title, optional }) => ({ key, title, optional })),
    sections: chapters.flatMap((c) => c.sections.map((s) => ({ ...s, chapter: c.key }))),
  };
}
