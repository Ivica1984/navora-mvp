// SIG-RUN-HEALTH (brief docs/agents/briefs/SIG-RUN-HEALTH.md, approved 2026-12-04 15:39; migration 0206, pgTAP 211).
// One health line per place for the safety-signal evaluator, in the state order of CGR-326 (5) / criterion A4:
//   «Status unbekannt» (the read failed, AUT-188 / UXR-394) → «läuft nicht» (CR-077, unchanged) → «verzögert» (live:
//   no committed evaluation for more than 2 evaluator intervals, decided by the database) → «heute verzögert» (a delay
//   recorded for the current Zurich day) → normal.
// Lateness, its limit and the day window are decided by the database (public.signal_run_delay, public.my_signal_run_state);
// this module only orders and words them. A failed read is `null`, never `[]` (a safety line never reads as empty).
// Working words: final wording at the `uxa` gate, content check by `cra` (no number of minutes in the text: the limit
// is derived from the evaluator interval in the database). Fixed, checkable rule; no AI.

import type { EvaluatorHealth } from "./rules";

/** public.signal_run_delay(): per organisation in which the caller is Operations or administrator. */
export type RunDelayRow = {
  organization_id: string;
  late_live: boolean;
  last_evaluated_at: string | null;
  late_today: boolean;
  delays_today: number;
  last_late_from: string | null;
  last_late_to: string | null;
};

/** public.my_signal_run_state(): per organisation of the caller, booleans only (A5). */
export type TeamRunState = { organization_id: string; running: boolean; late_live: boolean; late_today: boolean };

/** The scheduled evaluator's health and its delay state of one organisation (Operations and administrators). */
export type EvaluatorOrgState = EvaluatorHealth & { delay: RunDelayRow | null };

export type RunLineKind = "unknown" | "down" | "late" | "late_today" | "normal";

/** A4: the most severe state wins; one state per organisation. */
export const RUN_LINE_ORDER: readonly RunLineKind[] = ["unknown", "down", "late", "late_today", "normal"];

export const RUN_STATE_UNKNOWN = "Zustand der Signalprüfung konnte nicht gelesen werden.";
/**
 * UXR-399 (WCAG 2.5.3, label in name): the accessible name of this line's «Erneut laden», so it differs from the S-1
 * banner's «Erneut laden» in the same section when both reads fail; the visible words stay «Erneut laden».
 */
export const RUN_STATE_RETRY_NAME = "Zustand der Signalprüfung erneut laden";
/** SIGNAL-READ-LIMIT (UXR-490, ADR-280), words PROPOSED (`uxa` chooses, `cra` confirms): «Erneut laden» failed again. */
export function runStateRetryFailedText(hhmm: string): string {
  return `Um ${hhmm} erneut versucht: Der Zustand ist weiterhin unbekannt.`;
}
export const RUN_LATE = "Signalprüfung verzögert";
export const RUN_LATE_TODAY = "Signalprüfung war heute verzögert";
export const RUN_LATE_CONSEQUENCE = "Neue Sicherheitssignale können verspätet erscheinen.";
export const RUN_LATE_TODAY_CONSEQUENCE = "Bitte offene Sicherheitssignale aus dieser Zeit prüfen.";
export const RUN_DOWN_TEAM =
  "Signalprüfung läuft nicht. Neue Sicherheitssignale erscheinen nur, solange eine Yunelora-Seite geöffnet ist.";

const zurichTime = (iso: string) =>
  new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

/** The kind of one organisation's line for Operations and administrators. */
export function evaluatorKind(row: EvaluatorOrgState): Exclude<RunLineKind, "unknown"> {
  if (!row.running) return "down";
  if (row.delay?.late_live) return "late";
  if (row.delay?.late_today) return "late_today";
  return "normal";
}

/** Operations/admin words of a delay item (A3: the span of the last delay, Zurich wall time, and how often today). */
export function evaluatorDelayText(row: EvaluatorOrgState): string {
  const d = row.delay;
  if (!d) return "";
  if (d.late_live) {
    return d.last_evaluated_at
      ? `${RUN_LATE}: letzte abgeschlossene Prüfung um ${zurichTime(d.last_evaluated_at)}.`
      : `${RUN_LATE}.`;
  }
  if (d.late_today) {
    const span = d.last_late_from && d.last_late_to
      ? `: zuletzt zwischen ${zurichTime(d.last_late_from)} und ${zurichTime(d.last_late_to)}`
      : "";
    const count = d.delays_today > 1 ? ` (${d.delays_today}-mal)` : "";
    return `${RUN_LATE_TODAY}${span}${count}.`;
  }
  return "";
}

/**
 * Operations/admin: the reader result (null = a read failed) as the line to show. `unknown` when the read failed;
 * otherwise the organisations grouped by kind (each organisation in exactly one kind).
 */
export function evaluatorLines(rows: EvaluatorOrgState[] | null):
  | { kind: "unknown" }
  | { kind: "states"; down: EvaluatorOrgState[]; late: EvaluatorOrgState[]; lateToday: EvaluatorOrgState[]; normal: EvaluatorOrgState[] } {
  if (rows === null) return { kind: "unknown" };
  const by = (k: RunLineKind) => rows.filter((r) => evaluatorKind(r) === k);
  return { kind: "states", down: by("down"), late: by("late"), lateToday: by("late_today"), normal: by("normal") };
}

/**
 * UXR-398: the consequence lines of the delay item, one per kind present (live first): an organisation late now and
 * another late earlier today each keep their own next step.
 */
export function evaluatorDelayConsequences(late: readonly unknown[], lateToday: readonly unknown[]): string[] {
  return [...(late.length > 0 ? [RUN_LATE_CONSEQUENCE] : []), ...(lateToday.length > 0 ? [RUN_LATE_TODAY_CONSEQUENCE] : [])];
}

/** Merge the two readers by organisation (the delay reader may lack a row; then no delay is shown for it). */
export function mergeEvaluatorState(health: EvaluatorHealth[], delays: RunDelayRow[]): EvaluatorOrgState[] {
  const byOrg = new Map(delays.map((d) => [d.organization_id, d]));
  return health.map((h) => ({ ...h, delay: byOrg.get(h.organization_id) ?? null }));
}

export type TeamRunLine = { kind: Exclude<RunLineKind, "normal">; text: string; consequence: string | null };

/**
 * /team (A5, UXR-395 P-3): one line over the caller's organisations, most severe first; null when every organisation is
 * normal (nothing shown). The words are stable between polls (no time in them), so `role="status"` announces a change
 * once, not every 30 s.
 */
export function teamRunLine(rows: TeamRunState[] | null): TeamRunLine | null {
  if (rows === null) return { kind: "unknown", text: RUN_STATE_UNKNOWN, consequence: null };
  if (rows.some((r) => !r.running)) return { kind: "down", text: RUN_DOWN_TEAM, consequence: null };
  if (rows.some((r) => r.late_live)) return { kind: "late", text: `${RUN_LATE}.`, consequence: RUN_LATE_CONSEQUENCE };
  if (rows.some((r) => r.late_today)) return { kind: "late_today", text: `${RUN_LATE_TODAY}.`, consequence: RUN_LATE_TODAY_CONSEQUENCE };
  return null;
}
