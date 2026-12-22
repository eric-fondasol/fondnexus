import Link from "next/link";
import { AuthCard } from "@/components/auth-card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function SignedOutPage() {
  return (
    <AuthCard
      eyebrow="Déconnexion"
      title="Vous êtes déconnecté"
      description="Votre session CYRANO et votre session Microsoft ont été fermées. À bientôt !"
    >
      <Link
        href="/login"
        className={cn(buttonVariants({ variant: "brand", size: "lg" }), "h-12 w-full rounded-xl text-[15px]")}
      >
        Se reconnecter
      </Link>
    </AuthCard>
  );
}
