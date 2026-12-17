import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GUARD_WAIT_MS, awaitGuardedStored, type GuardPort } from "../staging-smoke/target";

// SMK-P3-REOPEN, red reproduction (eng 2026-12-17; brief docs/agents/briefs/SMK-P3-REOPEN.md; do not merge).
// Staging case: window 71, run 50072476177, path 23 «Assistenzeinsatz correction Abgeschlossen». The correction was stored
// (`correct_visit_time` HTTP 200 at 15:05:29 UTC), then both loads of /field failed (`57014`) and the error page stayed. The
// row was gone, and the check asked it for its text. Playwright waits for a missing element without a limit of its own, so
// `awaitGuardedStored` never came back to its own 30 s bound: the path stood still from 15:05:33 to its 10 minutes.
// RED on the base: one look at the page that never answers. GREEN, must stay green: a look that answers «not stored».
// Real timers are faked; the port is the spec's own shape (Date.now, a timer for the sleep).
const never = () => new Promise<never>(() => {});
const port = (part: Partial<GuardPort>): GuardPort => ({
  now: () => Date.now(),
  sleep: (ms) => new Promise((done) => setTimeout(done, ms)),
  phase: async () => "none",
  stored: async () => false,
  reload: async () => {},
  ...part,
});

/** The outcome after twice the bound, or «still waiting». */
async function after(p: GuardPort): Promise<string> {
  let outcome = "still waiting";
  awaitGuardedStored("path 23 correction Abgeschlossen", p).then(
    (o) => { outcome = o.kind; },
    (e: Error) => { outcome = e.message; },
  );
  await vi.advanceTimersByTimeAsync(2 * GUARD_WAIT_MS);
  return outcome;
}

describe("SMK-P3-REOPEN: a look at a row that is gone never stops the clock of the check", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("control: a correction that is not shown as stored is red within the bound", async () => {
    expect(await after(port({}))).toMatch(/^STG-SMK-GUARD: path 23 correction Abgeschlossen: /);
  });

  it("the stored state never answers (the row is gone): red and named within the bound", async () => {
    expect(await after(port({ stored: never }))).toMatch(/^STG-SMK-GUARD: path 23 correction Abgeschlossen: /);
  });

  it("the refusal text never answers: red and named within the bound", async () => {
    expect(await after(port({ refusal: never }))).toMatch(/^STG-SMK-GUARD: path 23 correction Abgeschlossen: /);
  });
});
