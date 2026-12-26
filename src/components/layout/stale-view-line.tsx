"use client";

import { createContext, useContext } from "react";
import { useRecentCommittedWrite } from "@/lib/ui/committed-write";
import { LOAD_FAILED_LINE, STALE_VIEW_LINE, STALE_VIEW_RELOAD, STALE_VIEW_RELOADING, STALE_VIEW_SAVED } from "@/lib/ui/stale-view-text";

// TEAM-HYDRATE H4: one line, one action. Used by the route error boundaries of /team and /field (a load of the route
// threw, for example `57014` while a write re-renders the page) and by a card whose committed write was not followed
// by a fresh view. The reload is a full document load of the current address, so it does not depend on the client
// router state that just failed. Style of the existing load-error lines (rose, bold, role="alert"); button ≥ 44 px.

/**
 * FIELD-TEXT-KEEP: a route that knows more than the 2-minute mark says it here (only the error page of /field): whether a
 * step of this page is saved, whether the page is reloading now, and how it reloads. Without it nothing changes (/team).
 */
export type StaleViewState = { saved: boolean; reloading: boolean; waiting: boolean; reload: () => void };
export const StaleViewContext = createContext<StaleViewState | null>(null);

export function StaleViewLine({ saved, testId = "stale-view" }: { saved?: boolean; testId?: string }) {
  const recent = useRecentCommittedWrite();
  const route = useContext(StaleViewContext);
  const wasSaved = saved ?? route?.saved ?? recent;
  const view = wasSaved && route?.reloading ? STALE_VIEW_RELOADING : STALE_VIEW_LINE;
  return (
    <div
      role="alert"
      data-testid={testId}
      data-saved={wasSaved ? "true" : "false"}
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm font-semibold text-rose-800"
    >
      <span data-testid={`${testId}-text`}>
        {wasSaved ? `${STALE_VIEW_SAVED} ${view}` : `${LOAD_FAILED_LINE} ${view}`}
      </span>
      <button
        type="button"
        aria-disabled={route?.waiting || undefined}
        onClick={() => (route ? route.reload() : window.location.reload())}
        className="min-h-11 rounded-lg px-3 underline underline-offset-4 aria-disabled:opacity-60"
      >
        {STALE_VIEW_RELOAD}
      </button>
    </div>
  );
}
