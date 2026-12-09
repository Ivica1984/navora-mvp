// F1-GUARD (PO decision 2026-12-09 19:39, brief docs/agents/briefs/FIELD-57014.md): one committed-write guard for every
// /field and /team write site whose success reload `17f79539` (FIELD-57014a-F1 1/3) removed. Fixed, checkable rule; no AI.
// No optimistic state, no background retry, no local storage, no counting.
//
// Staging case (`staging-smoke` 48352132155, path 23 C5): «Gegenzeichnen» answered ok and was stored, but the page render
// carried by the answer was late (two reads 500 with `57014`), so the report kept «Unterschrieben – Gegenzeichnung offen»
// without a mark, as if nothing had happened. The card guard (status steps) and the row guard (F1-CORR) compare a stored
// state key of one place; the other write sites have no such key. They use the page's render marker instead: the instant
// the server rendered the page (`renderedAt`). A render carried by the answer, or any later render, carries a new marker.
//
// The rule, per write site: after a write answered ok, while the page's render marker is still the one at the tap,
//   1. the place of the write shows «Gespeichert. Die Anzeige wird aktualisiert …»;
//   2. after COMMITTED_RELOAD_AFTER_MS it asks exactly one page reload;
//   3. after COMMITTED_STALE_AFTER_MS more, still the same marker: «Gespeichert. Die Anzeige ist noch nicht aktuell.
//      Bitte Seite neu laden.» with the reload button (a full page load, chosen by the person).
//   While the line shows (any phase), the write site's controls for that object are not offered again (`writeBlocked`,
//   PO amendment 2026-12-09 20:39, `aia` AUT-363): a second tap would send a second request for an act already stored.
// As soon as the marker differs from the one at the tap, the guard shows nothing: the rendered stored state counts.
// The marker at the tap is taken before the call; a render that lands before the answer therefore shows nothing either.
// The guard adds a line next to what the place shows; it never hides, replaces or softens a stored signal or its next
// step (`aia` condition 1 for the safety forms).
import { COMMITTED_RELOAD_AFTER_MS, COMMITTED_STALE_AFTER_MS, type CommittedPhase } from "./committed-guard";

export { COMMITTED_RELOAD_AFTER_MS, COMMITTED_STALE_AFTER_MS };

/** A write that answered ok, and the page's render marker at the tap. */
export type WriteCommitted = { marker: number; phase: CommittedPhase };

/** The marker at the tap, or null where the page passes none (the guard is then inert). */
export function writeTap(marker: number | undefined): number | null {
  return marker === undefined || !Number.isFinite(marker) ? null : marker;
}

/** After an ok answer: the guard state, or null when there is no marker to compare. */
export function writeCommittedAt(tap: number | null): WriteCommitted | null {
  return tap === null ? null : { marker: tap, phase: "waiting" };
}

/** The guard shows only while the page still carries the render marker of the tap. */
export function writeShown(committed: WriteCommitted | null, marker: number | undefined): WriteCommitted | null {
  return committed !== null && marker !== undefined && committed.marker === marker ? committed : null;
}

/**
 * AUT-363: whether the site's write controls are held back. True exactly while the guard shows (waiting, reloaded,
 * stale), so the stored act cannot be sent again until a render (carried, the bounded reload, or the person's own reload)
 * shows it.
 */
export function writeBlocked(shown: WriteCommitted | null): boolean {
  return shown !== null;
}

/** How long the current phase lasts, or null once it is final. */
export function writeDelay(committed: WriteCommitted): number | null {
  if (committed.phase === "stale") return null;
  return committed.phase === "waiting" ? COMMITTED_RELOAD_AFTER_MS : COMMITTED_STALE_AFTER_MS;
}

/** The next phase when the current one ran out; `refresh` is true exactly once, on waiting → reloaded. */
export function writeAdvance(committed: WriteCommitted): { next: WriteCommitted; refresh: boolean } {
  if (committed.phase === "waiting") return { next: { ...committed, phase: "reloaded" }, refresh: true };
  return { next: { ...committed, phase: "stale" }, refresh: false };
}

/** PROPOSED wording (gate `uxa`). States only what the answer confirmed: it is stored. One wording for every site. */
export const WRITE_SAVED_TEXT = "Gespeichert. Die Anzeige wird aktualisiert …";
export const WRITE_STALE_TEXT = "Gespeichert. Die Anzeige ist noch nicht aktuell. Bitte Seite neu laden.";

export function writeText(committed: WriteCommitted): string {
  return committed.phase === "stale" ? WRITE_STALE_TEXT : WRITE_SAVED_TEXT;
}
