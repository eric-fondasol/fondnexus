"use client";

import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { CircleAlertIcon, Loader2Icon, MessagesSquareIcon, SendHorizontalIcon, SparklesIcon, Trash2Icon } from "lucide-react";
import type { ChatMessage } from "@/lib/chat";
import { CHAT_MESSAGE_MAX } from "@/lib/chat";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

/** Premiers messages proposés quand la discussion est vide. */
const STARTERS = [
  "Pose-moi les questions nécessaires pour rédiger cette section.",
  "Quels points dois-je absolument traiter ici ?",
  "Voici ce que je sais : ",
];

/**
 * Mode « Discuter » d'une section : l'ingénieur échange avec l'IA pour affiner sa réflexion,
 * puis fait rédiger la section à partir de la discussion.
 */
export function SectionChat({
  sectionTitle,
  messages,
  waiting,
  busy,
  error,
  filled,
  generating,
  onSend,
  onClear,
  onGenerate,
}: {
  sectionTitle: string;
  messages: ChatMessage[];
  /** L'IA répond à cette discussion. */
  waiting: boolean;
  /** L'IA travaille (ici ou ailleurs) : pas de nouvel envoi. */
  busy: boolean;
  error?: string;
  filled: boolean;
  generating: boolean;
  onSend: (message: string) => Promise<boolean>;
  onClear: () => void;
  onGenerate: () => void;
}) {
  const [draft, setDraft] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Suit la réponse en cours : la liste reste calée sur le dernier message.
  const lastLength = messages.at(-1)?.content.length ?? 0;
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages.length, lastLength]);

  const send = async () => {
    const message = draft.trim();
    if (!message || busy) return;
    setDraft("");
    const ok = await onSend(message);
    if (!ok) setDraft(message); // échec : le message est rendu pour un nouvel essai
    inputRef.current?.focus();
  };

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-xl border border-border bg-background">
        <div ref={listRef} className="max-h-[28rem] min-h-32 space-y-3 overflow-y-auto p-3" aria-live="polite">
          {messages.length === 0 ? (
            <div className="grid place-items-center gap-3 py-4 text-center">
              <span className="grid size-9 place-items-center rounded-full bg-brand-soft text-brand-ink">
                <MessagesSquareIcon className="size-4" />
              </span>
              <p className="max-w-[46ch] text-sm text-muted-foreground">
                Affinez votre réflexion sur « {sectionTitle} » avec l&apos;IA : elle connaît le projet, les normes et les
                autres sections, pose des questions et signale ce qui manque.
              </p>
              <div className="flex flex-wrap justify-center gap-1.5">
                {STARTERS.map((starter) => (
                  <button
                    key={starter}
                    type="button"
                    onClick={() => {
                      setDraft(starter);
                      inputRef.current?.focus();
                    }}
                    className="rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink"
                  >
                    {starter.trim()}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m, i) => (
              <div key={i} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                <div
                  className={cn(
                    "max-w-[85%] rounded-2xl px-3.5 py-2 text-sm",
                    m.role === "user"
                      ? "rounded-br-md bg-ink text-white whitespace-pre-wrap"
                      : "rounded-bl-md bg-secondary text-foreground",
                  )}
                >
                  {m.role === "user" ? (
                    m.content
                  ) : m.content ? (
                    <div className="prose prose-sm max-w-none prose-p:my-1.5 prose-ul:my-1.5 prose-ol:my-1.5 prose-li:my-0.5">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
                    </div>
                  ) : (
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <Loader2Icon className="size-3.5 animate-spin" />
                      L&apos;IA réfléchit…
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <form
          className="flex items-end gap-2 border-t border-border bg-card p-2"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <Textarea
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              // Entrée envoie, Maj+Entrée va à la ligne.
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send();
              }
            }}
            rows={2}
            maxLength={CHAT_MESSAGE_MAX}
            placeholder="Votre message… (Entrée pour envoyer, Maj+Entrée pour aller à la ligne)"
            aria-label={`Message à l'IA sur « ${sectionTitle} »`}
            className="max-h-40 min-h-10 resize-none border-0 bg-transparent shadow-none focus-visible:ring-0"
          />
          <Button
            type="submit"
            variant="brand"
            size="icon-lg"
            disabled={busy || !draft.trim()}
            aria-label="Envoyer"
            title="Envoyer"
          >
            {waiting ? <Loader2Icon className="animate-spin" /> : <SendHorizontalIcon />}
          </Button>
        </form>
      </div>

      {error && (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="brand"
          onClick={onGenerate}
          disabled={busy || messages.length === 0}
          className="h-9 px-3.5"
          title={messages.length === 0 ? "Discutez d'abord avec l'IA" : undefined}
        >
          {generating ? <Loader2Icon className="animate-spin" /> : <SparklesIcon />}
          {generating
            ? "Rédaction en cours…"
            : filled
              ? "Réécrire à partir de la discussion"
              : "Rédiger à partir de la discussion"}
        </Button>
        {messages.length > 0 && (
          <Button type="button" variant="ghost" onClick={onClear} disabled={busy} className="text-muted-foreground">
            <Trash2Icon />
            Effacer la discussion
          </Button>
        )}
      </div>
    </div>
  );
}
