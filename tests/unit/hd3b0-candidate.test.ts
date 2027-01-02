// HD-3b-0 acceptance criteria (brief docs/agents/briefs/HD-3b-0.md with the PO amendment 17:39), `app` job part:
// hard rules (verifyDraft = 0), parity of rank (1), determinism, fallback, privacy, /heim unchanged, and the 200 probe
// cases of #1922 as a measurement. Runtime p95 and the report are in `npm run bench:planner` (tests/bench/planner).
// Fixed, checkable rules plus a deterministic search; no test substitute; no AI model. Synthetic data only.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildDraft, verifyDraft, type DraftInput, type DraftRow } from "@/features/home-plan/draft";
import { repairDraft } from "@/features/home-plan/repair";
import { compareScores, scoreDraft } from "@/features/home-plan/score";
import { HOME_SPECS, type BenchHome } from "../bench/planner/generate";
import { PROBE_CASES, PROBE_FIXTURE, PROBE_SEVEN_PLACE_PLAN, bestFill, probeCase } from "../bench/planner/probe-cases";

const DIR = join(__dirname, "..", "bench", "planner", "fixtures");
const homes: BenchHome[] = HOME_SPECS.map((s) => JSON.parse(readFileSync(join(DIR, `${s.key}.json`), "utf8")) as BenchHome);

function greedy(input: DraftInput) {
  const r = buildDraft(input);
  if (r.result !== "ok") throw new Error(r.result);
  return r;
}

describe("HD-3b-0: greedy and candidate on the three synthetic homes", () => {
  for (const home of homes) {
    describe(home.key, () => {
      const g = greedy(home.input);
      const c = repairDraft(home.input, g.rows);

      it("hard rules: verifyDraft = 0 for the greedy draft and for the candidate", () => {
        expect(verifyDraft(home.input, g.rows)).toEqual([]);
        expect(verifyDraft(home.input, c.rows)).toEqual([]);
      });

      it("parity of rank (1) and (2): scoreDraft(buildDraft) equals the sums of the draft's own gaps", () => {
        const s = scoreDraft(home.input, g.rows);
        expect(s.rank1_missing_grade_places).toBe(g.gaps.reduce((n, x) => n + x.missing_grade, 0));
        expect(s.rank2_open_places).toBe(g.gaps.reduce((n, x) => n + x.missing_total, 0));
        expect(s.rank7_wishes_met).toBe(g.wishes.met);
        expect(s.rank5_external_order_cells).toBe(home.orders.length);
      });

      it("the candidate is never worse than the greedy draft, and when it says «improved» it is strictly better", () => {
        expect(compareScores(c.score, c.greedy_score)).toBeLessThanOrEqual(0);
        if (c.source === "candidate") expect(compareScores(c.score, c.greedy_score)).toBeLessThan(0);
        else expect(c.rows).toEqual(g.rows);
        // Existing assignments stay fixed: the candidate proposes no row in a cell of an external order.
        for (const o of home.orders) {
          expect(c.rows.some((r) => r.date === o.date && r.station_id === o.station_id && r.shift_type_id === o.shift_type_id)).toBe(false);
        }
        expect(c.safety_net).toBe(false);
      });

      it("no staff id, no name and no value of one person in the score (AUT-255)", () => {
        const text = JSON.stringify([c.score, c.greedy_score, { ...c, rows: undefined }]);
        for (const p of home.input.staff) {
          expect(text).not.toContain(p.id);
          expect(text).not.toContain(p.display_name);
        }
      });
    });
  }

  for (const home of homes.filter((h) => h.input.staff.length <= 20)) {
    it(`${home.key}: determinism: identical rows over 10 runs (the 60-person home runs 20 times in bench:planner)`, () => {
      const g = greedy(home.input);
      const first = repairDraft(home.input, g.rows);
      for (let k = 1; k < 10; k++) {
        expect(greedy(home.input).rows).toEqual(g.rows);
        expect(repairDraft(home.input, g.rows).rows).toEqual(first.rows);
      }
    });
  }
});

describe("HD-3b-0: fallback is always the whole greedy draft, never an empty or half plan (negative)", () => {
  const home = homes[1];
  const g = greedy(home.input);
  it("forced iteration limit: the greedy draft (decided by the limit alone, deterministic)", () => {
    const c = repairDraft(home.input, g.rows, { maxIterations: 50 });
    expect(c).toMatchObject({ source: "greedy", reason: "iteration_limit", safety_net: false });
    expect(c.rows).toEqual(g.rows);
    expect(c.rows.length).toBeGreaterThan(0);
  });
  it("forced wall-clock limit (safety net): the greedy draft, marked as decided by the safety net", () => {
    let t = 0;
    const c = repairDraft(home.input, g.rows, { timeLimitMs: 10, now: () => (t += 100) });
    expect(c).toMatchObject({ source: "greedy", reason: "time_limit", safety_net: true });
    expect(c.rows).toEqual(g.rows);
  });
  it("forced violation in the candidate: the independent check refuses it and the greedy draft comes back", () => {
    const absent = home.input.absences[0];
    const cell = home.input.cells.find((x) => x.date === absent.starts_on && x.required_total !== null && !x.order)!;
    const bad: DraftRow = { date: cell.date, station_id: cell.station_id, shift_type_id: cell.shift_type_id, staff_id: absent.staff_id };
    expect(verifyDraft(home.input, [bad]).length).toBeGreaterThan(0);
    const c = repairDraft(home.input, g.rows, { tamper: (rows) => [...rows, bad] });
    expect(c).toMatchObject({ source: "greedy", reason: "violation" });
    expect(c.rows).toEqual(g.rows);
  });
  it("a greedy input that already breaks a rule is returned unchanged and never repaired", () => {
    const absent = home.input.absences[0];
    const cell = home.input.cells.find((x) => x.date === absent.starts_on && x.required_total !== null && !x.order)!;
    const bad: DraftRow = { date: cell.date, station_id: cell.station_id, shift_type_id: cell.shift_type_id, staff_id: absent.staff_id };
    const c = repairDraft(home.input, [...g.rows, bad]);
    expect(c).toMatchObject({ source: "greedy", reason: "greedy_invalid", iterations: 0 });
  });
});

describe("HD-3b-0: the 200 probe cases of #1922 against the exhaustive oracle (measurement)", () => {
  it("probe §1: the 7-place plan breaks no hard rule, the oracle finds 7; greedy and candidate stay valid", () => {
    expect(verifyDraft(PROBE_FIXTURE, PROBE_SEVEN_PLACE_PLAN)).toEqual([]);
    expect(bestFill(PROBE_FIXTURE)).toBe(7);
    const g = greedy(PROBE_FIXTURE);
    expect(g.rows).toHaveLength(6);
    const c = repairDraft(PROBE_FIXTURE, g.rows);
    expect(verifyDraft(PROBE_FIXTURE, c.rows)).toEqual([]);
    expect(c.rows.length).toBeGreaterThanOrEqual(6);
  });

  it("greedy reaches the oracle in 167 of 200 cases (unchanged baseline); the candidate in at least as many, each valid", () => {
    let greedyAtOracle = 0;
    let candidateAtOracle = 0;
    for (let seed = 1; seed <= PROBE_CASES; seed++) {
      const i = probeCase(seed);
      const g = greedy(i);
      const c = repairDraft(i, g.rows);
      expect(verifyDraft(i, g.rows)).toEqual([]);
      expect(verifyDraft(i, c.rows)).toEqual([]);
      const best = bestFill(i);
      expect(c.rows.length).toBeGreaterThanOrEqual(g.rows.length);
      expect(c.rows.length).toBeLessThanOrEqual(best);
      if (g.rows.length === best) greedyAtOracle++;
      if (c.rows.length === best) candidateAtOracle++;
    }
    expect(greedyAtOracle).toBe(167);
    // Measured 172 on 2026-11-29 (bench:planner reports the exact number); a later change must not fall below it.
    expect(candidateAtOracle).toBeGreaterThanOrEqual(172);
  }, 120_000);
});

describe("HD-3b-0: /heim unchanged (negative)", () => {
  it("no file under src/app calls the candidate; the screen keeps buildDraft", () => {
    const files: string[] = [];
    const walk = (d: string) => {
      for (const f of readdirSync(d)) {
        const p = join(d, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(f)) files.push(p);
      }
    };
    walk(join(__dirname, "..", "..", "src", "app"));
    const hits = files.filter((f) => /repairDraft|features\/home-plan\/repair|features\/home-plan\/score/.test(readFileSync(f, "utf8")));
    expect(hits).toEqual([]);
  });
});
