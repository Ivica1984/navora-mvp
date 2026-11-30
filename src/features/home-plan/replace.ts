// HD-3d-0 (founder decision 2026-11-30, #1994 7278483686; ADR-240 with the build addendum): the replacement options for
// one shift of an absent person. Pure, deterministic, no Next or Supabase imports (tests/unit/hd3d0-replace.test.ts).
//
// What it offers (at most three options in total, fixed order of kinds):
//   * in-house persons who may take the shift with NO warning: every rule of `planState().blockFor` (the one rule
//     source of the draft: Pensum or monthly target known, shift model, absence, double booking/overlap, rest, days in
//     a row, Pensum or monthly target not exceeded), active, of this home; each checked once more by the independent
//     `verifyDraft`. A person with any warning is not offered (founder decision: the most cautious variant of ADR-240
//     Q4 until `cra` decides); the database refuses such a save anyway (`stale` planning_rule);
//   * the external order of the gap, when the home may order and the cell has no active order (HD-2, unchanged path).
// Order of the persons (no score, every step a stated fact): (1) has the required grade when the cell is short of it,
// (2) a «work» wish of the home for this weekday (and shift type), (3) no «off» wish for this weekday, (4) home station
// is the cell's station, (5) fewer planned minutes in the ISO week of the shift, (6) name, (7) id.
// Grades are compared exactly (CGR-284 (c): no substitution between grades). Fixed, checkable rules; no AI.
import { isoWeekday, planState, verifyDraft, BLOCK_ORDER, type BlockReason, type DraftInput } from "./draft";
import { gradeLabel, weekStart, type AssignedPerson, type PlanCell } from "./rules";

/** At most this many options in total (persons plus the external order). */
export const MAX_OPTIONS = 3;

export type ReplacementPerson = {
  staff_id: string;
  display_name: string;
  grade: string;
  /** True / false when the cell is short of its required grade; null when the grade is not missing. */
  fills_grade: boolean | null;
  wish: "work" | "off" | null;
  home_station: boolean;
  /** Working minutes of the person in the ISO week of the shift, before this shift. */
  week_minutes: number;
};

export type ReplacementOptions =
  | { result: "not_absent" }
  | { result: "no_input" }
  | {
      result: "ok";
      persons: ReplacementPerson[];
      /** The external order is offered (the home may order and the cell has no active order). */
      external: boolean;
      /** Why the other active persons of the home cannot take the shift without a warning (counts per reason). */
      blocked: Partial<Record<BlockReason | "inactive", number>>;
      /** Grade the cell is short of after the absence, or null. */
      missing_grade: string | null;
    };

/**
 * The options for the stored shift `assignmentId` in `cell` (a cell of `input.cells`). `external` comes from the screen
 * (`canPrepareOrder`), so the order rule stays in one place.
 */
export function replacementOptions(input: DraftInput | null, cell: PlanCell, assignmentId: string, external: boolean): ReplacementOptions {
  const absent = cell.assigned.find((a) => a.assignment_id === assignmentId);
  if (!absent || !absent.absent) return { result: "not_absent" };
  // Without the home's «Sollstunden pro Woche» no Pensum can be checked: no options rather than a guess (fail closed).
  if (!input || input.limits.fullTimeMinutesPerWeek === null) return { result: "no_input" };
  const t = input.shiftTypes.find((x) => x.id === cell.shift_type_id);
  if (!t) return { result: "no_input" };
  const st = planState(input, []);
  const week = weekStart(cell.date);
  const wd = isoWeekday(cell.date);
  const missingGrade = cell.required_grade !== null && cell.grade_present < cell.required_grade_count ? cell.required_grade : null;
  const blocked: Partial<Record<BlockReason | "inactive", number>> = {};
  const out: ReplacementPerson[] = [];
  for (const p of st.persons.values()) {
    if (p.id === absent.staff_id) continue;
    if (!p.active) {
      blocked.inactive = (blocked.inactive ?? 0) + 1;
      continue;
    }
    const reason = st.blockFor(p, cell.date, t);
    if (reason) {
      blocked[reason] = (blocked[reason] ?? 0) + 1;
      continue;
    }
    const row = { date: cell.date, station_id: cell.station_id, shift_type_id: t.id, staff_id: p.id };
    const v = verifyDraft({ ...input, from: cell.date, to: cell.date }, [row]);
    if (v.length > 0) {
      const r = v[0].rule;
      const key = (BLOCK_ORDER as ReadonlyArray<string>).includes(r) ? (r as BlockReason) : "busy";
      blocked[key] = (blocked[key] ?? 0) + 1;
      continue;
    }
    const wishes = (input.wishes ?? []).filter((w) => w.staff_id === p.id && w.weekday === wd);
    const work = wishes.some((w) => w.kind === "work" && (w.shift_type_id === null || w.shift_type_id === t.id));
    const off = wishes.some((w) => w.kind === "off");
    let weekMinutes = 0;
    for (const s of p.shifts) if (s.week === week) weekMinutes += s.minutes;
    out.push({
      staff_id: p.id, display_name: p.display_name, grade: p.grade,
      fills_grade: missingGrade === null ? null : p.grade === missingGrade,
      wish: work ? "work" : off ? "off" : null,
      home_station: p.home_station_id === cell.station_id,
      week_minutes: weekMinutes,
    });
  }
  out.sort(comparePersons);
  const room = MAX_OPTIONS - (external ? 1 : 0);
  return { result: "ok", persons: out.slice(0, room), external, blocked, missing_grade: missingGrade };
}

const rankWish = (w: ReplacementPerson["wish"]): number => (w === "work" ? 0 : w === null ? 1 : 2);

export function comparePersons(a: ReplacementPerson, b: ReplacementPerson): number {
  return (
    Number(b.fills_grade === true) - Number(a.fills_grade === true) ||
    rankWish(a.wish) - rankWish(b.wish) ||
    Number(b.home_station) - Number(a.home_station) ||
    a.week_minutes - b.week_minutes ||
    a.display_name.localeCompare(b.display_name, "de") ||
    (a.staff_id < b.staff_id ? -1 : a.staff_id > b.staff_id ? 1 : 0)
  );
}

/** The facts behind one option, as a fixed template (no model): «HF · Stammstation · 16 Std. in dieser Woche». */
export function personReasonText(p: ReplacementPerson): string {
  const parts: string[] = [gradeLabel(p.grade)];
  if (p.fills_grade === true) parts.push("bringt die fehlende Fachstufe");
  if (p.fills_grade === false) parts.push("Fachstufe fehlt danach weiterhin");
  if (p.wish === "work") parts.push("Wunsch: arbeitet an diesem Tag");
  if (p.wish === "off") parts.push("Wunsch: frei an diesem Tag");
  if (p.home_station) parts.push("Stammstation");
  parts.push(`${hours(p.week_minutes)} Std. in dieser Woche geplant`);
  return parts.join(" · ");
}

const BLOCKED_LABEL: Record<BlockReason | "inactive", string> = {
  inactive: "nicht mehr aktiv",
  pensum_missing: "ohne Pensum oder Monatssoll",
  shift_model: "Schichtmodell passt nicht",
  absent: "abwesend",
  busy: "bereits im Dienst",
  rest: "Ruhezeit zu kurz",
  consecutive: "zu viele Tage in Folge",
  pensum_full: "Pensum ausgeschöpft",
  month_target_full: "Monatssoll ausgeschöpft",
};

/** Why nobody else is offered: «Nicht angeboten: 2 abwesend, 1 Ruhezeit zu kurz.» (empty when nobody is blocked). */
export function blockedText(blocked: Partial<Record<BlockReason | "inactive", number>>): string {
  const keys: Array<BlockReason | "inactive"> = ["inactive", ...BLOCK_ORDER];
  const parts = keys.filter((k) => (blocked[k] ?? 0) > 0).map((k) => `${blocked[k]} ${BLOCKED_LABEL[k]}`);
  return parts.length ? `Nicht angeboten (Regel des Heims verletzt oder gesperrt): ${parts.join(", ")}.` : "";
}

const hours = (m: number): string => {
  const h = Math.round((m / 60) * 10) / 10;
  return Number.isInteger(h) ? String(h) : h.toFixed(1).replace(".", ",");
};

/** The absent person of the shift (for the heading), or null. */
export function absentPerson(cell: PlanCell, assignmentId: string): AssignedPerson | null {
  const a = cell.assigned.find((x) => x.assignment_id === assignmentId);
  return a && a.absent ? a : null;
}

/** The answer of `institution_apply_replacement` as the message code of the plan view. */
export function replacementOutcome(data: unknown): string {
  const r = (data ?? {}) as { result?: string; problems?: unknown };
  if (r.result === "ok") return "replaced";
  if (r.result === "already_applied") return "replaced";
  if (r.result === "rejected") return "rejected";
  const first = Array.isArray(r.problems) && typeof r.problems[0] === "string" ? r.problems[0] : "failed";
  if (r.result === "stale") return first === "already_replaced" ? "replacement_already_replaced"
    : first === "planning_rule" ? "replacement_rule_changed" : first === "not_absent" ? "replacement_not_absent"
    : "replacement_stale";
  if (first === "cell_has_order") return "replacement_has_order";
  return first;
}
