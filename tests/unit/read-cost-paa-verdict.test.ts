import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULTS, verdict } from "../../scripts/db-measure/read-cost-paa-verdict.mjs";

// READ-COST-PAA measurement verdict, fix forward after the red `db` step on the merge commit bb533779 (`po` on #3069,
// 2026-12-29 14:02 Europe/Zurich). The figures below are the eight real CI runs of the step so far (raw `db` logs,
// run and job IDs named). Every run gave 0 differing rows; the previous body moved from 4,699 to 10,061 ms with the
// runner, the current body by the same factor (ratio 0.434-0.478).
const RUNS: Array<{ run: string; job: string; before: number[]; current: number[]; oldVerdict: "green" | "RED" }> = [
  { run: "52503122511", job: "162430013796", before: [7010, 7066], current: [3130, 3194], oldVerdict: "green" },
  { run: "52506701969", job: "162442171045", before: [5550, 5810], current: [2537, 2596], oldVerdict: "green" },
  { run: "52513129886", job: "162463603590", before: [6562, 6733], current: [3046, 3120], oldVerdict: "green" },
  { run: "52523434032", job: "162498377210", before: [10061, 9810], current: [4219, 4262], oldVerdict: "RED" },
  { run: "52523505933", job: "162498615044", before: [8984, 9253], current: [4142, 4173], oldVerdict: "RED" },
  { run: "52524557081", job: "162502213996", before: [4699, 4699], current: [2220, 2245], oldVerdict: "green" },
  { run: "52524580311", job: "162502290199", before: [4988, 5047], current: [2360, 2363], oldVerdict: "green" },
  { run: "52524592850", job: "162502525706", before: [6937, 6950], current: [3189, 3203], oldVerdict: "green" },
];

describe("READ-COST-PAA verdict: the eight real runs", () => {
  it.each(RUNS)("run $run (job $job) is green with no row difference, and names the 4,000 ms target", (r) => {
    const v = verdict({ before: r.before, current: r.current, diffs: "0" });
    expect(v.red).toBe(false);
    expect(v.line).toMatch(/^green: /);
    expect(v.line).toContain(
      Math.max(...r.current) < 4000 ? "target < 4000 ms met" : "target < 4000 ms not met on this runner",
    );
  });

  it("the two runs the old absolute line called RED say so as «not met on this runner», not hidden", () => {
    for (const r of RUNS.filter((x) => x.oldVerdict === "RED")) {
      expect(verdict({ before: r.before, current: r.current, diffs: 0 }).line).toContain("not met on this runner");
    }
  });

  it("keeps a margin: every real ratio stays at least 0.1 below the red line", () => {
    for (const r of RUNS) expect(Math.max(...r.current) / Math.min(...r.before)).toBeLessThan(DEFAULTS.ratio - 0.1);
  });
});

describe("READ-COST-PAA verdict: red cases (a regression is never green)", () => {
  it("a return to the previous body (ratio about 1.0) is red on a fast and on a slow runner", () => {
    expect(verdict({ before: [4699, 4699], current: [4650, 4720], diffs: 0 }).red).toBe(true);
    expect(verdict({ before: [9810, 10061], current: [9790, 10100], diffs: 0 }).red).toBe(true);
  });

  it("losing a third of the gain is red: ratio at the line is red, just under it is green", () => {
    expect(verdict({ before: [5000], current: [3000], diffs: 0 }).red).toBe(true); // 0.600
    expect(verdict({ before: [5000], current: [2999], diffs: 0 }).red).toBe(false); // 0.5998
  });

  it("the slowest current call is judged against the fastest previous call", () => {
    expect(verdict({ before: [5000, 9000], current: [2000, 3100], diffs: 0 }).red).toBe(true);
  });

  it("a current call at or above the 8,000 ms statement limit is red even when the ratio is fine", () => {
    const v = verdict({ before: [20000, 20500], current: [7999, 8000], diffs: 0 });
    expect(v.red).toBe(true);
    expect(v.line).toContain("statement limit");
    expect(verdict({ before: [20000], current: [7999], diffs: 0 }).red).toBe(false);
  });

  it("any differing row is red, whatever the timings", () => {
    const v = verdict({ before: [7000], current: [3000], diffs: "1" });
    expect(v.red).toBe(true);
    expect(v.line).toContain("1 rows differ");
  });

  it("fails closed on unreadable input", () => {
    for (const bad of [
      { before: [], current: [3000], diffs: 0 },
      { before: [7000], current: [], diffs: 0 },
      { before: [7000], current: ["3.1s"], diffs: 0 },
      { before: [7000], current: [3000], diffs: "" },
      { before: [7000], current: [3000], diffs: "?" },
      { before: [7000], current: [3000], diffs: undefined },
      { before: [0], current: [3000], diffs: 0 },
      { before: [7000], current: [3000], diffs: 0, ratio: Number.NaN },
    ]) {
      expect(verdict(bad as Parameters<typeof verdict>[0]).red).toBe(true);
    }
  });
});

describe("READ-COST-PAA verdict: command line as the measurement script calls it", () => {
  const dir = mkdtempSync(join(tmpdir(), "paa-verdict-"));
  const run = (before: string, current: string, diffs: string) => {
    writeFileSync(join(dir, "b.ms"), before);
    writeFileSync(join(dir, "c.ms"), current);
    try {
      const out = execFileSync("node", ["scripts/db-measure/read-cost-paa-verdict.mjs", join(dir, "b.ms"), join(dir, "c.ms"), diffs], {
        encoding: "utf8",
        env: { ...process.env, RATIO: "", LIMIT_MS: "", TARGET_MS: "" },
      });
      return { code: 0, out };
    } catch (e) {
      const err = e as { status: number; stdout: string };
      return { code: err.status, out: err.stdout };
    }
  };

  it("exit 0 and a green line for the red merge-commit run bb533779", () => {
    const r = run("10061\n9810\n", "4219\n4262\n", "0");
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/^green: previous body: 9810-10061 ms; current body: 4219-4262 ms per call; ratio .* 0\.434/);
  });

  it("exit 1 when the files are missing or a row differs", () => {
    expect(run("", "4219\n", "0").code).toBe(1);
    expect(run("10061\n", "4219\n", "2").code).toBe(1);
  });
});
