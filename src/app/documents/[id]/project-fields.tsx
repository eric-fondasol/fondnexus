"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Panel } from "./panel";

export function ProjectFields({
  title,
  brief,
  onTitle,
  onBrief,
}: {
  title: string;
  brief: string;
  onTitle: (value: string) => void;
  onBrief: (value: string) => void;
}) {
  return (
    <Panel step="Étape 1" title="Projet" defaultOpen={false}>
      <div className="space-y-4">
        <div className="grid gap-1.5">
          <Label htmlFor="report-title">Titre du rapport</Label>
          <Input id="report-title" value={title} onChange={(e) => onTitle(e.target.value)} maxLength={200} className="bg-background" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="report-brief">Contexte du projet</Label>
          <p className="text-xs text-muted-foreground">
            Client, site, ouvrage projeté, niveaux, charges connues… L&apos;IA s&apos;en sert pour les normes et chaque section.
          </p>
          <Textarea id="report-brief" value={brief} onChange={(e) => onBrief(e.target.value)} rows={5} className="bg-background" />
        </div>
      </div>
    </Panel>
  );
}
