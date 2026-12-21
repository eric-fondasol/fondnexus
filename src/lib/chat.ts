import { z } from "zod";

/** Message de la discussion avec l'IA sur une section (mode « Discuter »). */
export type ChatMessage = { role: "user" | "assistant"; content: string };

const ChatSchema = z.array(
  z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string(),
  }),
);

/** Discussion lue en base (colonne JSON) ; tout contenu inattendu donne une discussion vide. */
export function parseChat(value: unknown): ChatMessage[] {
  const parsed = ChatSchema.safeParse(value);
  return parsed.success ? parsed.data : [];
}

/** La discussion en texte, pour la donner à l'IA en un seul bloc. */
export function chatTranscript(messages: ChatMessage[]): string {
  return messages
    .map((m) => `${m.role === "user" ? "Ingénieur" : "Assistant"} : ${m.content.trim()}`)
    .join("\n\n");
}

/** Longueurs maximales acceptées (un message, et la discussion entière en nombre de messages). */
export const CHAT_MESSAGE_MAX = 20000;
export const CHAT_MAX_MESSAGES = 200;
