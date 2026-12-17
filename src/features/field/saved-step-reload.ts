// GUARD-NO-PILEUP, option A (PO decision 2026-12-16 09:50 on #2623): when the error page of /field reloads once by
// itself. Fixed, checkable rule; no AI. Tab memory only: no server state, no browser storage, no content of the step.
//
// Before this package the guard's reload at 6 s replaced a first read that failed later, so she did not see the error
// page. Now the guard waits for that read, so the error page makes the one reload instead.
//
// The rule, per render of the page (its render marker):
//   1. a step answered ok while this render was on the screen, and no newer render has landed since;
//   2. the page has not used its one automatic reload for this render, neither by a guard nor by the error page.
// A failed reload brings no new render, so it can never start another one. Without a saved step nothing happens.

export type SavedStepReload = {
  /** A render of the page is on the screen. */
  rendered: (marker: number | undefined) => void;
  /** The render on the screen now; a command keeps it from its tap. */
  current: () => number | undefined;
  /** A step answered ok; `marker` is the render at its tap. */
  saved: (marker: number | undefined) => void;
  /** A guard started the page's automatic reload. */
  used: () => void;
  /** The error page asks: true at most once per render, and then it must reload. */
  claim: () => boolean;
  /** FIELD-TEXT-KEEP (UXR-441): the render on the screen misses a saved step. Only /field's own mark, no time limit. */
  isSaved: () => boolean;
  /** The answer of a step may arrive after the error page is shown. */
  subscribe: (listener: () => void) => () => void;
};

export function createSavedStepReload(): SavedStepReload {
  let shown: number | undefined;
  let savedOn: number | undefined;
  let usedOn: number | undefined;
  const listeners = new Set<() => void>();
  return {
    rendered: (marker) => {
      shown = marker;
    },
    current: () => shown,
    saved: (marker) => {
      if (marker === undefined || marker !== shown) return; // a newer render already shows the stored state
      savedOn = marker;
      for (const listener of [...listeners]) listener();
    },
    used: () => {
      usedOn = shown;
    },
    claim: () => {
      if (shown === undefined || savedOn !== shown || usedOn === shown) return false;
      usedOn = shown;
      return true;
    },
    isSaved: () => shown !== undefined && savedOn === shown,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** The one of this tab (only /field uses it). */
export const savedStepReload = createSavedStepReload();
