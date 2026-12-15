import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as host from "../../scripts/staging-smoke-host-ready.mjs";

// SMK-HOST-LAG (placed by `po` 2026-12-15 07:42, decision 3 on #2623). Evidence: R6 windows 13 and 14 passed the
// readiness rule although their pg_cron jobs started up to 9.6 s and 9.0 s late, and window 15's stall minute (05:41
// UTC, jobs 7.0 s late) began right after the paths, so `host-after` said «0 of 28 minutes bad».
//   1. a minute is clean only if both jobs also START within 2 s of the minute (same rule in host-ready and host-after);
//   2. host-after reads once more after 2 minutes and also judges the minute the paths ended in and the one after it;
//   3. one log-only timing line per `openShift` of the staging smoke.
// Times below are synthetic; the delays are the measured ones.

const JOBS = [3, 5];
type Row = { jobid: number; status: string; start_time: string; end_time: string | null };
const run = (jobid: number, hhmm: string, lag = 0.4, secs = 1): Row => {
  const start = Date.parse(`2026-12-15T${hhmm}:00.000Z`) + lag * 1000;
  return { jobid, status: "succeeded", start_time: new Date(start).toISOString(), end_time: new Date(start + secs * 1000).toISOString() };
};
const clean = (mins: string[]) => mins.flatMap((m) => JOBS.map((j) => run(j, m)));

describe("SMK-HOST-LAG: a late start makes the minute bad", () => {
  const now = "2026-12-15T05:43:20Z"; // last 3 finished minutes: 05:40, 05:41, 05:42
  const withLag = (lag: number, job = 5) => [...clean(["05:40", "05:42"]), ...JOBS.map((j) => run(j, "05:41", j === job ? lag : 0.4))];

  it("jobs that start 7.0, 9.0 or 9.6 s late but succeed → not ready, the minute is named", () => {
    for (const lag of [7.0, 9.0, 9.6]) {
      const r = host.hostReady({ rows: withLag(lag), jobs: JOBS, now });
      expect(r.ready, `${lag} s`).toBe(false);
      expect(r.bad).toEqual(["05:41"]);
    }
  });
  it("one late job of the two is enough, whichever it is", () => {
    for (const job of JOBS) expect(host.hostReady({ rows: withLag(2.5, job), jobs: JOBS, now }).ready).toBe(false);
  });
  it("edge: exactly 2 s is clean, 2.001 s is not", () => {
    expect(host.hostReady({ rows: withLag(2), jobs: JOBS, now }).ready).toBe(true);
    expect(host.hostReady({ rows: withLag(2.001), jobs: JOBS, now }).ready).toBe(false);
  });
  it("host-after uses the same rule: the late minute counts as bad during the paths", () => {
    const w = host.windowMinutes({ rows: withLag(7), jobs: JOBS, from: "2026-12-15T05:40:10Z", to: "2026-12-15T05:43:05Z" });
    expect(w).toEqual({ ok: true, minutes: 3, bad: ["05:41"] });
  });
});

describe("SMK-HOST-LAG: host-after reads once more after 2 minutes (log only)", () => {
  const times = { checked: "2026-12-15T05:12:05Z", from: "2026-12-15T05:13:30Z", to: "2026-12-15T05:15:58Z" };
  const all = ["05:11", "05:12", "05:13", "05:14", "05:15", "05:16", "05:17"];
  const answer = (now: string, rows: Row[]) => ({ now, jobs: JOBS, rows });
  /** Runs the report with the given answers in order and records the sleeps and the queried times. */
  async function report(answers: unknown[]) {
    const sleeps: number[] = [];
    const since: string[] = [];
    const r = await host.windowReport({
      ...times,
      query: async (s: string) => {
        since.push(s);
        const a = answers[since.length - 1];
        if (a instanceof Error) throw a;
        return a as ReturnType<typeof host.runQuery>;
      },
      sleep: async (ms: number) => void sleeps.push(ms),
    });
    return { r, sleeps, since };
  }

  it("window 15: the stall begins in the minute after the paths → the second read names it, apart from the paths", async () => {
    const early = clean(["05:11", "05:12", "05:13", "05:14", "05:15"]);
    const late = [...clean(all.filter((m) => m !== "05:16")), ...JOBS.map((j) => run(j, "05:16", 7))];
    const { r, sleeps, since } = await report([answer("2026-12-15T05:16:10Z", early), answer("2026-12-15T05:18:12Z", late)]);
    expect(r.paths).toEqual({ ok: true, minutes: 2, bad: [] });
    expect(r.after).toEqual({ ok: true, minutes: 2, bad: ["05:16"] });
    expect(r.gap.ok).toBe(true);
    expect(r.read).toBe(2);
    expect(sleeps).toEqual([120_000]);
    expect(since).toHaveLength(2); // exactly one re-read, never a loop
    expect(since[0]).toBe("2026-12-15T05:11:05.000Z");
  });
  it("window 12: the first read falls into a stall and fails → the second read answers", async () => {
    for (const first of [{ error: "psql exit 2" }, new Error("boom")]) {
      const { r } = await report([first, answer("2026-12-15T05:18:12Z", clean(all))]);
      expect(r.paths).toEqual({ ok: true, minutes: 2, bad: [] });
      expect(r.read).toBe(2);
    }
  });
  it("the second read fails → the first read stands, and minutes it could not see are unreadable, never «0 bad»", async () => {
    const { r } = await report([answer("2026-12-15T05:16:10Z", clean(all.slice(0, 5))), { error: "psql exit 2" }]);
    expect(r.paths).toEqual({ ok: true, minutes: 2, bad: [] });
    expect(r.after.ok).toBe(false);
    expect(r.read).toBe(1);
  });
  it("both reads fail → everything unreadable", async () => {
    const { r } = await report([{ error: "x" }, { error: "x" }]);
    expect([r.paths.ok, r.gap.ok, r.after.ok, r.read]).toEqual([false, false, false, 0]);
  });
  it("a read whose jobs are not found is no answer", async () => {
    const { r } = await report([answer("2026-12-15T05:16:10Z", clean(all.slice(0, 5))), { now: "2026-12-15T05:18:12Z", jobs: [], rows: [] }]);
    expect(r.read).toBe(1);
  });
});

describe("SMK-HOST-LAG: openShift timing line of the staging smoke", () => {
  const spec = readFileSync("tests/staging-smoke/founder-click-paths.spec.ts", "utf8");
  it("the smoke opens every shift through the timed wrapper, which logs and changes nothing else", () => {
    expect(spec).toMatch(/openShift as openShiftUntimed/);
    const start = spec.indexOf("async function openShift(");
    expect(start).toBeGreaterThan(0);
    const body = spec.slice(start, spec.indexOf("\n}\n", start));
    expect(body).toMatch(/await openShiftUntimed\(page, date, station, shift\);/);
    expect(body).toMatch(/finally/); // a failed open is timed too, and its error passes through unchanged
    expect(body).not.toMatch(/catch|expect\(|retry/);
    expect(body).toMatch(/\[smoke-action\][^\n]*openShift/);
    expect(spec.match(/openShiftUntimed\(/g)).toHaveLength(1);
  });
});
