// LOOK-BACK-UNSEEN (ADR-283; AUT-406, UXR-479, CGR-399; brief docs/agents/briefs/LOOK-BACK-UNSEEN.md).
// After «Einsatz starten» the section «Seit deinem letzten Einsatz» is closed. Which of its entries were not on her screen
// before: the entries not written by her that are neither in what the start recorded as shown nor in what she opened after
// it. A fixed display rule on facts the page and the database already hold; nothing is ranked, filtered or held back.
import type { SinceLastEntry } from "./rules";

/** What the start reported for this visit: «loaded» with the ids on her screen, or a list that was not on it. */
export type LookBackState = "loaded" | "not_loaded" | "unknown";

/**
 * The ids, in list order, of the entries not hers that were not on her screen. With a start that did not report a loaded
 * list, nothing counts as seen at the start: only an opening after it does. Fails to the side of telling her more.
 */
export function unseenEntries(
  entries: readonly Pick<SinceLastEntry, "id" | "author">[],
  seenAtStart: ReadonlySet<string>,
  openedAfter: ReadonlySet<string>,
  lookBack: LookBackState,
): string[] {
  const atStart = lookBack === "loaded" ? seenAtStart : new Set<string>();
  return entries.filter((e) => e.author !== "me" && !atStart.has(e.id) && !openedAfter.has(e.id)).map((e) => e.id);
}

// Words PROPOSED by `uxa` (FIELD-DEGRADE-1 follow-up); `cra` confirms at the gate.
/** The line under the closed title; null when nothing was missed. */
export function unseenLine(n: number): string | null {
  if (!Number.isInteger(n) || n <= 0) return null;
  return n === 1
    ? "1 Eintrag war vorher nicht zu sehen. Zum Lesen antippen."
    : `${n} Einträge waren vorher nicht zu sehen. Zum Lesen antippen.`;
}

/** A row of public.field_look_back_seen: one entry already recorded as shown to her for that visit. */
export type LookBackSeenRow = { visit_id: string | null; kind: string | null; entry_id: string | null };

/** Per visit, the entry ids the database already holds as shown to her (start row and every opening after it). */
export function seenByVisit(rows: readonly LookBackSeenRow[]): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const r of rows) {
    if (!r.visit_id || !r.entry_id) continue;
    let s = out.get(r.visit_id);
    if (!s) out.set(r.visit_id, (s = new Set()));
    s.add(r.entry_id);
  }
  return out;
}
