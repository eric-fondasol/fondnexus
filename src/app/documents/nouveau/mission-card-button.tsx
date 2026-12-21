"use client";

import { useFormStatus } from "react-dom";
import { ArrowRightIcon, Loader2Icon } from "lucide-react";

/** Carte d'un type de document : envoie le formulaire, désactivée pendant la création du rapport. */
export function MissionCardButton({
  label,
  name,
  summary,
  sectionCount,
}: {
  label: string;
  name: string;
  summary: string;
  sectionCount: number;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className="group flex h-full w-full flex-col items-start gap-2 rounded-2xl border border-border bg-card p-5 text-left shadow-xs transition-[border-color,box-shadow,transform] outline-none hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 disabled:translate-y-0 disabled:border-brand/50"
    >
      <span className="flex w-full items-center justify-between gap-3">
        <span className="rounded-md bg-brand-soft px-2 py-0.5 font-mono text-xs font-semibold text-brand-ink">{label}</span>
        {pending ? (
          <Loader2Icon className="size-5 animate-spin text-brand" />
        ) : (
          <ArrowRightIcon className="size-5 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-brand" />
        )}
      </span>
      <span className="font-heading font-bold leading-tight">{name}</span>
      <span className="text-[13px] text-muted-foreground">{summary}</span>
      <span className="eyebrow mt-auto pt-1">{pending ? "Création du rapport…" : `${sectionCount} sections`}</span>
    </button>
  );
}
