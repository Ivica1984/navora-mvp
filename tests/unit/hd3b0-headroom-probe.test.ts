// HD-3b-0 (brief scope 4; cases taken over from probe #1922 as agreed in the PO amendment 2026-11-29 17:39 (4)). Formerly
// red on purpose; now a pinned MEASUREMENT of the greedy baseline: how many places the rule-based draft `buildDraft`
// leaves open that a plan within the same hard rules fills. The candidate's measurement is in hd3b0-repair.test.ts.
import { describe, expect, it } from "vitest";
import { buildDraft, verifyDraft } from "@/features/home-plan/draft";
import { bestFill, input, row, seeded, staff } from "../bench/home-plan/probe-cases";

describe("HD-3b-0 baseline: places the greedy draft leaves open that a valid plan fills (measurement)", () => {
  // Fixture = seed 1 of `seeded`. Capacity: 60 % = 1512 min per week = 2 shifts of 510 min; 80 % = 2016 min = 3 shifts;
  // p3 is `night_only` and there is no night shift. So at most 2 + 2 + 3 = 7 of the 8 places can be filled.
  const fixture = input([staff("p0", 60, "any"), staff("p1", 60, "no_night"), staff("p2", 80, "any"), staff("p3", 60, "night_only")]);

  it("§1 a plan with 7 filled places exists and breaks no hard rule (verifyDraft = 0)", () => {
    const plan = [
      row("07", "t1-early", "p0"),
      row("07", "t2-late", "p2"),
      row("08", "t1-early", "p0"),
      row("08", "t2-late", "p1"),
      row("09", "t1-early", "p2"),
      row("09", "t2-late", "p1"),
      row("10", "t1-early", "p2"),
    ];
    expect(verifyDraft(fixture, plan)).toEqual([]);
    expect(bestFill(fixture)).toBe(7);
  });

  it("§2 the greedy draft fills 6 of the 7 fillable places (p2 on Tue+Wed blocks her on Thu): baseline", () => {
    const r = buildDraft(fixture);
    if (r.result !== "ok") throw new Error(r.result);
    expect(verifyDraft(fixture, r.rows)).toEqual([]);
    expect(r.rows.length).toBe(6);
  });

  it("§3 over 200 seeded instances the greedy draft reaches the oracle in 167 (baseline, probe #1922)", () => {
    const behind: Array<{ seed: number; greedy: number; best: number }> = [];
    for (let seed = 1; seed <= 200; seed++) {
      const i = seeded(seed);
      const r = buildDraft(i);
      if (r.result !== "ok") throw new Error(r.result);
      expect(verifyDraft(i, r.rows)).toEqual([]);
      const best = bestFill(i);
      if (r.rows.length < best) behind.push({ seed, greedy: r.rows.length, best });
    }
    expect(behind.length).toBe(33);
    expect(behind.filter((b) => b.best - b.greedy === 1).length).toBe(31);
  }, 120_000);
});
