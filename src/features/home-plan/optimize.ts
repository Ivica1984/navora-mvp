// HD-3b-0-H scope (1)–(2) (brief docs/agents/briefs/HD-3b-0-H.md, founder FE-141, PO amendment 21:49): candidate 3 of
// the solver benchmark, a mathematical optimizer. Method (chosen by `eng`, confirmed on #1962): a deterministic large-
// neighbourhood search with exact sub-solves (branch and bound). No new dependency, no randomness, no AI model: fixed,
// checkable rules plus mathematical optimization.
//
// HD-3b: `/heim` uses it only through `proposeDraft` (propose.ts), with the class limit `classCap` of the greedy draft.
//
// How it works:
//   * it starts from the better of the repair pass and the greedy draft (`repairDraft`), so it is never worse;
//   * a window is a run of consecutive work dates (every station). The window's proposed rows are freed and the window is
//     re-filled by branch and bound: phase 1 is exact on ranks (1) and (2) (missing grade places, open places); phase 2
//     looks, within the same budget, for a fill with the same (1)/(2) and a better full `scoreDraft` tuple (ranks (3)–(7));
//   * a window result is kept only when the full tuple gets strictly better (`compareScores`); else the old rows return;
//   * when the period is small (probe cases) the single window is the whole period, so (1)/(2) are solved exactly;
//   * every hard rule is read through `planState().blockFor` (the one rule source, as in `buildDraft` and `repairDraft`);
//     a cell never takes a row the database would refuse as `cell_full` in any row order (`canHold`, as in repair);
//   * existing (stored) assignments stay fixed; cells with an external order or without a staffing rule are never touched;
//   * the result is checked once more by the independent `verifyDraft`.
// Determinism (AUT-261): one thread; a fixed order of windows, cells and persons; the first-found fill wins among equal
// ones; a deterministic work limit (search nodes) per window and in total. The wall clock is only a safety net.
// Fallback (scope (2)): total work limit, safety net, an error, a violation or invalid input -> the WHOLE repair draft
// (which is the greedy draft when the repair pass did not improve it), never an empty or a half plan.
import { planState, rowOrder, verifyDraft, type DraftInput, type DraftRow, type DraftShiftType, type PlanPerson } from "./draft";
import { repairDraft, type RepairOptions } from "./repair";
import type { PlanCell } from "./rules";
import { compareScores, missingGradeByShiftClass, scoreDraft, type DraftScore } from "./score";

export type OptimizeOptions = {
  /** Total work units (search nodes; a full score counts `SCORE_WORK`) before the repair draft is returned (default 3 000 000; HD-3b proposal: `PROPOSE_OPTIONS`). */
  maxWork?: number;
  /** Work units one window may use; when spent the window keeps its best fill so far (default 8 000; HD-3b proposal: 1 000). */
  windowWork?: number;
  /** Window lengths in days, tried in this order, one pass each (default [1, 2, 3]). */
  windowDays?: ReadonlyArray<number>;
  /** The whole period is one window when it has at most this many open places (default 24). */
  exactPlaces?: number;
  /** Work units of the whole-period window (default 4 000 000). */
  exactWork?: number;
  /** Safety net only: milliseconds of wall clock before the repair draft is returned (default 4500). */
  timeLimitMs?: number;
  /** The clock of the safety net (tests inject one). */
  now?: () => number;
  /** Options of the repair pass the optimizer starts from. */
  repair?: RepairOptions;
  /**
   * HD-3b scope (5) (CGR-299 (2), AUT-269): an upper limit of places without the required grade per shift class (as
   * `missingGradeByShiftClass` counts them). When given, the optimizer starts from the repair draft only if the repair
   * draft keeps every class within the limit (else from the greedy rows), and it keeps a window fill only if every class
   * stays within the limit. A fixed, checkable non-worsening rule, not a clinical weight (D-27). `proposeDraft` passes
   * the counts of the greedy draft. Absent: the HD-3b-0-H behaviour, unchanged.
   */
  classCap?: Readonly<Record<string, number>>;
  /** Test hook only: changes the optimizer rows before the final independent check (to prove the fallback). */
  tamper?: (rows: DraftRow[]) => DraftRow[];
  /** Test hook only: throws inside the search (to prove the fallback on an error). */
  fault?: () => void;
};

export type OptimizeReason =
  | "improved"
  | "no_improvement"
  | "work_limit"
  | "time_limit"
  | "violation"
  | "error"
  | "base_invalid";

export type OptimizeOutcome = {
  /** The optimizer rows when `source` is `optimizer`, else exactly the repair rows (or greedy rows). */
  rows: DraftRow[];
  source: "optimizer" | "repair" | "greedy";
  reason: OptimizeReason;
  /** Work units used. */
  work: number;
  /** Windows searched and windows kept (strictly better). */
  windows: number;
  kept: number;
  /** True when the whole period was one window and phase 1 finished within its budget: ranks (1)/(2) are optimal. */
  exact: boolean;
  /** True when the wall-clock safety net decided. */
  safety_net: boolean;
  /** True when the safety net of the repair pass the optimizer starts from decided (HD-3b scope (8), AUT-271). */
  repair_safety_net: boolean;
  /**
   * With `classCap` only: true when the limit held back a plan that is better on the score tuple: the repair draft (the
   * optimizer then starts from greedy) or at least one window fill. Always false without `classCap`.
   */
  class_held: boolean;
  greedy_score: DraftScore;
  repair_score: DraftScore;
  score: DraftScore;
};

/** Work units of one full `scoreDraft` call. */
export const SCORE_WORK = 2000;
/** Fills equal on ranks (1)–(3) compared by a full score, per window. */
const MAX_TIES = 4;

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
  constructor(readonly reason: "work_limit" | "time_limit") {
    super(reason);
  }
}
class WindowSpent extends Error {}

const cellKey = (date: string, station: string, type: string) => `${date}|${station}|${type}`;

export function optimizeDraft(input: DraftInput, greedyRows: ReadonlyArray<DraftRow>, opts: OptimizeOptions = {}): OptimizeOutcome {
  const maxWork = opts.maxWork ?? 3_000_000;
  const windowWork = opts.windowWork ?? 8_000;
  const windowDays = opts.windowDays ?? [1, 2, 3];
  const exactPlaces = opts.exactPlaces ?? 24;
  const exactWork = opts.exactWork ?? 4_000_000;
  const timeLimitMs = opts.timeLimitMs ?? 4500;
  const now = opts.now ?? Date.now;
  const started = now();

  const greedy = [...greedyRows].sort(rowOrder);
  const rep = repairDraft(input, greedy, { now, ...opts.repair });
  const cap = opts.classCap;
  const withinCap = (rows: ReadonlyArray<DraftRow>) => {
    if (!cap) return true;
    const m = missingGradeByShiftClass(input, rows);
    return Object.keys(m).every((k) => m[k] <= (cap[k] ?? 0));
  };
  let classHeld = false;
  let baseSource: "repair" | "greedy" = rep.source === "candidate" ? "repair" : "greedy";
  let base = [...rep.rows].sort(rowOrder);
  let baseScore = rep.score;
  if (cap && baseSource === "repair" && !withinCap(base)) {
    // The repair draft is better on the tuple but worse in one shift class: start from greedy instead.
    classHeld = true;
    baseSource = "greedy";
    base = greedy;
    baseScore = rep.greedy_score;
  }
  let work = 0;
  let windows = 0;
  let kept = 0;
  let exact = false;
  const fallback = (reason: OptimizeReason, safetyNet = false): OptimizeOutcome => ({
    rows: base,
    source: baseSource,
    reason,
    work,
    windows,
    kept,
    exact: false,
    safety_net: safetyNet,
    repair_safety_net: rep.safety_net,
    class_held: classHeld,
    greedy_score: rep.greedy_score,
    repair_score: rep.score,
    score: baseScore,
  });
  if (rep.reason === "greedy_invalid" || verifyDraft(input, base).length > 0 || !withinCap(base)) return fallback("base_invalid");

  try {
    const st = planState(input, base);
    const persons = [...st.persons.values()].filter((p) => p.active);
    const byId = st.persons;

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
    for (const r of base) {
      const c = cellOf.get(cellKey(r.date, r.station_id, r.shift_type_id));
      if (!c) return fallback("base_invalid");
      c.rows.push(r.staff_id);
    }

    const isGrade = (p: PlanPerson, c: Cell) => c.grade !== null && p.grade === c.grade;
    const gradeCount = (c: Cell) => {
      let g = 0;
      for (const id of c.rows) if (c.grade !== null && byId.get(id)!.grade === c.grade) g++;
      return g;
    };
    /** Same bound as `repairDraft`: the database accepts the cell's rows in ANY order (`cell_full`). */
    const canHold = (c: Cell) => {
      const g = gradeCount(c);
      const n = c.rows.length - g;
      return n <= Math.max(c.T - g, 0) && g <= Math.max(c.G, c.T - n);
    };
    const missing = (c: Cell) => ({ m1: Math.max(c.G - gradeCount(c), 0), m2: Math.max(c.T - c.rows.length, 0) });
    const classOf = (c: Cell) => c.t.shift_class ?? "none";
    /** Missing grade places per shift class of the whole draft, kept current as windows are kept (only with `cap`). */
    const classNow: Record<string, number> = cap ? missingGradeByShiftClass(input, base) : {};
    const classSum = (wc: Cell[]) => {
      const out: Record<string, number> = {};
      for (const c of wc) out[classOf(c)] = (out[classOf(c)] ?? 0) + missing(c).m1;
      return out;
    };

    let windowLeft = Infinity;
    const tick = (units = 1) => {
      work += units;
      windowLeft -= units;
      if (work > maxWork) throw new Stop("work_limit");
      if ((work & 1023) < units && now() - started > timeLimitMs) throw new Stop("time_limit");
      if (windowLeft < 0) throw new WindowSpent();
    };
    const place = (p: PlanPerson, c: Cell) => {
      st.addShift(p, c.cell.date, c.t, true);
      c.rows.push(p.id);
    };
    const unplace = (p: PlanPerson, c: Cell) => {
      st.removeShift(p, c.cell.date, c.t.id);
      c.rows.splice(c.rows.indexOf(p.id), 1);
    };
    const permitted = (p: PlanPerson, c: Cell) => !c.rows.includes(p.id) && st.blockFor(p, c.cell.date, c.t) === null;
    const tryPlace = (p: PlanPerson, c: Cell): boolean => {
      tick();
      if (!permitted(p, c)) return false;
      c.rows.push(p.id);
      const ok = canHold(c);
      c.rows.pop();
      if (!ok) return false;
      place(p, c);
      return true;
    };
    const allRows = (): DraftRow[] => {
      const out: DraftRow[] = [];
      for (const c of cells) for (const id of c.rows) out.push({ date: c.cell.date, station_id: c.cell.station_id, shift_type_id: c.t.id, staff_id: id });
      return out.sort(rowOrder);
    };
    const fullScore = () => {
      tick(SCORE_WORK);
      return scoreDraft(input, allRows());
    };
    // Lexicographic on (m1, m2): negative when a is better.
    const cmp12 = (a: [number, number], b: [number, number]) => a[0] - b[0] || a[1] - b[1];

    let current = scoreDraft(input, base);

    /**
     * Re-fills the cells `wc` (proposed rows freed first). Returns true when a strictly better full tuple was found and
     * placed; otherwise the old rows are placed back exactly.
     */
    const solveWindow = (wc: Cell[], budget: number, wantExact: boolean): boolean => {
      windows++;
      const saved = wc.map((c) => [...c.rows]);
      let t0: [number, number] = [0, 0];
      for (const c of wc) {
        const m = missing(c);
        t0 = [t0[0] + m.m1, t0[1] + m.m2];
      }
      // With `cap`: how many missing grade places each class may have inside this window (the rows outside are fixed).
      const before = cap ? classSum(wc) : {};
      const allowance: Record<string, number> = {};
      if (cap) for (const k of Object.keys(classNow)) allowance[k] = (cap[k] ?? 0) - (classNow[k] - (before[k] ?? 0));
      const fitsCap = () => {
        if (!cap) return true;
        const after = classSum(wc);
        return Object.keys(after).every((k) => after[k] <= (allowance[k] ?? 0));
      };
      for (const c of wc) for (const id of [...c.rows]) unplace(byId.get(id)!, c);
      // Root lower bound per cell. Placing a row only adds a shift to a person, which never lifts a block, so the set of
      // permitted persons of a cell only shrinks deeper in the search; the bound stays valid at every node.
      const avail: PlanPerson[][] = [];
      const lb: Array<[number, number]> = [];
      for (const c of wc) {
        const a: PlanPerson[] = [];
        for (const p of persons) if (permitted(p, c)) a.push(p);
        avail.push(a);
        const g = a.filter((p) => isGrade(p, c)).length;
        lb.push([Math.max(c.G - g, 0), Math.max(c.T - a.length, 0)]);
      }
      const suffix: Array<[number, number]> = new Array(wc.length + 1);
      suffix[wc.length] = [0, 0];
      for (let i = wc.length - 1; i >= 0; i--) suffix[i] = [suffix[i + 1][0] + lb[i][0], suffix[i + 1][1] + lb[i][1]];
      const putBack = (rowsOf: string[][]) => {
        for (const c of wc) for (const id of [...c.rows]) unplace(byId.get(id)!, c);
        wc.forEach((c, i) => {
          for (const id of rowsOf[i]) place(byId.get(id)!, c);
        });
      };
      // Nothing to gain: no rows freed and the empty window already meets its lower bound.
      if (cmp12(suffix[0], t0) >= 0 && saved.every((s) => s.length === 0)) {
        putBack(saved);
        if (wantExact) exact = true;
        return false;
      }

      // Rank (3) restricted to the persons the window can change and the months it touches. Rows outside the window are
      // fixed, so this orders two fills of the window exactly as rank (3) of the whole draft does.
      const wPersons = [...new Set(avail.flat())].sort((a, b) => (a.id < b.id ? -1 : 1));
      const wMonths = [...new Set(wc.map((c) => `${c.cell.date.slice(0, 7)}-01`))];
      const r3 = () => {
        let s = 0;
        for (const p of wPersons) {
          for (const m of wMonths) {
            const tg = p.targets.get(m);
            if (tg) s += Math.abs(tg.stored + tg.proposed - tg.target);
          }
        }
        return s;
      };
      putBack(saved);
      const savedR3 = r3();
      for (const c of wc) for (const id of [...c.rows]) unplace(byId.get(id)!, c);

      let best: [number, number] = t0;
      let bestRows: string[][] = saved;
      let bestR3 = savedR3;
      /** Full score of `bestRows`; null when not computed yet. */
      let bestScore: DraftScore | null = current;
      let ties = 0;
      let phase: 1 | 2 = 1;
      const snapshot = () => wc.map((c) => [...c.rows]);

      // Candidate order of a cell, read once when the search enters it: required grade first while the grade is
      // missing, then the most target minutes still open, then id. Deterministic.
      type Cand = { list: PlanPerson[]; gradeLeft: number[] };
      const order = (i: number): Cand => {
        const c = wc[i];
        const needGrade = missing(c).m1 > 0;
        const open = (p: PlanPerson) => {
          const tg = p.targets.get(`${c.cell.date.slice(0, 7)}-01`);
          return tg ? tg.target - tg.stored - tg.proposed : 0;
        };
        const list = avail[i]
          .map((p) => ({ p, g: needGrade && isGrade(p, c) ? 0 : 1, o: open(p) }))
          .sort((a, b) => a.g - b.g || b.o - a.o || (a.p.id < b.p.id ? -1 : 1))
          .map((x) => x.p);
        const gradeLeft = new Array<number>(list.length + 1).fill(0);
        for (let j = list.length - 1; j >= 0; j--) gradeLeft[j] = gradeLeft[j + 1] + (isGrade(list[j], c) ? 1 : 0);
        return { list, gradeLeft };
      };

      // acc: (m1, m2) of the cells already closed.
      const dfs = (i: number, acc: [number, number], cand: Cand | null, k: number) => {
        const c = wc[i];
        if (!c) {
          tick();
          const d = cmp12(acc, best);
          if (d <= 0 && !fitsCap()) {
            // A fill at least as good on (1)/(2) that would raise one shift class above the limit (CGR-299 (2)).
            if (d < 0) classHeld = true;
            return;
          }
          if (d < 0) {
            best = acc;
            bestRows = snapshot();
            bestR3 = r3();
            bestScore = null;
          } else if (d === 0 && phase === 2) {
            const r = r3();
            if (r < bestR3) {
              bestRows = snapshot();
              bestR3 = r;
              bestScore = null;
            } else if (r === bestR3 && ties < MAX_TIES) {
              // Ranks (4) and (7) decide only between fills equal on (1)–(3): a full score, a few times per window.
              ties++;
              const s = fullScore();
              if (bestScore === null) {
                const here = snapshot();
                putBack(bestRows);
                bestScore = fullScore();
                putBack(here);
              }
              if (compareScores(s, bestScore) < 0) {
                bestRows = snapshot();
                bestScore = s;
              }
            }
          }
          return;
        }
        const cd = cand ?? order(i);
        const m = missing(c);
        // Bound: this cell at best fills its places from the candidates still left in its list.
        const here: [number, number] = [
          Math.max(m.m1 - cd.gradeLeft[k], lb[i][0]),
          Math.max(m.m2 - (cd.list.length - k), lb[i][1]),
        ];
        const opt: [number, number] = [acc[0] + here[0] + suffix[i + 1][0], acc[1] + here[1] + suffix[i + 1][1]];
        const d = cmp12(opt, best);
        if (phase === 1 ? d >= 0 : d > 0) return;
        if (m.m2 > 0 || m.m1 > 0) {
          for (let j = k; j < cd.list.length; j++) {
            const p = cd.list[j];
            if (!tryPlace(p, c)) continue;
            dfs(i, acc, cd, j + 1);
            unplace(p, c);
          }
        }
        // Close the cell with what it holds.
        const mc = missing(c);
        dfs(i + 1, [acc[0] + mc.m1, acc[1] + mc.m2], null, 0);
      };

      let finished1 = false;
      windowLeft = budget;
      try {
        dfs(0, [0, 0], null, 0);
        finished1 = true;
        // Phase 2: the same (1)/(2) as the best, better ranks (3)–(7), within what is left of the budget.
        phase = 2;
        dfs(0, [0, 0], null, 0);
      } catch (e) {
        if (!(e instanceof WindowSpent)) throw e;
      } finally {
        windowLeft = Infinity;
      }
      if (wantExact && finished1) exact = true;

      if (bestRows === saved) {
        putBack(saved);
        return false;
      }
      putBack(bestRows);
      const s = scoreDraft(input, allRows());
      work += SCORE_WORK;
      if (compareScores(s, current) >= 0) {
        putBack(saved);
        return false;
      }
      if (cap) {
        const after = classSum(wc);
        for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) classNow[k] = (classNow[k] ?? 0) - (before[k] ?? 0) + (after[k] ?? 0);
      }
      current = s;
      kept++;
      return true;
    };

    opts.fault?.();

    const dates = [...new Set(cells.map((c) => c.cell.date))].sort();
    const openPlaces = cells.reduce((s, c) => s + c.T, 0);
    if (openPlaces <= exactPlaces) {
      solveWindow(cells, exactWork, true);
    } else {
      for (const w of windowDays) {
        for (let s = 0; s + w <= dates.length; s++) {
          const set = new Set(dates.slice(s, s + w));
          const wc = cells.filter((c) => set.has(c.cell.date));
          if (wc.length > 0) solveWindow(wc, windowWork, false);
        }
      }
    }

    let rows = allRows();
    if (opts.tamper) rows = opts.tamper(rows).sort(rowOrder);
    if (verifyDraft(input, rows).length > 0 || !withinCap(rows)) return fallback("violation");
    const score = scoreDraft(input, rows);
    if (compareScores(score, baseScore) >= 0) {
      const out = fallback("no_improvement");
      out.exact = exact;
      return out;
    }
    return {
      rows,
      source: "optimizer",
      reason: "improved",
      work,
      windows,
      kept,
      exact,
      safety_net: false,
      repair_safety_net: rep.safety_net,
      class_held: classHeld,
      greedy_score: rep.greedy_score,
      repair_score: rep.score,
      score,
    };
  } catch (e) {
    if (e instanceof Stop) return fallback(e.reason, e.reason === "time_limit");
    return fallback("error");
  }
}
