"use client";

import { Children, cloneElement, isValidElement, type CSSProperties, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * Surimpression de l'aperçu Word : le texte en cours de frappe, affiché tout de suite à sa place sur la page
 * (aux styles de la charte Fondasol), en attendant le PDF recalculé par LibreOffice.
 */

/**
 * Zone d'une page occupée par le texte d'une section, en fractions de la hauteur de la page.
 * Une section qui s'étend sur plusieurs pages a une zone par page.
 */
export type SectionSlice = {
  page: number;
  top: number;
  /** Fin du texte de la section sur cette page : l'ancien texte est masqué jusque-là. */
  bottom: number;
  /** Pied de page : sur la dernière zone, le nouveau texte descend au plus jusque-là. */
  maxBottom: number;
};

/** Position du texte d'une section dans le PDF ; left et right en fractions de la largeur de la page. */
export type SectionAnchor = { left: number; right: number; slices: SectionSlice[] };

export type PdfLayout = {
  /** Taille d'une page en points. */
  pageWidth: number;
  pageHeight: number;
  anchors: Map<string, SectionAnchor>;
  /** Texte de chaque section tel qu'il figure dans le PDF affiché. */
  shown: Map<string, string>;
  /** Titre du rapport sur la page de garde (left, right en fractions de largeur ; top, bottom de hauteur). */
  title: { page: number; top: number; bottom: number; left: number; right: number } | null;
  shownTitle: string;
};

/** Écart entre deux pages affichées (mb-5). */
export const PAGE_GAP = 20;

export function WordOverlay({
  layout,
  width,
  title,
  sections,
}: {
  layout: PdfLayout;
  width: number;
  title: string;
  sections: { id: string; content: string; visible: boolean }[];
}) {
  if (!width) return null;
  const pageHeight = (width * layout.pageHeight) / layout.pageWidth;
  // Pixels par point : les tailles de la trame (en points) suivent le zoom de la page.
  const k = width / layout.pageWidth;

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {layout.title && title !== layout.shownTitle && (
        // Titre de la page de garde : Gill Sans MT gras 20 pt, gris 6F6F6F.
        <div
          style={{
            top: layout.title.page * (pageHeight + PAGE_GAP) + layout.title.top * pageHeight,
            left: layout.title.left * width,
            width: (layout.title.right - layout.title.left) * width,
            minHeight: (layout.title.bottom - layout.title.top) * pageHeight,
            fontSize: 20 * k,
            // Ligne de base de LibreOffice, plus basse que celle du navigateur pour Gill Sans MT gras (mesuré).
            paddingTop: 2.4 * k,
          }}
          className="absolute bg-white font-['Gill_Sans_MT','Gill_Sans',sans-serif] leading-[1.16] font-bold text-[#6f6f6f]"
        >
          {title || "Rapport sans titre"}
        </div>
      )}
      {sections.map((section) => {
        const anchor = layout.anchors.get(section.id);
        if (!section.visible || !anchor || layout.shown.get(section.id) === section.content) return null;
        const text = section.content.trim() ? (
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={COMPONENTS}>
            {section.content}
          </ReactMarkdown>
        ) : (
          <p className="text-[#8a8a8a] italic">Section à rédiger.</p>
        );
        // Le texte entier est posé dans chaque zone, décalé de la hauteur des zones précédentes :
        // il se poursuit d'une page à l'autre comme dans le Word.
        let offset = 0;
        return anchor.slices.map((slice, i) => {
          const last = i === anchor.slices.length - 1;
          const height = (slice.bottom - slice.top) * pageHeight;
          const style: CSSProperties & { "--k": number } = {
            "--k": k,
            top: slice.page * (pageHeight + PAGE_GAP) + slice.top * pageHeight,
            left: anchor.left * width,
            width: (anchor.right - anchor.left) * width,
            ...(last ? { minHeight: height, maxHeight: (slice.maxBottom - slice.top) * pageHeight } : { height }),
          };
          const shift = offset;
          offset += height;
          return (
            <div key={`${section.id}-${i}`} style={style} className={OVERLAY}>
              <div style={{ marginTop: -shift }} className="flow-root [&>:first-child]:mt-0!">
                {text}
              </div>
            </div>
          );
        });
      })}
    </div>
  );
}

/** Styles de la trame (Texte paragraphe, Titre IV/V, Puces, Texte tableau), en points × k. */
const OVERLAY = [
  "absolute flow-root overflow-hidden bg-white text-left text-black",
  "font-['Gill_Sans_MT','Gill_Sans',sans-serif] text-[length:calc(var(--k)*11px)] leading-[1.18]",
  "[&_p]:my-[calc(var(--k)*6px)] [&_p]:text-justify",
  "[&_h1]:my-[calc(var(--k)*12px)] [&_h2]:my-[calc(var(--k)*12px)] [&_h3]:my-[calc(var(--k)*12px)]",
  "[&_h1]:text-[length:calc(var(--k)*14px)] [&_h2]:text-[length:calc(var(--k)*14px)] [&_h3]:text-[length:calc(var(--k)*14px)]",
  "[&_h1]:text-[#f49d00] [&_h2]:text-[#f49d00] [&_h3]:text-[#f49d00] [&_:is(h1,h2,h3)]:pl-[calc(var(--k)*28px)]",
  "[&_:is(h4,h5,h6)]:my-[calc(var(--k)*10px)] [&_:is(h4,h5,h6)]:pl-[calc(var(--k)*44px)] [&_:is(h4,h5,h6)]:text-[length:calc(var(--k)*12px)]",
  "[&_ul]:list-disc [&_ul]:pl-[calc(var(--k)*35px)] [&_ul_ul]:pl-[calc(var(--k)*22px)] [&_ol]:list-decimal [&_ol]:pl-[calc(var(--k)*18px)]",
  "[&_li]:mb-[calc(var(--k)*6px)] [&_li]:text-justify [&_li>p]:my-0",
  "[&_blockquote]:italic [&_code]:font-['Consolas',monospace]",
  "[&_table]:my-[calc(var(--k)*6px)] [&_table]:w-full [&_table]:border-collapse",
  "[&_:is(td,th)]:border [&_:is(td,th)]:border-black [&_:is(td,th)]:px-[calc(var(--k)*5px)] [&_:is(td,th)]:py-[calc(var(--k)*3px)] [&_:is(td,th)]:text-left",
  "[&_th]:bg-[#fef1db] [&_th]:font-bold",
  "[&_mark]:bg-yellow-300 [&_mark]:text-inherit",
].join(" ");

/** « [à compléter : …] » surligné en jaune, comme dans le Word. */
const TO_COMPLETE = /(\[à compléter[^\]]*\])/i;

function highlight(children: ReactNode): ReactNode {
  return Children.map(children, (child) => {
    if (typeof child === "string") {
      return child.split(TO_COMPLETE).map((part, i) => (TO_COMPLETE.test(part) ? <mark key={i}>{part}</mark> : part));
    }
    if (isValidElement<{ children?: ReactNode }>(child) && child.props.children) {
      return cloneElement(child, undefined, highlight(child.props.children));
    }
    return child;
  });
}

const COMPONENTS: Components = {
  p: ({ children }) => <p>{highlight(children)}</p>,
  li: ({ children }) => <li>{highlight(children)}</li>,
  td: ({ children }) => <td>{highlight(children)}</td>,
  th: ({ children }) => <th>{highlight(children)}</th>,
};
