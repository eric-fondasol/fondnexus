import "server-only";
import type { ClientSecretCredential } from "@azure/identity";
import type { ConnectionSettings } from "@microsoft/agents-copilotstudio-client";
import { AIUserFacingError } from "@/lib/ai/client";

/**
 * Agent Copilot Studio de CYRANO (nom dans Copilot Studio : « Fondgenius ») (AI_PROVIDER="copilotstudio").
 *
 * Authentification d'application (client credentials) : l'application Entra
 * « fondgenius » (inscription Entra de CYRANO) doit avoir la permission d'application
 * Power Platform API › CopilotStudio.Copilots.Invoke, avec consentement administrateur.
 * Par défaut on réutilise l'inscription de la connexion utilisateur (AUTH_MICROSOFT_ENTRA_ID_*).
 *
 * Un agent Copilot Studio n'a pas de « prompt système » côté appelant :
 * les consignes sont envoyées dans le message, avant la demande.
 *
 * Les SDK sont chargés au premier appel, pas à l'import : ils tirent des valeurs
 * aléatoires au chargement, ce que Next.js refuse pendant le pré-rendu des pages.
 */

function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Copilot Studio : variable d'environnement manquante (${name}).`);
  return value;
}

async function settings(): Promise<ConnectionSettings> {
  const { ConnectionSettings } = await import("@microsoft/agents-copilotstudio-client");
  return new ConnectionSettings({
    environmentId: required("COPILOT_STUDIO_ENVIRONMENT_ID", process.env.COPILOT_STUDIO_ENVIRONMENT_ID),
    schemaName: required("COPILOT_STUDIO_SCHEMA_NAME", process.env.COPILOT_STUDIO_SCHEMA_NAME),
  });
}

let credential: ClientSecretCredential | undefined;

async function getToken(scope: string): Promise<string> {
  const { ClientSecretCredential } = await import("@azure/identity");
  credential ??= new ClientSecretCredential(
    required("COPILOT_STUDIO_TENANT_ID", process.env.COPILOT_STUDIO_TENANT_ID),
    required(
      "COPILOT_STUDIO_CLIENT_ID ou AUTH_MICROSOFT_ENTRA_ID_ID",
      process.env.COPILOT_STUDIO_CLIENT_ID || process.env.AUTH_MICROSOFT_ENTRA_ID_ID,
    ),
    required(
      "COPILOT_STUDIO_CLIENT_SECRET ou AUTH_MICROSOFT_ENTRA_ID_SECRET",
      process.env.COPILOT_STUDIO_CLIENT_SECRET || process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET,
    ),
  );
  const token = await credential.getToken(scope);
  if (!token) throw new AIUserFacingError("Impossible d'obtenir un jeton pour l'agent Copilot Studio.");
  return token.token;
}

/**
 * Pose une question à l'agent dans une nouvelle conversation et renvoie
 * sa réponse au fil de l'eau (morceaux de texte successifs).
 */
export async function* askCopilotAgent(prompt: string): AsyncGenerator<string> {
  const { CopilotStudioClient, ScopeHelper } = await import("@microsoft/agents-copilotstudio-client");
  const { Activity, ActivityTypes } = await import("@microsoft/agents-activity");
  const connection = await settings();
  const token = await getToken(ScopeHelper.getScopeFromSettings(connection));
  const client = new CopilotStudioClient(connection, token);

  // Chaque appel est indépendant : une conversation par demande, sans message d'accueil.
  const start = await client.startConversationWithResponse({ emitStartConversationEvent: false, locale: "fr-FR" });

  const question = Activity.fromObject({ type: ActivityTypes.Message, text: prompt });

  // Les activités « typing » d'un flux portent le texte cumulé de ce flux ;
  // le message final reprend le texte complet. On n'émet que la partie nouvelle.
  let current = "";
  let messages = 0;
  for await (const activity of client.executeStreaming(question, start.conversationId)) {
    const text = activity.text ?? "";
    if (!text) continue;

    if (activity.type === ActivityTypes.Typing) {
      const streaming = activity.entities?.some((e) => e.type === "streaminfo" && e.streamType === "streaming")
        || activity.channelData?.streamType === "streaming";
      if (!streaming) continue; // « informative » : messages d'attente, pas du contenu
      if (!current && messages > 0) yield "\n\n";
      if (text.startsWith(current)) {
        yield text.slice(current.length);
        current = text;
      }
    } else if (activity.type === ActivityTypes.Message) {
      if (current && text.startsWith(current)) {
        yield text.slice(current.length);
      } else if (!current) {
        if (messages > 0) yield "\n\n";
        yield text;
      }
      current = "";
      messages++;
    }
  }

  if (messages === 0 && !current) throw new AIUserFacingError("L'agent Copilot Studio n'a renvoyé aucune réponse.");
}

/** Réponse complète de l'agent, d'un seul bloc. */
export async function askCopilotAgentText(prompt: string): Promise<string> {
  let text = "";
  for await (const chunk of askCopilotAgent(prompt)) text += chunk;
  return text;
}
