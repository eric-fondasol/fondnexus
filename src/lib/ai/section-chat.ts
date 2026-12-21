import "server-only";
import { AI_MODEL, AI_PROVIDER, AIUserFacingError, getAIClient } from "@/lib/ai/client";
import { askCopilotAgent } from "@/lib/ai/copilot-studio";
import { ROLE } from "@/lib/ai/prompts";
import { chatTranscript, type ChatMessage } from "@/lib/chat";
import type { Mission, SectionTemplate } from "@/lib/missions";
import type { NormRef } from "@/lib/norms";

/**
 * Discussion avec l'IA pour préparer une section (mode « Discuter ») :
 * l'IA aide l'ingénieur à affiner sa réflexion avant la rédaction.
 */

export type SectionChatInput = {
  mission: Mission;
  title: string;
  brief: string;
  norms: NormRef[];
  section: SectionTemplate & { notes: string; content: string };
  otherSections: { title: string; content: string }[];
  /** Discussion jusqu'ici, dernier message de l'ingénieur compris. */
  messages: ChatMessage[];
};

const CHAT_RULES = `Tu prépares avec l'ingénieur une section de son rapport, en discutant avec lui. Ton rôle :
- poser des questions ciblées sur les informations qui manquent pour rédiger la section (une à trois à la fois, les plus utiles d'abord) ;
- signaler les incohérences ou les points à vérifier entre ce qu'il dit, le contexte du projet et les autres sections ;
- proposer des pistes d'analyse, de méthode ou de structure, en citant les normes retenues quand elles s'appliquent ;
- répondre à ses questions de façon précise et argumentée.

Réponds de façon concise, en français, comme un confrère expérimenté. Ne rédige pas la section entière : elle sera rédigée à partir de cette discussion quand l'ingénieur le demandera. Si l'ingénieur te demande explicitement une proposition de texte, tu peux en donner un extrait.`;

function contextBlock(input: SectionChatInput): string {
  const norms = input.norms.length ? input.norms.map((n) => `- ${n.code} : ${n.title}`).join("\n") : "(aucune)";
  const others = input.otherSections.filter((s) => s.content.trim());
  const othersBlock = others.length
    ? others.map((s) => `### ${s.title}\n${s.content.trim()}`).join("\n\n")
    : "(aucune section rédigée pour l'instant)";

  return `Mission : ${input.mission.label} – ${input.mission.name} (NF P 94-500)

<titre_du_rapport>${input.title}</titre_du_rapport>

<contexte_du_projet>
${input.brief || "(non renseigné)"}
</contexte_du_projet>

<normes_retenues>
${norms}
</normes_retenues>

<autres_sections_deja_redigees>
${othersBlock}
</autres_sections_deja_redigees>

Section préparée : « ${input.section.title} »
Contenu attendu : ${input.section.guidance}

<notes_de_l_ingenieur>
${input.section.notes.trim() || "(aucune)"}
</notes_de_l_ingenieur>

<texte_actuel_de_la_section>
${input.section.content.trim() || "(pas encore rédigée)"}
</texte_actuel_de_la_section>`;
}

/** Réponse de l'IA au dernier message de l'ingénieur, au fil de l'eau. */
export async function* streamSectionChat(input: SectionChatInput): AsyncGenerator<string> {
  const context = contextBlock(input);

  if (AI_PROVIDER === "copilotstudio") {
    // Une conversation par appel côté agent : on lui redonne toute la discussion.
    const history = input.messages.slice(0, -1);
    const last = input.messages.at(-1)!;
    yield* askCopilotAgent(`${ROLE}

${CHAT_RULES}

${context}

<discussion_jusqu_ici>
${history.length ? chatTranscript(history) : "(début de la discussion)"}
</discussion_jusqu_ici>

Message de l'ingénieur, auquel tu réponds :
${last.content}`);
    return;
  }

  // Claude : le contexte du rapport en tête du premier message, puis la discussion telle quelle.
  const [first, ...rest] = input.messages;
  const messages = [
    { role: first.role, content: `${context}\n\n${first.content}` },
    ...rest.map((m) => ({ role: m.role, content: m.content })),
  ];

  const stream = getAIClient().beta.messages.stream({
    model: AI_MODEL,
    max_tokens: 16000,
    thinking: { type: "adaptive" },
    output_config: { effort: "medium" },
    system: `${ROLE}\n\n${CHAT_RULES}`,
    messages,
  });

  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
      yield event.delta.text;
    }
  }

  const final = await stream.finalMessage();
  if (final.stop_reason === "refusal") throw new AIUserFacingError("Le modèle a refusé de répondre à ce message.");
}
