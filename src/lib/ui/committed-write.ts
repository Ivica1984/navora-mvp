"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

// TEAM-HYDRATE H4 (brief `docs/agents/briefs/TEAM-HYDRATE.md`): after a committed write on /team or /field whose
// following reload fails, the screen says that the change was saved and the view is not current, and never shows the
// old card as open.
//
// A write command that returned `ok` marks the moment here (tab memory only: no server state, no browser storage, no
// content of the write). The error boundary of the route reads it to say «Deine Änderung wurde gespeichert».
//
// Why a store with listeners and not a plain read: a write's server action re-renders the route inside its own
// response (`revalidatePath`). When that re-render throws, Next.js may apply the error tree before the command's
// `await` continues in the card, so the boundary can mount before `markCommittedWrite()` runs. The boundary then
// starts with the plain «nicht aktuell» line and adds the saved sentence the moment the mark arrives.

/** How long a committed write explains a following load error (a screen timing, no clinical rule). */
export const COMMITTED_WRITE_WINDOW_MS = 2 * 60_000;

let lastCommittedAt: number | null = null;
const listeners = new Set<() => void>();

/** Called by a write command's caller when the server answered `ok` (the database committed the write). */
export function markCommittedWrite(at: number = Date.now()): void {
  lastCommittedAt = at;
  for (const listener of listeners) listener();
}

/** True when a write committed within the window before `now`. Pure, for the unit test. */
export function committedWithin(committedAt: number | null, now: number, windowMs = COMMITTED_WRITE_WINDOW_MS): boolean {
  return committedAt !== null && now >= committedAt && now - committedAt <= windowMs;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
// The snapshot is the yes/no itself, so it stays equal between calls and flips only when a write is marked or the
// window ends; the clock is read here, never during render.
const snapshot = () => committedWithin(lastCommittedAt, Date.now());
const serverSnapshot = () => false;

/** Whether a write of this tab committed within the window (re-read when a new write is marked). */
export function useRecentCommittedWrite(): boolean {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}

/** `true` once `seconds` have passed since `since` (null = not started). Used for the stale line after a write. */
export function useElapsed(since: number | null, seconds: number): boolean {
  // The moment whose bound has passed; compared with `since`, so a new start is not elapsed without a reset in the effect.
  const [elapsedFor, setElapsedFor] = useState<number | null>(null);
  useEffect(() => {
    if (since === null) return;
    const left = Math.max(0, since + seconds * 1000 - Date.now());
    const timer = window.setTimeout(() => setElapsedFor(since), left);
    return () => window.clearTimeout(timer);
  }, [since, seconds]);
  return since !== null && elapsedFor === since;
}

/** For tests only: forget the mark. */
export function resetCommittedWriteForTest(): void {
  lastCommittedAt = null;
}
