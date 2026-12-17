// Carte centrée des pages de connexion et de déconnexion.
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function AuthCard({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <div className="flex flex-1 items-center justify-center px-4 py-16">
      <Card className="w-full max-w-sm gap-6 rounded-2xl py-8 text-center">
        <CardHeader className="justify-items-center gap-3 px-8">
          <Logo className="size-14" />
          <CardTitle className="font-heading text-2xl font-extrabold tracking-tight">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="px-8">{children}</CardContent>
      </Card>
    </div>
  );
}
