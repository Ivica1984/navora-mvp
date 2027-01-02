import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// #635 (ADR-113, ADR-292): the e2e run-day guard. Clock replaced through E2E_GUARD_NOW; no sleeping (E2E_GUARD_DRY_RUN).
const SCRIPT = join(process.cwd(), "scripts/ci-e2e-day-guard.sh");

// ADR-292 (#3028): measured on GitHub Actions, 2026-12-26 (the slowest of the green e2e jobs of that day).
// Run 51961087100, job 160654284591: seed 14:27:32Z to guard check 15:10:36Z, job 14:27:11Z to 15:10:49Z.
const SLOWEST_SEED_TO_END_MIN = 43.1;
const SLOWEST_JOB_MIN = 43.6;
// Headroom the budget must keep above the slowest measured run, so the next slower run does not fail at once.
const HEADROOM = 1.25;

function run(mode: "wait" | "check", isoUtc: string, file: string, margin?: number): string {
  return execFileSync("bash", [SCRIPT, mode], {
    encoding: "utf8",
    env: {
      ...process.env,
      E2E_GUARD_NOW: String(Math.floor(Date.parse(isoUtc) / 1000)),
      E2E_GUARD_DRY_RUN: "1",
      E2E_DAY_FILE: file,
      ...(margin === undefined ? {} : { E2E_DAY_MARGIN_MIN: String(margin) }),
    },
  });
}

function waitSeconds(out: string): number {
  const m = /^WAIT (\d+)$/m.exec(out);
  if (!m) throw new Error(`no WAIT line in: ${out}`);
  return Number(m[1]);
}

const tmp = () => join(mkdtempSync(join(tmpdir(), "e2e-day-")), "day");

describe("ci-e2e-day-guard wait", () => {
  it("waits until 30 s after midnight Europe/Zurich when less than 60 min are left (CET)", () => {
    const f = tmp();
    const out = run("wait", "2026-10-28T22:50:00Z", f); // 23:50 CET
    expect(waitSeconds(out)).toBe(10 * 60 + 30);
    expect(out).toContain("e2e run day (Europe/Zurich): 2026-10-29");
  });

  it("uses the Zurich clock in summer time (CEST, UTC+2)", () => {
    const out = run("wait", "2026-06-30T21:45:00Z", tmp()); // 23:45 CEST
    expect(waitSeconds(out)).toBe(15 * 60 + 30);
    expect(out).toContain("2026-07-01");
  });

  it("does not wait with 60 min or more left, nor just after midnight", () => {
    expect(waitSeconds(run("wait", "2026-10-28T21:55:00Z", tmp()))).toBe(0); // 22:55 CET
    expect(waitSeconds(run("wait", "2026-10-28T22:00:00Z", tmp()))).toBe(0); // 23:00:00 CET, exactly 60 min left
    expect(waitSeconds(run("wait", "2026-10-28T23:00:30Z", tmp()))).toBe(0); // 00:00:30 CET
    expect(waitSeconds(run("wait", "2026-10-28T13:00:00Z", tmp()))).toBe(0); // 14:00 CET
  });

  it("#3028: a push at 23:20 or 23:40 CET now waits for midnight instead of running into it", () => {
    expect(waitSeconds(run("wait", "2026-10-28T22:00:01Z", tmp()))).toBe(3599 + 30); // 23:00:01 CET
    expect(waitSeconds(run("wait", "2026-10-28T22:20:00Z", tmp()))).toBe(40 * 60 + 30); // 23:20 CET
    // 23:40 CET: before ADR-292 the 20 min margin let this run start with 20 min left; seed to end takes ~43 min.
    expect(waitSeconds(run("wait", "2026-10-28T22:40:00Z", tmp()))).toBe(20 * 60 + 30);
  });

  it("the margin is configurable", () => {
    expect(waitSeconds(run("wait", "2026-10-28T22:25:00Z", tmp(), 40))).toBe(35 * 60 + 30); // 23:25 CET, 40 min
  });
});

describe("ci-e2e-day-guard check", () => {
  it("flags a run whose Zurich day changed and stays quiet otherwise", () => {
    const f = tmp();
    writeFileSync(f, "2026-10-28\n");
    expect(run("check", "2026-10-28T23:05:00Z", f)).toContain("CHANGED"); // 00:05 CET on the 29th
    expect(run("check", "2026-10-28T22:05:00Z", f)).not.toContain("CHANGED"); // 23:05 CET on the 28th
  });

  it("warns when seed to end took more than 3/4 of the margin (ADR-292) and stays quiet below", () => {
    const start = Math.floor(Date.parse("2026-10-28T12:00:00Z") / 1000);
    const f = tmp();
    writeFileSync(f, `2026-10-28\n${start}\n`);
    const slow = run("check", "2026-10-28T12:46:00Z", f); // 46 min > 45 min (3/4 of 60)
    expect(slow).toContain("NEAR-MARGIN");
    expect(slow).toContain("e2e seed to end: 2760s (margin 60 min)");
    expect(run("check", "2026-10-28T12:45:00Z", f)).not.toContain("NEAR-MARGIN"); // exactly 3/4
    expect(run("check", "2026-10-28T12:44:00Z", f)).not.toContain("NEAR-MARGIN");
  });

  it("wait records the start second that check measures from", () => {
    const f = tmp();
    run("wait", "2026-10-28T12:00:00Z", f); // 13:00 CET, no wait
    const out = run("check", "2026-10-28T12:30:00Z", f);
    expect(out).toContain("e2e seed to end: 1800s");
    expect(out).not.toContain("CHANGED");
  });

  it("a day-only file (older format) is still compared, without a duration", () => {
    const f = tmp();
    writeFileSync(f, "2026-10-28\n");
    const out = run("check", "2026-10-28T12:30:00Z", f);
    expect(out).toContain("e2e run day unchanged: 2026-10-28");
    expect(out).not.toContain("seed to end");
  });

  it("says nothing to compare when no day was recorded", () => {
    expect(run("check", "2026-10-28T23:05:00Z", join(tmp(), "missing"))).toContain("nothing to compare");
  });
});

// ADR-292 (#3028): the guard margin and the e2e job budget in both workflows must agree with each other and with the
// measured run. A change of one number without the other fails here, not at 23:45 on recovery/main.
describe("e2e budget agrees with the run-day guard (ADR-292)", () => {
  const script = readFileSync(SCRIPT, "utf8");
  const marginMatch = /margin="\$\{E2E_DAY_MARGIN_MIN:-(\d+)\}"/.exec(script);
  const margin = Number(marginMatch?.[1]);
  const longestWaitMin = margin + 0.5;

  it("the margin covers the slowest measured seed-to-end time with headroom", () => {
    expect(marginMatch).not.toBeNull();
    expect(margin).toBeGreaterThanOrEqual(SLOWEST_SEED_TO_END_MIN * HEADROOM);
  });

  for (const wf of [".github/workflows/ci.yml", ".github/workflows/ci-repeat.yml"]) {
    const text = readFileSync(join(process.cwd(), wf), "utf8");
    // The e2e job: from its key at two spaces to the next job key at two spaces.
    const job = /\n  e2e:\n([\s\S]*?)(?=\n  [a-z][a-z0-9-]*:\n|$(?![\s\S]))/.exec(text)?.[1] ?? "";
    const jobTimeout = Number(/^    timeout-minutes: (\d+)/m.exec(job)?.[1]);
    const guardStep = /- name: Run-day guard \(wait[^\n]*\n((?:        [^\n]*\n)+)/.exec(job)?.[1] ?? "";
    const guardTimeout = Number(/timeout-minutes: (\d+)/.exec(guardStep)?.[1]);

    it(`${wf}: the e2e job timeout covers the longest guard wait plus the slowest job with headroom`, () => {
      expect(job).toContain("scripts/ci-e2e-day-guard.sh wait");
      expect(job).not.toContain("E2E_DAY_MARGIN_MIN"); // one source: the script default
      expect(jobTimeout).toBeGreaterThanOrEqual(longestWaitMin + SLOWEST_JOB_MIN * HEADROOM);
    });

    it(`${wf}: the guard step has its own limit, above its longest sleep and below the job limit`, () => {
      expect(guardTimeout).toBeGreaterThanOrEqual(Math.ceil(longestWaitMin) + 1);
      expect(guardTimeout).toBeLessThan(jobTimeout);
    });

    it(`${wf}: the two #3028 runs (guard waited 19.3 and 14.4 min) fit with the slowest measured job`, () => {
      // Jobs 160840470196 (guard 22:41:13Z-23:00:30Z) and 160842335989 (22:46:06Z-23:00:30Z), cancelled at 50 min.
      expect(jobTimeout).toBeGreaterThan(19.3 + SLOWEST_JOB_MIN);
      expect(jobTimeout).toBeGreaterThan(14.4 + SLOWEST_JOB_MIN);
    });
  }
});
