import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * SIG-RUN-ISOLATE-F1-FLAKE (`po` 2026-12-07 20:39; `ci` 47897030367 on 3ac02c11, e2e `sig-run-isolate-f1.spec.ts:34`).
 * The scheduled signal run keeps an organisation's SIG1 lock at run level after that organisation's evaluation failed
 * (SIG-RUN-ISOLATE B5). A page read in that window skips the organisation and returns its rows as current, so the e2e
 * fixture must keep the scheduler out of the check. This guards the fixture's order (source check; the behaviour itself
 * runs in the `e2e` and `ui-screenshots` jobs, where pg_cron exists): the job is paused and the wait for in-flight runs
 * happens before the fault trigger is created, the job is resumed when installing fails and at the end of `restore`.
 */
const src = readFileSync("tests/e2e/support/sig-run-isolate-f1.ts", "utf8");
const fnBody = (name: string) => {
  const start = src.indexOf(`export function ${name}(`);
  expect(start, `${name} exists`).toBeGreaterThanOrEqual(0);
  const end = src.indexOf("\n}\n", start);
  return src.slice(start, end);
};

describe("SIG-RUN-ISOLATE-F1-FLAKE: the fault fixture keeps the scheduler out of the page read", () => {
  it("installFault pauses the scheduler before the trigger and resumes it when installing fails", () => {
    const body = fnBody("installFault");
    const pause = body.indexOf("pauseScheduler()");
    const trigger = body.indexOf("installFaultTrigger()");
    expect(pause).toBeGreaterThanOrEqual(0);
    expect(trigger).toBeGreaterThan(pause);
    expect(body.slice(body.indexOf("catch"))).toContain("resumeScheduler()");
  });

  it("pauseScheduler sets the job inactive and waits for the SIG1 lock of A, a running scheduler statement and job runs", () => {
    const body = fnBody("pauseScheduler");
    expect(body.indexOf("setSchedulerActive(false)")).toBeLessThan(body.indexOf("pg_locks"));
    expect(body).toContain("hashtext('navora.sig1')");
    expect(body).toContain("hashtext('${ORG_A}')");
    expect(body).toContain("private.evaluate_all_signals()");
    expect(body).toContain("cron.job_run_details");
    // Fails with a message instead of continuing into a racy read.
    expect(body).toMatch(/raise exception 'SIG-RUN-ISOLATE-F1 e2e: scheduler paused, but after 20 s %'/);
    expect(src).toContain("cron.alter_job(j.jobid, active := ${active})");
    expect(src).toContain('const SCHEDULER_JOB = "navora-sig1-signals"');
  });

  it("restore removes the fault and resumes the scheduler in finally", () => {
    const body = fnBody("restore");
    expect(body).toContain("drop trigger if exists");
    const fin = body.indexOf("finally");
    expect(fin).toBeGreaterThan(body.indexOf("private.evaluate_signals"));
    expect(body.slice(fin)).toContain("resumeScheduler()");
  });
});
