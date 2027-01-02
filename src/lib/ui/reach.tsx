"use client";

// FIELD-NO-NET: the React side of `src/features/field/reach.ts` for the cards of /field.

import { useState, useSyncExternalStore } from "react";
import type { InterruptionPhase } from "@/features/field/action-failure";
import { REACH_READ_LABEL, pageOldText, reach, unreachableText, type ReachView } from "@/features/field/reach";
import { zurichTime } from "@/features/field/time";
import { useReloadPage } from "./page-read";
import { useRenderMarker } from "./write-guard";

const ON_SERVER: ReachView = { phase: "idle", by: "page", kind: "reload", old: null };
const clock = (at: number) => zurichTime(new Date(at).toISOString());

export function useReach(): ReachView {
  return useSyncExternalStore(reach.subscribe, reach.view, () => ON_SERVER);
}

export const unreachableNow = (view: ReachView) => unreachableText(view.old, clock);

/**
 * CGR-375: what the page knows since the step `of` got no answer (one object per failed step). `checking`: the question
 * is running, so its button waits.
 */
export function useInterruptionPhase(of: object | null): { phase: InterruptionPhase; unreachable: string; checking: boolean } {
  const view = useReach();
  const [seen, setSeen] = useState({ of, wasOld: false });
  const wasOld = seen.of === of ? seen.wasOld : false;
  const next = { of, wasOld: of !== null && (wasOld || view.old !== null) };
  if (seen.of !== next.of || seen.wasOld !== next.wasOld) setSeen(next);
  return { phase: view.old ? "old" : next.wasOld ? "read" : "now", unreachable: unreachableNow(view), checking: view.phase === "checking" };
}

/** CGR-376: one line above the cards while the page shows an old state. Only a newer render takes it away. */
export function PageOldLine() {
  const view = useReach();
  const readAt = useRenderMarker();
  const reloadPage = useReloadPage();
  const checking = view.phase === "checking";
  return (
    <div role="status" data-testid="page-old-region">
      {view.old && (
        <div data-testid="page-old" className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-amber-800 bg-amber-50 p-3 text-sm font-semibold text-stone-900">
          <p>{pageOldText(readAt === undefined ? null : clock(readAt))}</p>
          <button type="button" aria-disabled={checking || undefined} onClick={() => { if (!checking) reloadPage(); }}
            className="min-h-11 rounded-lg border border-stone-400 bg-white px-3 aria-disabled:opacity-60">
            {REACH_READ_LABEL}
          </button>
        </div>
      )}
    </div>
  );
}
