/**
 * Corrections du CSS produit par docx-preview, pour que l'aperçu ressemble à Word.
 */

/**
 * Numérotation à plusieurs niveaux (« A.1. ») : docx-preview formate tous les compteurs d'un niveau
 * avec le format de ce niveau (« 1.1. »). Word formate chaque compteur avec le format de son propre niveau.
 */
function fixNumberFormats(css: string): string {
  const own = new Map<string, string>();
  for (const m of css.matchAll(/p\.docx-num-(\d+)-(\d+):before\s*\{[^}]*?counter\(docx-num-\1-\2,\s*([\w-]+)\)/g)) {
    own.set(`${m[1]}-${m[2]}`, m[3]);
  }
  return css.replace(/counter\(docx-num-(\d+)-(\d+),\s*([\w-]+)\)/g, (all, num: string, level: string, format: string) => {
    const right = own.get(`${num}-${level}`);
    return right && right !== format ? `counter(docx-num-${num}-${level}, ${right})` : all;
  });
}

/** Puces des polices Symbol et Wingdings (caractères privés) : remplacées par leur équivalent Unicode. */
const SYMBOLS: Record<string, string> = {
  "\uf0b7": "•",
  "\uf0a7": "▪",
  "\uf0d8": "➢",
  "\uf0fc": "✓",
  "\uf076": "❖",
  "\uf0a8": "◦",
  "\uf06e": "■",
};

function fixSymbolBullets(css: string): string {
  return css.replace(/\{[^}]*\}/g, (rule) => {
    if (!/font-family:\s*'?(Symbol|Wingdings)/i.test(rule)) return rule;
    return rule
      .replace(/[\uf000-\uf0ff]/g, (c) => SYMBOLS[c] ?? "•")
      .replace(/font-family:\s*'?(Symbol|Wingdings)[^;]*;/i, "font-family: inherit;");
  });
}

export function fixDocxPreviewStyles(container: HTMLElement) {
  for (const style of Array.from(container.querySelectorAll("style"))) {
    if (style.textContent) style.textContent = fixSymbolBullets(fixNumberFormats(style.textContent));
  }
}
