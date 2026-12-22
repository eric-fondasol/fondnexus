// Logo CYRANO « C-globe » : le globe Fondasol (même dessin que Fondacheck et Pilotage Compétences)
// découpé en C. Grille de 48 ; identifiants uniques, plusieurs logos peuvent cohabiter.
import { useId } from "react";
import { cn } from "@/lib/utils";

/** Anneau ouvert à droite (rayons 22 et 10,6) qui sert de découpe au globe. */
const C_RING = "M40.85 9.86A22 22 0 1 0 40.85 38.14L32.4 30.6A10.6 10.6 0 1 1 32.4 17.4Z";

export function Logo({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={cn("size-8 shrink-0", className)}>
      <defs>
        <clipPath id={`${id}c`}><path d={C_RING} /></clipPath>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8f9397" /><stop offset="1" stopColor="#d9dbdd" /></linearGradient>
      </defs>
      <g clipPath={`url(#${id}c)`}>
        <rect width="48" height="48" fill="#f49d00" />
        <path d="M0 30.9C17.8 23.4 33.75 20.2 48 19.2V48H0Z" fill={`url(#${id}g)`} />
        <path d="M0 30.9C17.8 23.4 33.75 20.2 48 19.2M0 41.25C17.8 37 33.75 33.75 48 30.9" stroke="#fff" strokeWidth={1.5} fill="none" />
      </g>
    </svg>
  );
}
