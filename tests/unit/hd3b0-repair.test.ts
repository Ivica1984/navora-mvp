// HD-3b-0 (brief scope 3, acceptance criteria; PO amendment 2026-11-29 17:39 (1)): candidate 1, the deterministic repair
// pass. Synthetic data only. Label: fixed, checkable rules plus a deterministic search; no test substitute; no AI model.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildDraft, verifyDraft } from "@/features/home-plan/draft";
import { repairDraft, type RepairResult } from "@/features/home-plan/repair";
import { compareScore, scoreDraft } from "@/features/home-plan/score";
import { loadBenchFixtures } from "../bench/home-plan/generate";
import { bestFill, seeded } from "../bench/home-plan/probe-cases";

const fixtures = loadBenchFixtures();
type Ok = Extract<RepairResult, { result: "ok" }>;
const run = (...a: Parameters<typeof repairDraft>): Ok => {
  const r = repairDraft(...a);
  if (r.result !== "ok") throw new Error(r.result);
  return r;
};
const greedyRows = (f: (typeof fixtures)[number]) => {
  const g = buildDraft(f.input);
  if (g.result !== "ok") throw new Error(g.result);
  return g.rows;
};
const results = new Map(fixtures.map((f) => [f.id, run(f.input)]));

describe("HD-3b-0 repair candidate: hard rules and score", () => {
  it("breaks no hard rule on any fixture (verifyDraft = 0) and is never worse than the greedy", () => {
    for (const f of fixtures) {
      const r = results.get(f.id)!;
      expect(verifyDraft(f.input, r.rows)).toEqual([]);
      expect(r.score).toEqual(scoreDraft(f.input, r.rows));
      expect(compareScore(r.score, r.greedyScore)).toBeLessThanOrEqual(0);
      expect(r.greedyScore).toEqual(scoreDraft(f.input, greedyRows(f)));
    }
  });

  it("measurement (no merge condition for a gain): the outcome per fixture", () => {
    // Pinned so that a change of the candidate shows up in review; the report (`npm run bench:planner`) carries numbers.
    expect(fixtures.map((f) => [f.id, results.get(f.id)!.outcome])).toEqual([
      ["h08", "repaired"],
      ["h20", "repaired"],
      ["h60", "repaired"],
    ]);
  });

  it("touches no stored assignment, no ordered cell and no date outside the period (ranks (5), (6) constant by construction)", () => {
    for (const f of fixtures) {
      const r = results.get(f.id)!;
      const ordered = new Set(f.input.cells.filter((c) => c.order).map((c) => `${c.date}|${c.station_id}|${c.shift_type_id}`));
      for (const row of r.rows) {
        expect(row.date >= f.input.from && row.date <= f.input.to).toBe(true);
        expect(ordered.has(`${row.date}|${row.station_id}|${row.shift_type_id}`)).toBe(false);
      }
      expect(r.score.rank5ExternalOrderCells).toBe(r.greedyScore.rank5ExternalOrderCells);
      expect(r.score.rank6ChangedRows).toBeNull();
    }
  });

  it("on the 200 cases of probe #1922: 0 violations, never above the oracle; reaches it in 171 (greedy 167)", () => {
    let greedy = 0;
    let candidate = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const i = seeded(seed);
      const best = bestFill(i);
      const r = run(i);
      const g = buildDraft(i);
      if (g.result !== "ok") throw new Error(g.result);
      expect(verifyDraft(i, r.rows)).toEqual([]);
      expect(r.rows.length).toBeLessThanOrEqual(best);
      expect(r.rows.length).toBeGreaterThanOrEqual(g.rows.length);
      if (g.rows.length === best) greedy++;
      if (r.rows.length === best) candidate++;
    }
    expect({ greedy, candidate }).toEqual({ greedy: 167, candidate: 171 });
  }, 120_000);
});

describe("HD-3b-0 repair candidate: determinism and fallback", () => {
  // 10 runs on the small home here; the 20 timed repetitions per fixture of `npm run bench:planner` also require
  // identical rows on every repetition (contract: 10 runs per fixture), without lengthening the `app` job.
  it("gives identical rows over 10 runs (h08) and 2 runs (h20, h60)", () => {
    for (const f of fixtures) {
      const first = JSON.stringify(results.get(f.id)!.rows);
      const n = f.id === "h08" ? 10 : 2;
      for (let k = 1; k < n; k++) expect(JSON.stringify(run(f.input).rows)).toBe(first);
    }
  }, 120_000);

  it("iteration limit 0: the result is the greedy draft (complete, never empty or half)", () => {
    const f = fixtures[1];
    const r = run(f.input, { maxIterations: 0 });
    expect(r.rows).toEqual(greedyRows(f));
    expect(r.outcome).toBe("unchanged");
    expect(r.iterationLimitReached).toBe(true);
    expect(r.rows.length).toBeGreaterThan(0);
  });

  it("a small iteration limit stops deterministically with a complete valid plan", () => {
    const f = fixtures[1];
    const a = run(f.input, { maxIterations: 500 });
    const b = run(f.input, { maxIterations: 500 });
    expect(a.iterationLimitReached).toBe(true);
    expect(a.iterations).toBe(500);
    expect(a.rows).toEqual(b.rows);
    expect(verifyDraft(f.input, a.rows)).toEqual([]);
    expect(a.score).toEqual(scoreDraft(f.input, a.rows));
  });

  it("safety net: when the wall clock trips, the result is the WHOLE greedy draft and says so", () => {
    const f = fixtures[1];
    let t = 0;
    const r = run(f.input, { maxMillis: 10, now: () => (t += 1) }); // 1 ms per reading: trips after a few hundred steps
    expect(r.outcome).toBe("fallback_safety_net");
    expect(r.rows).toEqual(greedyRows(f));
    expect(r.score).toEqual(r.greedyScore);
  });

  it("forced violation: when the independent check reports one, the result is the greedy draft", () => {
    const f = fixtures[0];
    const r = run(f.input, { verify: () => [{ staff_id: "x", date: f.input.from, rule: "rest" }] });
    expect(r.outcome).toBe("fallback_violation");
    expect(r.rows).toEqual(greedyRows(f));
  });

  it("fails closed without the full-time reference, like the greedy", () => {
    const f = fixtures[0];
    expect(repairDraft({ ...f.input, limits: { ...f.input.limits, fullTimeMinutesPerWeek: null } })).toEqual({
      result: "pensum_reference_missing",
    });
  });
});

describe("HD-3b-0 is a measurement package: /heim keeps the greedy", () => {
  it("no file under src/app imports the repair candidate or the score", () => {
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(name) && /home-plan\/(repair|score)/.test(readFileSync(p, "utf8"))) hits.push(p);
      }
    };
    walk(join(process.cwd(), "src", "app"));
    expect(hits).toEqual([]);
  });
});
