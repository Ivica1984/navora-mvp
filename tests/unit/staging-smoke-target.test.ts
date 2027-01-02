import { describe, expect, it } from "vitest";
import {
  ACTION_BUDGET_MS,
  BODY_SETTLE_MS,
  bodySettleBudget,
  settleBody,
  API_ROW_CAP,
  assertBelowRowCap,
  orderListShown,
  orderListAtCap,
  orderRowBeyondCapError,
  busyFromOrderLines,
  freeDayOffset,
  mondaysOverlapping,
  monthCellCodes,
  orderDaysFromLines,
  path5GapDay,
  path5StartDay,
  path18FirstDayOffset,
  path18HandChange,
  path13UsableProposal,
  PATH18_FIRST_DAY,
  PATH18_MAX_MONTHS,
  SMOKE_EMAILS,
  SMOKE_HORIZON_DAYS,
  smokeAccounts,
  smokeDayOffsets,
  smokePath3Slot,
  stagingTarget,
} from "../staging-smoke/target";

const minuteOf = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const busyInterval = (s: { from: string; to: string }): [number, number] => [minuteOf(s.from), minuteOf(s.to)];

// ADR-205: where the staging smoke may run, with which accounts, on which days. Guards, not a skip: every refusal throws.
const PW = { STAGING_SMOKE_PW_KUNDEBS: "a", STAGING_SMOKE_PW_PFLEGEBS: "b", STAGING_SMOKE_PW_PFLEGE: "c" };

describe("stagingTarget", () => {
  it("defaults to the staging host", () => {
    expect(stagingTarget({})).toBe("https://navora-staging.onrender.com");
    expect(stagingTarget({ STAGING_SMOKE_BASE_URL: "  " })).toBe("https://navora-staging.onrender.com");
    expect(stagingTarget({ STAGING_SMOKE_BASE_URL: "https://navora-staging.onrender.com/login" })).toBe(
      "https://navora-staging.onrender.com",
    );
  });
  it.each([
    ["http://navora-staging.onrender.com", /only https/],
    ["https://navora.onrender.com", /not a staging host/],
    ["https://navora-staging.onrender.com.evil.example", /not a staging host/],
    ["http://127.0.0.1:3000", /only https/],
    ["https://jwmfxrmougneeceldhsa.supabase.co", /live project/],
    ["https://u:p@navora-staging.onrender.com", /no credentials/],
    ["not a url", /not a URL/],
  ])("refuses %s", (url, why) => {
    expect(() => stagingTarget({ STAGING_SMOKE_BASE_URL: url })).toThrow(why);
  });
});

describe("smokeAccounts", () => {
  it("pairs the seed e-mails with the three secrets", () => {
    const a = smokeAccounts({ ...PW, STAGING_SMOKE_PW_PFLEGE: " c " });
    expect(a.kunde).toEqual({ email: SMOKE_EMAILS.kunde, password: "a" });
    expect(a.pflegeBs).toEqual({ email: "pflegebs.test@navora.test", password: "b" });
    expect(a.pflegeNord).toEqual({ email: "pflege.test@navora.test", password: "c" });
  });
  it("fails, naming only the missing variables, never a value", () => {
    let message = "";
    try {
      smokeAccounts({ STAGING_SMOKE_PW_KUNDEBS: "secret-value", STAGING_SMOKE_PW_PFLEGE: "" });
    } catch (e) {
      message = (e as Error).message;
    }
    expect(message).toBe("staging-smoke: missing secrets STAGING_SMOKE_PW_PFLEGEBS, STAGING_SMOKE_PW_PFLEGE");
    expect(message).not.toContain("secret-value");
  });
});

describe("smokeDayOffsets", () => {
  it("keeps clear of the CI e2e days (30–37) and the day and night ranges never meet", () => {
    for (let n = 0; n < 200; n++) {
      const { day, night } = smokeDayOffsets(n);
      expect(day).toBeGreaterThanOrEqual(40);
      expect(day).toBeLessThanOrEqual(69);
      expect(night).toBeGreaterThanOrEqual(75);
      expect(night).toBeLessThanOrEqual(104);
    }
  });
  it("gives 30 consecutive runs 30 different days", () => {
    const days = new Set(Array.from({ length: 30 }, (_, i) => smokeDayOffsets(1000 + i).day));
    expect(days.size).toBe(30);
  });
  it("treats a missing or odd run number as run 0", () => {
    expect(smokeDayOffsets(Number.NaN)).toEqual({ day: 40, night: 75 });
    expect(smokeDayOffsets(-3)).toEqual({ day: 40, night: 75 });
  });
});

describe("smokePath3Slot", () => {
  // 2026-11-20 17:53 and 17:58 Zurich (CET, UTC+1): the two push-triggered runs of staging-smoke 44776130634 and
  // 44777149305 reached path 3 about this far apart.
  const at = (hh: number, mm: number) => Date.UTC(2026, 10, 20, hh - 1, mm);
  it("gives two runs a few minutes apart different shifts (staging-smoke 44777149305)", () => {
    const a = smokePath3Slot(at(17, 53), []);
    const b = smokePath3Slot(at(17, 58), []);
    expect(a.from).not.toBe(b.from);
    expect(a.to).not.toBe(b.to);
  });
  it("gives every minute of the day its own start", () => {
    const starts = new Set(Array.from({ length: 60 }, (_, i) => smokePath3Slot(at(10, 0) + i * 60_000, []).from));
    expect(starts.size).toBe(60);
  });
  it("starts 20 minutes after the current minute, lasts 10 minutes, today in Zurich", () => {
    expect(smokePath3Slot(at(17, 53) + 59_000, [])).toEqual({ day: "2026-11-20", from: "18:13", to: "18:23" });
  });
  // STAB1-F3 root cause (raw data, staging 2026-11-20): the run on f7dfd2d0 did not find a second card at all. Its order
  // 2c718c3c (18:20–18:30) got NO offer: order_exclusions «no_member_available» for Testteam Basel, because the demo
  // nurse held the live take of the earlier run's order b42c7fb3 for the same slot (order_member_step step 3, the
  // overlap rule CGR-224). A start that is merely different is not enough: the slot must not OVERLAP an earlier slot.
  it("gives a run 4 minutes after another a slot that does not overlap the earlier one (STAB1-F3)", () => {
    const first = smokePath3Slot(at(17, 54), []);
    const busy = [busyInterval(first)];
    const second = smokePath3Slot(at(17, 58), busy);
    expect(minuteOf(second.from)).toBeGreaterThanOrEqual(minuteOf(first.to));
  });
  it("skips every busy interval of today, also back to back and crossing midnight", () => {
    const busy: Array<[number, number]> = [[18 * 60 + 14, 18 * 60 + 24], [18 * 60 + 24, 18 * 60 + 34], [22 * 60, 24 * 60]];
    expect(smokePath3Slot(at(17, 54), busy)).toEqual({ day: "2026-11-20", from: "18:34", to: "18:44" });
    expect(smokePath3Slot(at(17, 20), busy)).toEqual({ day: "2026-11-20", from: "17:40", to: "17:50" });
    expect(() => smokePath3Slot(at(21, 45), busy)).toThrow(/no free 10-minute slot/);
  });
  it("reads busy intervals of today from the client's order sentences (client_orders, request_title)", () => {
    const lines = [
      "Schichtauftrag · HF · Fr 20.11.2026 18:20 – Fr 20.11.2026 18:30 (0 Std. 10 Min.) · 4051 Basel",
      "Schichtauftrag · HF · Do 19.11.2026 22:00 – Fr 20.11.2026 07:00 (9 Std.) · 4051 Basel",
      "Schichtauftrag · HF · Fr 20.11.2026 22:00 – Sa 21.11.2026 07:00 (9 Std.) · 4051 Basel",
      "Schichtauftrag · HF · Sa 21.11.2026 07:00 – Sa 21.11.2026 15:00 (8 Std.) · 4051 Basel",
      "Gedeckt · Testteam Basel",
    ];
    expect(busyFromOrderLines(lines, "2026-11-20")).toEqual([[1100, 1110], [0, 420], [1320, 1440]]);
  });
  it("refuses outside 00:30–23:20 Zurich", () => {
    expect(() => smokePath3Slot(at(0, 29), [])).toThrow(/between 00:30 and 23:20/);
    expect(() => smokePath3Slot(at(23, 21), [])).toThrow(/between 00:30 and 23:20/);
    expect(smokePath3Slot(at(0, 30), []).from).toBe("00:50");
    expect(smokePath3Slot(at(23, 20), [])).toEqual({ day: "2026-11-20", from: "23:40", to: "23:50" });
  });
});

describe("freeDayOffset / orderDaysFromLines (#1642)", () => {
  // 2026-11-21 04:43 Zurich: staging-smoke 44858240792 attempt 2 (offset 67 = 27.01.2027 like attempt 1).
  const now = Date.UTC(2026, 10, 21, 3, 43);
  const attempt1 = "Schichtauftrag · HF · Mi 27.01.2027 07:00 – Mi 27.01.2027 15:30 (8.5 Std.) · 4051 Basel";
  const night = "Schichtauftrag · HF · Do 04.03.2027 22:00 – Fr 05.03.2027 07:00 (9 Std.) · 4051 Basel";
  const nightLine = (offset: number) => {
    const de = (o: number) => zurich(now, o).split("-").reverse().join(".");
    return `Schichtauftrag · HF · Mo ${de(offset)} 22:00 – Di ${de(offset + 1)} 07:00 (9 Std.) · 4051 Basel`;
  };

  it("moves past the day of an earlier order (the re-run collision of attempt 1)", () => {
    const used = orderDaysFromLines([attempt1]);
    expect(used.has("2027-01-27")).toBe(true);
    expect(freeDayOffset(now, 67, new Set())).toBe(67);
    expect(freeDayOffset(now, 67, used)).toBe(68);
  });
  it("reads every day of a span, so a night blocks both of its days", () => {
    expect([...orderDaysFromLines([night])]).toEqual(["2027-03-04", "2027-03-05"]);
    expect(orderDaysFromLines(["Auftrag ohne Zeitraum", ""]).size).toBe(0);
  });
  it("needs all days of a night free", () => {
    const used = new Set([zurich(now, 76)]);
    expect(freeDayOffset(now, 75, used, 2)).toBe(77); // 75 needs 75+76, 76 is used itself
  });
  it("reproduces 44873616277: with offsets 75–104 full, the old window refused; the forward search finds 105", () => {
    // 15 nights at 75, 77, …, 103 occupy every day of 75–104 (each night touches two days), like staging on 2026-11-21.
    const lines = Array.from({ length: 15 }, (_, i) => nightLine(75 + 2 * i));
    const used = orderDaysFromLines(lines);
    for (let o = 75; o <= 104; o++) expect(used.has(zurich(now, o))).toBe(true);
    expect(freeDayOffset(now, 75, used, 2)).toBe(105);
  });
  it("cannot run out of days through repeated runs: 120 nights in a row (8 times the old window) each get their own two days", () => {
    const lines: string[] = [];
    let last = 0;
    for (let run = 0; run < 120; run++) {
      const offset = freeDayOffset(now, 75, orderDaysFromLines(lines), 2);
      expect(offset).toBeGreaterThan(last);
      lines.push(nightLine(offset));
      last = offset + 1;
    }
    expect(last).toBe(75 + 2 * 120 - 1);
  });
  it("refuses, never skips, beyond the horizon or with an invalid start", () => {
    const all = new Set(Array.from({ length: 11 }, (_, i) => zurich(now, 40 + i)));
    expect(() => freeDayOffset(now, 40, all, 1, 10)).toThrow(/no free day in the 10 days/);
    expect(freeDayOffset(now, 40, all, 1, 11)).toBe(51);
    expect(() => freeDayOffset(now, 0, new Set())).toThrow(RangeError);
    expect(() => freeDayOffset(now, 40.5, new Set())).toThrow(RangeError);
    expect(() => freeDayOffset(now, 40, new Set(), 0)).toThrow(RangeError);
  });
});

describe("assertBelowRowCap (STAB1-F4)", () => {
  it("accepts a list below the API row cap", () => {
    expect(API_ROW_CAP).toBe(1000);
    expect(() => assertBelowRowCap(0)).not.toThrow();
    expect(() => assertBelowRowCap(999)).not.toThrow();
  });
  it("refuses at the cap, because client_orders() is ordered by start and a capped list hides the latest orders", () => {
    expect(() => assertBelowRowCap(1000)).toThrow(/API row cap \(1000\)/);
    expect(() => assertBelowRowCap(5, 5)).toThrow(/later orders may be hidden/);
    expect(() => assertBelowRowCap(-1)).toThrow(RangeError);
  });
});

describe("R-SMK-CAP: /order list at the API row cap (PO decision 2026-12-10 18:39 on #2449)", () => {
  // Staging fact (eng, read-only, 2026-12-10 ~18:2x): the smoke client has 1018 upcoming orders; /order shows 1000
  // (ORDER_LIST_ROW_CAP, OC4) and every fresh smoke order ranks behind row 1000 (paths 1 and 5 red, «element(s) not found»).
  it("reads the count of the /order heading «Ihre Aufträge (N)»", () => {
    expect(orderListShown("Ihre Aufträge (1000)")).toBe(1000);
    expect(orderListShown("Ihre Aufträge (0)")).toBe(0);
    expect(orderListShown(" Ihre Aufträge (17) ")).toBe(17);
  });
  it("fails closed when the heading has no count (the list read failed, ORDER-F1 (b)) or is something else", () => {
    expect(() => orderListShown("Ihre Aufträge")).toThrow(/R-SMK-CAP/);
    expect(() => orderListShown("Rechnungen (3)")).toThrow(/R-SMK-CAP/);
    expect(() => orderListShown("")).toThrow(/R-SMK-CAP/);
  });
  it("is at the cap from 1000 shown rows on (the page then must show the OC4 line)", () => {
    expect(orderListAtCap(999)).toBe(false);
    expect(orderListAtCap(1000)).toBe(true);
    expect(orderListAtCap(3, 3)).toBe(true);
    expect(() => orderListAtCap(-1)).toThrow(RangeError);
  });
  it("names the cut row instead of «element(s) not found», never a pass", () => {
    const e = orderRowBeyondCapError("path 1");
    expect(e).toBeInstanceOf(Error);
    expect(e.message).toMatch(/^staging-smoke: R-SMK-CAP: path 1: /);
    expect(e.message).toMatch(/row cap \(1000\)/);
  });
});

describe("path5GapDay (staging-smoke path 5, runs 45656894809 and 45669102936)", () => {
  // Staging fact (read-only, 2026-11-25): the path-5 orders a5344a49 (04.05.2027) and 4da19e96 (18.05.2027) reached no
  // team (order_exclusions: Testteam Basel `no_member_available`), because the demo nurse already held a live take of a
  // path-1 order 07:00–15:30 on the same day (eb0bf3f6, 4da19e96's blocker e52d7222). Path 1 walks forward from day 40
  // and has reached the weeks of path 5; a /order order is no gap order, so the Früh cell still offered «vorbereiten».
  it("skips a gap day on which the client already has an order (the Basel nurse may hold its take)", () => {
    const used = orderDaysFromLines(["Schichtauftrag · HF · Di 18.05.2027 07:00 – Di 18.05.2027 15:30 (8 Std. 30 Min.) · 4051 Basel"]);
    expect(path5GapDay(["2027-05-18", "2027-05-19", "2027-05-20"], used)).toBe("2027-05-19");
  });
  it("takes the first candidate when the client has no order in the week", () => {
    expect(path5GapDay(["2027-05-18", "2027-05-19"], new Set())).toBe("2027-05-18");
  });
  it("returns null when every candidate is used or there is none (the caller moves on a week, never skips)", () => {
    expect(path5GapDay(["2027-05-18"], new Set(["2027-05-18"]))).toBeNull();
    expect(path5GapDay([], new Set())).toBeNull();
  });
});

describe("path5StartDay (STG-SMK-P5, staging-smoke 46268848386 job 141369030192 and 46268765547)", () => {
  // Staging fact (read-only aggregate on navora-staging, 2026-11-29 15:20): the client has 377 orders; no day from
  // today + 120 to today + 330 is free of a client order (first free day 2027-11-08 = today + 344). Paths 1 and 2 fill
  // used days forward from 40 and 75, so the run-number start of path 5 (120 + 7·n, run 304: n = 4 → 148) and its 26
  // weeks (to about 330) lay wholly behind that front: «no Rhein 2 Früh gap free of client orders in 26 weeks».
  const now = Date.UTC(2026, 10, 29, 14, 0);
  const usedTo = (last: number) => new Set(Array.from({ length: last - 40 + 1 }, (_, k) => zurich(now, 40 + k)));

  it("starts at the first day free of client orders, not inside the used front (the red of run 304)", () => {
    const used = usedTo(343);
    const start = path5StartDay(now, 148, used);
    expect(start).toBe(zurich(now, 344));
    expect(used.has(start)).toBe(false);
  });
  it("keeps the run-number start when that day is free (no move without need)", () => {
    expect(path5StartDay(now, 148, usedTo(100))).toBe(zurich(now, 148));
  });
  it("refuses a start that is not a whole future day (a guard, never a skip)", () => {
    expect(() => path5StartDay(now, 0, new Set())).toThrow(RangeError);
  });
});

function zurich(nowMs: number, offset: number): string {
  return new Date(nowMs + offset * 86_400_000).toLocaleDateString("sv-SE", { timeZone: "Europe/Zurich" });
}

// HD-3b-F-MONAT-STG path 18 (brief HEIM-DP-R R1): reading the month grid, choosing its months, the weeks of the reset.
describe("monthCellCodes", () => {
  it.each([
    ["", []],
    ["  ", []],
    ["F", ["F"]],
    ["(F)", ["F"]],
    ["F!", ["F"]],
    ["(F)!", ["F"]],
    ["F/N", ["F", "N"]],
    ["GS/(N)!", ["GS", "N"]],
    ["A", []],
    ["A (F)", ["F"]],
    ["A (F/S!)", ["F", "S"]],
  ])("reads %j as %j", (text, codes) => {
    expect(monthCellCodes(text)).toEqual(codes);
  });
});

describe("path18FirstDayOffset", () => {
  it("starts at 1700 days and moves on by 31 days per run number, past path 16 (1300 + 7 × 29 + 8 × 7 days)", () => {
    expect(path18FirstDayOffset(40)).toBe(PATH18_FIRST_DAY);
    expect(path18FirstDayOffset(41)).toBe(1731);
    expect(path18FirstDayOffset(69)).toBe(1700 + 31 * 29);
    expect(PATH18_FIRST_DAY).toBeGreaterThan(1300 + 7 * 29 + 31);
    // The last month it can reach stays inside the smoke horizon.
    expect(path18FirstDayOffset(69) + 31 * PATH18_MAX_MONTHS).toBeLessThan(SMOKE_HORIZON_DAYS);
  });
  it.each([39, 40.5, Number.NaN])("refuses %s", (d) => {
    expect(() => path18FirstDayOffset(d)).toThrow(RangeError);
  });
});

describe("mondaysOverlapping", () => {
  it("names every week that touches the month, also the partial first and last week", () => {
    // February 2031: Saturday 1st to Friday 28th.
    expect(mondaysOverlapping("2031-02-01", "2031-02-28")).toEqual(["2031-01-27", "2031-02-03", "2031-02-10", "2031-02-17", "2031-02-24"]);
    // September 2031 starts on a Monday and ends on a Tuesday.
    expect(mondaysOverlapping("2031-09-01", "2031-09-30")).toEqual(["2031-09-01", "2031-09-08", "2031-09-15", "2031-09-22", "2031-09-29"]);
    // A month starting on a Sunday (June 2031) begins with the week before.
    expect(mondaysOverlapping("2031-06-01", "2031-06-30")[0]).toBe("2031-05-26");
    expect(mondaysOverlapping("2031-06-01", "2031-06-01")).toEqual(["2031-05-26"]);
  });
  it.each([["2031-02-28", "2031-02-01"], ["2031-2-1", "2031-02-28"]])("refuses %s .. %s", (from, to) => {
    expect(() => mondaysOverlapping(from, to)).toThrow(RangeError);
  });
});

describe("R6: every click of the staging smoke waits for the server answer it causes", () => {
  it("has no bare .click() except sign-in, links and <details> summaries", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync("tests/staging-smoke/founder-click-paths.spec.ts", "utf8");
    const bare = src.split("\n").filter((l) => /\.click\(\)/.test(l))
      .filter((l) => !/Anmelden|heim-staff-link|heim-draft-day-summary|Zeiten ansehen und korrigieren|await button\.click\(\)|await target\.click\(\)/.test(l));
    expect(bare).toEqual([]);
  });

  it("waits at most 60 s for one answer and 3 s for an action to start (founder 2026-12-01)", async () => {
    const t = await import("../staging-smoke/target");
    expect(t.ACTION_BUDGET_MS).toBe(60_000);
    expect(t.ACTION_START_GRACE_MS).toBe(3_000);
  });
});

describe("path18HandChange (PO decision variant (a))", () => {
  const me = { value: "p-me", text: "Anna Muster (80 %)" };
  const remove = { value: "", text: "— Dienst entfernen —" };
  it("changes the person on the first row that offers another one, a person with the needed grade first", () => {
    const rows = [
      [me, remove],
      [me, { value: "p-x", text: "Xenia Test (60 %) · ohne Stufe" }, { value: "p-y", text: "Yves Test (100 %)" }, remove],
      [me, { value: "p-z", text: "Zora Test" }, remove],
    ];
    expect(path18HandChange(rows)).toEqual({ kind: "person", index: 1, value: "p-y", to: "Yves Test" });
  });
  it("takes a person without the needed grade when no other is offered on that row", () => {
    expect(path18HandChange([[me, { value: "p-x", text: "Xenia Test (60 %) · ohne Stufe" }, remove]]))
      .toEqual({ kind: "person", index: 0, value: "p-x", to: "Xenia Test" });
  });
  it("removes row 0 by hand only when no row offers another person (the staging case of run 46721240050)", () => {
    expect(path18HandChange([[me, remove], [me, remove], [me]])).toEqual({ kind: "removed", index: 0 });
  });
  it("never picks the removal option or the proposed person as the other person", () => {
    expect(path18HandChange([[me, remove, { value: "", text: "leer" }]])).toEqual({ kind: "removed", index: 0 });
  });
  it("refuses a proposal without rows", () => {
    expect(() => path18HandChange([])).toThrow(RangeError);
  });
});

describe("settleBody / bodySettleBudget (R6 fix, staging-smoke 46772397903 job 143091631933)", () => {
  it("a body that never settles does not hold the step longer than its budget (the path-1 hang)", async () => {
    const never = new Promise<never>(() => {});
    const t0 = Date.now();
    await expect(settleBody(never, 50)).resolves.toBe("open");
    expect(Date.now() - t0).toBeLessThan(1_000);
  });
  it("a settled body is «complete», also when finished() rejects (the status line is already known)", async () => {
    await expect(settleBody(Promise.resolve(null), 1_000)).resolves.toBe("complete");
    await expect(settleBody(Promise.reject(new Error("aborted")), 1_000)).resolves.toBe("complete");
  });
  it("the body budget is at most BODY_SETTLE_MS and never runs past ACTION_BUDGET_MS", () => {
    expect(bodySettleBudget(585)).toBe(BODY_SETTLE_MS);
    expect(bodySettleBudget(ACTION_BUDGET_MS - 1_000)).toBe(1_000);
    expect(BODY_SETTLE_MS).toBe(2_000);
    expect(bodySettleBudget(ACTION_BUDGET_MS + 5_000)).toBe(0);
    expect(BODY_SETTLE_MS).toBeLessThan(ACTION_BUDGET_MS);
  });
  it("the smoke awaits res.finished() only through settleBody (no unbounded wait)", async () => {
    const { readFileSync } = await import("node:fs");
    const spec = readFileSync("tests/staging-smoke/founder-click-paths.spec.ts", "utf8");
    expect(spec).not.toMatch(/await\s+res\.finished\(\)/);
    expect(spec).toMatch(/settleBody\(res\.finished\(\), bodySettleBudget\(headerMs\)\)/);
  });
});

describe("staging-smoke path 9 counts only active take cards (R6 fix, staging-smoke 46780992723)", () => {
  it("an ended take of an earlier run on the same day is not counted; each block still needs exactly one card", async () => {
    const { readFileSync } = await import("node:fs");
    const spec = readFileSync("tests/staging-smoke/founder-click-paths.spec.ts", "utf8");
    const path9 = spec.slice(spec.indexOf('test("path 9:'), spec.indexOf("// HD-3a-F3 path 11"));
    expect(path9).toMatch(/filter\(\{ hasNot: page\.getByTestId\("visit-status"\)\.filter\(\{ hasText: TAKE_ENDED_STATUS \}\) \}\)/);
    expect(path9).toMatch(/const block1 = activeCard\(\/07:00 – 11:30\/\);/);
    expect(path9).toMatch(/await expect\(block1\)\.toHaveCount\(1\);/);
    expect(path9).toMatch(/await expect\(block2\)\.toHaveCount\(1\);/);
  });
});

describe("stationSmokeAccounts (HEIM-ACL paths 19–21)", () => {
  it("returns the three station accounts with trimmed passwords", async () => {
    const { stationSmokeAccounts } = await import("../staging-smoke/target");
    const a = stationSmokeAccounts({ STAGING_SMOKE_PW_STATIONSLEITUNG: " s ", STAGING_SMOKE_PW_STATIONSLEITUNG2: "b", STAGING_SMOKE_PW_MITARBEIT: "m" });
    expect(a.stationLead).toEqual({ email: "stationsleitung.test@navora.test", password: "s" });
    expect(a.stationLeadB).toEqual({ email: "stationsleitung2.test@navora.test", password: "b" });
    expect(a.staff).toEqual({ email: "mitarbeit.test@navora.test", password: "m" });
  });

  it("fails naming only the missing variable, never a value", async () => {
    const { stationSmokeAccounts } = await import("../staging-smoke/target");
    expect(() => stationSmokeAccounts({ STAGING_SMOKE_PW_STATIONSLEITUNG: "secret-value" })).toThrow(
      "staging-smoke: missing secrets STAGING_SMOKE_PW_STATIONSLEITUNG2, STAGING_SMOKE_PW_MITARBEIT");
    try {
      stationSmokeAccounts({ STAGING_SMOKE_PW_STATIONSLEITUNG: "secret-value" });
    } catch (e) {
      expect(String(e)).not.toContain("secret-value");
    }
  });
});

// STG-SMK-P13 (PO decision 2026-12-08 22:39 CET): path 13 moves on to the next week when its hand change of row 0 would
// leave no row to take over (the one-row residue proposal of staging-smoke 48145106545).
describe("path13UsableProposal (STG-SMK-P13)", () => {
  const me = { value: "p-me", text: "Mia Test (80 %)" };
  const remove = { value: "", text: "— Dienst entfernen —" };
  const other = { value: "p-x", text: "Xenia Test (60 %)" };

  it("refuses the one-row proposal without another person (staging-smoke 48145106545)", () => {
    expect(path13UsableProposal(1, [me, remove])).toBe(false);
  });

  it("refuses an empty proposal", () => {
    expect(path13UsableProposal(0, [])).toBe(false);
  });

  it("accepts one row when row 0 offers another person", () => {
    expect(path13UsableProposal(1, [me, other, remove])).toBe(true);
    expect(path13UsableProposal(1, [me, remove, other])).toBe(true);
  });

  it("accepts two or more rows even when row 0 offers no other person (row 0 removed, the rest taken over)", () => {
    expect(path13UsableProposal(2, [me, remove])).toBe(true);
    expect(path13UsableProposal(5, [me])).toBe(true);
  });
});
