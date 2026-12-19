import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  LATE_COUNT_POLL_MS,
  LATE_COUNT_WINDOW_MS,
  NAV_POLL_MS,
  NAV_SETTLE_MS,
  ROUTE_ERROR_LINE,
  awaitLateCount,
  awaitNavigationSettled,
  hasRouteErrorBoundary,
  lateCountLine,
  type NavPort,
  type NavState,
} from "../staging-smoke/target";

// SMK-NAV-ROUTE-ERROR (PO decision 2026-12-14 16:39 on #2563, comment 7704581838, point 3). Staging case: push smoke
// 49306226044 on d3b0abda (R6 window 4), path 23: `getSinceLast` threw (`57014` inside a stall), so `/field` fell to its
// error boundary `route-error` and the smoke waited 20 s for a visit card that could not come, red as «card missing».
// After every navigation of the smoke a visible `route-error` now fails the step at once, named; «Erneut laden» is
// never pressed, so a page that fell over stays red. With it a log-only probe for the month preview (R6 window 3):
// whether and when the count changes within a further 40 s after a failed 20 s poll. Fixed rule; no AI.

function fakeNav(states: (t: number) => NavState) {
  let t = 0;
  const port: NavPort = { now: () => t, sleep: async (ms) => { t += ms; }, state: async () => states(t) };
  return port;
}

describe("SMK-NAV-ROUTE-ERROR: a route-error after a navigation fails the step at once, named", () => {
  it("names the boundary routes: /field and /team (with sub-pages), nothing else", () => {
    for (const p of ["/field", "/field?datum=2026-12-14", "/team", "/team/tagesplan", "/team/rueckblick/x"]) expect(hasRouteErrorBoundary(p)).toBe(true);
    for (const p of ["/order", "/heim", "/intake", "/login", "/teams", "/fieldwork", "/"]) expect(hasRouteErrorBoundary(p)).toBe(false);
  });

  it("fails at once on route-error with the agreed text and the step label", async () => {
    const port = fakeNav((t) => (t >= 750 ? "route-error" : "loading"));
    await expect(awaitNavigationSettled("path 23 /field", port)).rejects.toThrow(`${ROUTE_ERROR_LINE}: path 23 /field (nach 750 ms)`);
    expect(ROUTE_ERROR_LINE).toBe("Seite nach Navigation nicht geladen (route-error)");
  });

  it("fails when route-error is already there at the first look", async () => {
    await expect(awaitNavigationSettled("path 3 /team", fakeNav(() => "route-error"))).rejects.toThrow(/route-error\): path 3 \/team \(nach 0 ms\)/);
  });

  it("returns as soon as the page is hydrated", async () => {
    await expect(awaitNavigationSettled("path 1 /team", fakeNav((t) => (t >= 500 ? "hydrated" : "loading")))).resolves.toEqual({ state: "hydrated", ms: 500 });
  });

  it("does not become stricter than before: neither state within the bound returns pending, the step's assertions decide", async () => {
    await expect(awaitNavigationSettled("path 2 /field", fakeNav(() => "loading"))).resolves.toEqual({ state: "pending", ms: NAV_SETTLE_MS });
  });

  it("a route-error that replaces the loading page within the bound fails the step", async () => {
    await expect(awaitNavigationSettled("x", fakeNav((t) => (t >= 250 ? "route-error" : "loading")))).rejects.toThrow(ROUTE_ERROR_LINE);
  });

  it("uses the step budget of the smoke and a short poll", () => {
    expect(NAV_SETTLE_MS).toBe(20_000);
    expect(NAV_POLL_MS).toBe(250);
  });
});

describe("SMK-NAV-ROUTE-ERROR: the spec routes every navigation through the check and never presses «Erneut laden»", () => {
  const spec = readFileSync(join(__dirname, "..", "staging-smoke", "founder-click-paths.spec.ts"), "utf8");
  const body = spec.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, "");
  const helpers = /async function (gotoChecked|reloadChecked|waitForURLChecked)\([^)]*\)[^{]*\{[\s\S]*?\n\}/g;
  const outside = body.replace(helpers, "");

  it("has the three checked navigation helpers", () => {
    expect(body).toMatch(/async function gotoChecked\(/);
    expect(body).toMatch(/async function reloadChecked\(/);
    expect(body).toMatch(/async function waitForURLChecked\(/);
  });

  it("calls no raw page.goto, page.reload or page.waitForURL outside them", () => {
    expect(outside.match(/\.goto\(/g) ?? []).toEqual([]);
    expect(outside.match(/\.reload\(/g) ?? []).toEqual([]);
    expect(outside.match(/\.waitForURL\(/g) ?? []).toEqual([]);
  });

  it("never names «Erneut laden» (the route-error button) in a click", () => {
    expect(body).not.toMatch(/Erneut laden/);
  });
});

describe("SMK-NAV-ROUTE-ERROR: log-only probe of the month preview after a failed 20 s poll", () => {
  function fakeCount(counts: (t: number) => number | null) {
    let t = 0;
    return { now: () => t, sleep: async (ms: number) => { t += ms; }, count: async () => counts(t) };
  }

  it("reports when the count first changes and whether it reached the target", async () => {
    const outcome = await awaitLateCount(fakeCount((t) => (t >= 12_000 ? 146 : 142)), 145);
    expect(outcome).toEqual({ first: 142, last: 146, changedAfterMs: 12_000, reachedAfterMs: 12_000 });
  });

  it("reports a change that does not reach the target", async () => {
    const outcome = await awaitLateCount(fakeCount((t) => (t >= 3_000 ? 143 : 142)), 145);
    expect(outcome).toEqual({ first: 142, last: 143, changedAfterMs: 3_000, reachedAfterMs: null });
  });

  it("reports «never» after the 40 s window and stops there", async () => {
    const port = fakeCount(() => 142);
    const outcome = await awaitLateCount(port, 145);
    expect(outcome).toEqual({ first: 142, last: 142, changedAfterMs: null, reachedAfterMs: null });
    expect(port.now()).toBe(LATE_COUNT_WINDOW_MS);
    expect(LATE_COUNT_WINDOW_MS).toBe(40_000);
    expect(LATE_COUNT_POLL_MS).toBe(1_000);
  });

  it("an unreadable preview (null) is logged as such, never as a count", async () => {
    const outcome = await awaitLateCount(fakeCount((t) => (t >= 5_000 ? 145 : null)), 145);
    expect(outcome).toEqual({ first: null, last: 145, changedAfterMs: 5_000, reachedAfterMs: 5_000 });
  });

  it("writes one line naming late or never", () => {
    expect(lateCountLine("path 23 month preview", 145, { first: 142, last: 146, changedAfterMs: 12_000, reachedAfterMs: 12_000 }))
      .toBe("[smoke-preview] path 23 month preview: Ziel ≥ 145; Zählung 142 → 146; erste Änderung nach 12000 ms; Ziel erreicht nach 12000 ms (spät)");
    expect(lateCountLine("path 23 month preview", 145, { first: 142, last: 142, changedAfterMs: null, reachedAfterMs: null }))
      .toBe("[smoke-preview] path 23 month preview: Ziel ≥ 145; Zählung 142 → 142; keine Änderung in 40000 ms (nie)");
  });
});
