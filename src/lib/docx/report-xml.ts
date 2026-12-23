import { fromMarkdown } from "mdast-util-from-markdown";
import { gfmFromMarkdown } from "mdast-util-gfm";
import { gfm } from "micromark-extension-gfm";
import type { PhrasingContent, RootContent, Table } from "mdast";
import type { Mission } from "@/lib/missions";
import { groupSections } from "@/lib/report-structure";
import { END_ANCHOR, sectionAnchor } from "@/lib/docx/anchors";

/**
 * Corps et sommaire du rapport en WordprocessingML, aux styles de la charte graphique Fondasol
 * (styles de la trame : Titre II/III/IV/V, Texte paragraphe, Puces, Texte tableau).
 * Les titres de chapitre et de section sont numérotés par la trame (A., A.1.), comme dans CYRANO.
 */

const STYLE = {
  chapter: "TitreII-Chartegraphique",
  section: "TitreIII-Chartegraphique",
  sub: "TitreIV-Chartegraphique",
  subsub: "TitreV-Chartegraphique",
  text: "0-Texteparagraphe-Chartegraphique",
  bullet1: "1-Puces1-Chartegraphique",
  bullet2: "2-Puces2-Chartegraphique",
  cell: "Textetableau",
  toc1: "TM2",
  toc2: "TM3",
} as const;

/** Repère des valeurs à fournir, surligné en jaune comme dans la trame. */
const TO_COMPLETE = /(\[à compléter[^\]]*\])/i;

export type DocxSection = { id: string; key: string; title: string; content: string; visible: boolean };

type RunFormat = { bold?: boolean; italic?: boolean; code?: boolean; strike?: boolean; highlight?: boolean; color?: string };

export function escapeXml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function run(text: string, format: RunFormat = {}): string {
  const props = [
    format.bold && "<w:b/>",
    format.italic && "<w:i/>",
    format.strike && "<w:strike/>",
    format.code && '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/>',
    format.color && `<w:color w:val="${format.color}"/>`,
    format.highlight && '<w:highlight w:val="yellow"/>',
  ]
    .filter(Boolean)
    .join("");
  // Retours à la ligne dans un même paragraphe : <w:br/>.
  const parts = text.split("\n").map((t) => `<w:t xml:space="preserve">${escapeXml(t)}</w:t>`);
  return `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ""}${parts.join("<w:br/>")}</w:r>`;
}

/** Texte brut découpé en runs : les « [à compléter : …] » sont surlignés. */
function textRuns(text: string, format: RunFormat): string {
  return text
    .split(TO_COMPLETE)
    .filter(Boolean)
    .map((part) => run(part, TO_COMPLETE.test(part) ? { ...format, highlight: true } : format))
    .join("");
}

function inline(nodes: PhrasingContent[], format: RunFormat = {}): string {
  return nodes
    .map((node) => {
      switch (node.type) {
        case "text":
          return textRuns(node.value, format);
        case "strong":
          return inline(node.children, { ...format, bold: true });
        case "emphasis":
          return inline(node.children, { ...format, italic: true });
        case "delete":
          return inline(node.children, { ...format, strike: true });
        case "inlineCode":
          return run(node.value, { ...format, code: true });
        case "link":
          return inline(node.children, format);
        case "break":
          return "<w:r><w:br/></w:r>";
        case "html": // balise écrite telle quelle dans le texte (« <chevrons> ») : gardée comme texte
          return textRuns(node.value, format);
        default:
          return "";
      }
    })
    .join("");
}

function paragraph(style: string, content: string, extra = ""): string {
  return `<w:p><w:pPr><w:pStyle w:val="${style}"/>${extra}</w:pPr>${content}</w:p>`;
}

function table(node: Table): string {
  const columns = Math.max(1, ...node.children.map((row) => row.children.length));
  const width = Math.floor(9000 / columns);
  const rows = node.children
    .map((row, r) => {
      const cells = Array.from({ length: columns }, (_, c) => {
        const cell = row.children[c];
        const content = cell ? inline(cell.children, r === 0 ? { bold: true } : {}) : "";
        const shading = r === 0 ? '<w:shd w:val="clear" w:color="auto" w:fill="FEF1DB"/>' : "";
        return `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${shading}</w:tcPr>${paragraph(STYLE.cell, content)}</w:tc>`;
      });
      return `<w:tr>${r === 0 ? "<w:trPr><w:tblHeader/></w:trPr>" : ""}${cells.join("")}</w:tr>`;
    })
    .join("");
  const grid = Array.from({ length: columns }, () => `<w:gridCol w:w="${width}"/>`).join("");
  return (
    `<w:tbl><w:tblPr><w:tblStyle w:val="Grilledutableau"/><w:tblW w:w="5000" w:type="pct"/>` +
    `<w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="0" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/>` +
    `</w:tblPr><w:tblGrid>${grid}</w:tblGrid>${rows}</w:tbl>` +
    // Un paragraphe après le tableau : deux tableaux ne se collent pas.
    paragraph(STYLE.text, "")
  );
}

/** Blocs Markdown d'une section ; ses titres (### de la trame, ou #, ##) deviennent des Titre IV / Titre V. */
function blocks(nodes: RootContent[], depth = 0): string {
  return nodes
    .map((node) => {
      switch (node.type) {
        case "heading":
          return paragraph(node.depth >= 4 ? STYLE.subsub : STYLE.sub, inline(node.children));
        case "paragraph":
          return paragraph(STYLE.text, inline(node.children));
        case "list":
          return node.children
            .map((item, i) =>
              item.children
                .map((child, c) => {
                  if (child.type === "list") return blocks([child], depth + 1);
                  if (child.type !== "paragraph") return blocks([child], depth);
                  const prefix = node.ordered && c === 0 ? run(`${(node.start ?? 1) + i}. `) : "";
                  const style = node.ordered ? STYLE.text : depth > 0 ? STYLE.bullet2 : STYLE.bullet1;
                  return paragraph(style, prefix + inline(child.children));
                })
                .join(""),
            )
            .join("");
        case "blockquote":
          return node.children
            .map((child) => (child.type === "paragraph" ? paragraph(STYLE.text, inline(child.children, { italic: true })) : blocks([child], depth)))
            .join("");
        case "code":
          return node.value
            .split("\n")
            .map((line) => paragraph(STYLE.text, run(line, { code: true })))
            .join("");
        case "table":
          return table(node);
        case "html":
          return paragraph(STYLE.text, textRuns(node.value, {}));
        default:
          return "";
      }
    })
    .join("");
}

export function markdownToXml(markdown: string): string {
  const tree = fromMarkdown(markdown, { extensions: [gfm()], mdastExtensions: [gfmFromMarkdown()] });
  return blocks(tree.children);
}

/** Signet vide placé au début du premier paragraphe du XML donné (dans la première cellule pour un tableau). */
function withBookmark(xml: string, name: string, id: number): string {
  const mark = `<w:bookmarkStart w:id="${id}" w:name="${name}"/><w:bookmarkEnd w:id="${id}"/>`;
  const at = xml.indexOf("</w:pPr>");
  return at < 0 ? xml : xml.slice(0, at + 8) + mark + xml.slice(at + 8);
}

const PAGE_BREAK = paragraph(STYLE.text, '<w:r><w:br w:type="page"/></w:r>');

/**
 * Corps (chapitres et sections affichées) et sommaire.
 * chapterModel : le titre de chapitre de la trame, avec son bandeau (@@TITRE@@, @@ID@@ à remplacer).
 */
export function buildReportXml(sections: DocxSection[], mission: Mission, chapterModel: string): { body: string; toc: string } {
  const groups = groupSections(sections, mission);
  const body: string[] = [];
  const toc: string[] = [];
  let drawingId = 9000;
  let bookmarkId = 900_000; // au-delà de ceux de la trame

  for (const group of groups) {
    if (group.chapter && !group.letter) continue; // chapitre entièrement masqué
    if (group.chapter && group.letter) {
      // Saut de page avant chaque chapitre, sauf le premier (le sommaire se termine déjà par un saut de page).
      if (body.length) body.push(PAGE_BREAK);
      const heading = chapterModel.replace("@@TITRE@@", escapeXml(group.chapter.title)).replace("@@ID@@", String(++drawingId));
      const first = group.sections.find((s) => s.number)?.section.id;
      body.push(first ? withBookmark(heading, sectionAnchor("k", first), ++bookmarkId) : heading);
      toc.push(paragraph(STYLE.toc1, run(`${group.letter}.`) + "<w:r><w:tab/></w:r>" + run(group.chapter.title)));
    }
    for (const { section, number } of group.sections) {
      if (!number) continue;
      body.push(withBookmark(paragraph(group.chapter ? STYLE.section : STYLE.chapter, run(section.title)), sectionAnchor("h", section.id), ++bookmarkId));
      const content = section.content.trim();
      const xml = content ? markdownToXml(content) : "";
      body.push(
        withBookmark(
          xml.includes("</w:pPr>") ? xml : xml + paragraph(STYLE.text, run("Section à rédiger.", { italic: true, color: "8A8A8A" })),
          sectionAnchor("c", section.id),
          ++bookmarkId,
        ),
      );
      toc.push(paragraph(group.chapter ? STYLE.toc2 : STYLE.toc1, run(`${number}.`) + "<w:r><w:tab/></w:r>" + run(section.title)));
    }
  }

  // Les annexes de la trame commencent sur une nouvelle page.
  body.push(withBookmark(PAGE_BREAK, END_ANCHOR, ++bookmarkId));
  return {
    body: body.length > 1 ? body.join("") : paragraph(STYLE.text, run("Aucune section affichée.", { italic: true, color: "8A8A8A" })) + PAGE_BREAK,
    toc: toc.join("") || paragraph(STYLE.toc1, ""),
  };
}
