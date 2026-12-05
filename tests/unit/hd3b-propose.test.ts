// HD-3b (brief docs/agents/briefs/HD-3b.md, scope (5) and (8), acceptance «Klassenwächter» and «Determinismus»):
// `proposeDraft`, the proposal `/heim` stores. CGR-299 (2): the offered plan has, in no shift class, more places without
// the required grade than the greedy draft of the same input, counted independently from the rows. This file replaces the
// red probe #1973 (which compared with the repair draft; the PO set greedy as the reference in the brief, scope (5)).
// Synthetic data only; fixed, checkable rules plus mathematical optimization; no AI model.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildDraft, verifyDraft, type DraftInput, type DraftRow } from "@/features/home-plan/draft";
import { optimizeDraft } from "@/features/home-plan/optimize";
import { PROPOSE_OPTIONS, PROPOSE_SAFETY_MS, guardProposal, proposeDraft } from "@/features/home-plan/propose";
import { repairDraft } from "@/features/home-plan/repair";
import { compareScores, missingGradeByShiftClass, scoreDraft } from "@/features/home-plan/score";
import type { BenchHome } from "../bench/planner/generate";

const FIX = join(__dirname, "..", "bench", "planner", "fixtures");
const home = (key: string) => JSON.parse(readFileSync(join(FIX, `${key}.json`), "utf8")) as BenchHome;
const greedy = (input: DraftInput): DraftRow[] => {
  const r = buildDraft(input);
  if (r.result !== "ok") throw new Error(r.result);
  return r.rows;
};
const atMost = (m: Record<string, number>, cap: Record<string, number>, label: string) => {
  for (const k of Object.keys(m)) expect(m[k], `${label} class ${k}`).toBeLessThanOrEqual(cap[k] ?? 0);
};

describe("HD-3b class guard (CGR-299 (2)): no shift class worse than greedy", () => {
  for (const key of ["home-08-dst", "home-20", "home-60"]) {
    it(`${key}: offered plan <= greedy in every shift class, 0 violations, never worse than greedy`, { timeout: 60_000 }, () => {
      const h = home(key);
      const g = greedy(h.input);
      const p = proposeDraft(h.input, g);
      // Counted again here from the rows, independent of the outcome's own numbers.
      const gm = missingGradeByShiftClass(h.input, g);
      const pm = missingGradeByShiftClass(h.input, p.rows);
      atMost(pm, gm, key);
      expect(p.class_missing).toEqual(pm);
      expect(p.greedy_class_missing).toEqual(gm);
      expect(verifyDraft(h.input, p.rows)).toEqual([]);
      expect(compareScores(scoreDraft(h.input, p.rows), scoreDraft(h.input, g))).toBeLessThanOrEqual(0);
      expect(p.safety_net).toBe(false);
    });
  }

  it("home-20: the unguarded optimizer and the repair draft are worse at night than greedy; the proposal is not", { timeout: 60_000 }, () => {
    const h = home("home-20");
    const g = greedy(h.input);
    const night = (rows: DraftRow[]) => missingGradeByShiftClass(h.input, rows).night;
    // The finding of CGR-299 (2) stays reproduced (HD-3b-0-H behaviour unchanged without `classCap`).
    expect(night(optimizeDraft(h.input, g).rows)).toBeGreaterThan(night(g));
    expect(night(repairDraft(h.input, g).rows)).toBeGreaterThan(night(g));
    const p = proposeDraft(h.input, g);
    expect(night(p.rows)).toBeLessThanOrEqual(night(g));
    // The guard held back the better-on-paper plans; the screen says so in one line.
    expect(p.class_held).toBe(true);
  });

  it("home-08-dst: the unguarded optimizer is worse late than greedy; the proposal is not", { timeout: 60_000 }, () => {
    const h = home("home-08-dst");
    const g = greedy(h.input);
    const late = (rows: DraftRow[]) => missingGradeByShiftClass(h.input, rows).late;
    expect(late(optimizeDraft(h.input, g).rows)).toBeGreaterThan(late(g));
    const p = proposeDraft(h.input, g);
    expect(late(p.rows)).toBeLessThanOrEqual(late(g));
    expect(p.class_held).toBe(true);
  });

  it("without classCap the optimizer reports class_held = false (HD-3b-0-H behaviour)", { timeout: 60_000 }, () => {
    const h = home("home-08-dst");
    expect(optimizeDraft(h.input, greedy(h.input)).class_held).toBe(false);
  });
});

describe("HD-3b independent final check (guardProposal)", () => {
  const fake = (rows: DraftRow[]) => ({
    rows,
    source: "optimizer" as const,
    reason: "improved" as const,
    class_held: false,
    work: 1,
    safety_net: false,
    repair_safety_net: false,
  });

  it("home-08-dst: class-worse optimizer rows -> repair draft, reason class_worse", { timeout: 60_000 }, () => {
    const h = home("home-08-dst");
    const g = greedy(h.input);
    const unguarded = optimizeDraft(h.input, g).rows;
    const p = guardProposal(h.input, g, fake(unguarded));
    expect(p.solver).toBe("repair");
    expect(p.reason).toBe("class_worse");
    expect(p.class_held).toBe(true);
    expect(p.rows).toEqual(repairDraft(h.input, g).rows);
    atMost(missingGradeByShiftClass(h.input, p.rows), missingGradeByShiftClass(h.input, g), "home-08-dst");
  });

  it("home-20: class-worse optimizer rows and class-worse repair -> greedy, reason class_worse", { timeout: 60_000 }, () => {
    const h = home("home-20");
    const g = greedy(h.input);
    const p = guardProposal(h.input, g, fake(optimizeDraft(h.input, g).rows));
    expect(p.solver).toBe("greedy");
    expect(p.reason).toBe("class_worse");
    expect(p.rows.length).toBe(g.length);
    expect(p.class_missing).toEqual(missingGradeByShiftClass(h.input, g));
  });

  it("rows that break a hard rule are never offered: greedy, reason violation", () => {
    const h = home("home-08-dst");
    const g = greedy(h.input);
    // Same person twice in one cell: a hard-rule violation the independent `verifyDraft` sees.
    const bad = [...g, { ...g[0] }];
    const p = guardProposal(h.input, g, fake(bad));
    expect(p.solver).toBe("greedy");
    expect(p.reason).toBe("violation");
    expect(verifyDraft(h.input, p.rows)).toEqual([]);
  });

  it("a plan within the limit is offered unchanged", () => {
    const h = home("home-08-dst");
    const g = greedy(h.input);
    const p = guardProposal(h.input, g, { ...fake(g), source: "greedy", reason: "no_improvement" });
    expect(p.solver).toBe("greedy");
    expect(p.reason).toBe("no_improvement");
    expect(p.class_held).toBe(false);
  });
});

describe("HD-3b determinism (scope (8), AUT-266)", () => {
  it("the proposal safety net is long enough for the POST and the work limits are set", () => {
    expect(PROPOSE_SAFETY_MS).toBe(8000);
    expect(PROPOSE_OPTIONS.timeLimitMs).toBe(PROPOSE_SAFETY_MS);
    expect(PROPOSE_OPTIONS.repair?.timeLimitMs).toBe(PROPOSE_SAFETY_MS);
    expect(PROPOSE_OPTIONS.windowWork).toBe(1000);
  });

  for (const key of ["home-08-dst", "home-20"]) {
    it(`${key}: 10 identical proposals`, { timeout: 120_000 }, () => {
      const h = home(key);
      const g = greedy(h.input);
      const first = proposeDraft(h.input, g);
      for (let k = 1; k < 10; k++) {
        const p = proposeDraft(h.input, g);
        expect(p.rows).toEqual(first.rows);
        expect(p.reason).toBe(first.reason);
        expect(p.work).toBe(first.work);
      }
    });
  }

  it("a slow clock decides only as the safety net, and then the reason says so", () => {
    const h = home("home-08-dst");
    const g = greedy(h.input);
    let t = 0;
    // Every clock read moves 10 s: the repair pass already stops on its safety net.
    const p = proposeDraft(h.input, g, { now: () => (t += 10_000), repair: { now: () => (t += 10_000), timeLimitMs: PROPOSE_SAFETY_MS } });
    expect(p.safety_net).toBe(true);
    atMost(missingGradeByShiftClass(h.input, p.rows), missingGradeByShiftClass(h.input, g), "slow clock");
    expect(verifyDraft(h.input, p.rows)).toEqual([]);
  });
});
