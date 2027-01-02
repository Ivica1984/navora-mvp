import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { goOnSummary } from "../../scripts/staging-smoke-go-on.mjs";
import { verdict } from "../../scripts/staging-smoke-verdict.mjs";
import {
  PATH_NEEDS,
  SIGN_IN_CHECK,
  appendLedger,
  blockedBy,
  gate,
  ledgerStates,
  notRunMessage,
  pathLabel,
  readLedger,
  resetLedger,
  smokeGlobalTimeout,
  type PathState,
} from "../staging-smoke/go-on";

// SMK-GO-ON (brief docs/agents/briefs/SMK-GO-ON.md, `po` 2026-12-18 13:39): the smoke goes on after a red path; a path
// that needs a failed or not-run path fails «not run, because path N failed»; the run stays red; full=yes only when
// every path ran green; the job limit does not grow.

const root = join(__dirname, "..", "..");
const spec = readFileSync(join(root, "tests", "staging-smoke", "founder-click-paths.spec.ts"), "utf8");
const titles = [...spec.matchAll(/^test\("([^"]+)"/gm)].map((m) => m[1]);
const labels = titles.map(pathLabel);
const states = (entries: Array<[string, PathState]>) => new Map<string, PathState>(entries);
const ledger = () => join(mkdtempSync(join(tmpdir(), "smk-go-on-")), "paths.jsonl");

describe("SMK-GO-ON: unit cases of the brief", () => {
  it("(1) path A red, path B independent → B runs", () => {
    // path 7 red; path 8 (its own planning inputs and split type) needs only the sign-in check.
    const s = states([[SIGN_IN_CHECK, "passed"], ["path 7", "failed"]]);
    expect(blockedBy("path 8", s)).toBeNull();
    expect(blockedBy("path 13", s)).toBeNull();
    // path 19 red: the clean-up path 21 still runs.
    expect(blockedBy("path 21", states([[SIGN_IN_CHECK, "passed"], ["path 19", "failed"], ["path 20", "not-run"]]))).toBeNull();
  });

  it("(2) path A red, path C depends on A → C «not run, because path A failed»", () => {
    const b = blockedBy("path 12", states([[SIGN_IN_CHECK, "passed"], ["path 7", "failed"]]));
    expect(b).toEqual({ by: "path 7", why: "failed" });
    expect(notRunMessage("path 12", b!)).toBe("path 12: not run, because path 7 failed");
    const c = blockedBy("path 20", states([[SIGN_IN_CHECK, "passed"], ["path 19", "failed"]]));
    expect(notRunMessage("path 20", c!)).toBe("path 20: not run, because path 19 failed");
  });

  it("(3) all green → nothing blocks, and the verdict is green with full=yes as today", () => {
    const all = states(labels.map((l) => [l, "passed"]));
    for (const l of labels) expect(blockedBy(l, all), l).toBeNull();
    const v = verdict({ paths: "success", before: "a".repeat(40), after: "a".repeat(40) });
    expect([v.state, v.full]).toEqual(["green", true]);
  });

  it("(4) one red → the run is red and full=no (the verdict table is unchanged)", () => {
    const v = verdict({ paths: "failure", before: "a".repeat(40), after: "a".repeat(40), failed: 1 });
    expect([v.state, v.green, v.full]).toEqual(["red", false, false]);
  });
});

describe("SMK-GO-ON: the ledger", () => {
  it("a failed sign-in check blocks every path, the not-run cause is named along a chain", () => {
    const s = states([[SIGN_IN_CHECK, "failed"]]);
    for (const l of labels.filter((x) => x !== SIGN_IN_CHECK)) expect(blockedBy(l, s)?.by, l).toBe(SIGN_IN_CHECK);
    const chain = states([[SIGN_IN_CHECK, "passed"], ["path 19", "not-run"]]);
    expect(notRunMessage("path 20", blockedBy("path 20", chain)!)).toBe("path 20: not run, because path 19 did not run");
  });

  it("a needed path that is not in this invocation (not selected, outside its window, green before the rerun) blocks nothing", () => {
    expect(blockedBy("path 12", states([[SIGN_IN_CHECK, "passed"]]))).toBeNull();
    expect(blockedBy("path 12", states([]))).toBeNull();
  });

  it("a start without an end (worker lost) and an unreadable ledger block (fail closed)", () => {
    expect(blockedBy("path 20", states([[SIGN_IN_CHECK, "passed"], ["path 19", "unfinished"]]))?.why).toBe("unfinished");
    expect(ledgerStates("{not json\n")).toBeNull();
    expect(ledgerStates('{"label":"path 1","event":"odd"}\n')).toBeNull();
    expect(blockedBy("path 1", null)).toEqual({ by: SIGN_IN_CHECK, why: "unreadable" });
    expect(readLedger(join(tmpdir(), "smk-go-on-missing", "none.jsonl"))).toBeNull();
  });

  it("gate records start, blocked and end; a blocked path reads as not run for the paths after it", () => {
    const f = ledger();
    resetLedger(f);
    expect(gate("staging is up and each demo account can sign in", f)).toBeNull();
    appendLedger({ label: SIGN_IN_CHECK, event: "end", status: "passed" }, f);
    expect(gate("path 19: station lead …", f)).toBeNull();
    appendLedger({ label: "path 19", event: "end", status: "timedOut" }, f);
    expect(gate("path 20: staff member …", f)).toBe("path 20: not run, because path 19 failed");
    appendLedger({ label: "path 20", event: "end", status: "failed" }, f);
    expect(gate("path 21: station lead of Rhein 1 …", f)).toBeNull();
    expect(readLedger(f)).toEqual(states([[SIGN_IN_CHECK, "passed"], ["path 19", "failed"], ["path 20", "not-run"], ["path 21", "unfinished"]]));
    resetLedger(f);
    expect(readLedger(f)).toEqual(states([]));
  });

  it("an unknown label throws: a new path must name what it needs", () => {
    expect(() => blockedBy("path 99", states([]))).toThrow(/PATH_NEEDS/);
  });
});

describe("SMK-GO-ON: the click-path file", () => {
  it("every test has an entry, and every needed path stands earlier in file order", () => {
    expect(new Set(labels).size).toBe(labels.length);
    expect(Object.keys(PATH_NEEDS).sort()).toEqual([...labels].sort());
    for (const [i, l] of labels.entries()) {
      for (const dep of PATH_NEEDS[l]) expect(labels.indexOf(dep), `${l} needs ${dep}`).toBeGreaterThanOrEqual(0);
      for (const dep of PATH_NEEDS[l]) expect(labels.indexOf(dep), `${l} needs ${dep}, which must run before it`).toBeLessThan(i);
    }
  });

  it("names the two data dependences read in the code", () => {
    expect(spec).toContain("path 12 needs the home's Wochensoll (path 7)");
    expect(PATH_NEEDS["path 12"]).toContain("path 7");
    expect(PATH_NEEDS["path 20"]).toContain("path 19");
    expect(PATH_NEEDS["path 21"]).toEqual([SIGN_IN_CHECK]);
  });

  it("runs in default mode with the gate before each test; it never skips a path (a skip would leave the --last-failed set)", () => {
    expect(spec).not.toMatch(/mode: "serial"/);
    expect(spec).toContain('test.describe.configure({ mode: "default" });');
    expect(spec).toMatch(/test\.beforeEach\(async \(\{\}, info\) => \{\n {2}const notRun = gate\(info\.title\);\n {2}if \(notRun\) \{[\s\S]{0,80}throw new Error\(notRun\);/);
    expect(spec).toContain('appendLedger({ label: pathLabel(info.title), event: "end", status: info.status ?? "unknown" });');
    expect(spec).not.toMatch(/test\.skip\(|test\.fixme\(|test\.only\(/);
  });

  it("the config keeps one worker, file order and no retries, and sets the ledger setup and the global limit", () => {
    const config = readFileSync(join(root, "playwright.staging-smoke.config.ts"), "utf8");
    expect(config).toContain("fullyParallel: false,");
    expect(config).toContain("workers: 1,");
    expect(config).toContain("retries: 0,");
    expect(config).toContain("timeout: 180_000,");
    expect(config).toContain('globalSetup: "./tests/staging-smoke/go-on-setup.ts",');
    expect(config).toContain("globalTimeout: smokeGlobalTimeout(process.env, Date.now()),");
  });
});

describe("SMK-GO-ON: the job limit does not grow; the paths end inside it", () => {
  const wf = readFileSync(join(root, ".github", "workflows", "staging-smoke.yml"), "utf8");
  const job = wf.slice(wf.indexOf("\n  smoke:\n"), wf.indexOf("\n  full:"));

  it("timeout-minutes of the click-path job is still 90, and the deadline step uses the same 90 as its first step", () => {
    expect(job).toMatch(/\n {4}timeout-minutes: 90 /);
    const steps = job.slice(job.indexOf("\n    steps:\n"));
    const first = steps.indexOf("\n      - ");
    const deadline = steps.indexOf("- name: Deadline of the click paths");
    expect(deadline).toBe(first + 7);
    expect(steps).toContain('run: echo "SMOKE_PATHS_DEADLINE_MS=$(( ( $(date +%s) + 90 * 60 - 180 ) * 1000 ))" >> "$GITHUB_ENV"');
  });

  it("smokeGlobalTimeout: none locally, the rest of the time in CI, 1 ms when the deadline passed or is malformed", () => {
    expect(smokeGlobalTimeout({}, 1_000)).toBe(0);
    expect(smokeGlobalTimeout({ SMOKE_PATHS_DEADLINE_MS: "" }, 1_000)).toBe(0);
    expect(smokeGlobalTimeout({ SMOKE_PATHS_DEADLINE_MS: "5000000" }, 1_000_000)).toBe(4_000_000);
    expect(smokeGlobalTimeout({ SMOKE_PATHS_DEADLINE_MS: "5000" }, 9_000)).toBe(1);
    expect(smokeGlobalTimeout({ SMOKE_PATHS_DEADLINE_MS: "soon" }, 9_000)).toBe(1);
  });
});

describe("SMK-GO-ON: the log line names by path what did not run (log only)", () => {
  const spec = (title: string) => ({ title, tests: [] });
  const report = { suites: [{ specs: [], suites: [{ specs: ["staging is up and each demo account can sign in", "path 7: a", "path 12: b", "path 19: c", "path 20: d", "path 21: e", "path 22: f"].map(spec) }] }] };
  const lines = (...e: object[]) => e.map((x) => JSON.stringify(x)).join("\n");

  it("held back, not finished at the limit, never started", () => {
    const s = goOnSummary(lines(
      { label: SIGN_IN_CHECK, event: "start" }, { label: SIGN_IN_CHECK, event: "end", status: "passed" },
      { label: "path 7", event: "start" }, { label: "path 7", event: "end", status: "failed" },
      { label: "path 12", event: "start" }, { label: "path 12", event: "blocked", by: "path 7" }, { label: "path 12", event: "end", status: "failed" },
      { label: "path 19", event: "start" }, { label: "path 19", event: "end", status: "passed" },
      { label: "path 20", event: "start" }, { label: "path 20", event: "end", status: "passed" },
      { label: "path 21", event: "start" }, { label: "path 21", event: "end", status: "interrupted" },
    ), report);
    expect(s.held).toEqual(["path 12 (path 7)"]);
    expect(s.unfinished).toEqual(["path 21"]);
    expect(s.notStarted).toEqual(["path 22"]);
    expect(s.line).toBe("SMK-GO-ON: not run, because a needed path failed or did not run: path 12 (path 7); did not finish (job limit or lost worker): path 21; did not start: path 22");
  });

  it("all finished: one plain line; an unreadable report or ledger says the list may be incomplete", () => {
    const all = ["sign-in check", "path 7", "path 12", "path 19", "path 20", "path 21", "path 22"]
      .flatMap((l) => [{ label: l, event: "start" }, { label: l, event: "end", status: "passed" }]);
    expect(goOnSummary(lines(...all), report).line).toBe("SMK-GO-ON: every path of this invocation started and finished; none was held back");
    expect(goOnSummary(lines(...all), "").line).toContain("not fully readable");
    expect(goOnSummary("{bad", report).line).toContain("not fully readable");
  });
});
