"use client";
// Bloc du volet central : carte titrée et repliable (même allure que les panneaux de Fondacheck).
import type { ReactNode } from "react";
import { ChevronDownIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

/** Contenu repliable animé (hauteur), commun aux panneaux et aux sections. */
export const COLLAPSE_ANIMATION =
  "h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-200 ease-out data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none";

/** Chevron qui pivote selon l'état du déclencheur (groupe `trigger`). */
export function Chevron({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors group-hover/trigger:bg-muted group-hover/trigger:text-foreground",
        className,
      )}
    >
      <ChevronDownIcon className="size-4 transition-transform duration-200 group-data-panel-open/trigger:rotate-180" />
    </span>
  );
}

export function Panel({
  step,
  title,
  description,
  action,
  children,
  className,
  defaultOpen = true,
}: {
  step?: string;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  defaultOpen?: boolean;
}) {
  return (
    <Collapsible defaultOpen={defaultOpen}>
      <Card className={cn("gap-0 rounded-2xl py-0", className)}>
        <CollapsibleTrigger
          data-outline-trigger
          className="group/trigger flex w-full items-start gap-3 rounded-2xl px-5 py-5 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <span className="min-w-0 flex-1">
            {step && <span className="eyebrow block">{step}</span>}
            <span className="block font-heading text-lg font-bold tracking-tight">{title}</span>
            {description && <span className="mt-1 block text-sm text-muted-foreground">{description}</span>}
          </span>
          {action && <span className="pt-1">{action}</span>}
          <Chevron />
        </CollapsibleTrigger>
        <CollapsibleContent className={COLLAPSE_ANIMATION}>
          <div className="px-5 pb-5">{children}</div>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}
