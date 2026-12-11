import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { verdict } from "../../scripts/staging-smoke-verdict.mjs";

// SMK-WINDOW red probe (do not merge). Contract proposal by `eng` on #2468 (2026-12-11 03:41), item approved by `po`
// 2026-12-11 02:39 (AUT-370, `aia` 165), placed after the TEAM acceptance. These cases are expected RED on the base:
//   (i)  a path left out only because of its Zurich day window is «not run (window)», not a failure: when every path
//        that ran is green, the state is `not-run-window` and the job succeeds (with a warning naming the paths);
//        a red path stays red, a missing precondition stays non-green.
//   (ii) delivery or acceptance needs one run in which every path ran: the verdict carries `full` and the job writes
//        `full=yes|no` to GITHUB_OUTPUT and the summary. Only a plain `green` (every path ran and is green) is full.
// No path, assertion or window is removed by this change; only the job conclusion of the window-only case changes.

const sha = "1aeb5459f0c3d2e1b4a5968778695a4b3c2d1e0f";
const sha2 = "de0d10f5a1b2c3d4e5f60718293a4b5c6d7e8f90";
const window = "path 23, path 24";

type V = ReturnType<typeof verdict> & { full?: boolean };
const v = (input: Parameters<typeof verdict>[0]) => verdict(input) as V;

describe("SMK-WINDOW (i): a window-only gap is «not run», not a failure", () => {
  it("every path that ran is green, some left out by window → not-run-window, job success", () => {
    const r = v({ paths: "success", before: sha, after: sha, outside: window });
    expect(r.state).toBe("not-run-window");
    expect(r.green).toBe(true);
    expect(r.full).toBe(false);
    expect(r.message).toMatch(/path 23, path 24/);
    expect(r.message).toMatch(/kein Liefernachweis/);
  });
  it("green after one proven-deploy rerun plus a window gap → not-run-window, never full", () => {
    const r = v({ paths: "failure", rerun: "success", before: sha, after: sha2, failed: 1, outside: window });
    expect(r.state).toBe("not-run-window");
    expect(r.green).toBe(true);
    expect(r.full).toBe(false);
  });
  it("a red path that ran stays red, also with a window gap", () => {
    const r = v({ paths: "failure", before: sha, after: sha, failed: 1, outside: window });
    expect(r.state).toBe("red");
    expect(r.green).toBe(false);
    expect(r.full).toBe(false);
  });
  it("a missing precondition stays non-green, also with a window gap", () => {
    const r = v({ paths: "success", before: sha, after: sha, outside: window, missing: "SMOKE_X", skipped: "path 9" });
    expect(r.state).toBe("precondition-missing");
    expect(r.green).toBe(false);
    expect(r.full).toBe(false);
  });
});

describe("SMK-WINDOW (ii): only a run in which every path ran and is green is full evidence", () => {
  it("plain green on the first run → full", () => {
    const r = v({ paths: "success", before: sha, after: sha });
    expect(r.state).toBe("green");
    expect(r.full).toBe(true);
  });
  it("green after one proven-deploy rerun, nothing left out → full (same rule as today's green)", () => {
    const r = v({ paths: "failure", rerun: "success", before: sha, after: sha2, failed: 2 });
    expect(r.state).toBe("green");
    expect(r.full).toBe(true);
  });
  it("a selection of paths is never full", () => {
    const r = v({ paths: "success", before: sha, after: sha, selected: "path 1" });
    expect(r.state).toBe("green-selected");
    expect(r.full).toBe(false);
  });
  it("red is never full", () => {
    expect(v({ paths: "failure", before: sha, after: sha, failed: 1 }).full).toBe(false);
    expect(v({ paths: "skipped" }).full).toBe(false);
  });
});

describe("SMK-WINDOW: job output (script run as in the workflow)", () => {
  const run = (env: Record<string, string>) => {
    const dir = mkdtempSync(join(tmpdir(), "smk-window-"));
    const out = join(dir, "out");
    const summary = join(dir, "summary");
    writeFileSync(out, "");
    writeFileSync(summary, "");
    let code = 0;
    try {
      execFileSync(process.execPath, ["scripts/staging-smoke-verdict.mjs"], {
        env: { PATH: process.env.PATH ?? "", GITHUB_OUTPUT: out, GITHUB_STEP_SUMMARY: summary, NODE_ENV: "test", ...env } as NodeJS.ProcessEnv,
        stdio: "pipe",
      });
    } catch (e) {
      code = (e as { status?: number }).status ?? 1;
    }
    return { code, out: readFileSync(out, "utf8"), summary: readFileSync(summary, "utf8") };
  };

  it("window-only gap: exit 0, state=not-run-window, full=no, summary says no delivery evidence", () => {
    const r = run({ PATHS_OUTCOME: "success", SERVED_BEFORE: sha, SERVED_AFTER: sha, OUTSIDE_PATHS: window });
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/^state=not-run-window$/m);
    expect(r.out).toMatch(/^full=no$/m);
    expect(r.summary).toMatch(/full=no/);
    expect(r.summary).toMatch(/kein Liefernachweis/);
  });
  it("plain green: exit 0, full=yes", () => {
    const r = run({ PATHS_OUTCOME: "success", SERVED_BEFORE: sha, SERVED_AFTER: sha });
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/^state=green$/m);
    expect(r.out).toMatch(/^full=yes$/m);
  });
  it("red with a window gap: exit 1, full=no", () => {
    const r = run({ PATHS_OUTCOME: "failure", SERVED_BEFORE: sha, SERVED_AFTER: sha, FAILED_PATHS: "1", OUTSIDE_PATHS: window });
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/^state=red$/m);
    expect(r.out).toMatch(/^full=no$/m);
  });
});
