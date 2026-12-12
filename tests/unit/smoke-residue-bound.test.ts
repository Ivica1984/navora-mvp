import { describe, expect, it } from "vitest";
import { freeDayOffset } from "../staging-smoke/target";
import { zurichDay } from "../e2e/support/durchgang-time";

// FIELD-57014c-C3 (STG-SMK-GROWTH), RED PROBE — do not merge. Brief docs/agents/briefs/FIELD-57014c.md, PO answer (2):
// C3 «Smoke test data stays bounded»: every smoke order is ended by its run, or lies in a near-future window that ages
// out. No taken smoke order can be ended through a product path today (no client cancellation of a person, HD.md §3;
// `institution_withdraw_gap_order` refuses `covered`), so the bound must come from where the smoke places its orders.
//
// This probe simulates the day choice of path 1 (`freeDayOffset(now, 40, used)`, one order per client day) over
// SIM_DAYS days with RUNS_PER_DAY smoke runs a day (staging measured 2026-12-04..12: about 12–40 runs a day reach the
// click paths; 3 is deliberately low). Each run adds its order's day to the used set; days in the past drop out
// (they are no longer upcoming). Expected property (C3): the number of upcoming path-1 orders stays within
// RUNS_PER_DAY × NEAR_WINDOW_DAYS. On the current chooser it is RED: the front of used days moves forward by
// (RUNS_PER_DAY − 1) days a day, so «upcoming» grows linearly and never ages out (baseline §1.3 (C): 1 134 upcoming).

const NOW = Date.UTC(2026, 11, 13, 6, 0); // Sun 2026-12-13 07:00 Zurich (CET)
const DAY_MS = 86_400_000;
const RUNS_PER_DAY = 3;
const SIM_DAYS = 60;
const NEAR_WINDOW_DAYS = 7; // PROPOSED by `eng` for `po` (C3 contract); not decided

function simulatePath1(runsPerDay: number, simDays: number) {
  const used = new Set<string>();
  let maxOffset = 0;
  for (let d = 0; d < simDays; d++) {
    const now = NOW + d * DAY_MS;
    const today = zurichDay(now);
    for (const day of [...used]) if (day < today) used.delete(day); // aged out: no longer upcoming
    for (let r = 0; r < runsPerDay; r++) {
      const offset = freeDayOffset(now, 40, used);
      maxOffset = Math.max(maxOffset, offset);
      used.add(zurichDay(now, offset));
    }
  }
  return { upcoming: used.size, maxOffset };
}

describe("FIELD-57014c-C3 red probe: smoke orders stay bounded (path 1 day choice)", () => {
  it("one run a day is bounded by the start offset (control, green on the current chooser)", () => {
    const { upcoming } = simulatePath1(1, SIM_DAYS);
    expect(upcoming).toBeLessThanOrEqual(41);
  });

  it(`at ${RUNS_PER_DAY} runs a day the upcoming path-1 orders stay within ${RUNS_PER_DAY} × ${NEAR_WINDOW_DAYS} (RED on the current chooser)`, () => {
    const { upcoming, maxOffset } = simulatePath1(RUNS_PER_DAY, SIM_DAYS);
    expect(upcoming, `front of used days at offset ${maxOffset}`).toBeLessThanOrEqual(RUNS_PER_DAY * NEAR_WINDOW_DAYS);
  });
});
