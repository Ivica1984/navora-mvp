import { describe, expect, it } from "vitest";
import {
  KEPT_REASON,
  PATH6_FIRST_OFFSET,
  SMOKE_CREATE_WINDOW_DAYS,
  assertCreateWithinWindow,
  orderResidueLine,
  path6Day,
  R1_CLIENT_EMAIL,
  R1_PATHS,
  r1AccountLine,
  r1Client,
  usesR1Client,
  type GapCell,
} from "../staging-smoke/target";
import { zurichDay } from "../e2e/support/durchgang-time";

// READ-COST-3 scope 1 (brief docs/agents/briefs/READ-COST-3.md Q10, `po` 2026-12-26 06:39): every order a smoke path
// creates starts within N = 14 days of the run; rows the product rules keep are named; a failed clean-up is named with
// its count. Test code only, synthetic data.

// Saturday 2026-12-26 10:00 Zurich (09:00 UTC).
const NOW = Date.parse("2026-12-26T09:00:00Z");

describe("READ-COST-3 scope 1: the create window", () => {
  it("pins N = 14 (Q10 (ii))", () => {
    expect(SMOKE_CREATE_WINDOW_DAYS).toBe(14);
  });

  it("accepts today and today + 14, refuses yesterday and today + 15 (fail closed, nothing ordered)", () => {
    expect(() => assertCreateWithinWindow(NOW, "2026-12-26", 1)).not.toThrow();
    expect(() => assertCreateWithinWindow(NOW, "2027-01-09", 5)).not.toThrow();
    expect(() => assertCreateWithinWindow(NOW, "2027-01-10", 5)).toThrow(/path 5: READ-COST-3: 2027-01-10 lies outside today\.\.\+14 \(2027-01-09\); nothing is ordered/);
    expect(() => assertCreateWithinWindow(NOW, "2026-12-25", 3)).toThrow(/nothing is ordered/);
  });

  it("refuses the far weeks the paths used before (120 days and more ahead)", () => {
    expect(() => assertCreateWithinWindow(NOW, zurichDay(NOW, 120), 6)).toThrow(/outside/);
  });

  it("reads the window in Zurich days across the clock change (31 March 2027)", () => {
    const beforeChange = Date.parse("2027-03-20T22:30:00Z"); // 23:30 Zurich, 20 March
    expect(() => assertCreateWithinWindow(beforeChange, "2027-04-03", 1)).not.toThrow();
    expect(() => assertCreateWithinWindow(beforeChange, "2027-04-04", 1)).toThrow(/outside/);
  });

  it("rejects a malformed day", () => {
    expect(() => assertCreateWithinWindow(NOW, "26.12.2026", 1)).toThrow(RangeError);
  });
});

describe("READ-COST-3 path 6: its day lies in +8..+14", () => {
  const cell = (offset: number, status = "gap", order: string | null = null): GapCell => ({ date: zurichDay(NOW, offset), status, order });

  it("starts at +8, after the days paths 1, 2, 3, 5 and 9 need first", () => {
    expect(PATH6_FIRST_OFFSET).toBe(8);
    expect(path6Day([cell(5), cell(7), cell(8), cell(9)], NOW)).toBe(zurichDay(NOW, 8));
  });

  it("skips a cell with an order and a cell that is no gap; takes the first in date order", () => {
    expect(path6Day([cell(12), cell(9, "gap", "A"), cell(10, "ok")], NOW)).toBe(zurichDay(NOW, 12));
  });

  it("returns null when no gap lies in the window (the path then fails named, never orders far ahead)", () => {
    expect(path6Day([cell(15), cell(120), cell(3)], NOW)).toBeNull();
    expect(path6Day([], NOW)).toBeNull();
  });
});

describe("READ-COST-3 scope 1: the [smoke-residue] line of an order path (Q10 (iii))", () => {
  it("names a row kept by a product rule with its reason", () => {
    expect(orderResidueLine(1, { created: 1, kept: { count: 1, reason: "taken" } }))
      .toBe("[smoke-residue] path 1: 1 order(s) created; 1 kept (taken by her, no un-take, UXR-221)");
    expect(orderResidueLine(5, { created: 1, kept: { count: 1, reason: "covered" } }))
      .toBe("[smoke-residue] path 5: 1 order(s) created; 1 kept (covered gap order, no withdrawal of a covered order, HD.md §3)");
    expect(orderResidueLine(9, { created: 1, kept: { count: 1, reason: "sent" } })).toContain("the anchor's next run takes it, FIELD-57014c-C3");
  });

  it("says when nothing was created (a re-read run)", () => {
    expect(orderResidueLine(2, { created: 0 })).toBe("[smoke-residue] path 2: 0 order(s) created");
  });

  it("counts a withdrawn row and names a failed clean-up with its count and the first line of the reason", () => {
    expect(orderResidueLine(6, { created: 1, withdrawn: 1 })).toBe("[smoke-residue] path 6: 1 order(s) created; 1 withdrawn (read until 30 days after its end)");
    const line = orderResidueLine(6, { created: 1, failed: { count: 1, reason: "Timeout 20000ms exceeded\nCall log: secret detail" } });
    expect(line).toBe("[smoke-residue] path 6: 1 order(s) created; residue not cleaned: 1 sent order(s) not withdrawn: Timeout 20000ms exceeded");
    expect(line).not.toContain("Call log");
  });

  it("has one fixed text per reason (no free text, no name, no id)", () => {
    expect(Object.keys(KEPT_REASON).sort()).toEqual(["covered", "open", "sent", "taken", "worked"]);
    for (const text of Object.values(KEPT_REASON)) expect(text).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}/);
  });
});

describe("READ-COST-3 R1: the fresh smoke client (Q9 (b))", () => {
  it("is used only when its secret is set; the value is trimmed as for the other accounts", () => {
    expect(r1Client({})).toBeNull();
    expect(r1Client({ STAGING_SMOKE_PW_KUNDE2BS: "   " })).toBeNull();
    expect(r1Client({ STAGING_SMOKE_PW_KUNDE2BS: " synthetic-value-1 " })).toEqual({ email: R1_CLIENT_EMAIL, password: "synthetic-value-1" });
  });

  it("switches the order and plan paths, never 19 to 22 (station accounts of Testheim Rhein) nor 23, 24, 27", () => {
    for (const p of [1, 2, 3, 5, 6, 9]) expect(R1_PATHS).toContain(p);
    for (const p of [19, 20, 21, 22, 23, 24, 25, 26, 27]) expect(R1_PATHS).not.toContain(p);
    expect(usesR1Client("path 6: the home orders a gap externally and withdraws it", true)).toBe(true);
    expect(usesR1Client("path 21: station lead of Rhein 1 sees only Rhein 1", true)).toBe(false);
    expect(usesR1Client("path 1: client orders", false)).toBe(false);
    expect(usesR1Client("staging is up and each demo account can sign in", true)).toBe(false);
    expect(usesR1Client("path 10x: no such path", true)).toBe(false);
  });

  it("logs one line naming the account in use, never a password", () => {
    expect(r1AccountLine(false)).toBe("[smoke-account] R1 secret not set, kundebs.test@navora.test in use");
    expect(r1AccountLine(true)).toMatch(/^\[smoke-account\] R1: kunde2bs\.test@navora\.test in use for paths 1, 2, 3, 4, 5, 6, 7, 8, 9, 11, .*; kundebs\.test@navora\.test for the others$/);
  });
});
