import Link from "next/link";
import { AuthCard } from "@/components/auth-card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function SignedOutPage() {
  return (
    <AuthCard title="Vous êtes déconnecté" description="Votre session Microsoft a également été fermée.">
      <Link href="/login" className={cn(buttonVariants({ variant: "brand", size: "lg" }), "h-10 w-full")}>
        Se reconnecter
      </Link>
    </AuthCard>
  );
}
