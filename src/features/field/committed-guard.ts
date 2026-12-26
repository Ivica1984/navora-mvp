// FIELD-57014a-F1 card guard (brief docs/agents/briefs/FIELD-57014.md, PO notes 2026-12-09 04:39 and 05:39). Fixed,
// checkable rule; no AI. No optimistic state, no background retry, no local storage.
//
// Staging case (`staging-smoke` 48210247449, path 3) and probe #2357 (`ci` 48222652612, red on both the 57014a code and
// the reverted code): a status step answered ok and was stored, but the page render carried by the answer waited on a
// slow read, so the card kept showing the old status with the old button, unmarked, as if nothing had happened.
//
// The rule: after a status step answered ok, while the card's stored state key is still the one at the tap,
//   1. the card shows «… gespeichert. Die Anzeige wird aktualisiert …» instead of the old status buttons;
//   2. after COMMITTED_RELOAD_AFTER_MS it asks exactly one page reload (only where no reload or navigation is under way);
//   3. after COMMITTED_STALE_AFTER_MS more, still unchanged: «… gespeichert. Die Anzeige oben ist noch nicht aktuell.»
//      with the reload button (a full page load, chosen by the person). Never the old buttons.
// As soon as the stored state key differs from the one at the tap, the guard shows nothing: the stored state counts.
// The old buttons stay hidden only while the guard shows: a second tap would be refused by the state machine anyway.
//
// F1-CORR (PO decision 2026-12-09 15:39, brief FIELD-57014.md): the same guard on a row of the time line after an ok time
// correction (staging-smoke 48293875041, path 23: correction stored, carried render failed with `57014`, the row kept the
// old time without «korrigiert»). Same phases and bounds, its own saved sentence. The row's key additionally counts as
// changed once the row already shows the corrected time and reason (a repeat of the same correction, or a `duplicate`
// answer after a retry whose first attempt had already reached the screen): then nothing is stale and nothing is shown.
import type { FieldAction } from "./rules";

/** Technical bounds (not clinical; chosen inside the 20 s smoke budget of a step). */
export const COMMITTED_RELOAD_AFTER_MS = 6_000;
export const COMMITTED_STALE_AFTER_MS = 8_000;

export type CommittedPhase = "waiting" | "reloaded" | "stale";

/** What answered ok: a status step on the card, or a time correction on a row of the time line (F1-CORR). */
export type CommittedKind = FieldAction | "correct_time";

/** A write that answered ok, and the stored state key the card (or the row) showed at the tap. */
export type FieldCommitted = {
  kind: CommittedKind;
  key: string;
  /** false where the caller already reloads or navigates (draft cases after «Beenden», BK-e1c own day). */
  reload: boolean;
  phase: CommittedPhase;
};

export function committedAt(kind: CommittedKind, key: string, reload: boolean): FieldCommitted {
  return { kind, key, reload, phase: "waiting" };
}

/** The guard shows only while the card still holds the stored state of the tap. */
export function committedShown(committed: FieldCommitted | null, currentKey: string): FieldCommitted | null {
  return committed !== null && committed.key === currentKey ? committed : null;
}

/** How long the current phase lasts, or null once it is final. */
export function committedDelay(committed: FieldCommitted): number | null {
  if (committed.phase === "stale") return null;
  return committed.phase === "waiting" && committed.reload ? COMMITTED_RELOAD_AFTER_MS : COMMITTED_STALE_AFTER_MS;
}

/** The next phase when the current one ran out; `refresh` is true exactly once, on waiting → reloaded. */
export function committedAdvance(committed: FieldCommitted): { next: FieldCommitted; refresh: boolean } {
  if (committed.phase === "waiting" && committed.reload) return { next: { ...committed, phase: "reloaded" }, refresh: true };
  return { next: { ...committed, phase: "stale" }, refresh: false };
}

const SAVED: Record<CommittedKind, string> = {
  depart: "Abfahrt gespeichert.",
  start: "Beginn gespeichert.",
  pause: "Pause gespeichert.",
  resume: "Fortsetzung gespeichert.",
  complete: "Abschluss gespeichert.",
  correct_time: "Korrektur gespeichert.",
};

/** PROPOSED wording (gate `uxa`). States only what the answer confirmed: the step is stored. */
export function committedText(committed: FieldCommitted): string {
  return committed.phase === "stale"
    ? `${SAVED[committed.kind]} Die Anzeige oben ist noch nicht aktuell. Bitte Seite neu laden.`
    : `${SAVED[committed.kind]} Die Anzeige wird aktualisiert …`;
}

/** F1-CORR: the time and reason a correction stored (the values sent; the answer was ok). */
export type CorrectionTarget = { at: string; reason: string };

/** F1-CORR: whether the row already shows the stored correction (same instant, marked corrected, same reason). */
export function correctionShowsTarget(
  event: { at: string; corrected?: boolean; reason?: string | null },
  target: CorrectionTarget | null,
): boolean {
  if (!target || event.corrected !== true) return false;
  const shown = Date.parse(event.at);
  const sent = Date.parse(target.at);
  if (Number.isNaN(shown) || Number.isNaN(sent) || shown !== sent) return false;
  return (event.reason ?? "").trim() === target.reason.trim();
}

/**
 * F1-CORR: the key the row guard compares against the key at the tap. It is the row's stored key, except once the row
 * already shows the stored correction: then it differs from any key at a tap, so the guard shows nothing.
 */
export function correctionGuardKey(
  eventKey: string,
  event: { at: string; corrected?: boolean; reason?: string | null },
  target: CorrectionTarget | null,
): string {
  return correctionShowsTarget(event, target) ? `${eventKey}\u0000shown` : eventKey;
}
