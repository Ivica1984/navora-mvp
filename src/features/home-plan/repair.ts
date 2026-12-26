// HD-3b-0 scope (3) (brief docs/agents/briefs/HD-3b-0.md; ADR-234 with the addendum of 11:20; PO amendment 17:39):
// candidate 1 of the solver benchmark, a deterministic local search that starts from the greedy draft and repairs it.
// No new dependency, no randomness, no AI model: fixed, checkable rules plus a deterministic search.
//
// Not used by /heim (the screen keeps calling `buildDraft`). HD-3b decides with its own contract whether it ever is.
//
// What it may do (and nothing else):
//   * existing (stored) assignments stay fixed; only proposed rows of the draft are added, moved or exchanged;
//   * every hard rule is read through `planState().blockFor`, the same rule source as `buildDraft`; a step is kept only
//     when every changed row is permitted and the score tuple gets strictly better (ranks (1), then (2));
//   * a cell never takes a row the database would refuse as `cell_full` in any order of the rows (see `canHold`);
//   * cells with an external order and cells without a staffing rule are never touched;
//   * the result is checked once more by the independent `verifyDraft`; with any violation the greedy draft is returned.
// Moves, in this fixed order, first improvement, restart after every kept step:
//   (a) add: a permitted person into an open place;
//   (b) move with refill: a person leaves her place A for an open place B, and another person takes A;
//   (c) move: a person leaves A for B (kept only when the grade count gets better);
//   (d) exchange: a person in A and a person in B swap places (kept only when the grade count gets better).
// Fallback (PO amendment 17:39 (1)): the iteration limit alone decides (deterministic); the wall-clock limit is only a
// safety net. Both return the WHOLE greedy draft, never a part of the candidate.
import { planState, rowOrder, verifyDraft, type DraftInput, type DraftRow, type DraftShiftType, type PlanPerson } from "./draft";
import type { PlanCell } from "./rules";
import { compareScores, scoreDraft, type DraftScore } from "./score";

export type RepairOptions = {
  /** Candidate evaluations before the search gives up and returns the greedy draft (default 5 000 000). */
  maxIterations?: number;
  /** Safety net only: milliseconds of wall clock before the greedy draft is returned (default 4500). */
  timeLimitMs?: number;
  /** The clock of the safety net (tests inject one). */
  now?: () => number;
  /** Test hook only: changes the candidate rows before the final independent check (to prove the fallback). */
  tamper?: (rows: DraftRow[]) => DraftRow[];
};

export type RepairReason = "improved" | "no_improvement" | "iteration_limit" | "time_limit" | "violation" | "greedy_invalid";

export type RepairOutcome = {
  /** The candidate rows when `source` is `candidate`, else exactly the greedy rows. */
  rows: DraftRow[];
  source: "candidate" | "greedy";
  reason: RepairReason;
  /** Candidate evaluations made. */
  iterations: number;
  /** Steps kept. */
  steps: number;
  /** True when the wall-clock safety net decided (reported per case, PO amendment 17:39 (1)). */
  safety_net: boolean;
  greedy_score: DraftScore;
  score: DraftScore;
};

type Cell = {
  key: string;
  cell: PlanCell;
  t: DraftShiftType;
  /** Places still needed in total and of the required grade, against the stored staffing. */
  T: number;
  G: number;
  grade: string | null;
  /** Staff ids of the proposed rows in this cell. */
  rows: string[];
};

class Stop extends Error {
  constructor(readonly reason: "iteration_limit" | "time_limit") {
    super(reason);
  }
}

const cellKey = (date: string, station: string, type: string) => `${date}|${station}|${type}`;

export function repairDraft(input: DraftInput, greedyRows: ReadonlyArray<DraftRow>, opts: RepairOptions = {}): RepairOutcome {
  const maxIterations = opts.maxIterations ?? 5_000_000;
  const timeLimitMs = opts.timeLimitMs ?? 4500;
  const now = opts.now ?? Date.now;
  const started = now();
  const greedy = [...greedyRows].sort(rowOrder);
  const greedyScore = scoreDraft(input, greedy);
  const fallback = (reason: RepairReason, iterations: number, steps: number, safetyNet = false): RepairOutcome => ({
    rows: greedy,
    source: "greedy",
    reason,
    iterations,
    steps,
    safety_net: safetyNet,
    greedy_score: greedyScore,
    score: greedyScore,
  });
  if (verifyDraft(input, greedy).length > 0) return fallback("greedy_invalid", 0, 0);

  const st = planState(input, greedy);
  const persons = [...st.persons.values()].filter((p) => p.active);
  const byId = st.persons;

  // The cells the search may change: in the period, with a staffing rule, without an external order, still in need.
  const cells: Cell[] = [];
  const cellOf = new Map<string, Cell>();
  for (const c of [...input.cells].sort((a, b) => (cellKey(a.date, a.station_id, a.shift_type_id) < cellKey(b.date, b.station_id, b.shift_type_id) ? -1 : 1))) {
    const t = st.types.get(c.shift_type_id);
    const key = cellKey(c.date, c.station_id, c.shift_type_id);
    if (!t || !st.inPeriod(c.date) || c.required_total === null || c.order || cellOf.has(key)) continue;
    const T = Math.max(c.required_total - c.present, 0);
    const G = c.required_grade ? Math.max(c.required_grade_count - c.grade_present, 0) : 0;
    const entry: Cell = { key, cell: c, t, T, G, grade: c.required_grade, rows: [] };
    cellOf.set(key, entry);
    if (T > 0 || G > 0) cells.push(entry);
  }
  for (const r of greedy) {
    const c = cellOf.get(cellKey(r.date, r.station_id, r.shift_type_id));
    if (!c) return fallback("greedy_invalid", 0, 0);
    c.rows.push(r.staff_id);
  }

  const isGrade = (p: PlanPerson, c: Cell) => c.grade !== null && p.grade === c.grade;
  const counts = (c: Cell) => {
    let g = 0;
    for (const id of c.rows) if (c.grade !== null && byId.get(id)!.grade === c.grade) g++;
    return { g, n: c.rows.length - g };
  };
  /**
   * The database (`institution_apply_draft`, rows in id order, each through `cell_full`) accepts every row of a cell in
   * ANY order when the non-grade rows fit beside the grade rows and the grade rows stay within the missing grade or
   * the total. Checked for every cell a step adds to.
   */
  const canHold = (c: Cell) => {
    const { g, n } = counts(c);
    return n <= Math.max(c.T - g, 0) && g <= Math.max(c.G, c.T - n);
  };
  const missing = (c: Cell) => {
    const { g } = counts(c);
    return { m1: Math.max(c.G - g, 0), m2: Math.max(c.T - c.rows.length, 0) };
  };

  let iterations = 0;
  const tick = () => {
    iterations++;
    if (iterations > maxIterations) throw new Stop("iteration_limit");
    if ((iterations & 1023) === 0 && now() - started > timeLimitMs) throw new Stop("time_limit");
  };

  const place = (p: PlanPerson, c: Cell) => {
    st.addShift(p, c.cell.date, c.t, true);
    c.rows.push(p.id);
  };
  const unplace = (p: PlanPerson, c: Cell) => {
    st.removeShift(p, c.cell.date, c.t.id);
    c.rows.splice(c.rows.indexOf(p.id), 1);
  };
  /** True (and placed) when p may take a place in c: permitted by every hard rule and held by the cell. */
  const tryPlace = (p: PlanPerson, c: Cell): boolean => {
    tick();
    if (c.rows.includes(p.id)) return false;
    if (st.blockFor(p, c.cell.date, c.t) !== null) return false;
    c.rows.push(p.id);
    const ok = canHold(c);
    c.rows.pop();
    if (!ok) return false;
    place(p, c);
    return true;
  };
  const isOpen = (c: Cell) => {
    const m = missing(c);
    return m.m1 > 0 || m.m2 > 0;
  };
  /** Rank (1) and (2) of the touched cells. */
  const local = (touched: Cell[]) => {
    let a = 0;
    let b = 0;
    for (const c of new Set(touched)) {
      const m = missing(c);
      a += m.m1;
      b += m.m2;
    }
    return { a, b };
  };
  const better = (before: { a: number; b: number }, after: { a: number; b: number }) =>
    after.a < before.a || (after.a === before.a && after.b < before.b);
  const gradeBetter = (before: { a: number; b: number }, after: { a: number; b: number }) => after.a < before.a && after.b <= before.b;

  const rowsNow = (): Array<{ p: PlanPerson; c: Cell }> => {
    const out: Array<{ p: PlanPerson; c: Cell }> = [];
    for (const c of cells) for (const id of [...c.rows].sort()) out.push({ p: byId.get(id)!, c });
    return out;
  };

  // (a) add
  const stepAdd = (): boolean => {
    for (const c of cells) {
      if (!isOpen(c)) continue;
      for (const p of persons) {
        const before = local([c]);
        if (!tryPlace(p, c)) continue;
        if (better(before, local([c]))) return true;
        unplace(p, c);
      }
    }
    return false;
  };
  // (b) move with refill, (c) move
  const stepMove = (refill: boolean): boolean => {
    for (const { p, c: A } of rowsNow()) {
      const open = cells.filter((B) => B !== A && isOpen(B));
      if (open.length === 0) continue;
      const before0 = local([A]);
      unplace(p, A);
      // Who could take A once p leaves it: another person's state does not depend on where p goes, so this is read once.
      const refillers: PlanPerson[] = [];
      if (refill) {
        for (const q of persons) {
          if (q === p || !tryPlace(q, A)) continue;
          refillers.push(q);
          unplace(q, A);
        }
        if (refillers.length === 0) {
          place(p, A);
          continue;
        }
      }
      for (const B of open) {
        // p is in no cell now, so B's numbers here are its numbers before the step.
        const mB = missing(B);
        if (mB.m2 === 0 && !(mB.m1 > 0 && isGrade(p, B))) continue;
        const before = { a: before0.a + mB.m1, b: before0.b + mB.m2 };
        if (!tryPlace(p, B)) continue;
        if (!refill) {
          if (gradeBetter(before, local([A, B]))) return true;
        } else {
          for (const q of refillers) {
            if (!tryPlace(q, A)) continue;
            if (better(before, local([A, B]))) return true;
            unplace(q, A);
          }
        }
        unplace(p, B);
      }
      place(p, A);
    }
    return false;
  };
  // (d) exchange
  const stepSwap = (): boolean => {
    const list = rowsNow();
    for (let i = 0; i < list.length; i++) {
      const { p, c: A } = list[i];
      // Only where it can help the grade count: A misses its grade and p is not of it.
      if (A.grade === null || isGrade(p, A) || missing(A).m1 === 0) continue;
      for (let j = 0; j < list.length; j++) {
        const { p: q, c: B } = list[j];
        if (i === j || A === B || q === p || !isGrade(q, A)) continue;
        const before = local([A, B]);
        unplace(p, A);
        unplace(q, B);
        if (tryPlace(q, A)) {
          if (tryPlace(p, B)) {
            if (gradeBetter(before, local([A, B]))) return true;
            unplace(p, B);
          }
          unplace(q, A);
        }
        place(p, A);
        place(q, B);
      }
    }
    return false;
  };

  let steps = 0;
  try {
    for (;;) {
      if (stepAdd() || stepMove(true) || stepMove(false) || stepSwap()) {
        steps++;
        continue;
      }
      break;
    }
  } catch (e) {
    if (e instanceof Stop) return fallback(e.reason, iterations, steps, e.reason === "time_limit");
    throw e;
  }

  let rows: DraftRow[] = [];
  for (const c of cells) {
    for (const id of c.rows) rows.push({ date: c.cell.date, station_id: c.cell.station_id, shift_type_id: c.t.id, staff_id: id });
  }
  if (opts.tamper) rows = opts.tamper(rows);
  rows.sort(rowOrder);
  if (verifyDraft(input, rows).length > 0) return fallback("violation", iterations, steps);
  const score = scoreDraft(input, rows);
  if (compareScores(score, greedyScore) >= 0) return fallback("no_improvement", iterations, steps);
  return { rows, source: "candidate", reason: "improved", iterations, steps, safety_net: false, greedy_score: greedyScore, score };
}
