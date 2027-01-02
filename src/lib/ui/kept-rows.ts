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

/**
 * KEPT-ROW-GONE (UXR-497, CGR-407; TEAM-FOLLOWUPS): pure. After a good read, the rows she was typing in that the read no
 * longer holds (someone else settled them meanwhile). A row whose own send is on its way is never «gone» (her own save
 * may bring the new list before its answer). Order: as she began typing.
 */
export function goneRows<T>(read: readonly T[] | null, typing: ReadonlyMap<string, T>, sending: ReadonlySet<string>, keyOf: (row: T) => string): readonly T[] {
  if (read === null || typing.size === 0) return [];
  const present = new Set(read.map(keyOf));
  return Array.from(typing.entries()).filter(([key]) => !present.has(key) && !sending.has(key)).map(([, row]) => row);
}

export type KeptRows<T> = {
  /** What the list shows: the read rows, or while the read fails the rows she typed in. */
  rows: readonly T[];
  /** The read failed: shown rows are kept ones; their forms must not send. */
  missing: boolean;
  /** Her form at `key` has (on) or no longer has (off) text of hers: after a send or «Abbrechen» it is off. */
  typed: (key: string, on: boolean) => void;
  /** KEPT-ROW-GONE: her form at `key` is sending (on) or has its answer (off). */
  sending: (key: string, on: boolean) => void;
  /** KEPT-ROW-GONE: rows she typed in that a good read no longer holds; each stays until she dismisses it. */
  gone: readonly T[];
  dismiss: (key: string) => void;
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
  const [sendingKeys, setSendingKeys] = useState<ReadonlySet<string>>(() => new Set());
  const sending = useCallback((key: string, on: boolean) => {
    setSendingKeys((now) => {
      if (now.has(key) === on) return now;
      const next = new Set(now);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });
  }, []);
  // KEPT-ROW-GONE: a good read without her row moves the row from «typing» to «gone» (adjusted during render, so the
  // line is in the same commit as the list that no longer holds the row; no effect and no extra render pass).
  const [gone, setGone] = useState<readonly T[]>([]);
  const newlyGone = goneRows(read, typing, sendingKeys, keyOf);
  if (newlyGone.length > 0) {
    const goneKeys = new Set(newlyGone.map(keyOf));
    setTyping((now) => {
      const next = new Map(now);
      for (const key of goneKeys) next.delete(key);
      return next;
    });
    setGone((now) => [...now.filter((r) => !goneKeys.has(keyOf(r))), ...newlyGone]);
  }
  const dismiss = useCallback((key: string) => {
    setGone((now) => now.filter((r) => seen.current.keyOf(r) !== key));
  }, []);
  return { rows: keptRows(read, typing), missing: read === null, typed, sending, gone, dismiss };
}
