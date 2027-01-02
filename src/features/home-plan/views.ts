// HEIM-VIEWS (founder order 2026-12-02, #1994 7356737606; ADR-245): the views of the design canvas (A1, A2, A3, P1, P2)
// read the one `institution_plan` answer and only order and word it. Pure functions, no Next or Supabase imports,
// unit-tested (tests/unit/heim-views.test.ts). A station filter here never widens a right: the database already returns
// a station role only her station (HEIM-ACL, migration 0202). Fixed rules, no AI.
import {
  addDays, cellStatusText, dayLabel, daysBetween, gradeLabel, isWeekend, orderLine, personPlan, plannedHours, ruleText,
  rulesReadable, UNKNOWN_RULE_TEXT, weekdayShort, type AssignedPerson, type Plan, type PlanCell, type PlanningRule,
} from "./rules";
import { shiftTimesText } from "./split";

/** The plan as one station sees it: its station and its cells only. Staff and absences stay (the lead may lend). */
export function stationPlan(plan: Plan, stationId: string): Plan {
  return {
    ...plan,
    stations: plan.stations.filter((s) => s.id === stationId),
    cells: plan.cells.filter((c) => c.station_id === stationId),
  };
}

/**
 * The station a view shows: the asked one if the plan has it, else the station of a station role, else the first.
 * Never a station the plan does not contain (a forged `station` in the URL falls back, it never reads more).
 */
export function chosenStation(plan: Pick<Plan, "stations" | "institution">, asked: string | undefined): string | null {
  if (asked && plan.stations.some((s) => s.id === asked)) return asked;
  const own = plan.institution.station_id;
  if (own && plan.stations.some((s) => s.id === own)) return own;
  return plan.stations[0]?.id ?? null;
}

/** The opened shift of the panel, `<date>~<shift_type_id>` in the URL. */
export function parseShiftKey(v: string | undefined): { date: string; shiftTypeId: string } | null {
  if (!v) return null;
  const m = /^(\d{4}-\d{2}-\d{2})~([0-9a-f-]{36})$/i.exec(v);
  return m ? { date: m[1], shiftTypeId: m[2] } : null;
}
export const shiftKey = (date: string, shiftTypeId: string): string => `${date}~${shiftTypeId}`;

// --- UXR-380: the opened shift on the phone ---------------------------------------------------------------------------
/** Id of the opened-shift panel (anchor and focus target). */
export const SHIFT_PANEL_ID = "heim-shift-panel";
/** Id of one shift's box in the station week or its card in the station day; «Dienst schliessen» returns there. */
export const SHIFT_BOX_PREFIX = "heim-box-";
export const shiftBoxId = (date: string, shiftTypeId: string): string => `${SHIFT_BOX_PREFIX}${date}-${shiftTypeId}`;

/**
 * Whether the station view renders the opened-shift panel: a day or week view, a station, a parsed shift key and a cell
 * of that station on that day in the plan. The same test as `StationView` uses; a forged key opens nothing.
 */
export function panelOpens(
  plan: Pick<Plan, "cells">, view: string, stationId: string | null, opened: { date: string; shiftTypeId: string } | null,
): boolean {
  if ((view !== "tag" && view !== "woche") || !stationId || !opened) return false;
  return plan.cells.some((c) => c.date === opened.date && c.station_id === stationId && c.shift_type_id === opened.shiftTypeId);
}

/**
 * UXR-380: the page brings the opened shift into view and focuses its heading, unless a safety line is shown at the top
 * of the page (the rule-warning box of a pending hand assignment, refused rows, a grade difference, a missing Pensum):
 * those stay where the person reads first and are never scrolled away (UXR-318, UXR-337, CGR-301).
 */
export function focusPanel(panelOpen: boolean, topSafetyLine: boolean): boolean {
  return panelOpen && !topSafetyLine;
}

// --- STG-DB-57014 criterion 6: the plan cannot be read ----------------------------------------------------------------
/** The one line /heim shows instead of any plan when `institution_plan` fails (unchanged wording since HD-1). */
export const PLAN_UNAVAILABLE_TEXT = "Der Plan konnte nicht geladen werden.";
/**
 * ADR-243 (3): the person reads the plan again herself; one read per press, never an automatic retry (`uxa` gate).
 * HEIM-VIEWS-F3 (UXR-390, criterion 7): the same word as every other «load again» in NAVORA (S-1, RLS4-C3, PERF1).
 */
export const PLAN_RELOAD_LABEL = "Erneut laden";

// --- A1: «Zu erledigen» (from proposal B, founder answer 3) ----------------------------------------------------------
export type TodoKind = "gap" | "absent" | "order" | "rule" | "inactive";
export type Todo = {
  kind: TodoKind;
  date: string;
  station_id: string;
  shift_type_id: string;
  title: string;
  sub: string;
  /** For «Ersatz suchen»: the assignment of the absent person. */
  assignment_id?: string;
};

/** HEIM-VIEWS-F2 (UXR-383, AUT-308, PO decision): «Zu erledigen» reads today (Europe/Zurich) and the 13 days after it. */
export const TODO_DAYS = 14;
/**
 * The overview reads this window in its own `institution_plan` call next to the shown week (at most 14 days, below the
 * database limit of 42). One wider call cut to the week would change the absences and month targets the other parts of
 * the page read, so the shown week stays its own read.
 */
export function todoWindow(today: string): { from: string; to: string } {
  return { from: today, to: addDays(today, TODO_DAYS - 1) };
}

/**
 * HEIM-VIEWS-F2 (UXR-382): on A1 the planner lines «Stunden nicht geprüft» and «Vom Plan nicht beachtet» stand inside
 * «Zu erledigen» (before its items) and each shown line counts as one point in (n). The hours line counts the shifts of
 * the same window as the list and names it; on Tag/Woche/Monat both lines stay where they were.
 */
export function hoursUnknownWindowText(n: { shifts: number; confirmed: number }): string {
  const what = `${n.shifts} ${n.shifts === 1 ? "Dienst" : "Dienste"} ohne Stundenprüfung von heute an in den nächsten ${TODO_DAYS} Tagen`;
  return n.confirmed > 0 ? `${what} (davon ${n.confirmed} von Hand bestätigt)` : what;
}
/** (n) of «Zu erledigen»: its items plus each planner line shown inside it (hours line, notes line). */
export function todoCount(items: number, lines: { hours: boolean; notes: boolean }): number {
  return items + (lines.hours ? 1 : 0) + (lines.notes ? 1 : 0);
}

/**
 * HEIM-VIEWS-F2 (CGR-321): the rules a person breaks now and that nobody confirmed by hand when the shift was saved. Read
 * as `ruleWarning` reads it (a code in `rules` that is not in `override_rules`); no new rule, no threshold.
 */
export function unconfirmedRules(a: Pick<AssignedPerson, "rules" | "override_rules">): PlanningRule[] {
  const confirmed = new Set(a.override_rules ?? []);
  // HEIM-VIEWS-F3 (CGR-324 (a)): unreadable `rules` has no known code; `unconfirmedRuleWords` names it as unknown.
  return (rulesReadable(a) ? a.rules : []).filter((r) => !confirmed.has(r));
}

/**
 * The words of the open breaches of a person: the known unconfirmed rules, and «Regel in dieser App-Version unbekannt»
 * when the database returned a rule code this app does not know that nobody confirmed (review R-1, fail closed).
 */
export function unconfirmedRuleWords(a: Pick<AssignedPerson, "rules" | "override_rules" | "unknown_open">): string[] {
  const unknown = !rulesReadable(a) || (a.unknown_open ?? 0) > 0;
  return [...unconfirmedRules(a).map(ruleText), ...(unknown ? [UNKNOWN_RULE_TEXT] : [])];
}

/** CGR-321 (a): the rule sign of an assigned person: none, open (not confirmed) or confirmed by hand. */
export type RuleMark = "none" | "open" | "confirmed";
export function ruleMark(a: Pick<AssignedPerson, "rules" | "override_rules" | "unknown_open">): RuleMark {
  if (unconfirmedRuleWords(a).length > 0) return "open";
  return rulesReadable(a) && a.rules.length > 0 ? "confirmed" : "none";
}
/** The strongest sign of a cell (open before confirmed), for the week box and the day card. */
export function cellRuleMark(c: Pick<PlanCell, "assigned">): RuleMark {
  let out: RuleMark = "none";
  for (const a of c.assigned) {
    if (a.absent || a.inactive) continue;
    const m = ruleMark(a);
    if (m === "open") return "open";
    if (m === "confirmed") out = "confirmed";
  }
  return out;
}
/**
 * Words for the sign, never colour alone. HEIM-VIEWS-F3 (CGR-322, criterion 1): a breach confirmed by hand keeps the
 * word «Regelverletzung» and is shown without ✓ (✓ means «in Ordnung» on A1); wording proposal `cra`, final `uxa`.
 */
export const RULE_MARK_TEXT: Record<Exclude<RuleMark, "none">, string> = {
  open: "Regel verletzt, nicht bestätigt",
  confirmed: "Regelverletzung von Hand bestätigt",
};
/**
 * The glyph next to the words: ⚠ for both, never ✓ (CGR-322). The box tells them apart (filled = open, outlined =
 * confirmed) together with the words; `uxa` (UX_REVIEW 2026-12-03): «outlined ⚠, not ✓».
 */
export const RULE_MARK_GLYPH: Record<Exclude<RuleMark, "none">, string> = { open: "⚠", confirmed: "⚠" };

/**
 * Only what someone must decide, and only facts the database already decided: a shift with a gap; an assigned person
 * who is absent or no longer active; an external order that was sent and does not cover the shift yet; an assigned
 * person with a rule breach nobody confirmed (CGR-321 (b)). One line per cell for the staffing: an absent or inactive
 * person is named instead of a bare gap (she is the reason); an order line replaces the gap line of its cell (the order
 * is the open step). A rule line stands next to these (a breach is not a gap). Ordered by day, station, shift start.
 * Never the absence kind (only «abwesend»). With `window`, only cells of those days (HEIM-VIEWS-F2, UXR-383).
 * HEIM-VIEWS-F3 (AUT-309, criterion 4): with `hoursLine` (the page shows the hours line «ohne Stundenprüfung» of the
 * same window inside the list, counted once in (n)), a person whose only open breach is `hours_unknown` is not a second
 * rule point; with any other open breach (a known rule or one the app cannot read) the rule point stays.
 */
export function todoItems(plan: Plan, window?: { from: string; to: string }, opts: { hoursLine?: boolean } = {}): Todo[] {
  const station = new Map(plan.stations.map((s) => [s.id, s.name]));
  const shift = new Map(plan.shift_types.map((t) => [t.id, t]));
  const out: Todo[] = [];
  const cells = plan.cells
    .filter((c) => !window || (c.date >= window.from && c.date <= window.to))
    .sort((a, b) =>
      a.date.localeCompare(b.date)
      || (station.get(a.station_id) ?? "").localeCompare(station.get(b.station_id) ?? "")
      || (shift.get(a.shift_type_id)?.starts_at ?? "").localeCompare(shift.get(b.shift_type_id)?.starts_at ?? ""));
  for (const c of cells) {
    const t = shift.get(c.shift_type_id);
    const where = `${dayLabel(c.date)} · ${station.get(c.station_id) ?? "Station"} · ${t?.label ?? "Dienst"}`;
    const at = { date: c.date, station_id: c.station_id, shift_type_id: c.shift_type_id };
    const missing = c.assigned.filter((a) => a.absent || a.inactive);
    for (const a of missing) {
      out.push(a.absent
        ? { kind: "absent", ...at, assignment_id: a.assignment_id, title: `${a.display_name} abwesend · ${where}`,
            sub: c.status === "gap" ? `${cellStatusText(c)} · ohne Ersatz` : "ohne Ersatz eingeteilt" }
        : { kind: "inactive", ...at, title: `${a.display_name} nicht mehr aktiv · ${where}`,
            sub: c.status === "gap" ? `${cellStatusText(c)} · noch eingeteilt` : "noch eingeteilt" });
    }
    if (missing.length === 0) {
      if (c.order && c.order.state === "sent" && c.order.cover_state !== "covered") {
        out.push({ kind: "order", ...at, title: where, sub: `Externer Auftrag: ${orderLine(c.order).headline}` });
      } else if (c.status === "gap") {
        out.push({ kind: "gap", ...at, title: where, sub: cellStatusText(c) });
      }
    }
    for (const a of c.assigned) {
      if (a.absent || a.inactive) continue;
      const open = unconfirmedRuleWords(a);
      if (open.length === 0) continue;
      if (opts.hoursLine && onlyHoursUnknownOpen(a)) continue;
      out.push({ kind: "rule", ...at, title: `${a.display_name} · ${where}`,
        sub: `Regel: ${open.join(", ")} · nicht bestätigt` });
    }
  }
  return out;
}

/** AUT-309: the person's open breaches are exactly `hours_unknown` (no other known code, nothing unreadable or unknown). */
export function onlyHoursUnknownOpen(a: Pick<AssignedPerson, "rules" | "override_rules" | "unknown_open">): boolean {
  if (!rulesReadable(a) || (a.unknown_open ?? 0) > 0) return false;
  const open = unconfirmedRules(a);
  return open.length === 1 && open[0] === "hours_unknown";
}

// --- A1: seven day fields per station --------------------------------------------------------------------------------
export type DayField = { date: string; weekday: string; gaps: number; mark: string; tone: "ok" | "gap" | "rule" | "none" };

/**
 * ✓ when every shift of the day with a rule is staffed and no rule breach is open, the number of shifts with a gap
 * otherwise, «–» without a rule. HEIM-VIEWS-F3 (CGR-323, PO decision «offenes Zeichen», criterion 2): a staffed day on
 * which an assigned person (not absent, not inactive) breaks a rule nobody confirmed shows the open sign ⚠ instead of
 * ✓, for every day of the shown week, also outside the 14 days of «Zu erledigen» (the list keeps its window). The
 * cells carry `rules` for every day of the read range, so no extra read is needed. A confirmed breach does not open
 * the sign (its words stand in Woche, Tag and the opened shift, criterion 1).
 */
export function stationDays(plan: Plan, stationId: string): DayField[] {
  return daysBetween(plan.from, plan.to).map((date) => {
    const cells = plan.cells.filter((c) => c.station_id === stationId && c.date === date);
    const gaps = cells.filter((c) => c.status === "gap").length;
    const ruled = cells.some((c) => c.status !== "no_rule");
    const open = cells.some((c) => cellRuleMark(c) === "open");
    return {
      date, weekday: weekdayShort(date), gaps,
      mark: gaps > 0 ? String(gaps) : open ? "⚠" : ruled ? "✓" : "–",
      tone: gaps > 0 ? "gap" : open ? "rule" : ruled ? "ok" : "none",
    };
  });
}

export function stationGapCount(plan: Plan, stationId: string): number {
  return plan.cells.filter((c) => c.station_id === stationId && c.status === "gap").length;
}

export function gapCountText(n: number): string {
  if (n === 0) return "Keine Lücke";
  return `${n} ${n === 1 ? "Dienst mit Lücke" : "Dienste mit Lücke"}`;
}

// --- A2 / A3: one cell in short words ----------------------------------------------------------------------------------
/** The names of a cell, short («Mia K. AGS»), with «abwesend» or «nicht mehr aktiv» where the database says so. */
export function cellNames(c: PlanCell): string {
  return c.assigned
    .map((a) => `${a.display_name} ${gradeLabel(a.grade)}${a.absent ? " (abwesend)" : a.inactive ? " (nicht mehr aktiv)" : ""}`.trim())
    .join(", ");
}

// --- P1: personal month calendar --------------------------------------------------------------------------------------
export type CalendarDay =
  | { blank: true }
  | { blank: false; date: string; day: number; weekend: boolean; absent: boolean;
      shifts: { label: string; time: string; station: string; counts: boolean; warning: string | null }[] };

export type PersonMonth = { days: CalendarDay[]; workDays: number; hours: number; absentDays: number };

/** The month of one person as a Monday-first grid. «abwesend» never carries the kind (HEIM-ACL, FE-119). */
export function personMonth(plan: Plan, staffId: string): PersonMonth {
  const shift = new Map(plan.shift_types.map((t) => [t.code, t]));
  const days = personPlan(plan, staffId);
  const lead = days.length > 0 ? (new Date(`${days[0].date}T00:00:00Z`).getUTCDay() + 6) % 7 : 0;
  const grid: CalendarDay[] = Array.from({ length: lead }, () => ({ blank: true as const }));
  for (const d of days) {
    grid.push({
      blank: false, date: d.date, day: Number(d.date.slice(8, 10)), weekend: isWeekend(d.date), absent: d.absent,
      shifts: d.shifts.map((s) => {
        const t = shift.get(s.code);
        return { label: s.label, time: t ? shiftTimesText(t) : s.time, station: s.station, counts: s.counts, warning: s.warning };
      }),
    });
  }
  return {
    days: grid,
    workDays: days.filter((d) => d.shifts.some((s) => s.counts)).length,
    hours: plannedHours(plan, staffId),
    absentDays: days.filter((d) => d.absent).length,
  };
}

export function personMonthSummary(m: Pick<PersonMonth, "workDays" | "hours" | "absentDays">): string {
  const hours = Number.isInteger(m.hours) ? String(m.hours) : m.hours.toFixed(1).replace(".", ",");
  return `${m.workDays} ${m.workDays === 1 ? "Diensttag" : "Diensttage"} · ${hours} Std. geplant · ${m.absentDays} ${m.absentDays === 1 ? "Tag" : "Tage"} abwesend`;
}

// --- P2: A4 print rows -----------------------------------------------------------------------------------------------
export type PrintRow = { date: string; dateText: string; weekday: string; weekend: boolean; shift: string; time: string; station: string; worked: boolean };

/** One row per day of the month; a day with two shifts gets two rows (same date). Free: «frei»; absent: «abwesend». */
export function printRows(plan: Plan, staffId: string): PrintRow[] {
  const m = personMonth(plan, staffId);
  const rows: PrintRow[] = [];
  for (const d of m.days) {
    if (d.blank) continue;
    const base = { date: d.date, dateText: `${d.date.slice(8, 10)}.${d.date.slice(5, 7)}.`, weekday: weekdayShort(d.date), weekend: d.weekend };
    if (d.absent) { rows.push({ ...base, shift: "abwesend", time: "", station: "", worked: false }); continue; }
    if (d.shifts.length === 0) { rows.push({ ...base, shift: "frei", time: "", station: "", worked: false }); continue; }
    for (const s of d.shifts) rows.push({ ...base, shift: s.counts ? s.label : `${s.label} (zählt nicht)`, time: s.time, station: s.station, worked: s.counts });
  }
  return rows;
}
