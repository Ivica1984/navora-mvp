// HD-3b-0 (brief docs/agents/briefs/HD-3b-0.md, scope 2; PO amendment 2026-11-29 17:39): the measured ranking of a plan
// draft, the SAME function for the greedy and for any candidate. Pure: no Next, Supabase, clock or randomness.
//
// These are MEASURES for the synthetic comparison (PO standard for the simulation, FE-137 (1)), not a planning,
// working-time or clinical rule; they do not apply to real persons and are put to the founder again before HD-3b.
// Rank (1) carries no clinical label: «HF-kritisch» stays UNKNOWN with the Clinical Owner (D-27, CGR-295).
//
// Privacy (AUT-255; FE-136 (13): no rating of single staff members): values per person are used only inside the score
// and the repair candidate; `DraftScore` holds team numbers only, never a `staff_id` or a value of one person.
import { addDays, type PlanCell } from "./rules";
import {
  isoWeekday,
  monthOf,
  planState,
  wishSummary,
  type DraftInput,
  type DraftRow,
  type DraftShiftType,
  type PlanPerson,
  type PlanState,
} from "./draft";

export type DraftScore = {
  /** (1) Σ over cells of the places of the required grade still missing (same grade only, no hierarchy). Fewer is better. */
  rank1GradeGapPlaces: number;
  /** (2) Σ over cells of the places still open in total. Fewer is better. */
  rank2OpenPlaces: number;
  /** (3) Σ over persons with a monthly target, per month of the period, of |planned − target| minutes. Fewer is better. */
  rank3TargetDeviationMinutes: number;
  /** (3) active persons without a monthly target in the period: «nicht messbar», counted, not estimated. */
  rank3NotMeasurable: number;
  /** (4) spread (max − min) over persons of unpopular shifts per 100 % Pensum. Smaller is better. */
  rank4UnpopularSpread: number;
  /** (4) active persons without Pensum (also with a monthly target): «nicht messbar» (PO amendment 17:39 (2)). */
  rank4NotMeasurable: number;
  /** (5) cells of the period with an external order. Constant by construction in HD-3b-0 (amendment (3)). */
  rank5ExternalOrderCells: number;
  /** (6) changed rows against the last communicated plan: UNKNOWN (no plan lifecycle, FE-136 (2)); 0 by construction. */
  rank6ChangedRows: null;
  /** (7) met wishes (`WishSummary.met`). More is better. */
  rank7WishesMet: number;
};

// --- Parts (shared by `scoreDraft` and the incremental tracker of `repairDraft`; one source) ---------------------------

export const cellKey = (c: Pick<DraftRow, "date" | "station_id" | "shift_type_id">): string =>
  `${c.date}|${c.station_id}|${c.shift_type_id}`;

/** One cell of the period with a staffing rule: what is still needed before any draft row, as `buildDraft` reads it. */
export type CellNeed = {
  key: string;
  cell: PlanCell;
  t: DraftShiftType;
  total: number;
  grade: number;
  requiredGrade: string | null;
  /** The cell has an active external order: no draft places a row there (HD-2). */
  ordered: boolean;
};

export function cellNeeds(input: DraftInput, types: ReadonlyMap<string, DraftShiftType>): CellNeed[] {
  const out: CellNeed[] = [];
  for (const c of input.cells) {
    if (c.date < input.from || c.date > input.to || c.required_total === null) continue;
    const t = types.get(c.shift_type_id);
    if (!t) continue;
    const ext = c.order?.cover_state === "covered" ? 1 : 0;
    const extGrade = ext && c.order?.grade === c.required_grade ? 1 : 0;
    out.push({
      key: cellKey(c),
      cell: c,
      t,
      total: Math.max(c.required_total - c.present - ext, 0),
      grade: c.required_grade ? Math.max(c.required_grade_count - c.grade_present - extGrade, 0) : 0,
      requiredGrade: c.required_grade,
      ordered: !!c.order,
    });
  }
  return out;
}

/** Ranks (1) and (2) of one cell, given the grades of the draft rows placed in it. */
export function cellGap(n: CellNeed, placedGrades: ReadonlyArray<string>): { r1: number; r2: number } {
  const g = n.requiredGrade ? placedGrades.filter((x) => x === n.requiredGrade).length : 0;
  return { r1: Math.max(n.grade - g, 0), r2: Math.max(n.total - placedGrades.length, 0) };
}

/** The calendar months the period touches (YYYY-MM-01), ascending. */
export function periodMonths(input: Pick<DraftInput, "from" | "to">): string[] {
  const out = new Set<string>();
  for (let d = input.from; d <= input.to; d = addDays(d, 1)) out.add(monthOf(d));
  return [...out].sort();
}

/** Rank (4): night, Saturday or Sunday (Zurich work date) or split; one shift counts once even with several marks. */
function unpopular(date: string, shiftClass: string | null | undefined): boolean {
  return shiftClass === "night" || shiftClass === "split" || isoWeekday(date) >= 6;
}

/** Six decimals, so that a ratio compares equal however it was reached (rank (4) is a quotient). */
const round6 = (x: number): number => Math.round(x * 1e6) / 1e6;

/** The values of one ACTIVE person (internal only, never returned to a caller of `scoreDraft`). */
export type PersonPart = { r3: number | null; r4: number | null; r7: number };

export function personPart(st: PlanState, p: PlanPerson, months: ReadonlyArray<string>): PersonPart {
  let r3: number | null = null;
  for (const m of months) {
    const tg = p.targets.get(m);
    if (!tg) continue;
    r3 = (r3 ?? 0) + Math.abs(tg.stored + tg.proposed - tg.target);
  }
  let r4: number | null = null;
  if (p.pensum_pct !== null && p.pensum_pct > 0) {
    let n = 0;
    for (const s of p.shifts) if (st.inPeriod(s.date) && unpopular(s.date, st.types.get(s.typeId)?.shift_class)) n++;
    r4 = round6((n * 100) / p.pensum_pct);
  }
  return { r3, r4, r7: wishSummary(st, p.id).met };
}

export function assembleScore(r1: number, r2: number, rank5: number, parts: Iterable<PersonPart>): DraftScore {
  let r3 = 0;
  let r3n = 0;
  let r4n = 0;
  let r7 = 0;
  let lo = Infinity;
  let hi = -Infinity;
  for (const x of parts) {
    if (x.r3 === null) r3n++;
    else r3 += x.r3;
    if (x.r4 === null) r4n++;
    else {
      lo = Math.min(lo, x.r4);
      hi = Math.max(hi, x.r4);
    }
    r7 += x.r7;
  }
  return {
    rank1GradeGapPlaces: r1,
    rank2OpenPlaces: r2,
    rank3TargetDeviationMinutes: r3,
    rank3NotMeasurable: r3n,
    rank4UnpopularSpread: hi >= lo ? round6(hi - lo) : 0,
    rank4NotMeasurable: r4n,
    rank5ExternalOrderCells: rank5,
    rank6ChangedRows: null,
    rank7WishesMet: r7,
  };
}

/** Rank (5): cells of the period with an active external order. */
export function externalOrderCells(input: DraftInput, types: ReadonlyMap<string, DraftShiftType>): number {
  return input.cells.filter((c) => c.date >= input.from && c.date <= input.to && types.has(c.shift_type_id) && c.order).length;
}

// --- The score --------------------------------------------------------------------------------------------------------

export function scoreDraft(input: DraftInput, rows: ReadonlyArray<DraftRow>): DraftScore {
  const st = planState(input, rows);
  const gradeOf = new Map(input.staff.map((s) => [s.id, s.grade]));
  const placed = new Map<string, string[]>();
  for (const r of rows) placed.set(cellKey(r), [...(placed.get(cellKey(r)) ?? []), gradeOf.get(r.staff_id) ?? ""]);
  let r1 = 0;
  let r2 = 0;
  for (const n of cellNeeds(input, st.types)) {
    const g = cellGap(n, placed.get(n.key) ?? []);
    r1 += g.r1;
    r2 += g.r2;
  }
  const months = periodMonths(input);
  const parts: PersonPart[] = [];
  for (const p of st.persons.values()) if (p.active) parts.push(personPart(st, p, months));
  return assembleScore(r1, r2, externalOrderCells(input, st.types), parts);
}

/**
 * Lexicographic comparison in the PO's order (1) → (2) → (3) → (4) → (5) → (7); (6) is UNKNOWN and decides nothing.
 * Negative when `a` is better than `b`, positive when worse, 0 when equal.
 */
export function compareScore(a: DraftScore, b: DraftScore): number {
  return (
    a.rank1GradeGapPlaces - b.rank1GradeGapPlaces ||
    a.rank2OpenPlaces - b.rank2OpenPlaces ||
    a.rank3TargetDeviationMinutes - b.rank3TargetDeviationMinutes ||
    a.rank4UnpopularSpread - b.rank4UnpopularSpread ||
    a.rank5ExternalOrderCells - b.rank5ExternalOrderCells ||
    b.rank7WishesMet - a.rank7WishesMet
  );
}
