import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { COMMITTED_RELOAD_AFTER_MS, COMMITTED_STALE_AFTER_MS } from "@/features/field/write-guard";
import { GUARD_POLL_MS, GUARD_STEP_MS, GUARD_WAIT_MS, awaitGuardedStored, type GuardPhase, type GuardPort } from "../staging-smoke/target";

// STG-SMK-GUARD (PO amendment 2026-12-10 04:39 in docs/agents/briefs/FIELD-57014.md; `eng` proposal on #2395).
// Staging case: push smoke 48450395557, path 23 «assessment record»: the ASM1 record was stored (HTTP 200, row at
// 02:32:19 UTC), the render carried by the answer was late (one `57014` at 02:32:29 UTC), F1-GUARD showed its line,
// asked its one reload after 6 s and went to «Seite neu laden» after 8 s more; the smoke waited 20 s for
// `assessment-current` only and failed. The helper now waits ≤ 30 s for the stored state or the stale line; on the
// stale line it presses «Seite neu laden» exactly once and the spec's own assertions decide. A late render without the
// guard line is a named product failure, never a pass. The fake clock below delays the carried render.

type Script = {
  /** The F1-GUARD line on the page at time t (ms after the answer). */
  phase: (t: number, reloaded: boolean) => GuardPhase;
  /** Whether the stored state is shown at time t. */
  stored: (t: number, reloaded: boolean) => boolean;
};

function fakePort(script: Script) {
  let t = 0;
  let reloads = 0;
  const reloadedAt: number[] = [];
  const port: GuardPort = {
    now: () => t,
    sleep: async (ms) => { t += ms; },
    phase: async () => script.phase(t, reloads > 0),
    stored: async () => script.stored(t, reloads > 0),
    reload: async () => { reloads++; reloadedAt.push(t); },
  };
  return { port, reloads: () => reloads, reloadedAt };
}

/** F1-GUARD's own phases after an ok answer whose carried render never arrives (write-guard.ts). */
const STALE_AT = COMMITTED_RELOAD_AFTER_MS + COMMITTED_STALE_AFTER_MS;
const guardPhases = (t: number): GuardPhase => (t >= STALE_AT ? "stale" : t >= COMMITTED_RELOAD_AFTER_MS ? "reloaded" : "waiting");

describe("STG-SMK-GUARD: one wait for the stored state or F1-GUARD's stale line", () => {
  it("bounds: 30 s overall, inside it F1-GUARD reaches «Seite neu laden»; the step budget stays the config's 20 s", () => {
    expect(GUARD_WAIT_MS).toBe(30_000);
    expect(GUARD_STEP_MS).toBe(20_000);
    expect(STALE_AT).toBeLessThan(GUARD_WAIT_MS);
    expect(GUARD_POLL_MS).toBeLessThanOrEqual(500);
  });

  it("late carried render (path 23, 48450395557): presses «Seite neu laden» exactly once at the stale line", async () => {
    const f = fakePort({ phase: (t, reloaded) => (reloaded ? "none" : guardPhases(t)), stored: (_t, reloaded) => reloaded });
    const outcome = await awaitGuardedStored("path 23 assessment record", f.port);
    expect(outcome.kind).toBe("reloaded");
    expect(f.reloads()).toBe(1);
    expect(f.reloadedAt[0]).toBeGreaterThanOrEqual(STALE_AT);
    expect(f.reloadedAt[0]).toBeLessThan(STALE_AT + 2 * GUARD_POLL_MS);
  });

  it("carried render on time: the stored state counts at once, no reload", async () => {
    const f = fakePort({ phase: () => "none", stored: (t) => t >= 1_000 });
    const outcome = await awaitGuardedStored("path 3 invoice send", f.port);
    expect(outcome).toMatchObject({ kind: "stored", lineSeen: false });
    expect(f.reloads()).toBe(0);
  });

  it("the bounded reload of F1-GUARD brings the render: the line was seen, no press of «Seite neu laden»", async () => {
    const f = fakePort({ phase: (t) => (t < 7_000 ? guardPhases(t) : "none"), stored: (t) => t >= 7_000 });
    const outcome = await awaitGuardedStored("path 23 care-plan item", f.port);
    expect(outcome).toMatchObject({ kind: "stored", lineSeen: true });
    expect(f.reloads()).toBe(0);
  });

  it("a client-side state while the line still shows is not the stored state (e.g. the plan form closed at once)", async () => {
    const f = fakePort({ phase: (t) => (t < 5_000 ? "waiting" : "none"), stored: () => true });
    const outcome = await awaitGuardedStored("path 24 plan care-assistant visit", f.port);
    expect(outcome.kind).toBe("stored");
    expect(outcome.ms).toBeGreaterThanOrEqual(5_000);
  });

  it("a late render without the guard line is a named product failure, never a pass", async () => {
    const f = fakePort({ phase: () => "none", stored: (t) => t >= 25_000 });
    await expect(awaitGuardedStored("path 23 countersign", f.port)).rejects.toThrow(/^STG-SMK-GUARD: path 23 countersign: .*ohne Hinweiszeile/);
    expect(f.reloads()).toBe(0);
  });

  it("neither the stored state nor a guard line within 30 s: named failure for the site", async () => {
    const f = fakePort({ phase: () => "none", stored: () => false });
    await expect(awaitGuardedStored("path 25 close case", f.port)).rejects.toThrow(/^STG-SMK-GUARD: path 25 close case: /);
    expect(f.reloads()).toBe(0);
  });

  it("a guard line that never reaches «Seite neu laden» within 30 s: named failure with its phase", async () => {
    const f = fakePort({ phase: () => "waiting", stored: () => false });
    await expect(awaitGuardedStored("path 26 withdraw absence", f.port)).rejects.toThrow(/^STG-SMK-GUARD: path 26 withdraw absence: .*waiting/);
    expect(f.reloads()).toBe(0);
  });
});

describe("STG-SMK-GUARD in the smoke spec", () => {
  const spec = readFileSync(join(__dirname, "..", "staging-smoke", "founder-click-paths.spec.ts"), "utf8");
  const sites = [
    "shift offer take",
    "path 3 report sign",
    "path 3 invoice send",
    "path 23 assessment record",
    "path 23 care-plan item",
    "path 23 countersign",
    "path 23 retire item",
    "path 24 take open visit",
  ];

  it("names every F1-GUARD write site the smoke uses (final list) through the one helper", () => {
    for (const site of sites) expect(spec, site).toContain(`guardedStored(page, "${site}"`);
    // Per path: the plan saves, the report sign of path23Visit, the case close and the absence withdrawals.
    for (const path of [23, 24, 25, 26]) {
      expect(spec, `path ${path} plan`).toMatch(new RegExp(`guardedStored\\(page, "path ${path} plan `));
      expect(spec, `path ${path} close case`).toContain(`guardedStored(page, "path ${path} close case"`);
    }
    expect(spec).toContain("guardedStored(page, `path ${path} ${label} sign`");
    expect(spec).toContain('guardedStored(page, "path 24 withdraw absence"');
    expect(spec).toContain('guardedStored(page, "path 26 withdraw absence"');
  });

  it("presses «Seite neu laden» only inside the helper and logs every press", () => {
    // SMK-P23 (a): the helper presses the stale line's own button (`<guard line test id>-reload`, GUARD_LINE_TEST_IDS);
    // still exactly one press site in the whole spec, and it is inside guardedStored.
    expect(spec.match(/-reload/g)?.length).toBe(1);
    const helper = spec.slice(spec.indexOf("async function guardedStored("), spec.indexOf("\n}\n", spec.indexOf("async function guardedStored(")));
    expect(helper.match(/-reload/g)?.length).toBe(1);
    expect(spec).toMatch(/\[smoke-action\][^\n]*guard reload/);
  });
});
