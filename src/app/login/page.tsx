import { Suspense } from "react";
import { signIn } from "@/auth";
import { AuthCard } from "@/components/auth-card";
import { Button } from "@/components/ui/button";

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <AuthCard title="Connexion" description="Utilisez votre compte Microsoft Fondasol.">
      <Suspense fallback={<div className="h-10" />}>
        <SignInButton searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}

async function SignInButton({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { callbackUrl } = await searchParams;
  // N'accepte qu'un chemin interne, pour éviter les redirections vers un autre site.
  const redirectTo =
    typeof callbackUrl === "string" && callbackUrl.startsWith("/") && !callbackUrl.startsWith("//")
      ? callbackUrl
      : "/";

  return (
    <form
      action={async () => {
        "use server";
        await signIn("microsoft-entra-id", { redirectTo });
      }}
    >
      <Button type="submit" variant="brand" size="lg" className="h-10 w-full">
        Se connecter avec Microsoft
      </Button>
    </form>
  );
}
