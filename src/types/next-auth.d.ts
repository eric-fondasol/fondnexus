import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: { oid?: string } & DefaultSession["user"];
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    oid?: string;
    /** Jeton d'identité Entra, utilisé comme id_token_hint à la déconnexion. */
    idToken?: string;
  }
}
