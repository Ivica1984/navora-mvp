"use client";

// F1-GUARD (brief docs/agents/briefs/FIELD-57014.md, PO decision 2026-12-09 19:39): the page's render marker and the
// shared committed-write guard. The rule is in `src/features/field/write-guard.ts`.

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { RELOAD_PAGE_LABEL } from "@/features/field/action-failure";
import { usePageRead, useReloadPage } from "@/lib/ui/page-read";
import {
  writeAdvanceSlot,
  writeBlockedFor,
  writeCommitKey,
  writeDelay,
  writeLineId,
  writeShownFor,
  writeShownSlots,
  writeTap,
  writeTextFor,
  type WriteCommitted,
  type WriteKeyed,
} from "@/features/field/write-guard";

const RenderMarker = createContext<number | undefined>(undefined);

/** Passes the instant the server rendered the page (`renderedAt`) to the write sites below it. */
export function RenderMarkerProvider({ marker, children }: { marker: number | undefined; children: ReactNode }) {
  return <RenderMarker.Provider value={marker}>{children}</RenderMarker.Provider>;
}

/**
 * TEAM-HOURS-HYDRATE: the instant the server rendered the page (`renderedAt`), or `undefined` without a provider. Read it
 * through `useServerInstant` (`./use-render-instant`) for display text derived from "now"; never for a command or rule.
 */
export function useRenderMarker(): number | undefined {
  return useContext(RenderMarker);
}

export type WriteGuard = {
  /** Call right before the write: the render marker at the tap. */
  tap: () => number | null;
  /**
   * Call after the write answered ok, with the value `tap` returned. F1-GUARD-UX (UXR-429): `act`, the name of the step
   * sent, where the site has several; it is named first in the line instead of the site's own `act`.
   */
  committed: (tap: number | null, act?: string) => void;
  /**
   * GUARD-NO-PILEUP: starts the command so that the page knows its read is running, and returns the answer unchanged.
   * On a page without `PageReadProvider` it only calls the command.
   */
  track: <R>(call: () => Promise<R>) => Promise<R>;
  /** FIELD-NO-NET: the reload after a failure; on /field only once Yunelora answers, elsewhere at once. */
  read: (start: () => void) => void;
  /** The guard while it shows (render marker unchanged since the tap), else null. */
  shown: WriteCommitted | null;
  /**
   * AUT-363 (PO amendment 2026-12-09 20:39): true while the line shows. The site disables its write controls for that
   * object with it, and `runFieldStep` refuses to send while it is true; it never hides the line or a stored signal.
   */
  blocked: boolean;
  /** F1-FOCUS-ROW (UXR-428): the id of the visible saved line (set by `WriteCommittedLine`). */
  lineId: string;
  /**
   * F1-FOCUS-ROW (UXR-428): `lineId` while `blocked`, else undefined. Every control held back by `blocked` passes it as
   * `aria-describedby`, so a held-back control says why it is held back. It adds no text and changes no rule.
   */
  describedBy: string | undefined;
  /** F1-GUARD-UX (UXR-429): the act name the line names first, or undefined for today's text. */
  act?: string;
  /** F1-GUARD-UX (UXR-426 variant 2): the line adds the section-wide hold sentence. */
  holdsSection?: boolean;
};

/** F1-FOCUS-ROW (UXR-428): one `aria-describedby` value from several ids (empty ones dropped), or undefined. */
export function joinDescribedBy(...ids: (string | false | null | undefined)[]): string | undefined {
  return ids.filter(Boolean).join(" ") || undefined;
}

/** F1-GUARD-UX (UXR-429, UXR-426 variant 2): the site's own act name and whether its hold stays section-wide. */
export type WriteGuardOptions = { act?: string; holdsSection?: boolean };

/**
 * One guard per write site. Without a `RenderMarkerProvider` above it, it never shows.
 *
 * F1-GUARD-UX (UXR-426): the returned guard is the site slot (today's behaviour: a commit holds back the whole site).
 * `forObject(key, place?)` gives the guard of one object of the site: its commit holds back only that object, and a site
 * commit still holds it back too. `place` only keeps the line id unique where one object shows at two places. Use `forObject` only where the server itself refuses a conflicting second act on a sibling
 * object (contract 14:39); every other site keeps the site slot and passes `holdsSection`.
 */
export function useWriteGuard(
  options: WriteGuardOptions = {},
): WriteGuard & { forObject: (key: string, place?: string) => WriteGuard } {
  const { act, holdsSection = false } = options;
  const marker = useContext(RenderMarker);
  const router = useRouter();
  const page = usePageRead();
  const [state, setState] = useState<WriteKeyed>({});
  const markerRef = useRef(marker);
  const routerRef = useRef(router);
  const refreshedFor = useRef<number | null>(null); // the one bounded reload per render marker per site
  const timers = useRef(new Map<string, { entry: WriteCommitted; timer: ReturnType<typeof setTimeout> }>());
  useEffect(() => {
    markerRef.current = marker;
    routerRef.current = router;
  });
  const mounted = useRef(true);
  const lineId = useId();
  // One timer per showing slot, kept while its entry is unchanged, so a commit of object B does not restart A's phase.
  useEffect(() => {
    const showing = new Map(writeShownSlots(state, marker));
    for (const [slot, t] of timers.current) {
      if (showing.get(slot) !== t.entry) {
        clearTimeout(t.timer);
        timers.current.delete(slot);
      }
    }
    for (const [slot, entry] of showing) {
      if (timers.current.has(slot)) continue;
      const delay = writeDelay(entry);
      if (delay === null) continue;
      const since = page?.started() ?? 0;
      const timer = setTimeout(() => {
        timers.current.delete(slot);
        const step = writeAdvanceSlot({ [slot]: entry }, slot, refreshedFor.current);
        if (step.refresh) {
          refreshedFor.current = entry.marker;
          // F1-GUARD: the one bounded reload per render marker while the render is late. GUARD-NO-PILEUP: where the page
          // knows its running reads, it starts the reload once none is running and the marker is still this one.
          const reload = () => routerRef.current.refresh();
          if (page) page.request({ since, wanted: () => mounted.current && markerRef.current === entry.marker, reload });
          else reload();
        }
        const next = step.next[slot];
        setState((current) => (current[slot] === entry && next ? { ...current, [slot]: next } : current));
      }, delay);
      timers.current.set(slot, { entry, timer });
    }
  }, [state, marker, page]);
  useEffect(() => {
    const running = timers.current;
    mounted.current = true;
    return () => {
      mounted.current = false;
      for (const t of running.values()) clearTimeout(t.timer);
      running.clear();
    };
  }, []);
  const tap = useCallback(() => writeTap(markerRef.current), []);
  const track = useCallback(<R,>(call: () => Promise<R>): Promise<R> => (page ? page.track(call) : call()), [page]);
  const read = useCallback((start: () => void) => (page ? page.read(start) : start()), [page]);
  const commitFor = useCallback(
    (key: string | undefined, at: number | null, act?: string) => setState((current) => writeCommitKey(current, key, at, act)),
    [],
  );

  const view = (key: string | undefined, place?: string): WriteGuard => {
    const shown = writeShownFor(state, key, marker);
    const blocked = writeBlockedFor(state, key, marker);
    const id = writeLineId(lineId, key, place);
    return {
      tap,
      track,
      read,
      committed: (at, stepAct) => commitFor(key, at, stepAct),
      shown,
      blocked,
      lineId: id,
      describedBy: blocked ? id : undefined,
      act,
      // A site commit seen from an object holds back the section: the line says so where the site is section-wide.
      holdsSection: holdsSection && key === undefined,
    };
  };
  return { ...view(undefined), forObject: (key: string, place?: string) => view(key, place) };
}

/**
 * The visible line of the guard (status role: it reports, it does not interrupt).
 *
 * F1-FOCUS-ROW (UXR-427): the `role="status"` region (`write-committed-region`) is always mounted, before the act, so
 * that the line appearing in it is announced; the visible line inside it has no role of its own (no nested status) and
 * carries the classes. While empty the region is `sr-only` (out of the flow), so an empty region adds no grid or flex
 * gap and the layout before the act is unchanged. `quiet` keeps the region mounted but empty, for a site whose line is
 * shown elsewhere for a while (the absence trigger while its dialog shows the line); only the shown line carries
 * `guard.lineId`, so the id stays unique.
 */
export function WriteCommittedLine({ guard, className = "", quiet = false }: { guard: WriteGuard; className?: string; quiet?: boolean }) {
  const committed = quiet ? null : guard.shown;
  const stale = committed?.phase === "stale";
  const reloadPage = useReloadPage();
  return (
    <div role="status" data-testid="write-committed-region" className={committed ? undefined : "sr-only"}>
      {committed && (
        <div
          id={guard.lineId}
          data-testid="write-committed"
          data-phase={committed.phase}
          className={`grid gap-2 rounded-lg border border-stone-300 bg-stone-50 p-2 text-sm font-semibold text-stone-900 ${className}`}
        >
          <p>{writeTextFor(committed, committed.act ?? guard.act, guard.holdsSection)}</p>
          {stale && (
            <button
              type="button"
              data-testid="write-committed-reload"
              onClick={reloadPage}
              className="min-h-11 rounded-lg border border-stone-400 bg-white font-semibold"
            >
              {RELOAD_PAGE_LABEL}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
