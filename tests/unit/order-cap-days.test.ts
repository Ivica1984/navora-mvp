import { describe, expect, it } from "vitest";
import { ORDER_DAYS_MAX_WINDOW_DAYS as APP_MAX, parseOrderDayWindow } from "@/features/orders/rules";
import {
  API_ROW_CAP,
  ORDER_DAYS_CHUNK,
  ORDER_DAYS_MAX_WINDOW_DAYS,
  freeDayOffset,
  freeDayOffsetPaged,
  orderDaysQuery,
  parseOrderDays,
  path5StartDay,
  path5StartDayPaged,
  smokePath3SlotSearch,
  zurichDayWindow,
  zurichInstants,
} from "../staging-smoke/target";
import { zurichDay } from "../e2e/support/durchgang-time";

// ORDER-CAP OC6 path (C1, PO decision 2026-12-08 02:39 CET on #2300): the smoke reads used days per bounded window
// (GET /api/order/days, client_order_days(), migration 0218) instead of the whole /order list. These tests prove that
// the windowed search chooses exactly what the old whole-list search chose, never reads a window over the server bound,
// and fails closed on any odd answer.

const NOW = Date.UTC(2026, 11, 8, 4, 0); // Tue 2026-12-08 05:00 Zurich (CET)

/** A reader over a fixed set of used days that records every window it is asked for. */
function reader(used: ReadonlySet<string>) {
  const windows: Array<[string, string]> = [];
  const read = async (fromDay: string, toDay: string) => {
    windows.push([fromDay, toDay]);
    return new Set([...used].filter((d) => d >= fromDay && d < toDay));
  };
  return { read, windows };
}

const daysFrom = (from: number, n: number) => Array.from({ length: n }, (_, k) => zurichDay(NOW, from + k));
const dayCount = (a: string, b: string) => (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000;

describe("freeDayOffsetPaged equals freeDayOffset on the whole list", () => {
  const cases: Array<[string, Set<string>, number, number]> = [
    ["no order", new Set(), 40, 1],
    ["the first day used", new Set(daysFrom(40, 1)), 40, 1],
    // staging 2026-11-29: every day from +120 to +330 held an order (first free +344 with the 75–104 front of #1642)
    ["a front of 400 used days (crosses two windows)", new Set(daysFrom(40, 400)), 40, 1],
    ["a night needs two free days", new Set([...daysFrom(75, 30), zurichDay(NOW, 106)]), 75, 2],
    ["a gap exactly at a window border", new Set(daysFrom(40, ORDER_DAYS_CHUNK - 1)), 40, 2],
  ];
  for (const [name, used, from, span] of cases) {
    it(name, async () => {
      const { read, windows } = reader(used);
      expect(await freeDayOffsetPaged(NOW, from, read, span)).toBe(freeDayOffset(NOW, from, used, span));
      for (const [a, b] of windows) {
        expect(dayCount(a, b)).toBeLessThanOrEqual(ORDER_DAYS_MAX_WINDOW_DAYS - 1);
        expect(dayCount(a, b)).toBeGreaterThan(0);
      }
    });
  }
  it("path 5's start day is the same as before", async () => {
    const used = new Set(daysFrom(120, 211));
    expect(await path5StartDayPaged(NOW, 120, reader(used).read)).toBe(path5StartDay(NOW, 120, used));
  });
  it("refuses (never skips) when the horizon is full, and a reader failure fails the path", async () => {
    await expect(freeDayOffsetPaged(NOW, 40, reader(new Set(daysFrom(40, 20))).read, 1, 10)).rejects.toThrow(/no free day/);
    await expect(freeDayOffsetPaged(NOW, 40, async () => { throw new Error("HTTP 500"); })).rejects.toThrow(/HTTP 500/);
    await expect(freeDayOffsetPaged(NOW, 40, reader(new Set()).read, 1, 10, 400)).rejects.toThrow(/server bound/);
  });
});

describe("smokePath3SlotSearch", () => {
  const at = (hh: number, mm: number) => Date.UTC(2026, 10, 20, hh - 1, mm); // CET
  it("takes the slot 20 minutes ahead when nothing is busy, with the old refusals", async () => {
    expect(await smokePath3SlotSearch(at(17, 53), async () => false)).toEqual({ day: "2026-11-20", from: "18:13", to: "18:23" });
    await expect(smokePath3SlotSearch(at(0, 29), async () => false)).rejects.toThrow(/between 00:30 and 23:20/);
    await expect(smokePath3SlotSearch(at(21, 45), async () => true)).rejects.toThrow(/no free 10-minute slot/);
  });
  it("never returns a slot overlapping an order, with an order ending at the slot start counted as busy", async () => {
    // Orders of today as instants (the database rule: starts_at < slot end and ends_at >= slot start).
    const orders = [[at(18, 14), at(18, 24)], [at(18, 24), at(18, 34)], [at(18, 40), at(18, 44)]];
    const probes: Array<[number, number]> = [];
    const slot = await smokePath3SlotSearch(at(17, 54), async (f, t) => {
      probes.push([f, t]);
      return orders.some(([s, e]) => s < t && e >= f);
    });
    expect(slot).toEqual({ day: "2026-11-20", from: "18:54", to: "19:04" });
    expect(probes.every(([f, t]) => t - f === 10 * 60_000)).toBe(true);
  });
});

describe("zurichInstants / zurichDayWindow / orderDaysQuery", () => {
  it("maps wall minutes to instants in winter and summer", () => {
    expect(zurichInstants("2026-12-08", 7 * 60)).toEqual([Date.UTC(2026, 11, 8, 6, 0)]);
    expect(zurichInstants("2027-07-01", 7 * 60)).toEqual([Date.UTC(2027, 6, 1, 5, 0)]);
    expect(zurichInstants("2026-12-08", 24 * 60)).toEqual([Date.UTC(2026, 11, 8, 23, 0)]);
  });
  it("gives the repeated autumn hour both instants and the missing spring hour the PostgreSQL instant", () => {
    expect(zurichInstants("2026-10-25", 2 * 60 + 30)).toEqual([Date.UTC(2026, 9, 25, 0, 30), Date.UTC(2026, 9, 25, 1, 30)]);
    expect(zurichInstants("2027-03-28", 2 * 60 + 30)).toEqual([Date.UTC(2027, 2, 28, 1, 30)]);
  });
  it("builds the window of Zurich days [from, to) and refuses one over the server bound", () => {
    const w = zurichDayWindow("2026-12-08", "2026-12-10");
    expect(w).toEqual({ fromMs: Date.UTC(2026, 11, 7, 23, 0), toMs: Date.UTC(2026, 11, 9, 23, 0) });
    expect(orderDaysQuery(w.fromMs, w.toMs)).toBe("von=2026-12-07T23%3A00%3A00.000Z&bis=2026-12-09T23%3A00%3A00.000Z");
    expect(() => orderDaysQuery(w.toMs, w.fromMs)).toThrow(/forward/);
    expect(() => orderDaysQuery(0, (ORDER_DAYS_MAX_WINDOW_DAYS + 1) * 86_400_000)).toThrow(/366/);
    expect(ORDER_DAYS_MAX_WINDOW_DAYS).toBe(APP_MAX);
  });
});

describe("parseOrderDays (fail closed, row-cap guard kept)", () => {
  it("accepts a list of days", () => {
    expect(parseOrderDays({ days: ["2026-12-08", "2026-12-09"] })).toEqual(new Set(["2026-12-08", "2026-12-09"]));
    expect(parseOrderDays({ days: [] }).size).toBe(0);
  });
  it("refuses anything else, never reading it as «no days»", () => {
    for (const body of [null, {}, { days: null }, { days: ["08.12.2026"] }, { days: [1] }, { error: "invalid_window" }]) {
      expect(() => parseOrderDays(body)).toThrow(/did not answer a list of days/);
    }
    expect(() => parseOrderDays({ days: Array.from({ length: API_ROW_CAP }, () => "2026-12-08") })).toThrow(/row cap/);
  });
});

describe("parseOrderDayWindow (route GET /api/order/days)", () => {
  const p = (q: string) => parseOrderDayWindow(new URLSearchParams(q));
  it("accepts ISO instants with an offset and normalises them to UTC", () => {
    expect(p("von=2026-12-08T00:00:00%2B01:00&bis=2026-12-09T00:00:00%2B01:00"))
      .toEqual({ from: "2026-12-07T23:00:00.000Z", to: "2026-12-08T23:00:00.000Z" });
    expect(p("von=2026-12-07T23:00:00.000Z&bis=2027-12-08T23:00:00.000Z")).not.toBeNull(); // exactly 366 days
  });
  it("refuses a missing, local, malformed, backward or too long window", () => {
    for (const q of ["", "von=2026-12-08T00:00:00Z", "von=2026-12-08&bis=2026-12-09", "von=2026-12-08T00:00:00&bis=2026-12-09T00:00:00",
      "von=x&bis=y", "von=2026-12-09T00:00:00Z&bis=2026-12-08T00:00:00Z", "von=2026-12-08T00:00:00Z&bis=2026-12-08T00:00:00Z",
      "von=2026-12-07T23:00:00Z&bis=2027-12-08T23:00:01Z", "von=2026-13-40T00:00:00Z&bis=2027-01-01T00:00:00Z"]) {
      expect(p(q), q).toBeNull();
    }
  });
});
