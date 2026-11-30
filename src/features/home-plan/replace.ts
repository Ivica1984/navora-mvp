// HD-3d-0 (PO brief docs/agents/briefs/HD-3d-0.md, approved 2026-11-30 13:39; founder decision 2026-11-30, #1994
// 7278483686; ADR-240 with the build addendum): the replacement options for one shift of an absent person. Pure,
// deterministic, no Next or Supabase imports (tests/unit/hd3d0-replace.test.ts). Fixed, checkable rules; no AI.
//
// What it offers (at most three options in total; brief scope 2 and 3), in this order:
//   1. (a) in-house persons without any warning: no hard block and no planning rule in `planningRulesFor` (the parts of
//      `planState().blockFor`, one rule source with the draft), ordered by the existing score tuple (`scoreDraft`,
//      `compareScores`) of the plan with that row;
//   2. (b) a move with refill, only when no option of step 1 brings the missing grade (or, without a missing grade, when
//      step 1 is empty): a person of the home leaves her own shift of that day in another cell for this shift, and a
//      second person takes her place; neither has any warning, and the left cell keeps its present persons and its
//      required grade (the database checks the same: `refill_grade`); best by the score tuple;
//   3. (a) in-house persons whose only rules are planning warnings `consecutive`, `pensum_full`, `month_target_full`:
//      after every option without a warning, never recommended, confirmed by name (the database saves them only with
//      the confirmation). A `rest` warning is never offered (brief scope 3: legal minimum rest UNKNOWN, `lca`);
//   4. (c) the external order of the gap, when the home may order and the cell has no active order (HD-2, unchanged).
// Every shown option is checked once more by the independent `verifyDraft` (its confirmed warnings excepted).
// Grades are compared exactly (CGR-284 (c): no substitution between grades).
import {
  isoWeekday, planState, planningRulesFor, shiftDays, verifyDraft, BLOCK_ORDER, type BlockReason, type DraftInput,
  type DraftRow, type PlanningBreach,
} from "./draft";
import { compareScores, scoreDraft, type DraftScore } from "./score";
import { gradeLabel, weekStart, type AssignedPerson, type PlanCell } from "./rules";

/** At most this many options in total (persons, moves and the external order). */
export const MAX_OPTIONS = 3;

/** The planning warnings an option may carry (brief scope 3); `rest` never. */
export type OptionWarning = Exclude<PlanningBreach, "rest">;
const CONFIRMABLE: ReadonlyArray<OptionWarning> = ["consecutive", "pensum_full", "month_target_full"];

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

export type ReplacementOption =
  | ({ kind: "person"; warnings: OptionWarning[] } & ReplacementPerson)
  | {
      kind: "move";
      /** The person who moves here, and her own shift she leaves. */
      mover: ReplacementPerson;
      from_assignment_id: string;
      from_station_id: string;
      from_shift_type_id: string;
      /** The person who takes her place. */
      refill: ReplacementPerson;
    };

export type ReplacementOptions =
  | { result: "not_absent" }
  | { result: "no_input" }
  | {
      result: "ok";
      options: ReplacementOption[];
      /** The external order is offered (the home may order and the cell has no active order). */
      external: boolean;
      /** Why the other active persons of the home are not offered (counts per reason; a rest warning counts here). */
      blocked: Partial<Record<BlockReason | "inactive", number>>;
      /** Grade the cell is short of after the absence, or null. */
      missing_grade: string | null;
      /** The absences of the absent person the shift touches (the database checks it is still this set). */
      absence_ids: string[];
    };

type Scored<T> = { item: T; score: DraftScore; name: string; id: string };
const byScore = <T,>(a: Scored<T>, b: Scored<T>) =>
  compareScores(a.score, b.score) || a.name.localeCompare(b.name, "de") || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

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
  const date = cell.date;
  const day: DraftInput = { ...input, from: date, to: date };
  const st = planState(day, []);
  const missingGrade = cell.required_grade !== null && cell.grade_present < cell.required_grade_count ? cell.required_grade : null;
  const facts = factsOf(day, cell, missingGrade);
  const blocked: Partial<Record<BlockReason | "inactive", number>> = {};
  const free: Array<Scored<ReplacementOption>> = [];
  const warned: Array<Scored<ReplacementOption>> = [];
  for (const p of st.persons.values()) {
    if (p.id === absent.staff_id) continue;
    if (!p.active) {
      blocked.inactive = (blocked.inactive ?? 0) + 1;
      continue;
    }
    const { hard, rules } = planningRulesFor(st, p, date, t);
    if (hard || rules.includes("rest")) {
      const key = hard ?? "rest";
      blocked[key] = (blocked[key] ?? 0) + 1;
      continue;
    }
    const row: DraftRow = { date, station_id: cell.station_id, shift_type_id: t.id, staff_id: p.id };
    const warnings = rules.filter((r): r is OptionWarning => (CONFIRMABLE as ReadonlyArray<string>).includes(r));
    const left = verifyDraft(day, [row]).filter((v) => !(warnings as ReadonlyArray<string>).includes(v.rule));
    if (left.length > 0) {
      const r = left[0].rule;
      const key = (BLOCK_ORDER as ReadonlyArray<string>).includes(r) ? (r as BlockReason) : "busy";
      blocked[key] = (blocked[key] ?? 0) + 1;
      continue;
    }
    const scored = { item: { kind: "person" as const, warnings, ...facts(p) }, score: scoreDraft(day, [row]), name: p.display_name, id: p.id };
    (warnings.length === 0 ? free : warned).push(scored);
  }
  free.sort(byScore);
  warned.sort(byScore);
  const freeHasGrade = missingGrade === null ? free.length > 0 : free.some((o) => o.item.kind === "person" && o.item.grade === missingGrade);
  const moves = freeHasGrade ? [] : moveOptions(day, cell, t.id, absent.staff_id, missingGrade, facts);
  const room = MAX_OPTIONS - (external ? 1 : 0);
  const options = [...free, ...moves.slice(0, 1), ...warned].slice(0, room).map((o) => o.item);
  const days = shiftDays(date, t.starts_at, t.ends_at);
  const absenceIds = input.absences
    .filter((a) => a.staff_id === absent.staff_id && a.starts_on <= days.last && a.ends_on >= days.first)
    .map((a) => a.id)
    .sort();
  return { result: "ok", options, external, blocked, missing_grade: missingGrade, absence_ids: absenceIds };
}

/** The facts behind a person, for the fixed template (no model). */
function factsOf(day: DraftInput, cell: PlanCell, missingGrade: string | null) {
  const st = planState(day, []);
  const week = weekStart(cell.date);
  const wd = isoWeekday(cell.date);
  return (p: { id: string }): ReplacementPerson => {
    const q = st.persons.get(p.id)!;
    const wishes = (day.wishes ?? []).filter((w) => w.staff_id === q.id && w.weekday === wd);
    const work = wishes.some((w) => w.kind === "work" && (w.shift_type_id === null || w.shift_type_id === cell.shift_type_id));
    const off = wishes.some((w) => w.kind === "off");
    let weekMinutes = 0;
    for (const s of q.shifts) if (s.week === week) weekMinutes += s.minutes;
    return {
      staff_id: q.id, display_name: q.display_name, grade: q.grade,
      fills_grade: missingGrade === null ? null : q.grade === missingGrade,
      wish: work ? "work" : off ? "off" : null,
      home_station: q.home_station_id === cell.station_id,
      week_minutes: weekMinutes,
    };
  };
}

/** (b): every move with refill without any warning, best first by the score tuple. */
function moveOptions(day: DraftInput, cell: PlanCell, typeId: string, absentId: string, missingGrade: string | null,
  facts: (p: { id: string }) => ReplacementPerson): Array<Scored<ReplacementOption>> {
  const out: Array<Scored<ReplacementOption>> = [];
  const types = new Map(day.shiftTypes.map((x) => [x.id, x]));
  const target = types.get(typeId)!;
  for (const from of day.cells) {
    if (from.date !== cell.date || (from.station_id === cell.station_id && from.shift_type_id === cell.shift_type_id)) continue;
    if (from.required_total === null || from.order) continue;
    const ft = types.get(from.shift_type_id);
    if (!ft) continue;
    for (const x of from.assigned) {
      if (x.absent || x.inactive || x.staff_id === absentId) continue;
      if (missingGrade !== null && x.grade !== missingGrade) continue;
      // The plan without her shift in the left cell (and the left cell's counts without her).
      const hasGrade = from.required_grade !== null && x.grade === from.required_grade;
      const left: PlanCell = {
        ...from, assigned: from.assigned.filter((a) => a.assignment_id !== x.assignment_id),
        present: from.present - 1, grade_present: from.grade_present - (hasGrade ? 1 : 0),
      };
      const without: DraftInput = { ...day, cells: day.cells.map((c) => (c === from ? left : c)) };
      const st1 = planState(without, []);
      const mover = st1.persons.get(x.staff_id);
      if (!mover || !mover.active) continue;
      const r1 = planningRulesFor(st1, mover, cell.date, target);
      if (r1.hard || r1.rules.length > 0) continue;
      const moveRow: DraftRow = { date: cell.date, station_id: cell.station_id, shift_type_id: typeId, staff_id: x.staff_id };
      const st2 = planState(without, [moveRow]);
      for (const y of st2.persons.values()) {
        if (y.id === x.staff_id || y.id === absentId || !y.active) continue;
        // The left cell keeps its required grade (the database: `refill_grade`).
        const afterGrade = from.grade_present - (hasGrade ? 1 : 0) + (from.required_grade !== null && y.grade === from.required_grade ? 1 : 0);
        if (from.required_grade !== null && afterGrade < Math.min(from.grade_present, from.required_grade_count)) continue;
        const r2 = planningRulesFor(st2, y, from.date, ft);
        if (r2.hard || r2.rules.length > 0) continue;
        const refillRow: DraftRow = { date: from.date, station_id: from.station_id, shift_type_id: from.shift_type_id, staff_id: y.id };
        if (verifyDraft(without, [moveRow, refillRow]).length > 0) continue;
        out.push({
          item: {
            kind: "move", mover: facts({ id: x.staff_id }), from_assignment_id: x.assignment_id, from_station_id: from.station_id,
            from_shift_type_id: from.shift_type_id, refill: facts({ id: y.id }),
          },
          score: scoreDraft(without, [moveRow, refillRow]),
          name: `${x.display_name} ${y.display_name}`,
          id: `${x.assignment_id}|${y.id}`,
        });
      }
    }
  }
  return out.sort(byScore);
}

/** The facts behind one person, as a fixed template (no model): «HF · Stammstation · 16 Std. in dieser Woche geplant». */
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

const WARNING_LABEL: Record<OptionWarning, string> = {
  consecutive: "zu viele Arbeitstage in Folge",
  pensum_full: "Pensum der Woche überschritten",
  month_target_full: "Monatssoll überschritten",
};

/** The warnings of an option in words: «Warnung: Pensum der Woche überschritten.» (empty without a warning). */
export function warningText(warnings: ReadonlyArray<OptionWarning>): string {
  return warnings.length ? `Warnung: ${warnings.map((w) => WARNING_LABEL[w]).join(", ")}.` : "";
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
  if (r.result === "warning") return "replacement_rule_changed";
  const first = Array.isArray(r.problems) && typeof r.problems[0] === "string" ? r.problems[0] : "failed";
  if (r.result === "stale") {
    if (first === "already_replaced") return "replacement_already_replaced";
    if (first === "planning_rule" || first === "refill_rule") return "replacement_rule_changed";
    if (first === "not_absent") return "replacement_not_absent";
    return "replacement_stale";
  }
  if (first === "cell_has_order") return "replacement_has_order";
  if (first === "rest_not_offered") return "replacement_rest";
  return first;
}
