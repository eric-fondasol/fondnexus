import type { ChapterTemplate, Mission } from "@/lib/missions";

/**
 * Regroupe les sections d'un rapport par chapitre et calcule leur numérotation, comme la trame Fondasol :
 * chapitres A, B, C… et sections A.1, A.2… Seules les sections affichées sont numérotées ;
 * un chapitre dont toutes les sections sont masquées n'a pas de lettre (il sort du rapport).
 * Mission sans chapitres : un seul groupe sans titre, sections numérotées 1, 2, 3…
 */

type SectionLike = { id: string; key: string; visible: boolean };

export type NumberedSection<T> = { section: T; /** « A.1 », « 3 »… ; null si masquée. */ number: string | null };

export type ChapterGroup<T> = {
  /** null : rapport sans chapitres. */
  chapter: ChapterTemplate | null;
  /** Lettre du chapitre dans le rapport ; null si le chapitre est entièrement masqué (ou rapport sans chapitres). */
  letter: string | null;
  sections: NumberedSection<T>[];
};

/** Chapitre des sections qui ne figurent plus dans le modèle de la mission (rapports créés avant un changement de structure). */
export const OTHER_CHAPTER: ChapterTemplate = { key: "autres", title: "Sections hors trame" };

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function groupSections<T extends SectionLike>(sections: T[], mission: Mission): ChapterGroup<T>[] {
  if (!mission.chapters?.length) {
    let n = 0;
    return [{ chapter: null, letter: null, sections: sections.map((s) => ({ section: s, number: s.visible ? String(++n) : null })) }];
  }

  const chapterOf = new Map(mission.sections.map((s) => [s.key, s.chapter]));
  const known = new Set(mission.chapters.map((c) => c.key));

  // Chapitres dans l'ordre du modèle ; dans un chapitre, l'ordre des sections fait foi.
  // Les sections absentes du modèle (ancienne structure) vont dans un dernier chapitre.
  const groups = [...mission.chapters, OTHER_CHAPTER]
    .map((chapter) => ({
      chapter,
      sections: sections.filter((s) => {
        const key = chapterOf.get(s.key);
        return chapter === OTHER_CHAPTER ? !key || !known.has(key) : key === chapter.key;
      }),
    }))
    .filter((g) => g.sections.length > 0);

  let letterIndex = 0;
  return groups.map(({ chapter, sections: list }) => {
    const shown = list.some((s) => s.visible);
    const letter = shown ? LETTERS[letterIndex++] ?? `${letterIndex}` : null;
    let n = 0;
    return {
      chapter,
      letter,
      sections: list.map((s) => ({ section: s, number: s.visible && letter ? `${letter}.${++n}` : null })),
    };
  });
}

/** Numéro de chaque section (id → « A.1 »), à partir des groupes. */
export function sectionNumbers<T extends SectionLike>(groups: ChapterGroup<T>[]): Map<string, string | null> {
  return new Map(groups.flatMap((g) => g.sections.map((s) => [s.section.id, s.number] as const)));
}

/** Clé du chapitre d'une section (pour interdire de déplacer une section d'un chapitre à l'autre). */
export function chapterKeyOf<T extends SectionLike>(groups: ChapterGroup<T>[], id: string): string | null {
  return groups.find((g) => g.sections.some((s) => s.section.id === id))?.chapter?.key ?? null;
}
