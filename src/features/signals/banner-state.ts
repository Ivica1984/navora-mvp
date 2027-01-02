// S-1 (founder order 2026-11-22, PR #1671 comments 7071385024 and 7071578135; LEARNINGS 2026-11-21 «Eine Hinweisliste
// darf die ganze Seite der Pflegekraft nicht mitreissen»): the P1 safety signals are never dropped silently.
// Before S-1, a failed `my_signals` read gave the banner an empty list, so the page looked exactly like «no open P1
// signal», and a failed 30 s poll left the cards as they were with no mark. That also broke the SIG1-3 promise that a
// new P1 row shows at the next poll, without anyone seeing it.
// The banner now knows three states: `ok` (the last read succeeded), `unavailable` (no read has succeeded on this page
// yet, so nothing is known) and `stale` (an earlier read succeeded, the latest did not: the last known cards stay and
// are marked as not current). The banner is fail-visible, not fail-hard: the page and its visit commands stay usable.
// SIG-RUN-ISOLATE-F1 (0208, CGR-331 (b)): a read can also succeed while one organisation's evaluation failed. Then that
// organisation's open signals come back marked `not_current`, plus one state row for it (`signal_id` null), also when it
// has no open signal. The state rows are split off here, in one place, so they never render as a card; the banner shows
// a line that the signals are not completely checked, the marked cards say «nicht aktuell», and the hidden «no open
// signal» marker is never set while an organisation is not current.
// Pure module, unit-tested in tests/unit/s1-signal-banner-state.test.ts and tests/unit/sig-run-isolate-f1-banner.test.ts.
// Working wording; final wording at the `uxa` gate, content check by `cra`.

import type { SignalRow } from "./rules";

/**
 * One server read of `public.my_signals`. `unavailable` rows are always empty, never a partial list. `notCurrentOrgs`:
 * the organisations whose evaluation failed in this read (their rows are marked `not_current`). `readAt`: when the server began this read (its clock, epoch ms; QUEUE-READ).
 */
export type SignalLoad = { rows: SignalRow[]; unavailable: boolean; notCurrentOrgs: string[]; readAt?: number };

export type BannerStatus = "ok" | "unavailable" | "stale";

export type BannerState = {
  rows: SignalRow[];
  status: BannerStatus;
  /** Epoch ms of the last successful read on this page; null when none succeeded yet. */
  lastOkAt: number | null;
  /** SIG-RUN-ISOLATE-F1: organisations not current in the last successful read (kept while a later read fails). */
  notCurrentOrgs: string[];
};

/** The visible line's kind: the two S-1 states, or `partial` (read ok, one organisation's evaluation failed). */
export type NoticeStatus = Exclude<BannerStatus, "ok"> | "partial";

export const SIGNALS_UNAVAILABLE_TEXT = "Sicherheitssignale konnten nicht geladen werden.";
export const SIGNALS_STALE_TEXT = "Sicherheitssignale konnten nicht aktualisiert werden.";
export const SIGNALS_RETRY_LABEL = "Erneut laden";
/**
 * UXR-505, words PROPOSED (`cra` confirms or replaces them, K4): the short status line that takes the place of the
 * notice when it goes while her focus was in it. It says only that the signals are current again, never that there are
 * none (the line also stands above listed cards).
 */
export const SIGNALS_CURRENT_AGAIN_TEXT = "Sicherheitssignale wieder aktuell.";
/** SIGNAL-AGAIN-STYLE (UXR-509): neutral status style (stone border, secondary text) inside the safety area; no green
 *  `success` colour, which could read as «all clear». The focus outline stays visible (stone, 2 px). PROPOSED by `uxa`,
 *  `cra` confirms the style together with the words. */
export const AGAIN_LINE_CLASS =
  "rounded-xl border-l-4 border-stone-500 bg-white p-3 font-semibold text-secondary focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-stone-700";
/** SIG-RUN-ISOLATE-F1 F2, working wording (`uxa` decides): one organisation's evaluation failed in this read. */
export const SIGNALS_PARTIAL_TEXT = "Sicherheitssignale konnten gerade nicht vollständig geprüft werden. Neue Signale können fehlen.";
/** SIG-RUN-ISOLATE-F1 F2, working wording (`uxa` decides): the marker on a card of such an organisation. */
export const SIGNAL_NOT_CURRENT_LABEL = "nicht aktuell";

/**
 * SIGNAL-READ-LIMIT (UXR-490, ADR-280), words PROPOSED (`uxa` chooses, `cra` confirms): after «Erneut laden» failed
 * again, one line says so with the time of that attempt (hh:mm, Europe/Zurich). It goes when a read succeeds.
 */
export function signalsRetryFailedText(at: number): string {
  return `Um ${clockTime(at)} erneut versucht: Die Signale sind weiterhin nicht aktuell.`;
}

/** hh:mm of an epoch-ms time, Europe/Zurich (the same clock as «Stand hh:mm»). */
export function clockTime(at: number): string {
  return timeFormat.format(new Date(at));
}

/**
 * Splits one successful read into signal rows and the organisations that are not current (SIG-RUN-ISOLATE-F1). A state
 * row (`signal_id` null) is never kept as a signal row. Order of the signal rows is the database's.
 */
export function splitRead(raw: SignalRow[] | null | undefined): { rows: SignalRow[]; notCurrentOrgs: string[] } {
  const rows: SignalRow[] = [];
  const orgs = new Set<string>();
  for (const r of raw ?? []) {
    if (r.signal_id == null) {
      if (r.organization_id) orgs.add(r.organization_id);
      continue;
    }
    if (r.not_current && r.organization_id) orgs.add(r.organization_id);
    rows.push(r);
  }
  return { rows, notCurrentOrgs: [...orgs].sort() };
}

export function signalsLoaded(raw: SignalRow[] | null | undefined): SignalLoad {
  return { ...splitRead(raw), unavailable: false };
}

export function signalsUnavailable(): SignalLoad {
  return { rows: [], unavailable: true, notCurrentOrgs: [] };
}

/** No read has happened yet on this page. */
const NEVER_LOADED: BannerState = { rows: [], status: "unavailable", lastOkAt: null, notCurrentOrgs: [] };

/** A successful read always wins: the rows are the database's current answer (raw read; state rows are split off). */
export function onReadOk(raw: SignalRow[], now: number): BannerState {
  const { rows, notCurrentOrgs } = splitRead(raw);
  return { rows, status: "ok", lastOkAt: now, notCurrentOrgs };
}

/**
 * A failed read never empties the banner. With an earlier success, the last known cards stay and are marked `stale`.
 * Without one, the banner is `unavailable`.
 */
export function onReadFailed(state: BannerState): BannerState {
  if (state.lastOkAt === null) return { rows: state.rows, status: "unavailable", lastOkAt: null, notCurrentOrgs: state.notCurrentOrgs };
  return { rows: state.rows, status: "stale", lastOkAt: state.lastOkAt, notCurrentOrgs: state.notCurrentOrgs };
}

/** A server render (first load or router.refresh) brings one read, which is applied like a poll. */
export function onServerLoad(state: BannerState, load: SignalLoad, now: number): BannerState {
  if (load.unavailable) return onReadFailed(state);
  return { rows: load.rows, status: "ok", lastOkAt: now, notCurrentOrgs: load.notCurrentOrgs };
}

export function initialBannerState(load: SignalLoad, now: number): BannerState {
  return onServerLoad(NEVER_LOADED, load, now);
}

/** The hidden «no open signal» marker is set only when the last read succeeded and returned nothing. */
export function showsEmptyMarker(state: BannerState): boolean {
  // SIG-RUN-ISOLATE-F1: never «nothing open» while one organisation's evaluation failed.
  return state.status === "ok" && state.rows.length === 0 && state.notCurrentOrgs.length === 0;
}

const timeFormat = new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** The visible line while the signals are not current, or null when they are. */
export function bannerNotice(state: BannerState): { status: NoticeStatus; text: string } | null {
  if (state.status === "ok") return state.notCurrentOrgs.length > 0 ? { status: "partial", text: SIGNALS_PARTIAL_TEXT } : null;
  if (state.status === "unavailable") return { status: "unavailable", text: SIGNALS_UNAVAILABLE_TEXT };
  const at = state.lastOkAt === null ? "" : ` Stand ${timeFormat.format(new Date(state.lastOkAt))}.`;
  return { status: "stale", text: `${SIGNALS_STALE_TEXT}${at}` };
}
