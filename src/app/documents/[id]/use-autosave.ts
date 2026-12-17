"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type SaveStatus = "saved" | "pending" | "saving" | "error";

/**
 * Sauvegarde automatique différée : chaque champ (clé) n'est enregistré qu'après
 * une pause de saisie. `flush()` enregistre immédiatement tout ce qui est en attente
 * (à appeler avant un appel à l'IA, pour qu'elle travaille sur les dernières données).
 */
export function useAutosave(delay = 800) {
  const pending = useRef(new Map<string, { timer: ReturnType<typeof setTimeout>; run: () => Promise<void> }>());
  const inFlight = useRef(new Set<Promise<void>>());
  const [status, setStatus] = useState<SaveStatus>("saved");

  const execute = useCallback((key: string) => {
    const entry = pending.current.get(key);
    if (!entry) return Promise.resolve();
    clearTimeout(entry.timer);
    pending.current.delete(key);
    setStatus("saving");

    const promise = entry
      .run()
      .then(() => {
        if (pending.current.size === 0 && inFlight.current.size <= 1) setStatus("saved");
      })
      .catch((error) => {
        console.error("Sauvegarde impossible", error);
        setStatus("error");
      })
      .finally(() => inFlight.current.delete(promise));
    inFlight.current.add(promise);
    return promise;
  }, []);

  const schedule = useCallback(
    (key: string, run: () => Promise<void>) => {
      const previous = pending.current.get(key);
      if (previous) clearTimeout(previous.timer);
      const timer = setTimeout(() => void execute(key), delay);
      pending.current.set(key, { timer, run });
      setStatus("pending");
    },
    [delay, execute],
  );

  const flush = useCallback(async () => {
    await Promise.all([...pending.current.keys()].map((key) => execute(key)));
    await Promise.all([...inFlight.current]);
  }, [execute]);

  // Prévient avant de quitter la page avec des modifications non enregistrées.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (pending.current.size > 0 || inFlight.current.size > 0) e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  return { schedule, flush, status };
}
