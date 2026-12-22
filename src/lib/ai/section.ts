import "server-only";
import { AI_MODEL, AI_PROVIDER, AIUserFacingError, getAIClient } from "@/lib/ai/client";
import { askCopilotAgent } from "@/lib/ai/copilot-studio";
import { ROLE } from "@/lib/ai/prompts";
import { chatTranscript, type ChatMessage } from "@/lib/chat";
import type { Mission, SectionTemplate } from "@/lib/missions";
import type { NormRef } from "@/lib/norms";

/**
 * Rédige une section du rapport à partir des notes de l'ingénieur,
 * en tenant compte de la mission, du contexte, des normes retenues
 * et des autres sections déjà écrites (cohérence, pas de redites).
 */

export type SectionDraftInput = {
  mission: Mission;
  title: string;
  brief: string;
  norms: NormRef[];
  /** `discussion` : échange préparatoire avec l'IA (mode « Discuter »), vide sinon. */
  section: SectionTemplate & { notes: string; discussion: ChatMessage[] };
  otherSections: { title: string; content: string }[];
};

const FORMAT = `Format de sortie : uniquement le texte de la section, en Markdown, sans répéter son titre (il est ajouté automatiquement). Tu peux utiliser des sous-titres de niveau ###, des listes et des tableaux quand ils aident la lecture ; quand le contenu attendu donne un plan (« Plan : ### … »), reprends ces sous-titres ###, dans cet ordre, et omets ceux qui ne s'appliquent pas au projet. N'invente aucun résultat d'essai, mesure ou valeur : s'il manque une donnée, signale-la entre crochets, par exemple [à compléter : niveau d'eau relevé]. Style : professionnel, précis et sobre, celui d'un rapport d'ingénierie ; développe les raisonnements plutôt que d'aligner des listes. Cite les normes retenues quand elles fondent une exigence ou une méthode. Pas de préambule ni de commentaire avant ou après le texte.`;

export async function* streamSection(input: SectionDraftInput): AsyncGenerator<string> {
  const norms = input.norms.length ? input.norms.map((n) => `- ${n.code} : ${n.title}`).join("\n") : "(aucune)";
  const others = input.otherSections.filter((s) => s.content.trim());
  const othersBlock = others.length
    ? others.map((s) => `### ${s.title}\n${s.content.trim()}`).join("\n\n")
    : "(aucune section rédigée pour l'instant)";

  const userContent = `Mission : ${input.mission.label} – ${input.mission.name} (NF P 94-500)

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

Section à rédiger : « ${input.section.title} »
Contenu attendu : ${input.section.guidance}

${
  input.section.discussion.length
    ? `<notes_de_l_ingenieur>
${input.section.notes.trim() || "(aucune)"}
</notes_de_l_ingenieur>

<discussion_preparatoire>
${chatTranscript(input.section.discussion)}
</discussion_preparatoire>

Rédige cette section en t'appuyant sur la discussion préparatoire avec l'ingénieur (ses réponses et décisions font foi ; tes propres suggestions ne valent que s'il les a reprises ou approuvées) et sur ses notes, en restant cohérent avec les autres sections et sans les répéter.`
    : `<notes_de_l_ingenieur>
${input.section.notes.trim() || "(aucune note : rédige une trame avec les repères [À COMPLÉTER] nécessaires)"}
</notes_de_l_ingenieur>

Rédige cette section en t'appuyant sur les notes de l'ingénieur, en restant cohérent avec les autres sections et sans les répéter.`
}`;

  if (AI_PROVIDER === "copilotstudio") {
    yield* askCopilotAgent(`${ROLE}\n\n${FORMAT}\n\n${userContent}`);
    return;
  }

  const stream = getAIClient().beta.messages.stream({
    model: AI_MODEL,
    max_tokens: 64000,
    thinking: { type: "adaptive" },
    output_config: { effort: "high" },
    system: `${ROLE}\n\n${FORMAT}`,
    messages: [{ role: "user", content: userContent }],
  });

  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
      yield event.delta.text;
    }
  }

  const final = await stream.finalMessage();
  if (final.stop_reason === "refusal") throw new AIUserFacingError("Le modèle a refusé de rédiger cette section.");
  if (final.stop_reason === "max_tokens") {
    throw new AIUserFacingError("La section a été tronquée : elle dépasse la longueur maximale d'une réponse.");
  }
}
