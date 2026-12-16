// FIELD-ERR-F1 (STG-SIG-1; PO amendment 2026-11-29 14:39: CGR-297 (1)–(5), AUT-256, AUT-258): one shared handling of a
// /field server action that throws instead of answering (network cut, version swap during a deploy). Fixed, checkable
// rule; no AI.
//
// A thrown action does NOT prove that nothing was saved: the response may be lost after the database committed, and
// `signAtCompletion` makes two calls (summary, then signature). So the text never states an outcome; the stored status
// on the card, reloaded from the server, is what counts (CGR-297 (1)). «Bericht abgeschlossen» still comes only from
// the stored status (CGR-02, CGR-297 (5)); nothing here is optimistic and nothing retries in the background.

import { STEP_ACT } from "./write-acts";

export type FieldActionResult = { ok: boolean; error?: string };

export type FieldActionOutcome =
  | { kind: "done" }
  | { kind: "refused"; error: string }
  | { kind: "interrupted" };

/** The action ran and answered (done or refused), or it threw and its result is unknown (interrupted). */
export async function settleFieldAction(call: () => Promise<FieldActionResult>, refusedFallback: string): Promise<FieldActionOutcome> {
  let result: FieldActionResult;
  try {
    result = await call();
  } catch {
    return { kind: "interrupted" };
  }
  if (result && result.ok === true) return { kind: "done" };
  return { kind: "refused", error: result?.error ?? refusedFallback };
}

/** The report actions on the /field card; each names what may or may not have happened. */
export type ReportActionKind = "create" | "edit" | "correct" | "sign" | "withdraw" | "return" | "countersign";

const UNCONFIRMED: Record<ReportActionKind, string> = {
  create: "der Entwurf angelegt",
  edit: "der Entwurf gespeichert",
  correct: "die neue Fassung angelegt",
  sign: "unterschrieben",
  withdraw: "die Korrektur zurückgezogen",
  return: "der Bericht zurückgegeben",
  countersign: "gegengezeichnet",
};

/**
 * CGR-297 (1) and (4): shown while the card still shows the state it had when the action threw. It claims no result and
 * names the way out when the reload itself did not arrive. Final wording `uxa`, confirmation `cra` (gate).
 */
export function interruptedText(kind: ReportActionKind): string {
  return `Verbindung unterbrochen. Ob ${UNCONFIRMED[kind]} wurde, ist nicht bestätigt. Massgeblich ist der Status oben. Ändert er sich nicht, bitte Seite neu laden.`;
}

/** Shown once the card holds a newer stored state than at the failure: the status above is the reloaded one. */
export const INTERRUPTED_RELOADED_TEXT = "Die Verbindung war unterbrochen. Der Status oben ist neu geladen.";

/** The label of the button in the interrupted message (a full page load, chosen by the person). */
export const RELOAD_PAGE_LABEL = "Seite neu laden";

/**
 * The stored facts of a report the message depends on. When this key differs from the one taken at the failure, the
 * server answered the refresh with a different stored state, so the «not confirmed» text would be stale.
 */
export function reportStateKey(report: {
  report_id?: string | null;
  version?: number | null;
  status?: string | null;
  signed_at?: string | null;
  countersigned_at?: string | null;
  // R-1 (LEAVE1-11, migration 0075): a return while the performer is unavailable changes only these two fields.
  returned?: boolean | null;
  returned_at?: string | null;
  summary?: string | null;
} | null): string {
  if (!report) return "none";
  return JSON.stringify([
    report.report_id ?? "",
    report.version ?? "",
    report.status ?? "",
    report.signed_at ?? "",
    report.countersigned_at ?? "",
    report.returned === true,
    report.returned_at ?? "",
    report.summary ?? "",
  ]);
}

/** Which text the card shows for an interruption raised at `failedKey`, given the card's current stored state. */
export function interruptionMessage(kind: ReportActionKind, failedKey: string, currentKey: string): { text: string; reloaded: boolean } {
  return failedKey === currentKey ? { text: interruptedText(kind), reloaded: false } : { text: INTERRUPTED_RELOADED_TEXT, reloaded: true };
}

// ---------------------------------------------------------------------------------------------------------------------
// FIELD-ERR-F2 (brief docs/agents/briefs/FIELD-ERR-F2.md, PO amendment 2026-11-30 09:39): every other /field step uses
// the same helper. Fixed, checkable rule; no AI. No optimistic state, no background retry, no local storage.

/** Catches a throw of a call whose answer is richer than {ok, error} (e.g. «Heute machen», «Einsatz übernehmen»). */
export async function catchInterruption<R>(call: () => Promise<R>): Promise<{ interrupted: true } | { interrupted: false; result: R }> {
  try {
    return { interrupted: false, result: await call() };
  } catch {
    return { interrupted: true };
  }
}

/** The /field steps outside the report card; each names what may or may not have happened. */
export type FieldStepKind =
  | "depart" | "start" | "pause" | "resume" | "complete"
  | "observe" | "correct_time" | "move_today"
  | "cancel" | "no_show" | "no_show_outcome" | "end_not_completed"
  | "quality_event" | "quality_status" | "quality_hold"
  | "accept_cover" | "withdraw_cover" | "take"
  | "safety_alert";

export const FIELD_STEP_KINDS: readonly FieldStepKind[] = [
  "depart", "start", "pause", "resume", "complete", "observe", "correct_time", "move_today", "cancel", "no_show",
  "no_show_outcome", "end_not_completed", "quality_event", "quality_status", "quality_hold", "accept_cover",
  "withdraw_cover", "take", "safety_alert",
];

const STEP_UNCONFIRMED: Record<FieldStepKind, string> = {
  depart: "die Abfahrt gespeichert",
  start: "der Einsatz begonnen",
  pause: "die Pause gespeichert",
  resume: "der Einsatz fortgesetzt",
  complete: "der Einsatz beendet",
  observe: "die Beobachtung gespeichert",
  correct_time: "die Zeit korrigiert",
  move_today: "der Einsatz auf heute verschoben",
  cancel: "der Einsatz abgesagt",
  no_show: "das Nichtantreffen gespeichert",
  no_show_outcome: "das Ergebnis gespeichert",
  end_not_completed: "der Einsatz als nicht abgeschlossen beendet",
  quality_event: "das Ereignis gemeldet",
  quality_status: "der Status des Ereignisses gespeichert",
  quality_hold: "die Abrechnungssperre gesetzt",
  accept_cover: "der Einsatz übernommen",
  withdraw_cover: "die Übernahme zurückgegeben",
  take: "der Einsatz übernommen",
  safety_alert: "der Wert gespeichert",
};

/** Where the stored state of the step is shown on the page (what counts, CGR-297 (1)). */
const STEP_AUTHORITY: Record<FieldStepKind, { counts: string; reloaded: string }> = {
  depart: { counts: "der Status oben", reloaded: "Der Status oben" },
  start: { counts: "der Status oben", reloaded: "Der Status oben" },
  pause: { counts: "der Status oben", reloaded: "Der Status oben" },
  resume: { counts: "der Status oben", reloaded: "Der Status oben" },
  complete: { counts: "der Status oben", reloaded: "Der Status oben" },
  observe: { counts: "die Liste der Beobachtungen", reloaded: "Die Liste der Beobachtungen" },
  correct_time: { counts: "die Zeit im Verlauf", reloaded: "Der Zeitverlauf" },
  move_today: { counts: "der Status oben", reloaded: "Der Status oben" },
  cancel: { counts: "der Status oben", reloaded: "Der Status oben" },
  no_show: { counts: "der Status oben", reloaded: "Der Status oben" },
  no_show_outcome: { counts: "der Eintrag oben", reloaded: "Der Eintrag oben" },
  end_not_completed: { counts: "der Status oben", reloaded: "Der Status oben" },
  quality_event: { counts: "die Liste der Ereignisse", reloaded: "Die Liste der Ereignisse" },
  quality_status: { counts: "die Liste der Ereignisse", reloaded: "Die Liste der Ereignisse" },
  quality_hold: { counts: "die Anzeige oben", reloaded: "Die Anzeige oben" },
  accept_cover: { counts: "die Liste", reloaded: "Die Liste" },
  withdraw_cover: { counts: "die Liste", reloaded: "Die Liste" },
  take: { counts: "die Liste", reloaded: "Die Liste" },
  safety_alert: { counts: "der Wert oben", reloaded: "Der Wert oben" },
};

/**
 * FIELD-ERR-F2: shown while the page still shows the state it had when the step threw. It claims no result (neither «…»
 * nor «nicht …») and names the way out. Pattern of `interruptedText`; final wording `uxa`, confirmation `cra` (gate).
 */
export function stepInterruptedText(kind: FieldStepKind): string {
  const a = STEP_AUTHORITY[kind];
  return `Verbindung unterbrochen. Ob ${STEP_UNCONFIRMED[kind]} wurde, ist nicht bestätigt. Massgeblich ist ${a.counts}. Ändert sich nichts, bitte Seite neu laden.`;
}

/** Shown once the page holds a newer stored state than at the failure. */
export function stepReloadedText(kind: FieldStepKind): string {
  return `Die Verbindung war unterbrochen. ${STEP_AUTHORITY[kind].reloaded} ist neu geladen.`;
}

/** A step that threw, and the stored state its section showed then. */
export type StepInterruption = {
  kind: FieldStepKind;
  key: string;
};

/** The stored facts a section shows, as one comparable key (order-sensitive, JSON). */
export function fieldStateKey(...parts: unknown[]): string {
  return JSON.stringify(parts, (_k, v) => (v === undefined ? null : v));
}

/** Which text a section shows for an interruption, given its current stored state. */
export function stepInterruptionMessage(interruption: StepInterruption, currentKey: string): { text: string; reloaded: boolean } {
  if (interruption.key !== currentKey) return { text: stepReloadedText(interruption.kind), reloaded: true };
  return { text: stepInterruptedText(interruption.kind), reloaded: false };
}

/** The state setters of a section; injected so the same rule is tested without React. */
export type FieldStepHooks = {
  setPending: (on: boolean) => void;
  setError: (text: string | null) => void;
  setInterrupted: (interruption: StepInterruption | null) => void;
  refresh: () => void;
  /**
   * F1-GUARD (PO decision 2026-12-09 19:39): the committed-write guard of the site (`useWriteGuard`). The render marker
   * is taken before the call and the guard is told of an ok answer; refusals and interruptions never reach it.
   */
  guard?: { tap: () => number | null; committed: (tap: number | null, act?: string) => void; blocked?: boolean; track?: TrackRead; read?: StartRead };
  /** GUARD-NO-PILEUP: `track` of a site without a write guard (the visit card, the corrected time). */
  track?: TrackRead;
  /** FIELD-NO-NET: `read` of a site without a write guard. */
  read?: StartRead;
};

/** GUARD-NO-PILEUP: starts a command so that the page knows the read its answer carries is running. */
export type TrackRead = <R>(call: () => Promise<R>) => Promise<R>;

/** FIELD-NO-NET: starts a read of the page, on /field only once Yunelora answers (`reach.ts`). */
export type StartRead = (start: () => void) => void;

/**
 * The reload after a failure, as before; the page also knows that this read is running (GUARD-NO-PILEUP). FIELD-NO-NET:
 * where the page can ask first whether Yunelora answers, it does, so a lost connection never takes the page away.
 */
export function refreshAfterFailure(hooks: Pick<FieldStepHooks, "refresh" | "guard" | "track" | "read">): void {
  const read = hooks.read ?? hooks.guard?.read;
  if (read) return read(() => hooks.refresh());
  const track = hooks.track ?? hooks.guard?.track;
  if (track) void track(async () => hooks.refresh());
  else hooks.refresh();
}

export type FieldStepOutcome<R> =
  | { kind: "done"; result: R }
  | { kind: "refused"; result: R; error: string }
  | { kind: "interrupted" }
  /** AUT-363: the site's guard still shows a stored act not yet rendered; nothing was sent. */
  | { kind: "blocked" };

export const STEP_REFUSED_FALLBACK = "Konnte nicht gespeichert werden.";

/**
 * FIELD-ERR-F2 scope: the one way a /field step runs. The waiting state is always reset; a throw sets the interruption
 * (with the state key at the failure) and reloads; a refusal shows its text as before (and reloads only where the caller
 * did so before, `refreshOnRefusal`). On «done» the caller decides (refresh or navigation), as before.
 */
export async function runFieldStep<R extends FieldActionResult>(
  kind: FieldStepKind,
  stateKey: string,
  call: () => Promise<R>,
  hooks: FieldStepHooks,
  options: { refusedFallback?: string; refreshOnRefusal?: boolean } = {},
): Promise<FieldStepOutcome<R>> {
  // AUT-363: a stored act that the screen does not show yet is never sent a second time (the control is disabled too).
  if (hooks.guard?.blocked) return { kind: "blocked" };
  hooks.setPending(true);
  hooks.setError(null);
  hooks.setInterrupted(null);
  const tap = hooks.guard ? hooks.guard.tap() : null;
  let caught: { interrupted: true } | { interrupted: false; result: R };
  try {
    const track = hooks.track ?? hooks.guard?.track;
    caught = await catchInterruption(track ? () => track(call) : call);
  } finally {
    hooks.setPending(false);
  }
  if (caught.interrupted) {
    hooks.setInterrupted({ kind, key: stateKey });
    refreshAfterFailure(hooks);
    return { kind: "interrupted" };
  }
  const result = caught.result;
  if (result && result.ok === true) {
    hooks.guard?.committed(tap, STEP_ACT[kind]); // F1-GUARD-UX (UXR-429): the line names the step
    return { kind: "done", result };
  }
  const error = result?.error ?? options.refusedFallback ?? STEP_REFUSED_FALLBACK;
  hooks.setError(error);
  if (options.refreshOnRefusal) refreshAfterFailure(hooks);
  return { kind: "refused", result, error };
}

/**
 * PO amendment 09:39, decision 1 (option a): one idempotency key per correction intent, held until a definitive answer
 * (done or refused), renewed only then (pattern of `proposeKey`). A changed time or reason is a new intent. A retry
 * after a lost answer sends the same key, so the database answers `duplicate` and the trail stays single. Limit: two
 * tabs or devices hold two keys (database guard → FIELD-ERR-F3).
 */
export type HeldIntentKey = { intent: string; key: string };

export function keyForIntent(held: HeldIntentKey | null, intent: string, mint: () => string): HeldIntentKey {
  return held && held.intent === intent ? held : { intent, key: mint() };
}

export function heldAfterOutcome(held: HeldIntentKey, outcome: { kind: "done" | "refused" | "interrupted" | "blocked" }): HeldIntentKey | null {
  // AUT-363: «blocked» sent nothing, so the intent is still open and keeps its key, like an interruption.
  return outcome.kind === "interrupted" || outcome.kind === "blocked" ? held : null;
}

export function correctionIntent(eventId: number | string, correctedAt: string, reason: string): string {
  return JSON.stringify([String(eventId), correctedAt, reason.trim()]);
}

// ---------------------------------------------------------------------------------------------------------------------
// FIELD-NO-NET (CGR-375): the page now stays open when it cannot read itself again, so after a step without an answer it
// can show the state from before the step. Words after `uxa` (2026-12-16 20:24 on #2694); `uxa` and `cra` decide.

/**
 * `now`: the page is read again as usual (the texts above). `old`: the question whether Yunelora answers failed, and no
 * read has succeeded since. `read`: a read has succeeded after that.
 */
export type InterruptionPhase = "now" | "old" | "read";

const CHECK_FIRST = "Bitte zuerst prüfen, dann erst nochmals versuchen.";

function afterNoAnswer(phase: "old" | "read", unreachable: string, unconfirmed: string, where: { counts: string; reloaded: string }, changed: boolean) {
  const claim = `Ob ${unconfirmed} wurde, ist nicht bestätigt.`;
  if (phase === "old") return `${unreachable} ${claim} ${where.reloaded} zeigt noch den Stand von vorher. Bitte zuerst neu laden, dann erst nochmals versuchen.`;
  return changed
    ? `Die Seite ist neu geladen. ${where.reloaded} hat sich geändert. ${CHECK_FIRST}`
    : `Die Seite ist neu geladen, ${where.counts} ist unverändert. ${claim} ${CHECK_FIRST}`;
}

/** The message of a step for all three phases. `reload`: the message offers the reload. */
export function stepInterruptionView(interruption: StepInterruption, currentKey: string, phase: InterruptionPhase, unreachable: string): { text: string; reloaded: boolean; reload: boolean } {
  if (phase === "now") {
    const shown = stepInterruptionMessage(interruption, currentKey);
    return { ...shown, reload: !shown.reloaded };
  }
  const changed = interruption.key !== currentKey;
  return { text: afterNoAnswer(phase, unreachable, STEP_UNCONFIRMED[interruption.kind], STEP_AUTHORITY[interruption.kind], changed), reloaded: phase === "read", reload: phase === "old" };
}

/** The same for the report. */
export function reportInterruptionView(kind: ReportActionKind, failedKey: string, currentKey: string, phase: InterruptionPhase, unreachable: string): { text: string; reloaded: boolean; reload: boolean } {
  if (phase === "now") {
    const shown = interruptionMessage(kind, failedKey, currentKey);
    return { ...shown, reload: !shown.reloaded };
  }
  const where = { counts: "der Status oben", reloaded: "Der Status oben" };
  return { text: afterNoAnswer(phase, unreachable, UNCONFIRMED[kind], where, failedKey !== currentKey), reloaded: phase === "read", reload: phase === "old" };
}
