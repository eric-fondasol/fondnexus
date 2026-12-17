import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";

/**
 * Utilisateur connecté, ou redirection vers la page de connexion.
 * Lit la session (requête en cours) : à appeler sous un <Suspense>.
 * L'utilisateur est enregistré en base à la connexion (events.signIn dans auth.ts).
 */
export const requireUser = cache(async () => {
  const session = await auth();
  const oid = session?.user?.oid;
  if (!oid) redirect("/login");

  const user = await db.user.findUnique({ where: { entraOid: oid } });
  // Session ouverte avant l'enregistrement en base : on refait une connexion.
  if (!user) redirect("/login");
  return user;
});

/** Même chose pour les route handlers : null au lieu d'une redirection. */
export async function getUserOrNull() {
  const session = await auth();
  const oid = session?.user?.oid;
  if (!oid) return null;
  return db.user.findUnique({ where: { entraOid: oid } });
}
