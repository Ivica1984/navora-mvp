// QUEUE-READ (ADR-273): the two reads a page repeats every 30 s, and which answer counts.
// Until now both were server actions. Next.js sends one at a time, so they held back what she taps, and by the same
// queue an old answer could never arrive after a new one. Outside the queue the order has to be said:
//   1. One open read per page part (`oneRead`). A new one drops the one before; a dropped one changes nothing here.
//      On the server it may still finish; the database evaluates an organisation at most once in 30 s (AUT-431).
//   2. The page itself also brings the signals, with every save and every reload. Of a read and a page load that were
//      under way at the same time, the one the server began later counts (`readCounts`, `loadCounts`).
// The stamps come from the server's clock and are compared only for such a pair. If that clock is ever wrong, one answer
// is lost, and the next read always counts.

import { askJson, isSignedOut } from "@/lib/http/ask-json";
import type { TeamRunState } from "./run-health";
import type { SignalRow } from "./rules";

export const SIGNALS_READ_PATH = "/api/signals/mine";
export const SIGNAL_RUN_STATE_PATH = "/api/signals/run-state";

/**
 * `readAt`: when the server began to read (its clock, epoch ms). `signedOut` (SIGNED-OUT-SAID, ADR-278): her session has
 * ended; without it, `ok: false` is only «no answer this time» (no connection, a failed read, the sign-in service down).
 */
export type ReadAnswer<T> = { ok: true; rows: T[]; readAt: number } | { ok: false; signedOut?: true };

async function readRows<T>(path: string, signal: AbortSignal): Promise<ReadAnswer<T>> {
  const answer = await askJson(path, {}, signal);
  if (isSignedOut(answer)) return { ok: false, signedOut: true };
  if (!answer || !Array.isArray(answer.rows) || typeof answer.readAt !== "number") return { ok: false };
  return { ok: true, rows: answer.rows as T[], readAt: answer.readAt };
}

export const readMySignals = (signal: AbortSignal) => readRows<SignalRow>(SIGNALS_READ_PATH, signal);
export const readSignalRunState = (signal: AbortSignal) => readRows<TeamRunState>(SIGNAL_RUN_STATE_PATH, signal);

/**
 * What the order needs to know about what is on screen. `readAt`: when the server began to read it (null: unknown).
 * `loadedAt`: when a page load last brought it, on this page's own running clock (`performance.now()`).
 */
export type Shown = { readAt: number | null; loadedAt: number };

/** Does the answer to a read asked at `askedAt` count? Yes, unless a page load arrived since and is the newer one. */
export function readCounts(shown: Shown, askedAt: number, answer: ReadAnswer<unknown>): boolean {
  if (shown.loadedAt <= askedAt) return true;
  return answer.ok && shown.readAt !== null && answer.readAt > shown.readAt;
}

/** Does a page load count? Yes, unless the server began it before the read that is on screen. */
export function loadCounts(shown: Shown, loadReadAt: number | null): boolean {
  return shown.readAt === null || loadReadAt === null || loadReadAt >= shown.readAt;
}

/**
 * One open read. `ask` never rejects; `onAnswer` is called only for the read asked last, with the time it was asked.
 *
 * SIGNAL-READ-LIMIT (ADR-280): a read never waits longer than one interval. The page's own 30 s clock calls `tick()`:
 * a read still open then had no answer within one interval, so it is dropped (aborted) and reported to `onAnswer` as
 * `noAnswer` with the time it was asked (the same as a failed read; whether it counts is still `readCounts`), and a new
 * read is asked at once. `read()` («Erneut laden», after «Ich übernehme») drops an open read and asks at once; it never
 * returns without asking. A dropped read's late answer changes nothing (rule 1 above, unchanged).
 *
 * `read()` and `tick()` resolve with what this read ended as: its answer, `noAnswer` when a tick dropped it, or null when
 * another `read()` or `drop()` took its place. They resolve also when the request never answers, so a caller that waits
 * for its read (the retry button) is never stuck.
 * Every signal read passes `NO_ANSWER` as `noAnswer`: without it a tick drops a hanging read without reporting it (the
 * old fault in a new form); it stays optional only for reads that report nothing on a tick.
 */
export function oneRead<A>(
  ask: (signal: AbortSignal) => Promise<A>,
  onAnswer: (answer: A, askedAt: number) => void,
  noAnswer?: A,
) {
  type Open = { abort: AbortController; askedAt: number; end: (as: A | null) => void };
  let open: Open | null = null;

  function end(as: A | null) {
    const was = open;
    if (!was) return;
    open = null;
    was.abort.abort();
    was.end(as);
  }

  function read(): Promise<A | null> {
    end(null);
    const abort = new AbortController();
    let settle: (as: A | null) => void = () => undefined;
    const ended = new Promise<A | null>((resolve) => { settle = resolve; });
    const mine: Open = { abort, askedAt: performance.now(), end: settle };
    open = mine;
    void ask(abort.signal).then((answer) => {
      if (open !== mine) return;
      open = null;
      onAnswer(answer, mine.askedAt);
      settle(answer);
    });
    return ended;
  }

  return {
    isOpen: () => open !== null,
    read,
    tick(): Promise<A | null> {
      const was = open;
      if (was && noAnswer !== undefined) {
        end(noAnswer);
        onAnswer(noAnswer, was.askedAt);
      }
      return read();
    },
    drop: () => end(null),
  };
}

/**
 * SIGNAL-READ-LIMIT (UXR-490): does a retry («Erneut laden») asked at `askedAt` that ended as `answer` show the line
 * «Um hh:mm erneut versucht: …»? Only when it failed (not signed out, not replaced: null) and its failure counts on
 * screen (`readCounts`): a page load that arrived since and is newer already shows the current state, and a line kept
 * from it would later name an old attempt (review of the 16:09 eng run on #2850, finding 1).
 */
export function retryFailedCounts(shown: Shown, askedAt: number, answer: ReadAnswer<unknown> | null): boolean {
  return answer !== null && !answer.ok && !answer.signedOut && readCounts(shown, askedAt, answer);
}

/** What a read that got no answer within one interval counts as: a failed read, never «signed out», never «no signal». */
export const NO_ANSWER: ReadAnswer<never> = Object.freeze({ ok: false as const });
