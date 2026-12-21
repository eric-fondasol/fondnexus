import NextAuth from "next-auth";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";

// Connexion par les comptes Microsoft 365 du groupe (Entra ID).
// Les identifiants sont lus dans AUTH_MICROSOFT_ENTRA_ID_ID / _SECRET / _ISSUER.
// Session JWT : pas de table de session ; l'utilisateur est enregistré en base
// à la première requête qui en a besoin (voir requireUser dans lib/session.ts).
export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    MicrosoftEntraID({
      // Passées explicitement : avec des options, le fournisseur est construit tout de
      // suite et n'irait plus lire l'émetteur (tenant) dans l'environnement.
      clientId: process.env.AUTH_MICROSOFT_ENTRA_ID_ID,
      clientSecret: process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET,
      issuer: process.env.AUTH_MICROSOFT_ENTRA_ID_ISSUER,
      // Entra ne fournit pas toujours le claim `email` : repli sur preferred_username (UPN).
      profile: (profile) => ({
        id: profile.oid,
        name: profile.name,
        email: profile.email ?? profile.preferred_username,
        image: null,
      }),
    }),
  ],
  session: { strategy: "jwt" },
  // Nom de cookie propre à fondgenius : sur localhost, les cookies sont partagés entre les ports,
  // et d'autres applications Auth.js du poste (refonte-solscore…) utilisent le nom par défaut
  // avec un autre secret, ce qui effaçait la session à chaque passage de l'une à l'autre.
  cookies: {
    sessionToken: {
      name: `${process.env.AUTH_URL?.startsWith("https:") ? "__Secure-" : ""}fondgenius.session-token`,
    },
  },
  pages: { signIn: "/login" },
  events: {
    // Enregistre (ou met à jour) l'utilisateur en base à chaque connexion,
    // plutôt que pendant le rendu des pages.
    async signIn({ profile, user }) {
      const oid = typeof profile?.oid === "string" ? profile.oid : null;
      if (!oid || !user.email) return;
      const { db } = await import("@/lib/db");
      await db.user.upsert({
        where: { entraOid: oid },
        update: { email: user.email, name: user.name ?? null },
        create: { entraOid: oid, email: user.email, name: user.name ?? null },
      });
    },
  },
  callbacks: {
    jwt({ token, profile, account }) {
      // `oid` : identifiant stable de l'utilisateur dans le tenant Entra ID.
      if (profile?.oid) token.oid = profile.oid as string;
      // Gardé dans le cookie chiffré (jamais exposé à la session côté client) :
      // sert d'id_token_hint à la déconnexion Entra (voir api/sign-out).
      if (account?.id_token) token.idToken = account.id_token;
      return token;
    },
    session({ session, token }) {
      if (typeof token.oid === "string") session.user.oid = token.oid;
      return session;
    },
  },
});
