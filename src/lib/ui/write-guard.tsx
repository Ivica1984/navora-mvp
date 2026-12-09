"use client";

// F1-GUARD (brief docs/agents/briefs/FIELD-57014.md, PO decision 2026-12-09 19:39): the page's render marker and the
// shared committed-write guard. The rule is in `src/features/field/write-guard.ts`.

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { RELOAD_PAGE_LABEL } from "@/features/field/action-failure";
import { writeAdvance, writeBlocked, writeCommittedAt, writeDelay, writeShown, writeTap, writeText, type WriteCommitted } from "@/features/field/write-guard";

const RenderMarker = createContext<number | undefined>(undefined);

/** Passes the instant the server rendered the page (`renderedAt`) to the write sites below it. */
export function RenderMarkerProvider({ marker, children }: { marker: number | undefined; children: ReactNode }) {
  return <RenderMarker.Provider value={marker}>{children}</RenderMarker.Provider>;
}

export type WriteGuard = {
  /** Call right before the write: the render marker at the tap. */
  tap: () => number | null;
  /** Call after the write answered ok, with the value `tap` returned. */
  committed: (tap: number | null) => void;
  /** The guard while it shows (render marker unchanged since the tap), else null. */
  shown: WriteCommitted | null;
  /**
   * AUT-363 (PO amendment 2026-12-09 20:39): true while the line shows. The site disables its write controls for that
   * object with it, and `runFieldStep` refuses to send while it is true; it never hides the line or a stored signal.
   */
  blocked: boolean;
};

/** One guard per write site. Without a `RenderMarkerProvider` above it, it never shows. */
export function useWriteGuard(): WriteGuard {
  const marker = useContext(RenderMarker);
  const router = useRouter();
  const [state, setState] = useState<WriteCommitted | null>(null);
  const markerRef = useRef(marker);
  const routerRef = useRef(router);
  useEffect(() => {
    markerRef.current = marker;
    routerRef.current = router;
  });
  const shown = writeShown(state, marker);
  useEffect(() => {
    if (!shown) return;
    const delay = writeDelay(shown);
    if (delay === null) return;
    const timer = setTimeout(() => {
      const step = writeAdvance(shown);
      if (step.refresh) routerRef.current.refresh(); // F1-GUARD: the one bounded reload while the carried render is late
      setState(step.next);
    }, delay);
    return () => clearTimeout(timer);
  }, [shown]);
  const tap = useCallback(() => writeTap(markerRef.current), []);
  const committed = useCallback((at: number | null) => setState(writeCommittedAt(at)), []);
  return { tap, committed, shown, blocked: writeBlocked(shown) };
}

/** The visible line of the guard (status role: it reports, it does not interrupt). */
export function WriteCommittedLine({ guard, className = "" }: { guard: WriteGuard; className?: string }) {
  const committed = guard.shown;
  if (!committed) return null;
  const stale = committed.phase === "stale";
  return (
    <div
      role="status"
      data-testid="write-committed"
      data-phase={committed.phase}
      className={`grid gap-2 rounded-lg border border-stone-300 bg-stone-50 p-2 text-sm font-semibold text-stone-900 ${className}`}
    >
      <p>{writeText(committed)}</p>
      {stale && (
        <button
          type="button"
          data-testid="write-committed-reload"
          onClick={() => window.location.reload()}
          className="min-h-11 rounded-lg border border-stone-400 bg-white font-semibold"
        >
          {RELOAD_PAGE_LABEL}
        </button>
      )}
    </div>
  );
}
