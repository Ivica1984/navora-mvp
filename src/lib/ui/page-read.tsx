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

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useTransition, type ReactNode } from "react";
import { decideReload, type ReloadRequest } from "@/features/field/page-read";
import { savedStepReload } from "@/features/field/saved-step-reload";

export type PageRead = {
  /** Starts a command whose answer carries a page read (or a reload after a failure); returns its promise unchanged. */
  track: <R>(call: () => Promise<R>) => Promise<R>;
  /** How many automatic reloads this page has started; a guard keeps the number from the moment it begins to wait. */
  started: () => number;
  /** A guard's 6 s ran out: reload now, or when the running read has ended, and only if still wanted. */
  request: (request: ReloadRequest) => void;
};

const PageReadContext = createContext<PageRead | null>(null);

/** `marker` is the instant the server rendered the page; a saved step is remembered for the error page with it (option A). */
export function PageReadProvider({ marker, children }: { marker: number | undefined; children: ReactNode }) {
  const [reading, startTransition] = useTransition();
  const readingNow = useRef(false);
  const startedCount = useRef(0);
  const waiting = useRef<ReloadRequest[]>([]);

  const settle = useCallback(() => {
    const { reload, waiting: left } = decideReload(waiting.current, startedCount.current, readingNow.current);
    waiting.current = left;
    if (!reload) return;
    startedCount.current += 1;
    savedStepReload.used();
    startTransition(() => reload());
  }, []);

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
    }),
    [settle],
  );
  return <PageReadContext.Provider value={value}>{children}</PageReadContext.Provider>;
}

/** The page's read state, or null on a page without the provider. */
export function usePageRead(): PageRead | null {
  return useContext(PageReadContext);
}
