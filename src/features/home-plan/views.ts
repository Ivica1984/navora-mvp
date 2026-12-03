// HEIM-VIEWS (founder order 2026-12-02, #1994 7356737606; ADR-245): the views of the design canvas (A1, A2, A3, P1, P2)
// read the one `institution_plan` answer and only order and word it. Pure functions, no Next or Supabase imports,
// unit-tested (tests/unit/heim-views.test.ts). A station filter here never widens a right: the database already returns
// a station role only her station (HEIM-ACL, migration 0202). Fixed rules, no AI.
import {
  cellStatusText, dayLabel, daysBetween, gradeLabel, isWeekend, orderLine, personPlan, plannedHours, weekdayShort,
  type Plan, type PlanCell,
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
export const shiftBoxId = (date: string, shiftTypeId: string): string => `heim-box-${date}-${shiftTypeId}`;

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

// --- A1: «Zu erledigen» (from proposal B, founder answer 3) ----------------------------------------------------------
export type TodoKind = "gap" | "absent" | "order";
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

/**
 * Only what someone must decide, and only facts the database already decided: a shift with a gap; an assigned person
 * who is absent; an external order that was sent and does not cover the shift yet. One line per cell: an absent person
 * is named instead of a bare gap (her absence is the reason); an order line replaces the gap line of its cell (the
 * order is the open step). Ordered by day, station, shift start. Never the absence kind (only «abwesend»).
 */
export function todoItems(plan: Plan): Todo[] {
  const station = new Map(plan.stations.map((s) => [s.id, s.name]));
  const shift = new Map(plan.shift_types.map((t) => [t.id, t]));
  const out: Todo[] = [];
  const cells = [...plan.cells].sort((a, b) =>
    a.date.localeCompare(b.date)
    || (station.get(a.station_id) ?? "").localeCompare(station.get(b.station_id) ?? "")
    || (shift.get(a.shift_type_id)?.starts_at ?? "").localeCompare(shift.get(b.shift_type_id)?.starts_at ?? ""));
  for (const c of cells) {
    const t = shift.get(c.shift_type_id);
    const where = `${dayLabel(c.date)} · ${station.get(c.station_id) ?? "Station"} · ${t?.label ?? "Dienst"}`;
    const absent = c.assigned.filter((a) => a.absent);
    if (absent.length > 0) {
      for (const a of absent) {
        out.push({
          kind: "absent", date: c.date, station_id: c.station_id, shift_type_id: c.shift_type_id, assignment_id: a.assignment_id,
          title: `${a.display_name} abwesend · ${where}`,
          sub: c.status === "gap" ? `${cellStatusText(c)} · ohne Ersatz` : "ohne Ersatz eingeteilt",
        });
      }
      continue;
    }
    if (c.order && c.order.state === "sent" && c.order.cover_state !== "covered") {
      out.push({ kind: "order", date: c.date, station_id: c.station_id, shift_type_id: c.shift_type_id, title: where,
        sub: `Externer Auftrag: ${orderLine(c.order).headline}` });
      continue;
    }
    if (c.status === "gap") {
      out.push({ kind: "gap", date: c.date, station_id: c.station_id, shift_type_id: c.shift_type_id, title: where, sub: cellStatusText(c) });
    }
  }
  return out;
}

// --- A1: seven day fields per station --------------------------------------------------------------------------------
export type DayField = { date: string; weekday: string; gaps: number; mark: string; tone: "ok" | "gap" | "none" };

/** ✓ when every shift of the day with a rule is staffed, the number of shifts with a gap otherwise, «–» without a rule. */
export function stationDays(plan: Plan, stationId: string): DayField[] {
  return daysBetween(plan.from, plan.to).map((date) => {
    const cells = plan.cells.filter((c) => c.station_id === stationId && c.date === date);
    const gaps = cells.filter((c) => c.status === "gap").length;
    const ruled = cells.some((c) => c.status !== "no_rule");
    return {
      date, weekday: weekdayShort(date), gaps,
      mark: gaps > 0 ? String(gaps) : ruled ? "✓" : "–",
      tone: gaps > 0 ? "gap" : ruled ? "ok" : "none",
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
