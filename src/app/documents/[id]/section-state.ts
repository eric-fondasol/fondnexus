import { parseChat, type ChatMessage } from "@/lib/chat";

/** État d'une section dans l'espace de rédaction. */
export type SectionState = {
  id: string;
  key: string;
  title: string;
  /** AI : notes puis rédaction par l'IA · MANUAL : saisie libre · CHAT : discussion avec l'IA puis rédaction. */
  mode: "AI" | "MANUAL" | "CHAT";
  notes: string;
  content: string;
  /** Affichée dans le rapport. Masquée : reste éditable ici, mais sort de l'aperçu et de la numérotation. */
  visible: boolean;
  /** Discussion avec l'IA (mode CHAT). */
  chat: ChatMessage[];
};

type SectionRow = Omit<SectionState, "chat"> & { chat: unknown };

/** Ligne de la table Section (Prisma) → état côté client. */
export function toSectionState({ id, key, title, mode, notes, content, visible, chat }: SectionRow): SectionState {
  return { id, key, title, mode, notes, content, visible, chat: parseChat(chat) };
}
