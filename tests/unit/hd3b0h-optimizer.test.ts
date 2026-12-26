// HD-3b-0-H (brief docs/agents/briefs/HD-3b-0-H.md, acceptance criteria and PO amendment 21:49): the optimizer
// `optimizeDraft`, the absence robustness and the report helpers. Synthetic data only; fixed, checkable rules plus
// mathematical optimization; absence rates are example values (a test substitute); no AI model.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildDraft, rowOrder, verifyDraft, type DraftInput, type DraftRow } from "@/features/home-plan/draft";
import { optimizeDraft } from "@/features/home-plan/optimize";
import { repairDraft } from "@/features/home-plan/repair";
import { EXAMPLE_LABEL, absenceRobustness, seededRandom, type AbsenceExample } from "@/features/home-plan/robustness";
import { compareScores, missingGradeByShiftClass, notMeasurableSums, scoreDraft } from "@/features/home-plan/score";
import type { BenchHome } from "../bench/planner/generate";
import { PROBE_FIXTURE, bestFill, probeCase } from "../bench/planner/probe-cases";

const ROOT = join(__dirname, "..", "..");
const FIX = join(ROOT, "tests", "bench", "planner", "fixtures");
const home = (key: string) => JSON.parse(readFileSync(join(FIX, `${key}.json`), "utf8")) as BenchHome;
const greedy = (input: DraftInput): DraftRow[] => {
  const r = buildDraft(input);
  if (r.result !== "ok") throw new Error(r.result);
  return r.rows;
};
const EXAMPLE_RAW = JSON.parse(readFileSync(join(FIX, "absence-example.json"), "utf8")) as AbsenceExample & { note: string };

describe("HD-3b-0-H optimizer: hard rules, never worse, oracle", () => {
  for (const key of ["home-08-dst", "home-20"]) {
    it(`${key}: 0 violations and optimizer >= repair >= greedy (lexicographic)`, { timeout: 30_000 }, () => {
      const h = home(key);
      const g = greedy(h.input);
      const r = repairDraft(h.input, g);
      const o = optimizeDraft(h.input, g);
      expect(verifyDraft(h.input, o.rows)).toEqual([]);
      expect(compareScores(o.score, r.score)).toBeLessThanOrEqual(0);
      expect(compareScores(r.score, scoreDraft(h.input, g))).toBeLessThanOrEqual(0);
      expect(o.score).toEqual(scoreDraft(h.input, o.rows));
      expect(o.repair_score).toEqual(r.score);
    });
  }

  it("probe §1: 7 of 7 places, ranks (1)/(2) solved exactly (whole-period window)", () => {
    const o = optimizeDraft(PROBE_FIXTURE, greedy(PROBE_FIXTURE));
    expect(o.rows).toHaveLength(7);
    expect(bestFill(PROBE_FIXTURE)).toBe(7);
    expect(o.exact).toBe(true);
    expect(o.source).toBe("optimizer");
    expect(verifyDraft(PROBE_FIXTURE, o.rows)).toEqual([]);
  });

  it("probe cases 1–40 reach the exhaustive oracle (all 200 run in bench:planner)", { timeout: 30_000 }, () => {
    for (let seed = 1; seed <= 40; seed++) {
      const i = probeCase(seed);
      const o = optimizeDraft(i, greedy(i));
      expect(verifyDraft(i, o.rows)).toEqual([]);
      expect(o.rows.length, `case ${seed}`).toBe(bestFill(i));
    }
  });

  it("never proposes a row in a cell with an external order", { timeout: 30_000 }, () => {
    const h = home("home-20");
    const o = optimizeDraft(h.input, greedy(h.input));
    const ordered = new Set(h.input.cells.filter((c) => c.order).map((c) => `${c.date}|${c.station_id}|${c.shift_type_id}`));
    for (const r of o.rows) expect(ordered.has(`${r.date}|${r.station_id}|${r.shift_type_id}`)).toBe(false);
  });
});

describe("HD-3b-0-H determinism (AUT-261)", () => {
  it("home-08-dst: identical rows over 10 runs with the default limits (home-20 and home-60: 20 runs each in bench:planner)", { timeout: 60_000 }, () => {
    const h = home("home-08-dst");
    const g = greedy(h.input);
    const first = optimizeDraft(h.input, g);
    for (let k = 0; k < 9; k++) expect(optimizeDraft(h.input, g).rows).toEqual(first.rows);
  });

  it("only the work limit decides: a small window budget gives the same rows on every run, whatever the clock does", { timeout: 30_000 }, () => {
    const h = home("home-08-dst");
    const g = greedy(h.input);
    // A clock that jumps around but never passes the safety net.
    let t = 0;
    const jumpy = () => (t = (t * 7919 + 13) % 4000);
    const a = optimizeDraft(h.input, g, { windowWork: 500 });
    for (let k = 0; k < 10; k++) {
      const b = optimizeDraft(h.input, g, { windowWork: 500, now: jumpy, repair: { now: jumpy } });
      expect(b.rows).toEqual(a.rows);
      expect(b.work).toBe(a.work);
    }
  });
});

describe("HD-3b-0-H fallback (negative): exactly the repair or the greedy draft", () => {
  const h = home("home-08-dst");
  const g = greedy(h.input);
  const r = repairDraft(h.input, g);
  const repairRows = [...r.rows];

  it("forced time limit (safety net) -> the repair draft", () => {
    let t = 0;
    const o = optimizeDraft(h.input, g, { now: () => (t += 100), timeLimitMs: 1000, repair: { now: () => 0 } });
    expect(o.reason).toBe("time_limit");
    expect(o.safety_net).toBe(true);
    expect(o.rows).toEqual(repairRows);
    expect(o.source).toBe("repair");
  });

  it("forced total work limit -> the repair draft", () => {
    const o = optimizeDraft(h.input, g, { maxWork: 1000 });
    expect(o.reason).toBe("work_limit");
    expect(o.safety_net).toBe(false);
    expect(o.rows).toEqual(repairRows);
  });

  it("forced error inside the search -> the repair draft", () => {
    const o = optimizeDraft(h.input, g, {
      fault: () => {
        throw new Error("forced");
      },
    });
    expect(o.reason).toBe("error");
    expect(o.rows).toEqual(repairRows);
  });

  it("forced violation before the final check -> the repair draft", () => {
    const o = optimizeDraft(h.input, g, { tamper: (rows) => [...rows, { ...rows[0] }] });
    expect(o.reason).toBe("violation");
    expect(o.rows).toEqual(repairRows);
  });

  it("invalid input (greedy rows that break a hard rule) -> exactly the greedy rows", () => {
    const bad = [...g, { ...g[0] }];
    const o = optimizeDraft(h.input, bad);
    expect(o.reason).toBe("base_invalid");
    expect(o.source).toBe("greedy");
    expect(o.rows).toEqual([...bad].sort(rowOrder));
    expect(verifyDraft(h.input, o.rows).length).toBeGreaterThan(0);
  });

  it("repair not better than greedy -> the fallback is the greedy draft itself", () => {
    const o = optimizeDraft(h.input, g, { maxWork: 1000, repair: { maxIterations: 1 } });
    expect(o.source).toBe("greedy");
    expect(o.rows).toEqual(repairDraft(h.input, g, { maxIterations: 1 }).rows);
  });
});

describe("HD-3b-0-H absence robustness (FE-141 (3), AUT-262, AUT-263)", () => {
  const example: AbsenceExample = {
    label: EXAMPLE_RAW.label,
    seed: EXAMPLE_RAW.seed,
    scenarios: 50,
    rate_by_shift_class: EXAMPLE_RAW.rate_by_shift_class,
  };

  it("the fixture is labelled as an example and has no field per person (AUT-262)", () => {
    expect(EXAMPLE_RAW.label).toBe(EXAMPLE_LABEL);
    expect(Object.keys(EXAMPLE_RAW).sort()).toEqual(["label", "note", "rate_by_shift_class", "scenarios", "seed"]);
    expect(Object.keys(EXAMPLE_RAW.rate_by_shift_class).sort()).toEqual(["early", "late", "night", "none", "split"]);
    for (const v of Object.values(EXAMPLE_RAW.rate_by_shift_class)) expect(v >= 0 && v <= 1).toBe(true);
    const text = JSON.stringify(EXAMPLE_RAW);
    for (const key of ["home-08-dst", "home-20", "home-60"]) {
      for (const p of home(key).input.staff) {
        expect(text).not.toContain(p.id);
        expect(text).not.toContain(p.display_name);
      }
    }
  });

  it("refuses rates that are not labelled as example values", () => {
    const h = home("home-08-dst");
    expect(() => absenceRobustness(h.input, greedy(h.input), { ...example, label: "Statistik" as typeof EXAMPLE_LABEL })).toThrow();
  });

  it("same seed -> same numbers; another seed -> other draws", () => {
    const h = home("home-20");
    const rows = greedy(h.input);
    const a = absenceRobustness(h.input, rows, example);
    expect(absenceRobustness(h.input, rows, example)).toEqual(a);
    expect(a.scenarios).toBe(50);
    expect(a.expected_opened).toBeGreaterThan(0);
    expect(a.expected_refillable).toBeLessThanOrEqual(a.expected_opened);
    const b = absenceRobustness(h.input, rows, { ...example, seed: example.seed + 1 });
    expect(b).not.toEqual(a);
    const r1 = seededRandom(7);
    const r2 = seededRandom(7);
    for (let k = 0; k < 5; k++) expect(r1()).toBe(r2());
  });

  it("rate 0 opens nothing; rate 1 opens every worked place", () => {
    const h = home("home-08-dst");
    const rows = greedy(h.input);
    const zero = absenceRobustness(h.input, rows, { ...example, scenarios: 3, rate_by_shift_class: { early: 0, late: 0, night: 0, split: 0, none: 0 } });
    expect(zero.expected_opened).toBe(0);
    expect(zero.expected_refillable).toBe(0);
    expect(zero.expected_open_after).toBe(scoreDraft(h.input, rows).rank2_open_places);
    const one = absenceRobustness(h.input, rows, { ...example, scenarios: 2, rate_by_shift_class: { early: 1, late: 1, night: 1, split: 1, none: 1 } });
    expect(one.expected_opened).toBeGreaterThan(0);
    expect(one.expected_refillable).toBeLessThanOrEqual(one.expected_opened);
    expect(one.expected_opened).toBeGreaterThan(zero.expected_opened);
  });

  it("AUT-263 guard: no Math.random and no clock in the result path of the optimizer and the robustness", () => {
    const opt = readFileSync(join(ROOT, "src/features/home-plan/optimize.ts"), "utf8");
    const rob = readFileSync(join(ROOT, "src/features/home-plan/robustness.ts"), "utf8");
    const code = (s: string) => s.replace(/\/\/.*$/gm, "");
    expect(code(opt)).not.toMatch(/Math\.random/);
    expect(code(rob)).not.toMatch(/Math\.random|Date\.now|performance\.now|new Date\(/);
    // The optimizer reads the clock only as the safety net, through the injectable `now`.
    const clock = code(opt).match(/Date\.now|performance\.now|new Date\(/g) ?? [];
    expect(clock).toEqual(["Date.now"]);
    expect(code(opt)).toMatch(/const now = opts\.now \?\? Date\.now;/);
  });
});

describe("HD-3b-0-H privacy (negative, AUT-255, FE-136 (13))", () => {
  it("score, report helpers, robustness and the optimizer's numbers hold no staff id and no name", { timeout: 30_000 }, () => {
    const h = home("home-20");
    const g = greedy(h.input);
    const o = optimizeDraft(h.input, g);
    const numbers = Object.fromEntries(Object.entries(o).filter(([k]) => k !== "rows"));
    const text = JSON.stringify([
      numbers,
      missingGradeByShiftClass(h.input, o.rows),
      notMeasurableSums(h.input, o.rows),
      absenceRobustness(h.input, o.rows, { ...EXAMPLE_RAW, scenarios: 20 }),
    ]);
    for (const p of h.input.staff) {
      expect(text).not.toContain(p.id);
      expect(text).not.toContain(p.display_name);
    }
  });

  it("rank (1) per shift class sums to rank (1); the «nicht messbar» groups count persons, never list them", () => {
    const h = home("home-20");
    const rows = greedy(h.input);
    const by = missingGradeByShiftClass(h.input, rows);
    expect(Object.values(by).reduce((a, b) => a + b, 0)).toBe(scoreDraft(h.input, rows).rank1_missing_grade_places);
    const nm = notMeasurableSums(h.input, rows);
    expect(nm.rank3.persons).toBe(scoreDraft(h.input, rows).rank3_not_measurable_persons);
    expect(nm.rank4.persons).toBe(scoreDraft(h.input, rows).rank4_not_measurable_persons);
    expect(Object.keys(nm.rank3).sort()).toEqual(["persons", "planned_minutes", "unpopular_shifts"]);
  });
});

describe("HD-3b-0-H unchanged (negative)", () => {
  it("no file under src/app calls optimizeDraft or imports the optimizer", () => {
    const walk = (dir: string): string[] =>
      readdirSync(dir).flatMap((f) => {
        const p = join(dir, f);
        return statSync(p).isDirectory() ? walk(p) : [p];
      });
    for (const f of walk(join(ROOT, "src", "app"))) {
      const s = readFileSync(f, "utf8");
      expect(s, f).not.toMatch(/optimizeDraft|home-plan\/optimize|home-plan\/robustness/);
    }
  });
});
