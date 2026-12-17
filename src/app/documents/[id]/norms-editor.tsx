"use client";

import { useState, useTransition } from "react";
import { CircleAlertIcon, InfoIcon, Loader2Icon, PlusIcon, SparklesIcon, XIcon } from "lucide-react";
import { NORM_CATALOG, normKey, type NormRef } from "@/lib/norms";
import { suggestNormsAction } from "../actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Panel } from "./panel";

/**
 * Sélection des normes : catalogue à cocher, proposition par l'IA, saisie libre.
 * Les normes retenues alimentent le « Référentiel normatif » de l'aperçu
 * et sont données à l'IA pour la rédaction des sections.
 */
export function NormsEditor({
  documentId,
  norms,
  onChange,
  onSuggested,
  beforeSuggest,
}: {
  documentId: string;
  norms: NormRef[];
  onChange: (norms: NormRef[]) => void;
  /** Normes renvoyées par l'IA (déjà enregistrées côté serveur). */
  onSuggested: (norms: NormRef[]) => void;
  beforeSuggest: () => Promise<void>;
}) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ kind: "error" | "info"; text: string } | null>(null);
  const [freeCode, setFreeCode] = useState("");
  const [freeTitle, setFreeTitle] = useState("");

  const selected = new Map(norms.map((n) => [normKey(n.code), n]));
  const catalogKeys = new Set(NORM_CATALOG.map((n) => normKey(n.code)));
  const extras = norms.filter((n) => !catalogKeys.has(normKey(n.code)));
  const groups = Map.groupBy(NORM_CATALOG, (n) => n.group);

  const toggle = (code: string, title: string) => {
    const key = normKey(code);
    onChange(
      selected.has(key)
        ? norms.filter((n) => normKey(n.code) !== key)
        : [...norms, { code, title, origin: "catalogue" }],
    );
  };

  const remove = (code: string) => onChange(norms.filter((n) => normKey(n.code) !== normKey(code)));

  const addFree = () => {
    const code = freeCode.trim();
    if (!code || selected.has(normKey(code))) return;
    onChange([...norms, { code, title: freeTitle.trim(), origin: "libre" }]);
    setFreeCode("");
    setFreeTitle("");
  };

  const suggest = () =>
    startTransition(async () => {
      setMessage(null);
      await beforeSuggest();
      const result = await suggestNormsAction(documentId);
      if ("error" in result) {
        setMessage({ kind: "error", text: result.error });
        return;
      }
      onSuggested(result.norms);
      setMessage({
        kind: "info",
        text: result.added
          ? `${result.added} norme(s) ajoutée(s) par l'IA. Vérifiez la sélection.`
          : "L'IA n'a rien à ajouter à votre sélection.",
      });
    });

  return (
    <Panel
      defaultOpen={false}
      step="Étape 2"
      title="Normes et référentiel"
      description="D'après la mission et le contexte du projet. L'IA ne décoche rien."
      action={<span className="eyebrow">{norms.length} retenue(s)</span>}
    >
      <div className="space-y-5">
        <Button type="button" variant="brand" onClick={suggest} disabled={pending} className="h-9 px-3.5">
          {pending ? <Loader2Icon className="animate-spin" /> : <SparklesIcon />}
          {pending ? "L'IA analyse le projet…" : "Proposer avec l'IA"}
        </Button>
        {message && (
          <Alert variant={message.kind === "error" ? "destructive" : "default"}>
            {message.kind === "error" ? <CircleAlertIcon /> : <InfoIcon />}
            <AlertDescription>{message.text}</AlertDescription>
          </Alert>
        )}

        <div className="space-y-4">
          {[...groups].map(([group, entries]) => (
            <div key={group}>
              <p className="eyebrow text-[10px]">{group}</p>
              <ul className="mt-1.5 space-y-0.5">
                {entries.map((n) => {
                  const pick = selected.get(normKey(n.code));
                  const id = `norm-${normKey(n.code)}`;
                  return (
                    <li key={n.code}>
                      <label
                        htmlFor={id}
                        className="flex items-start gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted has-data-checked:bg-muted/60"
                      >
                        <Checkbox id={id} checked={!!pick} onCheckedChange={() => toggle(n.code, n.title)} className="mt-0.5 bg-background" />
                        <span className="text-sm leading-snug">
                          <span className="font-semibold">{n.code}</span>{" "}
                          <span className="text-muted-foreground">– {n.title}</span>
                          {pick?.origin === "ia" && <AiBadge />}
                          {pick?.reason && <span className="mt-0.5 block text-xs text-muted-foreground">{pick.reason}</span>}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        {extras.length > 0 && (
          <div>
            <p className="eyebrow text-[10px]">Autres textes retenus</p>
            <ul className="mt-1.5 space-y-0.5">
              {extras.map((n) => (
                <li key={n.code} className="flex items-start justify-between gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-muted">
                  <span className="leading-snug">
                    <span className="font-semibold">{n.code}</span>
                    {n.title && <span className="text-muted-foreground"> – {n.title}</span>}
                    {n.origin === "ia" ? (
                      <AiBadge />
                    ) : (
                      <Badge variant="secondary" className="ml-2 align-middle">
                        Saisie libre
                      </Badge>
                    )}
                    {n.reason && <span className="mt-0.5 block text-xs text-muted-foreground">{n.reason}</span>}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => remove(n.code)}
                    aria-label={`Retirer ${n.code}`}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <XIcon />
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <Separator />

        <div>
          <p className="text-sm font-semibold">Ajouter un texte</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Input
              value={freeCode}
              onChange={(e) => setFreeCode(e.target.value)}
              placeholder="Référence (ex. NF EN 206)"
              aria-label="Référence"
              className="w-48 bg-background"
            />
            <Input
              value={freeTitle}
              onChange={(e) => setFreeTitle(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addFree())}
              placeholder="Intitulé"
              aria-label="Intitulé"
              className="min-w-48 flex-1 bg-background"
            />
            <Button type="button" variant="outline" onClick={addFree} disabled={!freeCode.trim()}>
              <PlusIcon />
              Ajouter
            </Button>
          </div>
        </div>
      </div>
    </Panel>
  );
}

function AiBadge() {
  return (
    <Badge className="ml-2 gap-1 bg-brand-soft align-middle text-brand-ink">
      <SparklesIcon className="size-3" />
      IA
    </Badge>
  );
}
