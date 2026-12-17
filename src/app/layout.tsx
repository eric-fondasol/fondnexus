import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { LogOutIcon } from "lucide-react";
import { auth } from "@/auth";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";
import "@fontsource-variable/montserrat";
import "@fontsource-variable/roboto";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";

export const metadata: Metadata = {
  title: "fondgenius",
  description: "Rédaction de rapports de mission géotechnique assistée par IA",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr">
      <body className="flex min-h-dvh flex-col">
        <TooltipProvider>
          <header className="sticky top-0 z-40 border-b border-border bg-card text-foreground print:hidden">
            <div className="flex h-16 w-full items-center gap-4 px-4 sm:px-6">
              <Link
                href="/"
                className="flex shrink-0 items-center gap-2.5 font-heading text-lg font-extrabold tracking-tight whitespace-nowrap"
                aria-label="fondgenius, mes rapports"
              >
                <Logo />
                <span>
                  fond<span className="text-brand">genius</span>
                </span>
                <span className="hidden font-mono text-[10px] font-medium tracking-[0.12em] text-muted-foreground uppercase lg:inline">
                  Rapports de mission géotechnique
                </span>
              </Link>
              <div className="ml-auto flex min-w-0 items-center gap-2">
                <Suspense>
                  <UserMenu />
                </Suspense>
              </div>
            </div>
          </header>
          <main className="flex flex-1 flex-col">{children}</main>
        </TooltipProvider>
      </body>
    </html>
  );
}

function initials(name: string) {
  return name
    .split(/[\s.@_-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}

async function UserMenu() {
  const session = await auth();
  if (!session?.user) return null;
  const name = session.user.name ?? session.user.email ?? "";
  return (
    <>
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-bold text-brand-ink">
        {initials(name)}
      </span>
      <span className="hidden truncate text-sm font-semibold sm:inline">{name}</span>
      {/* Déconnexion complète (fondgenius + Microsoft) : voir api/sign-out */}
      <form method="post" action="/api/sign-out">
        <Button type="submit" variant="ghost" size="sm" className="text-muted-foreground">
          <LogOutIcon />
          <span className="hidden md:inline">Se déconnecter</span>
        </Button>
      </form>
    </>
  );
}
