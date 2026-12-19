"use client";

// FIELD-DEGRADE-1-F1 (brief docs/agents/briefs/FIELD-DEGRADE-1-F1.md, ADR-279): the one rule «keep only the rows she typed
// in» for a list whose later read fails while the page stays. Used by her covers, the follow-up decisions and the notes
// on the safety alerts of a visit on /field. FIELD-TEXT-KEEP deletes the text of a form that closes while the page stays;
// a form that stands only in a list would close with its list. So the rows with her text stay, nothing else does, and
// their forms say that sending waits for the list (`FORM_KEPT`). Sending stays her own tap.

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Pure: the rows to show. `read` null means that the read failed; then only the rows she typed in stay, as they were
 * when she began, in the order she began. A read list is shown as read, also when it is empty.
 */
export function keptRows<T>(read: readonly T[] | null, typing: ReadonlyMap<string, T>): readonly T[] {
  if (read !== null) return read;
  return Array.from(typing.values());
}

/** Pure: the next map of typed rows. `row` is the row of `key` in the read she typed in, if any. */
export function typedRows<T>(now: ReadonlyMap<string, T>, key: string, on: boolean, row: T | undefined): ReadonlyMap<string, T> {
  if (!on) {
    if (!now.has(key)) return now;
    const next = new Map(now);
    next.delete(key);
    return next;
  }
  if (now.has(key) || row === undefined) return now;
  return new Map(now).set(key, row);
}

export type KeptRows<T> = {
  /** What the list shows: the read rows, or while the read fails the rows she typed in. */
  rows: readonly T[];
  /** The read failed: shown rows are kept ones; their forms must not send. */
  missing: boolean;
  /** Her form at `key` has (on) or no longer has (off) text of hers: after a send or «Abbrechen» it is off. */
  typed: (key: string, on: boolean) => void;
};

export function useKeptRows<T>(read: readonly T[] | null, keyOf: (row: T) => string): KeptRows<T> {
  // The rows on screen and the key rule, for her typing (an event, after the render she typed in was committed).
  const seen = useRef<{ read: readonly T[] | null; keyOf: (row: T) => string }>({ read, keyOf });
  useEffect(() => {
    seen.current = { read, keyOf };
  }, [read, keyOf]);
  const [typing, setTyping] = useState<ReadonlyMap<string, T>>(() => new Map());
  const typed = useCallback((key: string, on: boolean) => {
    const { read: shown, keyOf: keyRule } = seen.current;
    const row = shown?.find((r) => keyRule(r) === key);
    setTyping((now) => typedRows(now, key, on, row));
  }, []);
  return { rows: keptRows(read, typing), missing: read === null, typed };
}
