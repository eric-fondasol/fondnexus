import "server-only";
import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { AI_MODEL, AI_PROVIDER, AIUserFacingError, getAIClient } from "@/lib/ai/client";
import { askCopilotAgentText } from "@/lib/ai/copilot-studio";
import { ROLE } from "@/lib/ai/prompts";
import type { Mission } from "@/lib/missions";
import { NORM_CATALOG, normKey, type NormRef } from "@/lib/norms";

/**
 * Propose les normes applicables au rapport, à partir de la mission et du contexte du projet.
 * L'IA choisit en priorité dans le catalogue ; elle peut suggérer d'autres textes, signalés comme tels.
 */

const SuggestionSchema = z.object({
  fromCatalog: z.array(
    z.object({
      code: z.string().describe("Code exact d'une norme du catalogue."),
      reason: z.string().describe("Pourquoi elle s'applique à ce projet, en une phrase."),
    }),
  ),
  others: z.array(
    z.object({
      code: z.string(),
      title: z.string(),
      reason: z.string().describe("Pourquoi elle s'applique, en une phrase."),
    }),
  ),
});

export async function suggestNorms(input: { mission: Mission; title: string; brief: string }): Promise<NormRef[]> {
  const catalog = NORM_CATALOG.map((n) => `- ${n.code} : ${n.title}`).join("\n");

  const userContent = `Mission : ${input.mission.label} – ${input.mission.name}
Sections prévues dans le rapport : ${input.mission.sections.map((s) => s.title).join(" ; ")}

<titre>${input.title}</titre>

<contexte_du_projet>
${input.brief || "(non renseigné)"}
</contexte_du_projet>

<catalogue_de_normes>
${catalog}
</catalogue_de_normes>

Quelles normes et quels textes faut-il citer dans le référentiel normatif de ce rapport ?
Choisis dans le catalogue celles qui s'appliquent réellement à cette mission et à ce projet (pas toutes par principe). Dans "others", ajoute seulement les textes indispensables absents du catalogue, avec leur code exact ; laisse la liste vide si le catalogue suffit.`;

  const suggestion = AI_PROVIDER === "copilotstudio" ? await askAgent(userContent) : await askClaude(userContent);

  const byKey = new Map(NORM_CATALOG.map((n) => [normKey(n.code), n]));
  const result: NormRef[] = [];
  const seen = new Set<string>();

  for (const pick of suggestion.fromCatalog) {
    const entry = byKey.get(normKey(pick.code));
    if (!entry || seen.has(normKey(entry.code))) continue; // code hors catalogue : ignoré
    seen.add(normKey(entry.code));
    result.push({ code: entry.code, title: entry.title, origin: "ia", reason: pick.reason });
  }
  for (const other of suggestion.others) {
    const key = normKey(other.code);
    if (!other.code.trim() || seen.has(key)) continue;
    seen.add(key);
    result.push({ code: other.code.trim(), title: other.title.trim(), origin: "ia", reason: `${other.reason} (hors catalogue : à vérifier)` });
  }
  return result;
}

type Suggestion = z.infer<typeof SuggestionSchema>;

async function askClaude(userContent: string): Promise<Suggestion> {
  const message = await getAIClient().beta.messages.parse({
    model: AI_MODEL,
    max_tokens: 16000,
    thinking: { type: "adaptive" },
    output_config: { effort: "medium", format: betaZodOutputFormat(SuggestionSchema) },
    system: ROLE,
    messages: [{ role: "user", content: userContent }],
  });

  if (message.stop_reason === "refusal") throw new AIUserFacingError("Le modèle a refusé de traiter cette demande.");
  if (!message.parsed_output) {
    throw new AIUserFacingError(`Réponse du modèle inexploitable (stop_reason : ${message.stop_reason}).`);
  }
  return message.parsed_output;
}

/** L'agent Copilot Studio n'a pas de sortie structurée : on lui demande du JSON et on le valide. */
async function askAgent(userContent: string): Promise<Suggestion> {
  const answer = await askCopilotAgentText(`${ROLE}

${userContent}

Réponds uniquement par un objet JSON, sans texte autour, de la forme :
{"fromCatalog":[{"code":"…","reason":"…"}],"others":[{"code":"…","title":"…","reason":"…"}]}`);

  const json = answer.slice(answer.indexOf("{"), answer.lastIndexOf("}") + 1);
  try {
    return SuggestionSchema.parse(JSON.parse(json));
  } catch {
    throw new AIUserFacingError("Réponse de l'agent inexploitable : JSON attendu.");
  }
}
