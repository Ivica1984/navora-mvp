import { describe, expect, it } from "vitest";
// SMK-HOST-READY red probe (eng, 2026-12-14 21:10 CET; brief draft). Expected RED on recovery/main `317bd7da`: the
// module does not exist yet. The readiness rule is a fixed, checkable rule (no AI): a minute is clean when each of
// the every-minute pg_cron jobs has exactly one finished run that started in it, status `succeeded`, duration ≤ 30 s;
// the host is ready when the last 3 finished minutes before `now` are clean. Anything unreadable is not ready.
// The function name and shape are a proposal and may change with the `po` contract. Do not merge.
// (package: the `@ts-expect-error` of the probe is gone because the module now exists; no case changed)
import { hostReady } from "../../scripts/staging-smoke-host-ready.mjs";

const JOBS = [11, 12];
const now = "2026-12-14T20:10:20Z"; // last 3 finished minutes: 20:07, 20:08, 20:09
type Row = { jobid: number; status: string; start_time: string; end_time: string | null };
const run = (jobid: number, minute: string, secs = 2, status = "succeeded"): Row => {
  const start = new Date(`2026-12-14T20:${minute}:00.500Z`);
  return { jobid, status, start_time: start.toISOString(), end_time: new Date(start.getTime() + secs * 1000).toISOString() };
};
const clean = (minutes: string[]) => minutes.flatMap((m) => JOBS.map((j) => run(j, m)));

describe("SMK-HOST-READY readiness rule", () => {
  it("3 clean minutes → ready, and the clean minutes are named", () => {
    const r = hostReady({ rows: clean(["07", "08", "09"]), jobs: JOBS, now });
    expect(r.ready).toBe(true);
    expect(r.clean).toEqual(["20:07", "20:08", "20:09"]);
    expect(r.bad).toEqual([]);
  });
  it("a failed run among the last 3 minutes → not ready", () => {
    const rows = [...clean(["07", "09"]), run(11, "08"), run(12, "08", 2, "failed")];
    const r = hostReady({ rows, jobs: JOBS, now });
    expect(r.ready).toBe(false);
    expect(r.bad).toEqual(["20:08"]);
  });
  it("a missing run (job did not start in a minute) → not ready", () => {
    const rows = [...clean(["07", "09"]), run(11, "08")];
    expect(hostReady({ rows, jobs: JOBS, now }).ready).toBe(false);
  });
  it("a run longer than 30 s → not ready; exactly 30 s is still clean", () => {
    const slow = [...clean(["07", "08"]), run(11, "09"), run(12, "09", 31)];
    expect(hostReady({ rows: slow, jobs: JOBS, now }).ready).toBe(false);
    const edge = [...clean(["07", "08"]), run(11, "09"), run(12, "09", 30)];
    expect(hostReady({ rows: edge, jobs: JOBS, now }).ready).toBe(true);
  });
  it("two runs of one job in one minute or an unfinished run → not ready", () => {
    const twice = [...clean(["07", "08", "09"]), run(11, "08")];
    expect(hostReady({ rows: twice, jobs: JOBS, now }).ready).toBe(false);
    const open = [...clean(["07", "08"]), run(11, "09"), { ...run(12, "09"), end_time: null }];
    expect(hostReady({ rows: open, jobs: JOBS, now }).ready).toBe(false);
  });
  it("the running minute (20:10) does not count; older clean minutes do not replace a bad recent one", () => {
    const rows = [...clean(["05", "06", "07", "09", "10"]), run(11, "08")];
    expect(hostReady({ rows, jobs: JOBS, now }).ready).toBe(false);
  });
  it("fail closed: a query error, no rows, or no job ids → not ready", () => {
    expect(hostReady({ error: "connection refused", rows: clean(["07", "08", "09"]), jobs: JOBS, now }).ready).toBe(false);
    expect(hostReady({ rows: [], jobs: JOBS, now }).ready).toBe(false);
    expect(hostReady({ rows: clean(["07", "08", "09"]), jobs: [], now }).ready).toBe(false);
    expect(hostReady({ rows: "garbage", jobs: JOBS, now }).ready).toBe(false);
  });
});
