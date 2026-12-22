import { Suspense } from "react";
import { CircleAlertIcon, LockKeyholeIcon } from "lucide-react";
import { signIn } from "@/auth";
import { AuthCard } from "@/components/auth-card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

/** Messages pour les erreurs qu'Auth.js renvoie sur la page de connexion (?error=…). */
const ERRORS: Record<string, string> = {
  AccessDenied: "Accès refusé. Vérifiez que vous utilisez bien votre compte Fondasol.",
  Configuration: "La connexion est momentanément indisponible. Si le problème persiste, contactez l'assistance informatique.",
  Verification: "Le lien de connexion a expiré. Recommencez.",
};
const DEFAULT_ERROR = "La connexion n'a pas abouti. Réessayez ; si le problème persiste, contactez l'assistance informatique.";

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <AuthCard
      eyebrow="Connexion"
      title="Bienvenue sur CYRANO"
      description="Connectez-vous avec votre compte Microsoft Fondasol pour retrouver vos rapports."
      footer={
        <span className="flex gap-2.5">
          <LockKeyholeIcon className="mt-0.5 size-4 shrink-0" />
          <span>
            Accès réservé aux collaborateurs du Groupe Fondasol. La connexion passe par Microsoft : CYRANO ne voit ni ne
            conserve votre mot de passe.
          </span>
        </span>
      }
    >
      <Suspense fallback={<div className="h-12" />}>
        <SignIn searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}

async function SignIn({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { callbackUrl, error } = await searchParams;
  // N'accepte qu'un chemin interne, pour éviter les redirections vers un autre site.
  const redirectTo =
    typeof callbackUrl === "string" && callbackUrl.startsWith("/") && !callbackUrl.startsWith("//")
      ? callbackUrl
      : "/";
  const errorMessage = typeof error === "string" ? (ERRORS[error] ?? DEFAULT_ERROR) : null;

  return (
    <div className="space-y-4">
      {errorMessage && (
        <Alert variant="destructive" className="rounded-xl">
          <CircleAlertIcon />
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}
      <form
        action={async () => {
          "use server";
          await signIn("microsoft-entra-id", { redirectTo });
        }}
      >
        <Button type="submit" variant="brand" size="lg" className="h-12 w-full gap-3 rounded-xl text-[15px]">
          <MicrosoftLogo />
          Se connecter avec Microsoft
        </Button>
      </form>
    </div>
  );
}

/** Logo Microsoft (quatre carrés), sur fond blanc pour rester lisible sur le bouton orange. */
function MicrosoftLogo() {
  return (
    <span className="grid size-6 place-items-center rounded-md bg-white">
      <svg viewBox="0 0 21 21" aria-hidden className="size-3.5">
        <rect x="0" y="0" width="10" height="10" fill="#f25022" />
        <rect x="11" y="0" width="10" height="10" fill="#7fba00" />
        <rect x="0" y="11" width="10" height="10" fill="#00a4ef" />
        <rect x="11" y="11" width="10" height="10" fill="#ffb900" />
      </svg>
    </span>
  );
}
