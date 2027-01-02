"use client";

// GUARD-NO-PILEUP (brief docs/agents/briefs/GUARD-NO-PILEUP.md): the one place of a page that knows whether a full read
// is running. The rule is in `src/features/field/page-read.ts`.
//
// How it knows: the command (or the reload) is started inside one shared `useTransition`. React ends «pending» in the
// same commit that puts the read on the screen, so when it ends the guards below already hold the new state. Measured on
// Next.js 16 and React 19 (docs/engineering/GUARD-NO-PILEUP_CHECK_2026-12-16.md); the e2e `guard-no-pileup.spec.ts`
// guards it at every version update.
//
// The transition is a plain one, never `async`: only the start of the call is inside it, so waiting for an answer never
// holds back a change of page. A page without the provider (today /team, /operations, /intake) behaves as before.

//
// FIELD-NO-NET: every read this page starts goes through `reach` (`src/features/field/reach.ts`): no answer, no read, and
// the page stays. The commands themselves are never held back by it.

import {
  Fragment, createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { decideReload, type ReloadRequest } from "@/features/field/page-read";
import { reach } from "@/features/field/reach";
import { savedStepReload } from "@/features/field/saved-step-reload";
import { unsentText } from "@/features/field/unsent-text";

export type PageRead = {
  /** Starts a command whose answer carries a page read (or a reload after a failure); returns its promise unchanged. */
  track: <R>(call: () => Promise<R>) => Promise<R>;
  /** How many automatic reloads this page has started; a guard keeps the number from the moment it begins to wait. */
  started: () => number;
  /** A guard's 6 s ran out: reload now, or when the running read has ended, and only if still wanted. */
  request: (request: ReloadRequest) => void;
  /** FIELD-NO-NET: a read of this page after a step (or on her tap), started only once Yunelora answers. */
  read: (start: () => void) => void;
  /** FIELD-NO-NET: the page moves on to `href` (another day after a step), started only once Yunelora answers. */
  go: (href: string, start: () => void) => void;
  /**
   * FIELD-NO-NET: «Seite neu laden» on a card. Without unsent text a full page load, as before. With it, the page is read
   * again and all of it opens anew with the stored state, as after a full load, and her text comes back to its fields.
   */
  reloadPage: () => void;
};

const PageReadContext = createContext<PageRead | null>(null);

/** `marker` is the instant the server rendered the page; a saved step is remembered for the error page with it (option A). */
export function PageReadProvider({ marker, children }: { marker: number | undefined; children: ReactNode }) {
  const [reading, startTransition] = useTransition();
  const readingNow = useRef(false);
  const startedCount = useRef(0);
  const waiting = useRef<ReloadRequest[]>([]);
  const router = useRouter();
  const routerRef = useRef(router);
  const onScreen = useRef(true);
  const openAnew = useRef(false);
  const [opened, setOpened] = useState(0);
  const shownMarker = useRef(marker);

  const settle = useCallback(() => {
    const { reload, waiting: left } = decideReload(waiting.current, startedCount.current, readingNow.current);
    waiting.current = left;
    if (!reload) return;
    startedCount.current += 1;
    reach.run({
      by: "page",
      kind: "reload",
      start: () => {
        // A command that started during the question carries a read of its own.
        if (!onScreen.current || readingNow.current) return;
        savedStepReload.used();
        startTransition(() => reload());
      },
      leave: () => window.location.reload(),
    });
  }, []);

  useEffect(() => {
    routerRef.current = router;
  });
  useEffect(() => {
    onScreen.current = true;
    return () => {
      onScreen.current = false;
    };
  }, []);
  // A newer render is on the screen. After «Seite neu laden» with unsent text, everything below opens anew before the
  // first paint, so no tap or letter falls between the old forms and the new ones.
  useLayoutEffect(() => {
    reach.rendered(marker);
    if (shownMarker.current === marker) return;
    shownMarker.current = marker;
    if (!openAnew.current) return;
    openAnew.current = false;
    unsentText.holdAll();
    setOpened((n) => n + 1);
  }, [marker]);

  useEffect(() => savedStepReload.rendered(marker), [marker]);
  // No dependency list on purpose: every started transition renders this provider again, also when React shows «pending»
  // and its end in one commit. The guards are below it, so their own effects have already seen the new state.
  useEffect(() => {
    readingNow.current = reading;
    settle();
  });

  const value = useMemo<PageRead>(
    () => ({
      track<R>(call: () => Promise<R>): Promise<R> {
        const tappedOn = savedStepReload.current();
        let answer: Promise<R> | null = null;
        startTransition(() => {
          // A synchronous throw becomes a rejected promise for the caller; it must not reach React's error boundary.
          try {
            answer = call();
          } catch (error) {
            answer = Promise.reject(error);
          }
        });
        const started: Promise<R> = answer ?? Promise.reject(new Error("page-read: the call did not start"));
        return started.then((result) => {
          if ((result as { ok?: unknown } | undefined)?.ok === true) savedStepReload.saved(tappedOn);
          return result;
        });
      },
      started: () => startedCount.current,
      request: (request) => {
        waiting.current = [...waiting.current, request];
        settle();
      },
      read: (start) =>
        reach.run({
          by: "page",
          kind: "reload",
          start: () => {
            if (onScreen.current) startTransition(() => start());
          },
          leave: () => window.location.reload(),
        }),
      go: (href, start) =>
        reach.run({
          by: "her",
          kind: "go",
          start: () => {
            if (onScreen.current) start();
          },
          leave: () => window.location.assign(href),
        }),
      reloadPage: () =>
        reach.run({
          by: "her",
          kind: "reload",
          start: () => {
            if (!onScreen.current) return;
            if (!unsentText.any()) return window.location.reload();
            openAnew.current = true;
            startTransition(() => routerRef.current.refresh());
          },
          leave: () => window.location.reload(),
        }),
    }),
    [settle],
  );
  return (
    <PageReadContext.Provider value={value}>
      <Fragment key={opened}>{children}</Fragment>
    </PageReadContext.Provider>
  );
}

/** The page's read state, or null on a page without the provider. */
export function usePageRead(): PageRead | null {
  return useContext(PageReadContext);
}

/** «Seite neu laden» on a card: see `reloadPage`; on a page without the provider the full page load, as before. */
export function useReloadPage(): () => void {
  const page = usePageRead();
  return useCallback(() => (page ? page.reloadPage() : window.location.reload()), [page]);
}
