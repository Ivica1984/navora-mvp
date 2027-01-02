import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GUARD_WAIT_MS, PATH23_LEFTOVER_LIMIT_MS, PATH23_LIMIT_MS, awaitGuardedStored, correctionShown, path23Timeout, type GuardPort } from "../staging-smoke/target";

// SMK-P3-REOPEN (eng 2026-12-17; brief docs/agents/briefs/SMK-P3-REOPEN.md). The first three cases were red on #2777.
// Staging case: window 71, run 50072476177, path 23 «Assistenzeinsatz correction Abgeschlossen». The correction was stored
// (`correct_visit_time` HTTP 200 at 15:05:29 UTC), then both loads of /field failed (`57014`) and the error page stayed. The
// row was gone, and the check asked it for its text. Playwright waits for a missing element without a limit of its own, so
// `awaitGuardedStored` never came back to its own 30 s bound: the path stood still from 15:05:33 to its 10 minutes.
// Red before: one look at the page that never answers. Control: a look that answers «not stored».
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

  it("the error page is named as the reason; without it the message stays as it was", async () => {
    expect(await after(port({ stored: never, routeError: async () => true }))).toMatch(/Fehlerseite \(route-error\)$/);
    expect(await after(port({ routeError: async () => false }))).toMatch(/nicht sichtbar$/);
    expect(await after(port({ routeError: never }))).toMatch(/nicht sichtbar$/);
  });

  it("a look that answers again in time still counts: the page recovered, the correction is stored", async () => {
    const back = Date.now() + 12_000;
    const stored = () => (Date.now() < back ? never() : Promise.resolve(true));
    expect(await after(port({ stored }))).toBe("stored");
  });

  it("a stale line is still answered with one «Seite neu laden», also after a look without an answer", async () => {
    const stale = Date.now() + 12_000;
    const reload = vi.fn(async () => {});
    expect(await after(port({ stored: never, phase: async () => (Date.now() < stale ? "none" : "stale"), reload }))).toBe("reloaded");
    expect(reload).toHaveBeenCalledTimes(1);
  });
});

describe("SMK-P3-REOPEN: the time line is opened again, never closed, and nothing is entered twice", () => {
  const line = (open: boolean, saved: boolean, card = true) => {
    const state = { open, clicks: 0 };
    return { state, port: {
      lineVisible: async () => state.open,
      canOpen: async () => card,
      open: async () => { state.clicks++; state.open = !state.open; },
      saved: async () => saved,
    } };
  };

  it("closed after the page loaded again: one click, then the row decides", async () => {
    const l = line(false, true);
    expect(await correctionShown(l.port)).toBe(false);
    expect(await correctionShown(l.port)).toBe(true);
    expect(l.state.clicks).toBe(1);
  });

  it("an open line is not clicked; a correction that was not stored stays «not shown»", async () => {
    const l = line(true, false);
    expect(await correctionShown(l.port)).toBe(false);
    expect(l.state.clicks).toBe(0);
  });

  it("no card (error page): nothing is clicked", async () => {
    const l = line(false, true, false);
    expect(await correctionShown(l.port)).toBe(false);
    expect(l.state.clicks).toBe(0);
  });

  it("both correction sites use it, and it enters nothing", () => {
    const spec = readFileSync(join(process.cwd(), "tests/staging-smoke/founder-click-paths.spec.ts"), "utf8");
    expect(spec.match(/^\s+correctionStored\(card, timeline, row\),$/gm)).toHaveLength(2);
    const helper = spec.slice(spec.indexOf("function correctionStored("), spec.indexOf("\n}\n", spec.indexOf("function correctionStored(")));
    expect(helper).not.toMatch(/fill\(|Korrigieren"|Korrektur speichern|tapWriteAndSettle|clickAndSettle/);
  });
});

describe("SMK-P3-REOPEN: the clean-up has its own time, path 23 keeps its 10 minutes", () => {
  it("adds the clean-up's time, and no more than its limit", () => {
    expect(PATH23_LIMIT_MS).toBe(600_000);
    expect(path23Timeout(0)).toBe(600_000);
    expect(path23Timeout(70_329)).toBe(670_329); // window 71
    expect(path23Timeout(400_000)).toBe(600_000 + PATH23_LEFTOVER_LIMIT_MS);
  });
});
