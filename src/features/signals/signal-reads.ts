// QUEUE-READ (ADR-273): the two reads a page repeats every 30 s, and which answer counts.
// Until now both were server actions. Next.js sends one at a time, so they held back what she taps, and by the same
// queue an old answer could never arrive after a new one. Outside the queue the order has to be said:
//   1. One open read per page part (`oneRead`). A new one drops the one before; a dropped one changes nothing here.
//      On the server it may still finish; the database evaluates an organisation at most once in 15 s.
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

/** One open read. `ask` never rejects; `onAnswer` is called only for the read asked last, with the time it was asked. */
export function oneRead<A>(ask: (signal: AbortSignal) => Promise<A>, onAnswer: (answer: A, askedAt: number) => void) {
  let open: AbortController | null = null;
  return {
    isOpen: () => open !== null,
    async read(): Promise<void> {
      open?.abort();
      const mine = new AbortController();
      open = mine;
      const askedAt = performance.now();
      const answer = await ask(mine.signal);
      if (open !== mine) return;
      open = null;
      onAnswer(answer, askedAt);
    },
    drop() {
      open?.abort();
      open = null;
    },
  };
}
