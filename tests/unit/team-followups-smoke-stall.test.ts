// TEAM-FOLLOWUPS (founder order #3011): AUT-427 (a). A fixed check joins each red click-path test of a staging-smoke
// run with the 57014 lines of the same window: one verdict per test (stall, not stall, unknown). Log only: the verdict
// step never decides the job. Without a 57014 source every red test is «unknown», never «not stall».
// Synthetic report and lines only.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { STALL_AFTER_MS, STALL_WINDOW_MS, redSteps, stallLines, stallVerdicts, summaryText } from "../../scripts/staging-smoke-stall.mjs";

const report = {
  suites: [{
    suites: [{
      specs: [
        { id: "1", title: "path 24: carer opens /field (synthetic)", tests: [{ results: [{ status: "failed", startTime: "2026-12-26T10:00:00.000Z", duration: 90_000 }] }] },
        { id: "2", title: "path 25: day proposal", tests: [{ results: [{ status: "timedOut", startTime: "2026-12-26T10:10:00.000Z", duration: 120_000 }] }] },
        { id: "3", title: "path 3: green", tests: [{ results: [{ status: "passed", startTime: "2026-12-26T10:20:00.000Z", duration: 1_000 }] }] },
      ],
    }],
  }],
};

describe("AUT-427 (a): 57014 join of red click paths", () => {
  it("red steps: the failed and timed-out tests with their end time, green ones not", () => {
    expect(redSteps(report)).toEqual([
      { label: "path 24", end: "2026-12-26T10:01:30.000Z" },
      { label: "path 25", end: "2026-12-26T10:12:00.000Z" },
    ]);
    expect(redSteps("not json")).toEqual([]);
  });

  it("window: a 57014 line within 60 s before the end (or 5 s after) is a stall; elsewhere not", () => {
    expect(STALL_WINDOW_MS).toBe(60_000);
    expect(STALL_AFTER_MS).toBe(5_000);
    const lines = stallLines([
      JSON.stringify({ at: "2026-12-26T10:01:00.000Z", code: "57014" }), // 30 s before path 24's end
      JSON.stringify({ at: "2026-12-26T10:05:00.000Z", code: "57014" }), // outside both windows
      JSON.stringify({ at: "2026-12-26T10:11:59.000Z", code: "42501" }), // another code is ignored
    ].join("\n"));
    expect(stallVerdicts(redSteps(report), lines).map((v: { verdict: string }) => v.verdict)).toEqual(["stall", "not stall"]);
  });

  it("no source, or a broken one: every red step is «unknown», never «not stall»", () => {
    expect(stallLines(null)).toBeNull();
    expect(stallLines('{"at": "2026-12-26T10:01:00Z", "code": "57014"}\nbroken')).toBeNull();
    expect(stallVerdicts(redSteps(report), null).map((v: { verdict: string }) => v.verdict)).toEqual(["unknown", "unknown"]);
    expect(summaryText(stallVerdicts(redSteps(report), null), false)).toMatch(/no 57014 source in CI/);
  });

  it("the summary names only the «path N» label, the end time and the verdict (no path text)", () => {
    const text = summaryText(stallVerdicts(redSteps(report), []), true);
    expect(text).toContain("- path 24 ended 2026-12-26T10:01:30.000Z: not stall");
    expect(text).not.toMatch(/carer opens|synthetic|day proposal/);
  });

  it("the workflow step is log only (the script never exits non-zero) and reads the first run's report before a rerun", () => {
    const wf = readFileSync(".github/workflows/staging-smoke.yml", "utf8");
    const step = wf.slice(wf.indexOf("- name: 57014 join of red click paths (log only)"));
    expect(step).toMatch(/^- name: 57014 join[^\n]*\n\s+if:[^\n]*\n\s+run: node scripts\/staging-smoke-stall\.mjs/);
    expect(wf.indexOf("57014 join of red click paths")).toBeLessThan(wf.indexOf("Rerun the failed click paths once"));
    expect(wf.slice(wf.indexOf("- name: Staging smoke verdict"), wf.indexOf("- name: Staging smoke verdict") + 900)).not.toMatch(/stall/i);
  });
});
