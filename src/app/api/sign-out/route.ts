import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { signOut } from "@/auth";

/** Page affichée après la déconnexion Microsoft (doit être déclarée dans l'app Entra). */
const SIGNED_OUT_PATH = "/deconnecte";

/**
 * Déconnexion complète : supprime la session fondnexus, puis renvoie vers la
 * déconnexion Microsoft Entra, qui ramène ensuite sur /deconnecte.
 * Sans la seconde étape, la session Microsoft resterait ouverte et la connexion
 * suivante se ferait sans rien demander.
 */
export async function POST(request: Request) {
  const appUrl = process.env.AUTH_URL ?? new URL(request.url).origin;

  // Refuse les formulaires postés depuis un autre site.
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(appUrl).origin) {
    return new Response("Origine refusée", { status: 403 });
  }

  const token = await getToken({
    req: request,
    secret: process.env.AUTH_SECRET,
    secureCookie: appUrl.startsWith("https://"),
  });
  await signOut({ redirect: false });

  const tenantIssuer = process.env.AUTH_MICROSOFT_ENTRA_ID_ISSUER ?? "";
  const tenantId = tenantIssuer.match(/microsoftonline\.com\/([^/]+)\//)?.[1] ?? "organizations";
  const logoutUrl = new URL(`https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/logout`);
  logoutUrl.searchParams.set("client_id", process.env.AUTH_MICROSOFT_ENTRA_ID_ID ?? "");
  logoutUrl.searchParams.set("post_logout_redirect_uri", new URL(SIGNED_OUT_PATH, appUrl).toString());
  if (token?.idToken) logoutUrl.searchParams.set("id_token_hint", token.idToken);

  // 303 : le navigateur suit la redirection en GET.
  return NextResponse.redirect(logoutUrl, 303);
}
