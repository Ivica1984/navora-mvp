// HD-3b-0 scope (2) (brief docs/agents/briefs/HD-3b-0.md, «Messdefinitionen der Rangfolge», PO amendment 17:39): the
// score of a draft as the lexicographic tuple of FE-134 / FE-136, for the synthetic solver benchmark only. These are
// MEASURES for comparing two drafts of the same input, not planning, working-time or clinical rules; they apply to no
// real person (PO standard for the simulation, FE-137 (1); the founder may change any of them before HD-3b).
// Pure function: no Next, Supabase, clock or randomness. Fixed, checkable rules; no AI model.
//
// Privacy (AUT-255, FE-136 (13)): values per person are used only inside `scoreDraft` and never returned. The result
// holds team numbers only: no staff id, no name, no value of one person.
import { isoWeekday, planState, wishSummary, type DraftInput, type DraftRow } from "./draft";
import { addDays } from "./rules";

export type DraftScore = {
  /** (1) Places missing per required grade (Σ over cells; same grade only, no hierarchy). No clinical label (CGR-295). */
  rank1_missing_grade_places: number;
  /** (2) Open places in total. */
  rank2_open_places: number;
  /** (3) Σ over persons with a monthly target of |planned − target| minutes in the month. */
  rank3_month_target_deviation_minutes: number;
  /** (3) Persons without a monthly target in a month of the period: «nicht messbar», never estimated. */
  rank3_not_measurable_persons: number;
  /** (4) Spread (max − min) of unpopular shifts per 100 % Pensum over persons with a Pensum; 0 with fewer than 2. */
  rank4_unpopular_spread: number;
  /** (4) Persons without a Pensum: «nicht messbar» (PO amendment 17:39 (2)), also when they have a monthly target. */
  rank4_not_measurable_persons: number;
  /** (5) Cells with an external order. Constant by construction (the draft never plans such a cell). */
  rank5_external_order_cells: number;
  /** (6) Changed rows against the last communicated plan: UNKNOWN (no plan life cycle, FE-136 (2)); 0 by construction. */
  rank6_changed_rows: "unknown";
  /** (7) Wishes met (`WishSummary.met`). */
  rank7_wishes_met: number;
  wishes_total: number;
};

/** A shift counts once as unpopular when it is a night, a Saturday or Sunday (Zurich work date), or a split shift. */
function unpopular(date: string, shiftClass: string | null | undefined): boolean {
  const wd = isoWeekday(date);
  return shiftClass === "night" || shiftClass === "split" || wd === 6 || wd === 7;
}

const EPS = 1e-9;

export function scoreDraft(input: DraftInput, rows: ReadonlyArray<DraftRow>): DraftScore {
  const st = planState(input, rows);
  const types = st.types;
  // Ranks (1), (2), (5): per cell of the period, against the stored staffing (same reading as `buildDraft` gaps).
  const byCell = new Map<string, string[]>();
  const staff = new Map(input.staff.map((s) => [s.id, s]));
  for (const r of rows) {
    const k = `${r.date}|${r.station_id}|${r.shift_type_id}`;
    byCell.set(k, [...(byCell.get(k) ?? []), r.staff_id]);
  }
  let rank1 = 0;
  let rank2 = 0;
  let rank5 = 0;
  const seenCell = new Set<string>();
  for (const c of input.cells) {
    if (!st.inPeriod(c.date) || !types.has(c.shift_type_id) || c.required_total === null) continue;
    const k = `${c.date}|${c.station_id}|${c.shift_type_id}`;
    if (seenCell.has(k)) continue;
    seenCell.add(k);
    const ext = c.order?.cover_state === "covered" ? 1 : 0;
    const extGrade = ext && c.order?.grade === c.required_grade ? 1 : 0;
    if (c.order) rank5++;
    const placed = byCell.get(k) ?? [];
    const placedGrade = c.required_grade ? placed.filter((id) => staff.get(id)?.grade === c.required_grade).length : 0;
    const total = Math.max(c.required_total - c.present - ext, 0);
    const grade = c.required_grade ? Math.max(c.required_grade_count - c.grade_present - extGrade, 0) : 0;
    rank2 += Math.max(total - placed.length, 0);
    rank1 += Math.max(grade - placedGrade, 0);
  }

  // Rank (3): months of the period, per active person.
  const months = new Set<string>();
  for (let d = input.from; d <= input.to; d = addDays(d, 1)) months.add(`${d.slice(0, 7)}-01`);
  let rank3 = 0;
  let rank3Unmeasured = 0;
  // Rank (4): unpopular shifts with a work date in the period (stored and proposed) per 100 % Pensum.
  const perPensum: number[] = [];
  let rank4Unmeasured = 0;
  for (const p of st.persons.values()) {
    if (!p.active) continue;
    let measured = true;
    for (const m of months) {
      const tg = p.targets.get(m);
      if (!tg) {
        measured = false;
        continue;
      }
      rank3 += Math.abs(tg.stored + tg.proposed - tg.target);
    }
    if (!measured) rank3Unmeasured++;
    if (p.pensum_pct === null || !(p.pensum_pct > 0)) {
      rank4Unmeasured++;
      continue;
    }
    let n = 0;
    for (const s of p.shifts) if (st.inPeriod(s.date) && unpopular(s.date, types.get(s.typeId)?.shift_class)) n++;
    perPensum.push((n * 100) / p.pensum_pct);
  }
  const spread = perPensum.length < 2 ? 0 : Math.max(...perPensum) - Math.min(...perPensum);

  const wishes = wishSummary(st);
  return {
    rank1_missing_grade_places: rank1,
    rank2_open_places: rank2,
    rank3_month_target_deviation_minutes: rank3,
    rank3_not_measurable_persons: rank3Unmeasured,
    rank4_unpopular_spread: Math.round(spread * 1e6) / 1e6,
    rank4_not_measurable_persons: rank4Unmeasured,
    rank5_external_order_cells: rank5,
    rank6_changed_rows: "unknown",
    rank7_wishes_met: wishes.met,
    wishes_total: wishes.total,
  };
}

/**
 * Lexicographic comparison: negative when `a` is better than `b`, 0 when equal, positive when worse. Ranks (1)–(5) fewer
 * or smaller is better, (7) more is better; (6) is UNKNOWN and decides nothing.
 */
export function compareScores(a: DraftScore, b: DraftScore): number {
  const lower = [
    a.rank1_missing_grade_places - b.rank1_missing_grade_places,
    a.rank2_open_places - b.rank2_open_places,
    a.rank3_month_target_deviation_minutes - b.rank3_month_target_deviation_minutes,
    a.rank4_unpopular_spread - b.rank4_unpopular_spread,
    a.rank5_external_order_cells - b.rank5_external_order_cells,
    b.rank7_wishes_met - a.rank7_wishes_met,
  ];
  for (const d of lower) if (Math.abs(d) > EPS) return d;
  return 0;
}

/**
 * HD-3b-0-H report (CGR-299 (1), AUT-264): rank (1) per shift class, so a candidate that moves missing grade places from
 * one class to another is visible. Same reading as `scoreDraft` rank (1). Team numbers; no clinical weighting (D-27).
 */
export function missingGradeByShiftClass(input: DraftInput, rows: ReadonlyArray<DraftRow>): Record<string, number> {
  const types = new Map(input.shiftTypes.map((t) => [t.id, t]));
  const staff = new Map(input.staff.map((s) => [s.id, s]));
  const inPeriod = (d: string) => d >= input.from && d <= input.to;
  const byCell = new Map<string, string[]>();
  for (const r of rows) {
    const k = `${r.date}|${r.station_id}|${r.shift_type_id}`;
    byCell.set(k, [...(byCell.get(k) ?? []), r.staff_id]);
  }
  const out: Record<string, number> = {};
  for (const t of [...types.values()].sort((a, b) => (a.code < b.code ? -1 : 1))) out[t.shift_class ?? "none"] = 0;
  const seen = new Set<string>();
  for (const c of input.cells) {
    const t = types.get(c.shift_type_id);
    if (!t || !inPeriod(c.date) || c.required_total === null) continue;
    const k = `${c.date}|${c.station_id}|${c.shift_type_id}`;
    if (seen.has(k) || !c.required_grade) continue;
    seen.add(k);
    const ext = c.order?.cover_state === "covered" && c.order?.grade === c.required_grade ? 1 : 0;
    const placed = (byCell.get(k) ?? []).filter((id) => staff.get(id)?.grade === c.required_grade).length;
    const grade = Math.max(c.required_grade_count - c.grade_present - ext, 0);
    out[t.shift_class ?? "none"] += Math.max(grade - placed, 0);
  }
  return out;
}

/** Team sums of one «nicht messbar» group. */
export type GroupSums = { persons: number; planned_minutes: number; unpopular_shifts: number };

/**
 * HD-3b-0-H report (AUT-264): two team sums for each «nicht messbar» group: persons without a monthly target in a month
 * of the period (rank (3)) and persons without a Pensum (rank (4)). The sums are their planned minutes in the period
 * (stored and proposed) and their unpopular shifts. Sums over the group only; never a value of one person.
 */
export function notMeasurableSums(input: DraftInput, rows: ReadonlyArray<DraftRow>): { rank3: GroupSums; rank4: GroupSums } {
  const st = planState(input, rows);
  const months = new Set<string>();
  for (let d = input.from; d <= input.to; d = addDays(d, 1)) months.add(`${d.slice(0, 7)}-01`);
  const g3: GroupSums = { persons: 0, planned_minutes: 0, unpopular_shifts: 0 };
  const g4: GroupSums = { persons: 0, planned_minutes: 0, unpopular_shifts: 0 };
  for (const p of st.persons.values()) {
    if (!p.active) continue;
    let minutes = 0;
    let unpop = 0;
    for (const s of p.shifts) {
      if (!st.inPeriod(s.date)) continue;
      minutes += s.minutes;
      if (unpopular(s.date, st.types.get(s.typeId)?.shift_class)) unpop++;
    }
    const add = (g: GroupSums) => {
      g.persons++;
      g.planned_minutes += minutes;
      g.unpopular_shifts += unpop;
    };
    if ([...months].some((m) => !p.targets.has(m))) add(g3);
    if (p.pensum_pct === null || !(p.pensum_pct > 0)) add(g4);
  }
  return { rank3: g3, rank4: g4 };
}
