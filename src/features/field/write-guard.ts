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

/**
 * A write that answered ok, and the page's render marker at the tap. F1-GUARD-UX (UXR-429): `act` is the name of the
 * step that was sent, where a site has several (for example a shift offer: take, confirm, release, decline).
 */
export type WriteCommitted = { marker: number; phase: CommittedPhase; act?: string };

/** The marker at the tap, or null where the page passes none (the guard is then inert). */
export function writeTap(marker: number | undefined): number | null {
  return marker === undefined || !Number.isFinite(marker) ? null : marker;
}

/** After an ok answer: the guard state, or null when there is no marker to compare. */
export function writeCommittedAt(tap: number | null, act?: string): WriteCommitted | null {
  if (tap === null) return null;
  const name = act?.trim();
  return name ? { marker: tap, phase: "waiting", act: name } : { marker: tap, phase: "waiting" };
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

// ---------------------------------------------------------------------------------------------------------------------
// F1-GUARD-UX (contract `eng` on #2395, approved by `po` 2026-12-10 14:39 with the 15:15 HOW 2 correction; UXR-426,
// UXR-429). Fixed, checkable screen rule; no write, key, audit, right or migration; no AI.
//
// UXR-426, hold per object: a site keeps its committed state per object key. The site slot (no key) holds back every
// object of the site, exactly as the single slot did before. An object slot holds back only that object. Allowed only
// where the server itself refuses a conflicting second act on a sibling object (confirmed per site); every other site
// stays section-wide and says so in its line (`writeTextFor(…, holdsSection)`).
// Every entry carries the render marker of its tap, so any new render clears every slot at once: no new staleness rule.
// The bounded reload stays one per render marker per site, however many objects reach the reload phase under it.
// ---------------------------------------------------------------------------------------------------------------------

/** The committed state of one write site, per slot. Treat as opaque; read it only through the functions below. */
export type WriteKeyed = Readonly<Record<string, WriteCommitted>>;

const SITE_SLOT = "site";

/** The slot of an object key; `undefined` is the site slot (today's behaviour). */
export function writeSlot(key: string | undefined): string {
  return key === undefined ? SITE_SLOT : `object:${key}`;
}

/**
 * After an ok answer for object `key` (undefined = the whole site): the new state. Inert without a marker. Entries of an
 * older marker are dropped (a render has already landed for them, so they can never show again).
 */
export function writeCommitKey(state: WriteKeyed, key: string | undefined, tap: number | null, act?: string): WriteKeyed {
  const committed = writeCommittedAt(tap, act);
  if (committed === null) return state;
  const next: Record<string, WriteCommitted> = {};
  for (const [slot, entry] of Object.entries(state)) if (entry.marker === tap) next[slot] = entry;
  next[writeSlot(key)] = committed;
  return next;
}

/**
 * The id of the visible line of one place: the site's base id, or one per object and place. One object may show at two
 * places (a shift order on two team cards), so `place` keeps each id unique in the page. Letters, digits, `_`, `-`, `:`.
 */
export function writeLineId(base: string, key?: string, place?: string): string {
  const part = (t: string) => t.replace(/[^A-Za-z0-9_-]/g, "_");
  if (key === undefined) return base;
  return place === undefined ? `${base}-${part(key)}` : `${base}-${part(key)}-${part(place)}`;
}

/** What object `key` shows now: the site slot first, else its own slot; only while the marker is the one at the tap. */
export function writeShownFor(state: WriteKeyed, key: string | undefined, marker: number | undefined): WriteCommitted | null {
  const site = writeShown(state[SITE_SLOT] ?? null, marker);
  if (site !== null || key === undefined) return site;
  return writeShown(state[writeSlot(key)] ?? null, marker);
}

/** AUT-363 per object: whether the controls of object `key` are held back. */
export function writeBlockedFor(state: WriteKeyed, key: string | undefined, marker: number | undefined): boolean {
  return writeBlocked(writeShownFor(state, key, marker));
}

/** The slots that show now (each with its own phase and timer). */
export function writeShownSlots(state: WriteKeyed, marker: number | undefined): [string, WriteCommitted][] {
  return Object.entries(state).filter(([, entry]) => writeShown(entry, marker) !== null);
}

/**
 * The phase of `slot` ran out: the new state, and whether to ask the page reload now. `refreshedFor` is the marker for
 * which this site already asked its one reload (null: none yet); a second slot under the same marker asks none.
 */
export function writeAdvanceSlot(
  state: WriteKeyed,
  slot: string,
  refreshedFor: number | null,
): { next: WriteKeyed; refresh: boolean } {
  const entry = state[slot];
  if (entry === undefined || writeDelay(entry) === null) return { next: state, refresh: false };
  const step = writeAdvance(entry);
  return { next: { ...state, [slot]: step.next }, refresh: step.refresh && refreshedFor !== entry.marker };
}

/**
 * PROPOSED wording (gate `uxa`; PO 14:39: placement inside the existing line of the section, no new element). Said only
 * by a site that stays section-wide, so a person knows why the other objects of the section are held back too.
 */
export const WRITE_SECTION_HOLD_TEXT = "Bis dahin sind die Aktionen in diesem Bereich gesperrt.";

/**
 * UXR-429: the line with the act name first («<Act> gespeichert. …»), or today's text without one. The act name is the
 * site's own (taken from the button label already on screen; `uxa`, and `cra` for the safety forms). `holdsSection`
 * appends the section-wide hold sentence inside the same line.
 */
export function writeTextFor(committed: WriteCommitted, act?: string, holdsSection = false): string {
  const base = writeText(committed);
  const name = act?.trim();
  const line = name ? `${name} ${base.charAt(0).toLowerCase()}${base.slice(1)}` : base;
  return holdsSection ? `${line} ${WRITE_SECTION_HOLD_TEXT}` : line;
}
