import "server-only";
import Anthropic, { betaRefusalFallbackMiddleware } from "@anthropic-ai/sdk";
import { AnthropicFoundry } from "@anthropic-ai/foundry-sdk";
import { DefaultAzureCredential, getBearerTokenProvider } from "@azure/identity";

/**
 * Point d'entrée unique vers le modèle d'IA.
 *
 * AI_PROVIDER="foundry"  : Claude via Microsoft Foundry (cible du groupe, région UE).
 * AI_PROVIDER="anthropic": API Claude directe (pratique en développement).
 * AI_PROVIDER="copilotstudio": agent Copilot Studio (module copilot-studio.ts, pas ce client).
 *
 * Les deux clients exposent la même API Messages : le reste de l'application
 * ne dépend que de ce module et ignore quel fournisseur est utilisé.
 */

export const AI_MODEL = process.env.AI_MODEL || "claude-opus-5-5";

/** "foundry" (défaut), "anthropic" ou "copilotstudio" (agent Copilot Studio, voir copilot-studio.ts). */
export const AI_PROVIDER = process.env.AI_PROVIDER ?? "foundry";

/** Ce dont l'application a besoin, commun au client Anthropic et au client Foundry. */
export type AIClient = {
  beta: { messages: Pick<Anthropic["beta"]["messages"], "parse" | "stream"> };
};

let client: AIClient | undefined;

export function getAIClient(): AIClient {
  if (client) return client;

  // Si le modèle refuse une requête (classifieurs de sécurité), la même requête
  // est rejouée sur le modèle de secours. Foundry ne propose pas la version
  // serveur de ce mécanisme : c'est donc le middleware côté client qui s'en charge.
  const fallbackModel = process.env.AI_FALLBACK_MODEL;
  const middleware = fallbackModel
    ? [betaRefusalFallbackMiddleware([{ model: fallbackModel }])]
    : [];

  const provider = AI_PROVIDER;
  let created: AIClient;
  if (provider === "anthropic") {
    created = new Anthropic({ middleware });
  } else if (provider === "foundry") {
    // Sans clé, authentification Entra ID : identité managée en production,
    // `az login` sur un poste de développement.
    const useEntraId = !process.env.ANTHROPIC_FOUNDRY_API_KEY;
    created = new AnthropicFoundry({
      middleware,
      ...(useEntraId && {
        azureADTokenProvider: getBearerTokenProvider(
          new DefaultAzureCredential(),
          "https://ai.azure.com/.default",
        ),
      }),
    });
  } else {
    throw new Error(`AI_PROVIDER inconnu : "${provider}" (attendu : foundry ou anthropic)`);
  }
  client = created;
  return created;
}

/** Erreur dont le message peut être montré tel quel à l'utilisateur. */
export class AIUserFacingError extends Error {}

/** Message lisible pour l'utilisateur quand l'appel au modèle échoue. */
export function describeAIError(error: unknown): string {
  if (error instanceof AIUserFacingError) return error.message;
  // Erreurs du SDK Copilot Studio (« Copilot Studio request failed with status 403 Forbidden »).
  const copilot = error instanceof Error && /Copilot Studio request failed with status (\d+)/.exec(error.message);
  if (copilot) {
    const status = Number(copilot[1]);
    if (status === 401 || status === 403) {
      return `L'agent Copilot Studio a refusé l'accès (${status}). L'application Entra « fondgenius » doit avoir la permission d'application Power Platform API › CopilotStudio.Copilots.Invoke, avec consentement administrateur.`;
    }
    if (status === 404) return "Agent Copilot Studio introuvable (404) : vérifiez l'environnement, le nom de schéma et que l'agent est publié.";
    return `L'agent Copilot Studio a renvoyé une erreur (${status}).`;
  }
  if (error instanceof Error && error.message.startsWith("Copilot Studio")) return error.message;
  if (error instanceof Anthropic.RateLimitError) {
    return "Le service d'IA est saturé. Réessayez dans une minute.";
  }
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
    return "Le service d'IA a refusé l'authentification. Vérifiez la configuration (clé ou droits Entra ID).";
  }
  if (error instanceof Anthropic.NotFoundError) {
    return `Le modèle « ${AI_MODEL} » est introuvable. Vérifiez le nom du déploiement (AI_MODEL).`;
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return "Impossible de joindre le service d'IA. Vérifiez la connexion réseau.";
  }
  if (error instanceof Anthropic.APIError) {
    return `Le service d'IA a renvoyé une erreur (${error.status ?? "inconnue"}).`;
  }
  return "Une erreur inattendue s'est produite pendant l'appel au service d'IA.";
}
