"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Volet ouvert ou replié, retenu dans le navigateur (localStorage) pour tous les rapports.
 * null : pas encore de choix de l'utilisateur, l'affichage par défaut s'applique.
 */
export type PanelPref = "open" | "closed" | null;

const EVENT = "fondgenius:panel-pref";
/** Repli si le stockage du navigateur est indisponible : le choix vaut pour la session en cours. */
const memory = new Map<string, "open" | "closed">();

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange); // autres onglets
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function read(key: string): PanelPref {
  try {
    const value = localStorage.getItem(key);
    return value === "open" || value === "closed" ? value : null;
  } catch {
    return memory.get(key) ?? null; // stockage indisponible (navigation privée stricte…)
  }
}

export function usePanelPref(name: string): [PanelPref, (value: "open" | "closed") => void] {
  const key = `fondgenius:panel:${name}`;
  const pref = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null,
  );
  const set = useCallback(
    (value: "open" | "closed") => {
      try {
        localStorage.setItem(key, value);
      } catch {
        memory.set(key, value);
      }
      window.dispatchEvent(new Event(EVENT));
    },
    [key],
  );
  return [pref, set];
}

const widthMemory = new Map<string, number>();

function readWidth(key: string): number | null {
  try {
    const value = Number(localStorage.getItem(key));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return widthMemory.get(key) ?? null;
  }
}

/** Largeur d'un volet en pixels, retenue dans le navigateur. null : largeur par défaut. */
export function usePanelWidth(name: string): [number | null, (value: number | null) => void] {
  const key = `fondgenius:panel-width:${name}`;
  const width = useSyncExternalStore(
    subscribe,
    () => readWidth(key),
    () => null,
  );
  const set = useCallback(
    (value: number | null) => {
      try {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, String(Math.round(value)));
      } catch {
        if (value === null) widthMemory.delete(key);
        else widthMemory.set(key, Math.round(value));
      }
      window.dispatchEvent(new Event(EVENT));
    },
    [key],
  );
  return [width, set];
}
