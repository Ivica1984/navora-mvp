import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { verdict } from "../../scripts/staging-smoke-verdict.mjs";

// SMK-HOST-READY red probe (eng, 2026-12-14 21:10 CET; brief docs/agents/briefs/SMK-HOST-READY.md, status draft,
// not yet confirmed by `po`). Expected RED on recovery/main `317bd7da`: the verdict knows no host input and no state
// `host-not-ready`, and the workflow has no `host-ready` job. Controls (existing states without a host input) stay
// GREEN. The input name `hostReady` and the state name follow the draft and may change with the `po` contract.
// Do not merge.

const sha = "1aeb5459f0c3d2e1b4a5968778695a4b3c2d1e0f";
const sha2 = "de0d10f5a1b2c3d4e5f60718293a4b5c6d7e8f90";

type In = Parameters<typeof verdict>[0] & { hostReady?: string };
type Out = ReturnType<typeof verdict> & { state: string };
const v = (input: In) => verdict(input as Parameters<typeof verdict>[0]) as Out;

describe("SMK-HOST-READY: a host that is not ready gives its own non-green state (expected red)", () => {
  it("host not ready, click paths skipped → host-not-ready, never green, never full", () => {
    const r = v({ paths: "skipped", hostReady: "no" });
    expect(r.state).toBe("host-not-ready");
    expect(r.green).toBe(false);
    expect(r.full).toBe(false);
    expect(r.message).toMatch(/Host nicht bereit/);
    expect(r.message).toMatch(/kein Liefernachweis/);
  });
  it("fail closed: an empty host value (job output missing) is not ready", () => {
    const r = v({ paths: "skipped", hostReady: "" });
    expect(r.state).toBe("host-not-ready");
    expect(r.green).toBe(false);
  });
  it("whatever the path outcomes, host-not-ready never gives green or full=yes", () => {
    for (const paths of ["success", "failure", "cancelled", "skipped", ""]) {
      const r = v({ paths, rerun: paths === "failure" ? "success" : "", before: sha, after: sha2, failed: 1, hostReady: "no" });
      expect(r.state).toBe("host-not-ready");
      expect(r.green).toBe(false);
      expect(r.full).toBe(false);
    }
  });
  it("host not ready outranks a missing precondition and a window gap (no path ran at all)", () => {
    const r = v({ paths: "skipped", hostReady: "no", missing: "STAGING_SMOKE_X", skipped: "path 9", outside: "path 23" });
    expect(r.state).toBe("host-not-ready");
  });
});

describe("SMK-HOST-READY controls: a ready host leaves the decision table unchanged (expected green)", () => {
  it("ready + green first run → green, full", () => {
    const r = v({ paths: "success", before: sha, after: sha, hostReady: "yes" });
    expect(r.state).toBe("green");
    expect(r.full).toBe(true);
  });
  it("ready + red without deploy change → red", () => {
    const r = v({ paths: "failure", before: sha, after: sha, failed: 1, hostReady: "yes" });
    expect(r.state).toBe("red");
    expect(r.green).toBe(false);
  });
  it("ready + window gap → not-run-window, not full", () => {
    const r = v({ paths: "success", before: sha, after: sha, outside: "path 23", hostReady: "yes" });
    expect(r.state).toBe("not-run-window");
    expect(r.full).toBe(false);
  });
});

// Text slice of one top-level job of the workflow (2-space indent), like the other workflow-wiring tests.
function job(wf: string, name: string): string {
  const start = wf.indexOf(`\n  ${name}:\n`);
  if (start < 0) return "";
  const rest = wf.slice(start + 1);
  const next = rest.slice(1).search(/\n  [a-z][a-z0-9-]*:\n/);
  return next < 0 ? rest : rest.slice(0, next + 1);
}

describe("SMK-HOST-READY: workflow wiring and secret separation (expected red)", () => {
  const wf = readFileSync(".github/workflows/staging-smoke.yml", "utf8");
  it("a separate host-ready job exists and holds the database secret", () => {
    const h = job(wf, "host-ready");
    expect(h).not.toBe("");
    expect(h).toContain("secrets.STAGING_DB_URL");
    expect(h).toMatch(/default_transaction_read_only|SET TRANSACTION READ ONLY|read only/i);
  });
  it("the Playwright job needs host-ready and never holds the database secret", () => {
    const s = job(wf, "smoke");
    expect(s).not.toBe("");
    expect(s).toMatch(/needs: \[[^\]]*host-ready[^\]]*\]/);
    expect(s).not.toContain("STAGING_DB_URL");
  });
  it("the host query selects no command or return_message text", () => {
    const h = job(wf, "host-ready");
    expect(h).toContain("cron.job_run_details");
    expect(h).not.toMatch(/return_message|\bcommand\b/);
  });
});
