import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DAY_FROM_MINUTE, DAY_TO_MINUTE, dailyBranch, decideDaily } from "../../scripts/staging-smoke-daily.mjs";
import { clickedFull, pickBase } from "../../scripts/staging-smoke-scope.mjs";
import { rerunLabels } from "../../scripts/staging-smoke-verdict.mjs";

// SMK-WINDOW (contract approved by `po` 2026-12-11 04:39 on #2468): (ii) evidence only from a run with full=yes, read
// from the job «staging smoke full evidence»; the scope base never takes a full=no run; the summary names the rerun
// paths; (iii) option A, the daily `eng` duty decides «already done today» with scripts/staging-smoke-daily.mjs.

const head = "4d87a8610000000000000000000000000000abcd";
const other = "d10491b30000000000000000000000000000abcd";
// 2026-12-11 is winter time: Zurich = UTC+1.
const at = (zurichHHMM: string, day = "2026-12-11") => Date.parse(`${day}T${zurichHHMM}:00+01:00`);
const smokeJob = (c: string | null) => ({ name: "staging smoke (founder click paths 1 and 2)", conclusion: c });
const fullJob = (c: string | null) => ({ name: "staging smoke full evidence (every path ran green)", conclusion: c });
const run = (
  id: number,
  sha: string,
  created: string,
  status: string,
  jobs: Array<{ name: string; conclusion: string | null }> | null,
  event = "push",
) => ({
  id,
  event,
  head_sha: sha,
  created_at: new Date(created).toISOString(),
  status,
  conclusion: status === "completed" ? "success" : null,
  jobs,
});

describe("SMK-WINDOW (iii): daily duty decides «already done today»", () => {
  // SMK-MORNING (trial, `po` 2026-12-17 23:39): the duty keeps to the hours of a start after a merge (before: 02:20–18:00).
  it("hours are 06:00–12:59 Zurich (SMK-MORNING)", () => {
    expect([DAY_FROM_MINUTE, DAY_TO_MINUTE]).toEqual([360, 779]);
    expect(decideDaily({ nowMs: at("05:59"), head, runs: [] }).action).toBe("outside-hours");
    expect(decideDaily({ nowMs: at("13:00"), head, runs: [] }).action).toBe("outside-hours");
    expect(decideDaily({ nowMs: at("06:00"), head, runs: [] }).action).toBe("push");
    expect(decideDaily({ nowMs: at("12:59"), head, runs: [] }).action).toBe("push");
  });
  it("no run today on the head → push the dated branch", () => {
    const d = decideDaily({ nowMs: at("06:10"), head, runs: [] });
    expect(d).toMatchObject({ action: "push", day: "2026-12-11", branch: "staging-smoke/daily-2026-12-11" });
    expect(dailyBranch("2026-12-11")).toBe("staging-smoke/daily-2026-12-11");
  });
  it("a full run today on the head → done", () => {
    const runs = [run(7, head, "2026-12-11T05:04:00+01:00", "completed", [smokeJob("success"), fullJob("success")])];
    expect(decideDaily({ nowMs: at("09:00"), head, runs })).toMatchObject({ action: "done", runId: 7 });
  });
  it("a run from before SMK-WINDOW (no full job, click paths green) counts as done", () => {
    const runs = [run(12, head, "2026-12-11T05:04:00+01:00", "completed", [smokeJob("success")])];
    expect(decideDaily({ nowMs: at("09:00"), head, runs }).action).toBe("done");
  });
  it("a manual selection (workflow_dispatch) never counts, also from before SMK-WINDOW", () => {
    const runs = [run(13, head, "2026-12-11T05:04:00+01:00", "completed", [smokeJob("success")], "workflow_dispatch")];
    expect(decideDaily({ nowMs: at("09:00"), head, runs }).action).toBe("push");
  });
  it("a window-only run (full job skipped), a red run or a docs-only skip today → still push", () => {
    const runs = [
      run(9, head, "2026-12-11T01:30:00+01:00", "completed", [smokeJob("success"), fullJob("skipped")]),
      run(8, head, "2026-12-11T03:00:00+01:00", "completed", [smokeJob("failure"), fullJob("skipped")]),
      run(6, head, "2026-12-11T04:00:00+01:00", "completed", [smokeJob("skipped"), fullJob("skipped")]),
    ];
    expect(decideDaily({ nowMs: at("09:00"), head, runs }).action).toBe("push");
  });
  it("a full run yesterday or on another commit does not count", () => {
    const runs = [
      run(5, head, "2026-12-10T22:00:00+01:00", "completed", [smokeJob("success"), fullJob("success")]),
      run(4, other, "2026-12-11T04:00:00+01:00", "completed", [smokeJob("success"), fullJob("success")]),
    ];
    expect(decideDaily({ nowMs: at("09:00"), head, runs }).action).toBe("push");
  });
  it("a run on the head still in progress today → running (wait, no second push)", () => {
    const runs = [run(10, head, "2026-12-11T05:04:00+01:00", "in_progress", null)];
    expect(decideDaily({ nowMs: at("06:10"), head, runs })).toMatchObject({ action: "running", runId: 10 });
  });
  it("fail closed: unreadable head, runs or jobs → unknown, never push", () => {
    expect(decideDaily({ nowMs: at("09:00"), head: "", runs: [] }).action).toBe("unknown");
    expect(decideDaily({ nowMs: at("09:00"), head, runs: null as never }).action).toBe("unknown");
    const runs = [run(11, head, "2026-12-11T05:04:00+01:00", "completed", null)];
    expect(decideDaily({ nowMs: at("09:00"), head, runs }).action).toBe("unknown");
  });
  it("summer time: the day and hours follow Europe/Zurich (UTC+2)", () => {
    expect(decideDaily({ nowMs: Date.parse("2026-07-01T04:05:00Z"), head, runs: [] }).action).toBe("push"); // 06:05 Zurich
    expect(decideDaily({ nowMs: Date.parse("2026-07-01T03:55:00Z"), head, runs: [] }).action).toBe("outside-hours"); // 05:55
  });
});

describe("SMK-WINDOW (ii): the scope base needs full evidence", () => {
  it("a run from before SMK-WINDOW (no full job) keeps the old rule", () => {
    expect(clickedFull([smokeJob("success")])).toBe(true);
    expect(clickedFull([smokeJob("failure")])).toBe(false);
  });
  it("after SMK-WINDOW only a green full job makes a base; a window-only success never does", () => {
    expect(clickedFull([smokeJob("success"), fullJob("success")])).toBe(true);
    expect(clickedFull([smokeJob("success"), fullJob("skipped")])).toBe(false);
    expect(clickedFull([smokeJob("skipped"), fullJob("skipped")])).toBe(false);
  });
  it("pickBase passes over a full=no run and takes the older full one", () => {
    const runs = [
      { id: 3, head_sha: "bbb", head_branch: "recovery/main", event: "push", conclusion: "success" },
      { id: 1, head_sha: "aaa", head_branch: "recovery/main", event: "push", conclusion: "success" },
    ];
    const jobs = (id: number) => (id === 3 ? [smokeJob("success"), fullJob("skipped")] : [smokeJob("success"), fullJob("success")]);
    expect(pickBase(runs, jobs, () => true, "ccc").base).toBe("aaa");
  });
});

describe("SMK-WINDOW: the summary names the rerun paths (labels only)", () => {
  const report = {
    suites: [
      {
        specs: [
          { id: "a1", title: "staging is up and each demo account can sign in" },
          { id: "p25", title: "path 25: the team proposes the week now …" },
        ],
        suites: [{ specs: [{ id: "p26", title: "path 26: the care assistant's absence …" }] }],
      },
    ],
  };
  it("maps --last-failed ids to path labels, in order, without duplicates", () => {
    expect(rerunLabels(report, { status: "failed", failedTests: ["p25", "p26", "p25"] })).toEqual(["path 25", "path 26"]);
    expect(rerunLabels(JSON.stringify(report), JSON.stringify({ failedTests: ["a1"] }))).toEqual(["sign-in check"]);
  });
  it("an unknown id is named, a malformed report gives no labels", () => {
    expect(rerunLabels(report, { failedTests: ["zz"] })).toEqual(["unknown test"]);
    expect(rerunLabels("{", { failedTests: ["p25"] })).toEqual([]);
  });
});

describe("SMK-WINDOW: workflow wiring", () => {
  const wf = readFileSync(".github/workflows/staging-smoke.yml", "utf8");
  const cfg = readFileSync("playwright.staging-smoke.config.ts", "utf8");
  it("the full-evidence job runs only on full=yes and its name is not the click-path job's", () => {
    expect(wf).toContain("full: ${{ steps.verdict.outputs.full }}");
    expect(wf).toContain("name: staging smoke full evidence (every path ran green)");
    expect(wf).toContain("if: needs.smoke.outputs.full == 'yes'");
    expect("staging smoke full evidence".startsWith("staging smoke (")).toBe(false);
  });
  it("the rerun labels are read before the rerun; the JSON report is never uploaded", () => {
    expect(wf).toContain("RERUN_PATHS=$(node scripts/staging-smoke-verdict.mjs names test-results/staging-smoke-report/report.json)");
    expect(wf.indexOf("RERUN_PATHS=")).toBeLessThan(wf.indexOf("name: Rerun the failed click paths once"));
    expect(cfg).toContain('["json", { outputFile: "test-results/staging-smoke-report/report.json" }]');
    expect(wf).not.toMatch(/path: test-results\/staging-smoke-report/);
  });
  it("no path, retry or window changed: one rerun only, retries 0", () => {
    expect(cfg).toContain("retries: 0");
    expect(wf.match(/--last-failed/g)?.length).toBe(1);
  });
});
