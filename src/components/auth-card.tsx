// Mise en page des pages de connexion et de déconnexion : volet de présentation de CYRANO
// (anthracite, à gauche sur grand écran, en bandeau sur mobile) et carte d'action à droite.
import type { ReactNode } from "react";
import { BookCheckIcon, LayoutListIcon, SparklesIcon } from "lucide-react";
import { Logo } from "@/components/logo";

const POINTS = [
  {
    icon: LayoutListIcon,
    title: "La structure de vos missions",
    text: "G1 à G5 selon la NF P 94-500, et la trame Fondasol pour le G2 AVP.",
  },
  {
    icon: SparklesIcon,
    title: "Rédigé avec vous",
    text: "Vos notes deviennent un texte d'ingénieur ; vous gardez la main sur chaque section.",
  },
  {
    icon: BookCheckIcon,
    title: "Normes et référentiel",
    text: "Les normes retenues fondent chaque exigence citée dans le rapport.",
  },
];

export function AuthCard({
  eyebrow,
  title,
  description,
  children,
  footer,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="grid min-h-[calc(100dvh-4rem)] flex-1 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <BrandPanel />
      <div className="flex items-center justify-center px-4 py-10 sm:px-8 lg:py-16">
        <div className="w-full max-w-[400px]">
          {eyebrow && <div className="eyebrow">{eyebrow}</div>}
          <h1 className="mt-2 font-heading text-[clamp(1.9rem,1.4rem+1.6vw,2.6rem)] leading-[1.02] font-extrabold tracking-[-0.035em]">
            {title}
          </h1>
          <p className="mt-3 text-[15px] text-muted-foreground">{description}</p>
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 border-t pt-5 text-[13px] leading-relaxed text-muted-foreground">{footer}</div>}
        </div>
      </div>
    </div>
  );
}

function BrandPanel() {
  return (
    <aside className="relative overflow-hidden bg-ink px-6 py-8 text-white sm:px-10 lg:px-14 lg:py-14">
      {/* Le C-globe de CYRANO, en filigrane */}
      <Logo className="pointer-events-none absolute -right-36 -bottom-40 hidden size-[620px] opacity-[0.1] lg:block" />

      <div className="relative flex h-full flex-col">
        {/* Le logo et le nom figurent déjà dans l'en-tête de l'application */}
        <div className="lg:mt-auto">
          <div className="font-mono text-[10.5px] tracking-[0.14em] text-brand-fill uppercase">Groupe Fondasol</div>
          <h2 className="mt-3 max-w-[18ch] font-heading text-[clamp(1.6rem,1.1rem+2vw,2.9rem)] leading-[1.02] font-extrabold tracking-[-0.035em]">
            Vos rapports de mission <span className="text-brand-fill">géotechnique</span>, rédigés avec méthode.
          </h2>
        </div>

        <ul className="mt-8 hidden max-w-[46ch] space-y-5 sm:block lg:mt-10">
          {POINTS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-3.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/8 text-brand-fill ring-1 ring-white/10">
                <Icon className="size-[18px]" />
              </span>
              <span>
                <span className="block font-heading text-[15px] font-bold">{title}</span>
                <span className="mt-0.5 block text-[13.5px] leading-snug text-white/65">{text}</span>
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-10 hidden font-mono text-[10.5px] tracking-[0.12em] text-white/40 uppercase lg:mt-auto lg:block lg:pt-14">
          NF P 94-500 · Missions G1 à G5
        </div>
      </div>
    </aside>
  );
}
