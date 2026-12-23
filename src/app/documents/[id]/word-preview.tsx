"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircleIcon, DownloadIcon, InfoIcon, LoaderCircleIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AFTER_TITLE_ANCHOR, END_ANCHOR, TITLE_ANCHOR, sectionAnchor } from "@/lib/docx/anchors";
import { fixDocxPreviewStyles } from "./docx-preview-fixes";
import { WordOverlay, type PdfLayout, type SectionAnchor, type SectionSlice } from "./word-overlay";
import type { SectionState } from "./workspace";

/** Attente après la dernière frappe avant de régénérer le Word. */
const DEBOUNCE_MS = 300;
/** Pendant une saisie continue (ou une rédaction par l'IA), le Word est quand même régénéré au moins aussi souvent. */
const MAX_WAIT_MS = 1500;
/** Largeur d'une page A4 rendue par docx-preview (794 px) et marges autour. */
const PAGE_WIDTH = 794 + 32;

/**
 * Aperçu Word : la trame Fondasol remplie par le serveur avec l'état affiché par l'éditeur
 * (POST /api/documents/[id]/docx), convertie en PDF par LibreOffice et affichée page par page (pdf.js) :
 * même mise en page que dans Word, sommaire avec ses numéros de page.
 * Sans LibreOffice sur le serveur, le .docx est affiché par docx-preview (rendu approché).
 */
export function WordPreview({ documentId, title, sections }: { documentId: string; title: string; sections: SectionState[] }) {
  const frame = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const pendingSince = useRef<number | null>(null);
  /** Empreinte (texte, taille) de chaque page PDF affichée : une page inchangée n'est pas redessinée. */
  const pageKeys = useRef<string[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [rendered, setRendered] = useState(false);
  const [approximate, setApproximate] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [zoom, setZoom] = useState(1);
  /** Position des sections dans le PDF affiché : le texte modifié depuis y est superposé aussitôt. */
  const [layout, setLayout] = useState<PdfLayout | null>(null);
  const [hostWidth, setHostWidth] = useState(0);

  const payload = useMemo(
    () =>
      JSON.stringify({
        title,
        sections: sections.map(({ id, key, title, content, visible }) => ({ id, key, title, content, visible })),
      }),
    [title, sections],
  );

  // Régénération après chaque modification (avec un délai), la plus récente seulement.
  useEffect(() => {
    const controller = new AbortController();
    const now = Date.now();
    pendingSince.current ??= now;
    const delay = Math.max(0, Math.min(DEBOUNCE_MS, MAX_WAIT_MS - (now - pendingSince.current)));

    const timer = setTimeout(async () => {
      pendingSince.current = null;
      setStatus("loading");
      try {
        const post = (format: "pdf" | "docx") =>
          fetch(`/api/documents/${documentId}/docx?format=${format}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: payload,
            signal: controller.signal,
          });
        let res = await post("pdf");
        const fallback = res.status === 503 && res.headers.get("X-Office") === "missing";
        if (fallback) res = await post("docx");
        if (!res.ok) throw new Error((await res.text()) || `Erreur ${res.status}`);
        const blob = await res.blob();

        if (!host.current) return;
        if (fallback) {
          // Rendu hors écran puis échange : l'aperçu ne clignote pas pendant la mise à jour.
          const staging = document.createElement("div");
          await renderDocx(blob, staging);
          if (controller.signal.aborted || !host.current) return;
          host.current.replaceChildren(...Array.from(staging.childNodes));
          pageKeys.current = [];
          setLayout(null);
        } else {
          const sent = JSON.parse(payload) as { title: string; sections: { id: string; content: string; visible: boolean }[] };
          const next = await updatePdfPages(blob, host.current, pageKeys.current, controller.signal, sent);
          if (controller.signal.aborted) return;
          setLayout(next ?? null);
        }
        setApproximate(fallback);
        setRendered(true);
        setError(null);
        setStatus("ready");
      } catch (e) {
        if (controller.signal.aborted) return;
        setError(e instanceof Error ? e.message : String(e));
        setStatus("error");
      }
    }, delay);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [documentId, payload]);

  // Rendu approché (docx-preview) : les pages A4 sont réduites pour tenir dans la largeur du volet.
  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setZoom(Math.min(1, entry.contentRect.width / PAGE_WIDTH)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Largeur des pages PDF, pour placer la surimpression.
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setHostWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Le Word de l'état affiché (même contenu que l'aperçu).
  const download = async () => {
    setDownloading(true);
    try {
      const res = await fetch(`/api/documents/${documentId}/docx?format=docx`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
      });
      if (!res.ok) throw new Error((await res.text()) || `Erreur ${res.status}`);
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `${(title || "Rapport").replace(/[\\/:*?"<>|]+/g, " ").trim()}.docx`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div ref={frame} className="relative">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground" aria-live="polite">
          {status === "loading" ? (
            <>
              <LoaderCircleIcon className="size-3.5 animate-spin" /> Mise à jour du Word…
            </>
          ) : status === "ready" ? (
            "Trame Fondasol · à jour"
          ) : (
            "Aperçu Word indisponible"
          )}
        </p>
        <Button type="button" variant="outline" size="sm" onClick={download} disabled={downloading}>
          {downloading ? <LoaderCircleIcon className="animate-spin" /> : <DownloadIcon />} Télécharger le Word
        </Button>
      </div>

      {error && (
        <Alert variant="destructive" className="mb-3">
          <AlertCircleIcon />
          <AlertTitle>Le Word n&apos;a pas pu être généré</AlertTitle>
          <AlertDescription className="break-words whitespace-pre-line">{error}</AlertDescription>
        </Alert>
      )}

      {approximate && (
        <Alert className="mb-3">
          <InfoIcon />
          <AlertTitle>Aperçu approché</AlertTitle>
          <AlertDescription>
            LibreOffice n&apos;est pas installé sur le serveur : la page de garde et les objets flottants sont mal placés ici.
            Le fichier téléchargé, lui, est correct.
          </AlertDescription>
        </Alert>
      )}

      {!rendered && status === "loading" && (
        <div className="grid h-[60vh] place-items-center rounded-md bg-muted/50 text-sm text-muted-foreground">
          Préparation du Word…
        </div>
      )}

      <div className="relative">
        <div
          ref={host}
          style={approximate ? { zoom } : undefined}
          className={cn(
            // Pages PDF
            "[&_canvas]:mb-5 [&_canvas]:block [&_canvas]:h-auto [&_canvas]:w-full [&_canvas]:bg-white",
            "[&_canvas]:shadow-[0_1px_0_rgba(18,20,23,.04),0_18px_40px_-24px_rgba(18,20,23,.45)] [&_canvas]:ring-1 [&_canvas]:ring-foreground/5",
            // Rendu approché (docx-preview) : pas de fond gris, images flottantes visibles, texte devant les images de fond.
            "[&_.docx-wrapper]:items-center [&_.docx-wrapper]:bg-transparent! [&_.docx-wrapper]:p-0! [&_.docx-wrapper]:pb-4!",
            "[&_section.docx_img]:max-w-none",
            "[&_section.docx_p>span]:relative [&_section.docx_p]:before:relative [&_section.docx_p]:before:z-[1]",
            "[&_section.docx]:mb-6",
            "[&_section.docx]:shadow-[0_1px_0_rgba(18,20,23,.04),0_18px_40px_-24px_rgba(18,20,23,.45)]",
          )}
        />
        {layout && !approximate && <WordOverlay layout={layout} width={hostWidth} title={title} sections={sections} />}
      </div>
    </div>
  );
}

let pdfWorker: import("pdfjs-dist").PDFWorker | undefined;

/** Zone de texte des pages du corps de la trame, en points : marge haute 2 cm, texte jusqu'à environ 0,8 cm du bas. */
const TEXT_TOP = 56.7;
const TEXT_BOTTOM = 22;

/**
 * PDF (LibreOffice) → une image par page, mises à jour sur place : seules les pages dont le texte a changé
 * sont redessinées, celles à l'écran d'abord, à la largeur du volet. `keys` : empreintes des pages affichées.
 */
async function updatePdfPages(
  blob: Blob,
  host: HTMLElement,
  keys: string[],
  signal: AbortSignal,
  sent: { title: string; sections: { id: string; content: string; visible: boolean }[] },
): Promise<PdfLayout | undefined> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc ||= new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  pdfWorker ??= new pdfjs.PDFWorker(); // gardé d'une mise à jour à l'autre
  const task = pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), worker: pdfWorker });
  try {
    const pdf = await task.promise;
    if (signal.aborted) return;

    // Rendu approché affiché auparavant : on repart d'un volet vide.
    if (Array.from(host.children).some((child) => child.tagName !== "CANVAS")) {
      host.replaceChildren();
      keys.length = 0;
    }
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.round((host.clientWidth || 800) * dpr);

    // Empreinte de chaque page : son texte (en-têtes et numéros compris) et la taille de rendu.
    const pages = await Promise.all(
      Array.from({ length: pdf.numPages }, async (_, i) => {
        const page = await pdf.getPage(i + 1);
        const text = await page.getTextContent();
        const key = `${width}\u0002${text.items.map((item) => ("str" in item ? item.str : "")).join("\u0001")}`;
        const [, , pageWidth, pageHeight] = page.view;
        return { page, key, pageWidth, pageHeight };
      }),
    );
    if (signal.aborted) return;

    // Pages en trop (le rapport a raccourci) retirées ; pages à redessiner, celles visibles d'abord.
    while (host.children.length > pages.length) host.lastElementChild!.remove();
    keys.length = Math.min(keys.length, pages.length);
    const visible = (i: number) => {
      const rect = host.children[i]?.getBoundingClientRect();
      return rect ? rect.bottom > 0 && rect.top < window.innerHeight : false;
    };
    const todo = pages
      .map((_, i) => i)
      .filter((i) => keys[i] !== pages[i].key)
      .sort((a, b) => Number(visible(b)) - Number(visible(a)) || a - b);

    for (const i of todo) {
      if (signal.aborted) return;
      const { page, key } = pages[i];
      const viewport = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width });
      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", `Page ${i + 1} sur ${pages.length}`);
      await page.render({ canvas, viewport }).promise;
      if (signal.aborted) return;
      // Les pages précédentes manquantes (rapport rallongé) sont ajoutées dans l'ordre par leur propre tour.
      while (host.children.length < i) host.append(placeholder(canvas));
      const current = host.children[i];
      if (current) current.replaceWith(canvas);
      else host.append(canvas);
      keys[i] = key;
    }
    // Libellés « Page n sur N » à jour sur les pages conservées.
    Array.from(host.children).forEach((child, i) => child.setAttribute("aria-label", `Page ${i + 1} sur ${pages.length}`));
    return await pdfLayout(pdf, pages, sent);
  } finally {
    await task.destroy();
  }
}

/**
 * Position du texte de chaque section affichée, d'après les signets du Word exportés dans le PDF
 * (voir src/lib/docx/anchors.ts) : du début de son texte jusqu'au titre de la section suivante,
 * au chapitre suivant (page précédente) ou à la fin du corps, avec une zone par page.
 */
async function pdfLayout(
  pdf: import("pdfjs-dist").PDFDocumentProxy,
  pages: { pageWidth: number; pageHeight: number }[],
  { title, sections }: { title: string; sections: { id: string; content: string; visible: boolean }[] },
): Promise<PdfLayout> {
  type Spot = { page: number; x: number; y: number };
  const visible = sections.filter((s) => s.visible);
  const locate = async (name: string): Promise<Spot | null> => {
    const dest = await pdf.getDestination(name).catch(() => null);
    if (!dest || typeof dest[0] !== "object" || dest[1]?.name !== "XYZ") return null;
    const page = await pdf.getPageIndex(dest[0]).catch(() => -1);
    return page < 0 || !pages[page] ? null : { page, x: Number(dest[2]), y: Number(dest[3]) };
  };
  const [texts, titles, chapters, end, titleStart, afterTitle] = await Promise.all([
    Promise.all(visible.map((s) => locate(sectionAnchor("c", s.id)))),
    Promise.all(visible.map((s) => locate(sectionAnchor("h", s.id)))),
    Promise.all(visible.map((s) => locate(sectionAnchor("k", s.id)))),
    locate(END_ANCHOR),
    locate(TITLE_ANCHOR),
    locate(AFTER_TITLE_ANCHOR),
  ]);

  const { pageWidth = 595, pageHeight = 842 } = pages[0] ?? {};
  const anchors = new Map<string, SectionAnchor>();
  visible.forEach((section, i) => {
    const start = texts[i];
    if (!start) return;
    // Fin de la section : un chapitre suivant commence sur une nouvelle page, la section finit donc avec la page d'avant.
    const chapter = chapters[i + 1];
    let stop: Spot | null = chapter && chapter.page > start.page ? { page: chapter.page - 1, x: 0, y: 0 } : (titles[i + 1] ?? end);
    if (!stop || stop.page < start.page || stop.page - start.page > 40) stop = { page: start.page, x: 0, y: 0 };

    const slices: SectionSlice[] = [];
    for (let p = start.page; p <= stop.page; p++) {
      const h = pages[p].pageHeight;
      // Le signet marque le haut de la première ligne (espace avant le paragraphe déjà compris) ; la ligne de base
      // du navigateur est un peu plus basse que celle de LibreOffice pour Gill Sans MT (mesuré).
      const top = (p === start.page ? start.y : h - TEXT_TOP) + 0.6;
      const bottom = p === stop.page ? Math.min(top, Math.max(TEXT_BOTTOM, stop.y)) : TEXT_BOTTOM;
      const limit = TEXT_BOTTOM;
      slices.push({ page: p, top: (h - top) / h, bottom: (h - bottom) / h, maxBottom: (h - limit) / h });
    }
    // Marge gauche du texte (le signet est au début de la ligne ; une puce ou un tableau commence plus à droite).
    const left = Math.min(start.x, 72);
    anchors.set(section.id, { left: left / pageWidth, right: (pageWidth - left) / pageWidth, slices });
  });
  // Titre de la page de garde : de sa ligne jusqu'au paragraphe suivant, jusqu'à la marge droite (2 cm).
  const coverTitle =
    titleStart && afterTitle && afterTitle.page === titleStart.page && afterTitle.y < titleStart.y
      ? {
          page: titleStart.page,
          top: (pageHeight - titleStart.y) / pageHeight,
          bottom: (pageHeight - afterTitle.y + 3) / pageHeight, // jambages de l'ancien titre compris
          left: titleStart.x / pageWidth,
          right: (pageWidth - 56.7) / pageWidth,
        }
      : null;
  return { pageWidth, pageHeight, anchors, shown: new Map(sections.map((s) => [s.id, s.content])), title: coverTitle, shownTitle: title };
}

/** Page vide de la taille d'une page rendue, en attendant la sienne. */
function placeholder(model: HTMLCanvasElement) {
  const canvas = document.createElement("canvas");
  canvas.width = model.width;
  canvas.height = model.height;
  canvas.setAttribute("role", "img");
  return canvas;
}

/** Rendu approché du .docx dans le navigateur, quand LibreOffice est absent du serveur. */
async function renderDocx(blob: Blob, container: HTMLElement) {
  const { renderAsync } = await import("docx-preview");
  await renderAsync(blob, container, container, {
    className: "docx",
    inWrapper: true,
    breakPages: true,
    ignoreLastRenderedPageBreak: true,
    renderHeaders: true,
    renderFooters: true,
    renderFootnotes: true,
    renderComments: false,
    experimental: true,
  });
  fixDocxPreviewStyles(container);
}
