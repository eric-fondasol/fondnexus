// Logo fondgenius : globe Fondasol (même dessin que Fondacheck et Pilotage Compétences) et lignes de texte d'un rapport.
// Identifiants uniques : plusieurs logos peuvent cohabiter.
import { useId } from "react";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 512 512" aria-hidden className={cn("size-8 shrink-0", className)}>
      <defs>
        <clipPath id={`${id}c`}><circle cx="256" cy="256" r="236" /></clipPath>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8f9397" /><stop offset="1" stopColor="#d9dbdd" /></linearGradient>
      </defs>
      <g clipPath={`url(#${id}c)`}>
        <rect width="512" height="512" fill="#f49d00" />
        <path d="M0 330C190 250 360 215 512 205V512H0Z" fill={`url(#${id}g)`} />
        <path d="M0 330C190 250 360 215 512 205M0 440C190 395 360 360 512 330" stroke="#fff" strokeWidth={14} fill="none" />
      </g>
      <path d="M150 170H362M150 256H362M150 342H280" fill="none" stroke="#393939" strokeWidth={52} strokeLinecap="round" />
    </svg>
  );
}
