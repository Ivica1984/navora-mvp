"use client";

import type { ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useHydrated } from "@/lib/ui/use-hydrated";
import { NOT_READY_LINE, NOT_READY_RELOAD } from "@/lib/ui/hydration-gate-text";

// TEAM-HYDRATE H1–H3 (brief `docs/agents/briefs/TEAM-HYDRATE.md`, product rule PO 2026-12-07 11:39: a write tap on the
// team routes is never lost silently). One component, one place for the rule, placed once per route around the page.
//
// H2 / H3 (CGR-342, TEAM-1-F4): the page content sits in a `<fieldset disabled>` until React has hydrated. The browser
// itself then refuses every button, input, select and textarea inside it (including submit buttons and the implicit
// submission with Enter), so no write control of the route can be tapped before its handler exists, whether or not
// its own component remembered the TEAM-1-F3 guard. Links and `<details>` stay usable (they are not form controls).
// After hydration the fieldset is enabled; `display: contents` and the resets keep layout, labels and classes of the
// page unchanged (H5). The per-button TEAM-1-F3 guards stay as a second layer.
//
// H1 (UXR-407, CGR-343): while the page is not hydrated a line is in the DOM. It becomes visible only after 8 s (value
// PROPOSED by `uxa`, set by `po` for the simulation; a screen timing, no clinical rule) through a CSS animation delay,
// so it needs no JavaScript and appears even when the scripts never arrive; hydration removes it. With JavaScript off
// the same line is shown at once from `<noscript>` (and the delayed copy is hidden there, so it never shows twice).
// «Bitte neu laden» is a plain link to the current address (path and query, read on the server render), so it works
// without JavaScript. (React 19 drops an empty `href`, so `href=""` is not an option.)
export function HydrationGate({ children, notReadyLine = false }: { children: ReactNode; notReadyLine?: boolean }) {
  const hydrated = useHydrated();
  const pathname = usePathname() ?? "";
  const query = useSearchParams()?.toString() ?? "";
  const here = query ? `${pathname}?${query}` : pathname;
  return (
    <>
      {notReadyLine && !hydrated && (
        <>
          <NotReadyLine testId="not-ready" href={here} delayed />
          <noscript>
            <style>{"[data-not-ready-delayed]{display:none!important}"}</style>
            <NotReadyLine testId="not-ready-noscript" href={here} />
          </noscript>
        </>
      )}
      <fieldset
        disabled={!hydrated}
        role="none"
        data-testid="hydration-gate"
        data-hydrated={hydrated ? "true" : "false"}
        className="contents m-0 min-w-0 border-0 p-0"
      >
        {children}
      </fieldset>
    </>
  );
}

function NotReadyLine({ testId, href, delayed = false }: { testId: string; href: string; delayed?: boolean }) {
  return (
    <p
      role="status"
      data-testid={testId}
      data-not-ready-delayed={delayed ? "" : undefined}
      className={`${delayed ? "not-ready-delayed " : ""}fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-xl flex-wrap items-center gap-x-3 gap-y-1 border-t-2 border-amber-700 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950 md:bottom-0`}
    >
      <span>{NOT_READY_LINE}</span>
      <a href={href} className="flex min-h-11 items-center underline underline-offset-4">
        {NOT_READY_RELOAD}
      </a>
    </p>
  );
}
