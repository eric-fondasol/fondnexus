"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircleIcon, DownloadIcon, InfoIcon, LoaderCircleIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { fixDocxPreviewStyles } from "./docx-preview-fixes";
import type { SectionState } from "./workspace";

/** Attente après la dernière frappe avant de régénérer le Word. */
const DEBOUNCE_MS = 1000;
/** Pendant une saisie continue (ou une rédaction par l'IA), le Word est quand même régénéré au moins aussi souvent. */
const MAX_WAIT_MS = 5000;
/** Largeur d'une page A4 rendue par docx-preview (794 px) et marges autour. */
const PAGE_WIDTH = 794 + 32;
/** Netteté des pages PDF : rendues à cette échelle (× densité de l'écran), puis réduites à la largeur du volet. */
const PDF_SCALE = 1.6;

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
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [rendered, setRendered] = useState(false);
  const [approximate, setApproximate] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [zoom, setZoom] = useState(1);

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

        // Rendu hors écran puis échange : l'aperçu ne clignote pas pendant la mise à jour.
        const staging = document.createElement("div");
        if (fallback) await renderDocx(blob, staging);
        else await renderPdf(blob, staging, controller.signal);
        if (controller.signal.aborted || !host.current) return;
        host.current.replaceChildren(...Array.from(staging.childNodes));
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

      <div
        ref={host}
        style={approximate ? { zoom } : undefined}
        className={cn(
          "transition-opacity",
          status === "loading" && rendered && "opacity-70",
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
    </div>
  );
}

/** PDF (LibreOffice) → une image par page. */
async function renderPdf(blob: Blob, container: HTMLElement, signal: AbortSignal) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc ||= new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const task = pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) });
  const pdf = await task.promise;
  try {
    const scale = PDF_SCALE * Math.min(2, window.devicePixelRatio || 1);
    for (let n = 1; n <= pdf.numPages; n++) {
      if (signal.aborted) return;
      const page = await pdf.getPage(n);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", `Page ${n} sur ${pdf.numPages}`);
      await page.render({ canvas, viewport }).promise;
      container.append(canvas);
    }
  } finally {
    await task.destroy();
  }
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
