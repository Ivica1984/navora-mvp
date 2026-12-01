import { absenceRobustness } from "./robustness";
void absenceRobustness; // R5 PROBE (never merged)
// HD-3b scope (5) and (8) (brief docs/agents/briefs/HD-3b.md, founder FE-141 (2), CGR-299 (2), AUT-266, AUT-269):
// the one function that chooses the proposal `/heim` stores. It runs the optimizer with the class limit of the greedy
// draft (the plan `/heim` showed before HD-3b) and then checks the result once more, independently, by counting the rows:
//
//   * offered is only a plan that has, in NO shift class, more places without the required grade than the greedy draft of
//     the same input (`missingGradeByShiftClass`, per class <=);
//   * order: optimizer, else repair draft, else greedy; reason `class_worse` when this final check decides;
//   * a fixed, checkable non-worsening rule against today, not a clinical weight. Whether a night weighs more than a late
//     shift stays UNKNOWN with the Clinical Owner (D-27); no weight is used here.
//
// Determinism (scope (8)): no randomness; the deterministic work limits of the optimizer are set so that they stop the
// search before the wall-clock safety net on a slower server (see `PROPOSE_OPTIONS`). The reason travels with every
// stored proposal, so `time_limit` on Render is visible (AUT-271).
//
// No AI model: fixed, checkable rules plus mathematical optimization. Synthetic data only (simulation).
import { rowOrder, verifyDraft, type DraftInput, type DraftRow } from "./draft";
import { optimizeDraft, type OptimizeOptions, type OptimizeOutcome, type OptimizeReason } from "./optimize";
import { repairDraft } from "./repair";
import { missingGradeByShiftClass } from "./score";

export type ProposeSolver = "optimizer" | "repair" | "greedy";
export type ProposeReason = OptimizeReason | "class_worse";

export type ProposeOutcome = {
  rows: DraftRow[];
  solver: ProposeSolver;
  reason: ProposeReason;
  /** Places without the required grade per shift class of the offered rows (counts only, no person). */
  class_missing: Record<string, number>;
  /** The same counts of the greedy draft: the limit. */
  greedy_class_missing: Record<string, number>;
  /**
   * True when the class limit kept back a plan that is better on the score tuple (the screen says so in one line,
   * without a class weight).
   */
  class_held: boolean;
  /** Work units of the optimizer (deterministic). */
  work: number;
  /** True when the wall-clock safety net of the optimizer or the repair pass decided. */
  safety_net: boolean;
};

/**
 * Limits of the stored proposal (scope (8), AUT-266). The proposal is computed once per click (a POST), not on every
 * view, so its wall-clock safety net may be longer than the render path of HD-3b-0-H: 8 s for the repair pass and the
 * optimizer. The deterministic limits are set so that `bench:planner` holds `propose_p95 <= PROPOSE_SAFETY_MS / 4` on
 * `home-60` (60 persons, 30 days): a server about four times slower than the runner still stops on a work limit, never
 * on the clock. Measured on the GitHub runner and locally, NOT on Render (UNKNOWN until staging shows `time_limit` = 0).
 * `windowWork` 1 000 (HD-3b-0-H: 8 000): on the three synthetic homes ranks (1)-(3) of the proposal are the same with
 * 1 000 and 8 000 (measured locally in this package, ready report).
 */
export const PROPOSE_SAFETY_MS = 8_000;
export const PROPOSE_OPTIONS: Readonly<OptimizeOptions> = {
  windowWork: 1_000,
  maxWork: 1_500_000,
  timeLimitMs: PROPOSE_SAFETY_MS,
  repair: { timeLimitMs: PROPOSE_SAFETY_MS },
};

const withinLimit = (m: Record<string, number>, cap: Record<string, number>) =>
  Object.keys(m).every((k) => m[k] <= (cap[k] ?? 0));

export function proposeDraft(input: DraftInput, greedyRows: ReadonlyArray<DraftRow>, opts: OptimizeOptions = {}): ProposeOutcome {
  const greedy = [...greedyRows].sort(rowOrder);
  const cap = missingGradeByShiftClass(input, greedy);
  const o = optimizeDraft(input, greedy, { ...PROPOSE_OPTIONS, ...opts, classCap: cap });
  return guardProposal(input, greedy, o, opts);
}

/**
 * The independent final check of `proposeDraft` (exported for its own tests): counts the optimizer rows per shift
 * class and falls back to the repair draft, else to greedy, with reason `class_worse`.
 */
export function guardProposal(
  input: DraftInput,
  greedyRows: ReadonlyArray<DraftRow>,
  o: Pick<OptimizeOutcome, "rows" | "source" | "reason" | "class_held" | "work" | "safety_net" | "repair_safety_net">,
  opts: OptimizeOptions = {},
): ProposeOutcome {
  const greedy = [...greedyRows].sort(rowOrder);
  const cap = missingGradeByShiftClass(input, greedy);
  const base = { greedy_class_missing: cap, class_held: o.class_held, work: o.work, safety_net: o.safety_net || o.repair_safety_net };

  // Defence in depth (the database re-checks every row anyway): rows that break a hard rule are never offered.
  if (verifyDraft(input, o.rows).length > 0) {
    return { ...base, rows: greedy, solver: "greedy", reason: "violation", class_missing: { ...cap } };
  }
  // Independent final check, counted from the rows (not from the optimizer's own bookkeeping).
  const om = missingGradeByShiftClass(input, o.rows);
  if (withinLimit(om, cap)) {
    return { ...base, rows: o.rows, solver: o.source, reason: o.reason, class_missing: om };
  }
  const rep = repairDraft(input, greedy, { ...PROPOSE_OPTIONS.repair, ...opts.repair });
  if (rep.source === "candidate") {
    const rm = missingGradeByShiftClass(input, rep.rows);
    if (withinLimit(rm, cap)) {
      return { ...base, rows: [...rep.rows].sort(rowOrder), solver: "repair", reason: "class_worse", class_held: true, class_missing: rm };
    }
  }
  return { ...base, rows: greedy, solver: "greedy", reason: "class_worse", class_held: true, class_missing: { ...cap } };
}
