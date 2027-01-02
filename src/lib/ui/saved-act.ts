"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useRenderMarker, type WriteGuard } from "@/lib/ui/write-guard";

// TEAM-DEGRADE 2 (ADR-266, «a save stays visible»): the saved line of F1-GUARD ends when the next render of the page lands,
// because the stored act is then on screen. When the read of exactly that part failed in this render, it is not. This store
// keeps the name of the act for the place where the part says that it could not be loaded. Tab memory only: an act name from
// `WRITE_ACT` and a key of the page, no content of the write.
type Saved = { act: string; marker: number | null };
const saved = new Map<string, Saved>();
const listeners = new Set<() => void>();

/** Call after the server answered ok, with the value `guard.tap()` returned before the write. */
export function markSavedAct(place: string, act: string, marker: number | null): void {
  saved.set(place, { act, marker });
  for (const listener of listeners) listener();
}

/** FIELD-DEGRADE-1b: the guard of a write site that also keeps the name of the saved act for `place`. */
export function rememberingGuard<G extends WriteGuard>(guard: G, place: string): G {
  return {
    ...guard,
    committed: (tap: number | null, act?: string) => {
      guard.committed(tap, act);
      if (act) markSavedAct(place, act, tap);
    },
  };
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** The act saved here whose part could not be read since; null once the part was read again in a later render. */
export function useSavedAct(place: string, unavailable: boolean): string | null {
  const marker = useRenderMarker() ?? null;
  const entry = useSyncExternalStore(subscribe, () => saved.get(place), () => undefined);
  const landed = entry !== undefined && entry.marker !== marker; // before that, the guard's own line shows
  useEffect(() => {
    if (landed && !unavailable && saved.get(place) === entry) saved.delete(place);
  }, [landed, unavailable, place, entry]);
  return landed && unavailable ? entry.act : null;
}
