// HD-3b-0 (brief docs/agents/briefs/HD-3b-0.md, scope 3; ADR-234 addendum; PO amendment 2026-11-29 17:39 (1)): candidate 1,
// a deterministic repair pass over the greedy draft. No new dependency, no Next, Supabase or randomness. It is NOT used by
// `/heim`: `/heim` keeps calling `buildDraft` (HD-3b would be the switch, with its own contract).
//
// Label: fixed, checkable rules plus a deterministic search; no test substitute; no AI model.
//
// Method. Start from `buildDraft`. Steps in a fixed order, first improvement, then start again from the first kind:
//   A  ADD:        put a permitted person on an open place.
//   B  MOVE-FILL:  move a person from her proposed row in cell A to an open place in cell B she is blocked for only by
//                  that row, then refill A with a permitted person if one exists.
//   C  REPLACE:    give a proposed row to another permitted person of the same cell.
//   D  SWAP:       exchange the persons of two proposed rows on the same date.
// A step stays only when every changed row is permitted by the same hard rules (`planState.blockFor`, one rule source)
// and the score tuple (`score.ts`, the same parts as `scoreDraft`) is STRICTLY better. Stored assignments, cells with an
// external order and cells outside the period are never touched, so ranks (5) and (6) stay constant by construction.
//
// Ending and fallback (amendment (1)). Only the iteration limit decides the result (deterministic): when it is reached,
// the pass stops and returns its current plan, which is complete and valid after every kept step. The wall-clock limit is
// a safety net only: when it trips, the result is the WHOLE greedy draft, never a partly repaired one. The result is also
// the whole greedy draft when the independent check `verifyDraft` finds any violation, or when the full `scoreDraft` of
// the result is not the tracked one or worse than the greedy's (fail closed).
import { buildDraft, planState, verifyDraft, type DraftInput, type DraftRow, type PlanPerson, type Violation } from "./draft";
import {
  assembleScore,
  cellGap,
  cellKey,
  cellNeeds,
  compareScore,
  externalOrderCells,
  periodMonths,
  personPart,
  scoreDraft,
  type CellNeed,
  type DraftScore,
  type PersonPart,
} from "./score";

export const REPAIR_DEFAULTS = { maxIterations: 200_000, maxMillis: 20_000 } as const;

export type RepairOptions = {
  /** Trial steps (each one a permitted change that was scored); deterministic. */
  maxIterations?: number;
  /** Safety net only (amendment (1)): over this wall time the result is the whole greedy draft. */
  maxMillis?: number;
  /** Injected clock for the safety-net test; default `performance.now`. */
  now?: () => number;
  /** Injected independent check for the fallback test; default `verifyDraft`. */
  verify?: (input: DraftInput, rows: ReadonlyArray<DraftRow>) => Violation[];
};

export type RepairOutcome = "repaired" | "unchanged" | "fallback_safety_net" | "fallback_violation" | "fallback_score";
export type RepairResult =
  | { result: "pensum_reference_missing" }
  | {
      result: "ok";
      rows: DraftRow[];
      score: DraftScore;
      greedyScore: DraftScore;
      outcome: RepairOutcome;
      /** True when the pass ended by its iteration limit, false when no step improved any more. */
      iterationLimitReached: boolean;
      iterations: number;
      keptSteps: Record<"add" | "moveFill" | "replace" | "swap", number>;
    };

const cmpStr = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const sortRows = (rows: DraftRow[]): DraftRow[] =>
  rows.sort(
    (a, b) =>
      cmpStr(a.date, b.date) || cmpStr(a.station_id, b.station_id) || cmpStr(a.shift_type_id, b.shift_type_id) || cmpStr(a.staff_id, b.staff_id),
  );

class Stop extends Error {}
class SafetyNet extends Error {}

export function repairDraft(input: DraftInput, options: RepairOptions = {}): RepairResult {
  const maxIterations = options.maxIterations ?? REPAIR_DEFAULTS.maxIterations;
  const maxMillis = options.maxMillis ?? REPAIR_DEFAULTS.maxMillis;
  const now = options.now ?? (() => performance.now());
  const verify = options.verify ?? verifyDraft;
  const started = now();

  const greedy = buildDraft(input);
  if (greedy.result !== "ok") return greedy;
  const greedyRows = greedy.rows.map((r) => ({ ...r }));
  const greedyScore = scoreDraft(input, greedyRows);
  const keptSteps = { add: 0, moveFill: 0, replace: 0, swap: 0 };
  const fallback = (outcome: RepairOutcome, iterations: number, limit: boolean): RepairResult => ({
    result: "ok",
    rows: greedyRows,
    score: greedyScore,
    greedyScore,
    outcome,
    iterationLimitReached: limit,
    iterations,
    keptSteps: { add: 0, moveFill: 0, replace: 0, swap: 0 },
  });

  // --- State: the plan state of the hard rules, the cells, and the tracked score parts ---------------------------------
  const st = planState(input, greedyRows);
  const persons = [...st.persons.values()].filter((p) => p.active);
  const needs = cellNeeds(input, st.types)
    .filter((n) => !n.ordered)
    .sort((a, b) => cmpStr(a.key, b.key));
  const needOf = new Map<string, CellNeed>(needs.map((n) => [n.key, n]));
  const placed = new Map<string, string[]>(needs.map((n) => [n.key, []]));
  const rowsOf = new Map<string, string[]>(persons.map((p) => [p.id, []]));
  for (const r of greedyRows) {
    placed.get(cellKey(r))!.push(r.staff_id);
    rowsOf.get(r.staff_id)!.push(cellKey(r));
  }
  const gradeOf = new Map(input.staff.map((s) => [s.id, s.grade]));
  const months = periodMonths(input);
  const rank5 = externalOrderCells(input, st.types);
  const cellPart = new Map<string, { r1: number; r2: number }>();
  const gapOfCell = (k: string) => cellGap(needOf.get(k)!, placed.get(k)!.map((id) => gradeOf.get(id) ?? ""));
  let r1 = 0;
  let r2 = 0;
  for (const n of needs) {
    const g = gapOfCell(n.key);
    cellPart.set(n.key, g);
    r1 += g.r1;
    r2 += g.r2;
  }
  // Ordered cells are never touched; their (constant) gap is part of ranks (1) and (2).
  for (const n of cellNeeds(input, st.types)) {
    if (!n.ordered) continue;
    const g = cellGap(n, []);
    r1 += g.r1;
    r2 += g.r2;
  }
  const parts = new Map<string, PersonPart>(persons.map((p) => [p.id, personPart(st, p, months)]));
  const score = (): DraftScore => assembleScore(r1, r2, rank5, parts.values());
  let current = score();

  // --- Primitive changes (each one keeps every tracked part exact) ------------------------------------------------------
  const touch = (keys: Iterable<string>, ids: Iterable<string>) => {
    for (const k of new Set(keys)) {
      const before = cellPart.get(k)!;
      const after = gapOfCell(k);
      r1 += after.r1 - before.r1;
      r2 += after.r2 - before.r2;
      cellPart.set(k, after);
    }
    for (const id of new Set(ids)) parts.set(id, personPart(st, st.persons.get(id)!, months));
  };
  const put = (p: PlanPerson, k: string) => {
    const n = needOf.get(k)!;
    st.add(p, n.cell.date, n.t, true);
    placed.get(k)!.push(p.id);
    rowsOf.get(p.id)!.push(k);
  };
  const take = (p: PlanPerson, k: string) => {
    const n = needOf.get(k)!;
    if (!st.remove(p, n.cell.date, n.t.id)) throw new Error("repair: row to remove not in the plan state");
    const list = placed.get(k)!;
    list.splice(list.indexOf(p.id), 1);
    const mine = rowsOf.get(p.id)!;
    mine.splice(mine.indexOf(k), 1);
  };
  const allowed = (p: PlanPerson, k: string): boolean => {
    const n = needOf.get(k)!;
    return !placed.get(k)!.includes(p.id) && st.blockFor(p, n.cell.date, n.t) === null;
  };
  const open = (k: string) => {
    const g = cellPart.get(k)!;
    return g.r1 > 0 || g.r2 > 0;
  };
  /** Who may fill an open place of cell k: the missing grade first when the grade is open, then everybody else. */
  const candidatesFor = (k: string): PlanPerson[] => {
    const n = needOf.get(k)!;
    const g = cellPart.get(k)!;
    const grade = g.r1 > 0 ? persons.filter((p) => p.grade === n.requiredGrade) : [];
    const rest = g.r2 > 0 ? persons.filter((p) => !(g.r1 > 0 && p.grade === n.requiredGrade)) : [];
    return [...grade, ...rest];
  };

  let iterations = 0;
  let limitReached = false;
  /** Called BEFORE the first change of every trial, so a stop never leaves a half-applied step behind. */
  const tick = () => {
    if (iterations >= maxIterations) {
      limitReached = true;
      throw new Stop();
    }
    iterations++;
    if ((iterations & 255) === 0 && now() - started > maxMillis) throw new SafetyNet();
  };
  /** Keep the change when the tuple is strictly better; else undo it. */
  const keep = (undo: () => void): boolean => {
    const next = score();
    if (compareScore(next, current) < 0) {
      current = next;
      return true;
    }
    undo();
    return false;
  };

  const stepAdd = (): boolean => {
    for (const n of needs) {
      if (!open(n.key)) continue;
      for (const p of candidatesFor(n.key)) {
        if (!allowed(p, n.key)) continue;
        tick();
        put(p, n.key);
        touch([n.key], [p.id]);
        if (keep(() => (take(p, n.key), touch([n.key], [p.id])))) return true;
      }
    }
    return false;
  };

  const stepMoveFill = (): boolean => {
    for (const n of needs) {
      if (!open(n.key)) continue;
      for (const q of candidatesFor(n.key)) {
        if (placed.get(n.key)!.includes(q.id) || st.blockFor(q, n.cell.date, n.t) === null) continue;
        for (const from of [...rowsOf.get(q.id)!].sort()) {
          if (from === n.key) continue;
          tick();
          take(q, from);
          if (!allowed(q, n.key)) {
            put(q, from);
            continue;
          }
          put(q, n.key);
          // Refill the place q left, with the missing grade first (same order as an open place).
          touch([from, n.key], [q.id]);
          let filler: PlanPerson | null = null;
          if (open(from)) {
            for (const s of candidatesFor(from)) {
              if (s.id !== q.id && allowed(s, from)) {
                filler = s;
                break;
              }
            }
          }
          if (filler) {
            put(filler, from);
            touch([from], [filler.id]);
          }
          const f = filler;
          const undo = () => {
            if (f) take(f, from);
            take(q, n.key);
            put(q, from);
            touch([from, n.key], f ? [q.id, f.id] : [q.id]);
          };
          if (keep(undo)) return true;
        }
      }
    }
    return false;
  };

  const stepReplace = (): boolean => {
    for (const n of needs) {
      for (const pid of [...placed.get(n.key)!].sort()) {
        const p = st.persons.get(pid)!;
        for (const s of persons) {
          // s's own rules do not depend on p's row; only the cell must not hold s already.
          if (s.id === p.id || !allowed(s, n.key)) continue;
          tick();
          take(p, n.key);
          put(s, n.key);
          touch([n.key], [p.id, s.id]);
          const undo = () => {
            take(s, n.key);
            put(p, n.key);
            touch([n.key], [p.id, s.id]);
          };
          if (keep(undo)) return true;
        }
      }
    }
    return false;
  };

  const byDate = new Map<string, CellNeed[]>();
  for (const n of needs) byDate.set(n.cell.date, [...(byDate.get(n.cell.date) ?? []), n]);
  const stepSwap = (): boolean => {
    for (const [, cells] of byDate) {
      for (let i = 0; i < cells.length; i++) {
        for (let j = i + 1; j < cells.length; j++) {
          const a = cells[i].key;
          const b = cells[j].key;
          for (const pid of [...placed.get(a)!].sort()) {
            for (const qid of [...placed.get(b)!].sort()) {
              if (pid === qid || placed.get(b)!.includes(pid) || placed.get(a)!.includes(qid)) continue;
              const p = st.persons.get(pid)!;
              const q = st.persons.get(qid)!;
              tick();
              take(p, a);
              take(q, b);
              if (!allowed(p, b)) {
                put(p, a);
                put(q, b);
                continue;
              }
              put(p, b);
              if (!allowed(q, a)) {
                take(p, b);
                put(p, a);
                put(q, b);
                continue;
              }
              put(q, a);
              touch([a, b], [pid, qid]);
              const undo = () => {
                take(p, b);
                take(q, a);
                put(p, a);
                put(q, b);
                touch([a, b], [pid, qid]);
              };
              if (keep(undo)) return true;
            }
          }
        }
      }
    }
    return false;
  };

  try {
    for (;;) {
      if (stepAdd()) {
        keptSteps.add++;
        continue;
      }
      if (stepMoveFill()) {
        keptSteps.moveFill++;
        continue;
      }
      if (stepReplace()) {
        keptSteps.replace++;
        continue;
      }
      if (stepSwap()) {
        keptSteps.swap++;
        continue;
      }
      break;
    }
  } catch (e) {
    if (e instanceof SafetyNet) return fallback("fallback_safety_net", iterations, false);
    if (!(e instanceof Stop)) throw e;
  }

  // A step interrupted by the iteration limit was never applied (the limit is checked before a change), so the plan
  // state is complete and valid here.
  const rows: DraftRow[] = [];
  for (const n of needs) {
    for (const id of placed.get(n.key)!) rows.push({ date: n.cell.date, station_id: n.cell.station_id, shift_type_id: n.t.id, staff_id: id });
  }
  sortRows(rows);
  if (verify(input, rows).length > 0) return fallback("fallback_violation", iterations, limitReached);
  const full = scoreDraft(input, rows);
  if (JSON.stringify(full) !== JSON.stringify(current) || compareScore(full, greedyScore) > 0) {
    return fallback("fallback_score", iterations, limitReached);
  }
  const changed = compareScore(full, greedyScore) < 0;
  return {
    result: "ok",
    rows: changed ? rows : greedyRows,
    score: changed ? full : greedyScore,
    greedyScore,
    outcome: changed ? "repaired" : "unchanged",
    iterationLimitReached: limitReached,
    iterations,
    keptSteps,
  };
}
