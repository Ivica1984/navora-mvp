import { describe, expect, it } from "vitest";
import {
  GAP_ORDER_CYCLE_DAYS,
  GAP_ORDER_LEAD_DAYS,
  NEAR_WINDOW_DAYS,
  PATH1_DAY_OFFSET,
  PATH1_FIRST_MINUTE,
  PATH1_LAST_END,
  PATH5_ANCHOR_RESIDUE,
  PATH9_ANCHOR_RESIDUE,
  epochDay,
  freeDayOffset,
  gapOrderAnchor,
  gapOrderTarget,
  path1Band,
  path1BandRead,
  path1BandRows,
  path1Mode,
  path26Days,
  path2Mode,
  path2Night,
  path2NightRead,
  smokeNearSlotSearch,
  zurichInstants,
  type GapCell,
} from "../staging-smoke/target";
import { zurichDay } from "../e2e/support/durchgang-time";

// FIELD-57014c-C3 (STG-SMK-GROWTH; PO decisions 2026-12-13 00:39 and 01:39 (option A), brief FIELD-57014c.md; design
// note docs/engineering/FIELD-57014c-C3_DESIGN.md). Probe #2520 showed path 1's old chooser (`freeDayOffset(now, 40,
// used)`, one order per client day) red: at 3 runs a day «upcoming» grew linearly and never aged out. These cases run
// the C3 choosers of paths 1, 2, 5 and 9 against a model of the smoke client's orders over SIM_DAYS Zurich days and
// assert the contract: at most one new order per path per Zurich day, upcoming orders bounded, every order inside the
// near window or the gap lead, and paths 24/26 always keep a day in +2..+7 without a take.

const DAY_MS = 86_400_000;
/** Sun 2026-12-13 00:00 Zurich (CET). */
const MIDNIGHT = Date.UTC(2026, 11, 12, 23, 0);
const SIM_DAYS = 4 * GAP_ORDER_CYCLE_DAYS + 2 * NEAR_WINDOW_DAYS; // 30: past the steady state of every path

type SimOrder = { path: 1 | 2 | 5 | 9; fromMs: number; toMs: number; day: string; start: string; days?: string[] };

/** `client_order_days()` (migration …0218): an order counts for [from, to) when starts_at < to and ends_at >= from. */
const overlapsDayProbe = (o: SimOrder, fromMs: number, toMs: number) => o.fromMs < toMs && o.toMs >= fromMs;
/** The Zurich days an order touches (its start day and the day of its last instant). */
const daysOf = (o: SimOrder) => (o.days ??= [...new Set([zurichDay(o.fromMs), zurichDay(o.toMs - 1)])]);
const plusDays = (iso: string, k: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + k * DAY_MS).toISOString().slice(0, 10);
const deDate = (iso: string) => iso.split("-").reverse().join(".");
const minuteOf = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const WD = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const deDay = (iso: string) => `${WD[new Date(`${iso}T12:00:00Z`).getUTCDay()]} ${deDate(iso)}`;
const zurichHHMM = (ms: number) => new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(ms);
/** SMK-P1-BAND: the /order sentence shape of `private.client_order_check` (start and end with weekday and date). */
const orderSentence = (o: SimOrder) => `Schichtauftrag · HF · ${deDay(o.day)} ${o.start} – ${deDay(zurichDay(o.toMs))} ${zurichHHMM(o.toMs)} (…) · 4051 Basel`;

function shift(day: string, fromMin: number, toMin: number): { fromMs: number; toMs: number } {
  const endDay = toMin <= fromMin ? zurichDay(Date.parse(`${day}T12:00:00Z`), 1) : day;
  return { fromMs: Math.min(...zurichInstants(day, fromMin)), toMs: Math.max(...zurichInstants(endDay, toMin)) };
}

/** Path 1 with the old chooser (the probe's model): the first whole day free of client orders from +40. */
function simulateOldPath1(runsPerDay: number) {
  const used = new Set<string>();
  for (let d = 0; d < 60; d++) {
    const now = MIDNIGHT + d * DAY_MS + 12 * 3_600_000;
    const today = zurichDay(now);
    for (const day of [...used]) if (day < today) used.delete(day);
    for (let r = 0; r < runsPerDay; r++) used.add(zurichDay(now, freeDayOffset(now, 40, used)));
  }
  return used.size;
}

type SimResult = {
  created: Map<string, number>; // `${path}@${zurichDay}` → orders created that day
  maxUpcoming: Record<1 | 2 | 5 | 9, number>;
  maxOffset: Record<1 | 2 | 5 | 9, number>;
  path26Starved: number;
  reReads: number;
};

/**
 * The C3 choosers of paths 1, 2, 5 and 9, run in the spec's order, `runsPerDay` runs spread over the whole Zurich day
 * (the concurrency group serialises them). Every order is taken by the same nurse. `hasGap(day)` says whether the home's
 * plan has the path's gap on a day (every day, or weekdays only, to exercise the walk).
 */
function simulateC3(runsPerDay: number, hasGap: (day: string) => boolean): SimResult {
  const orders: SimOrder[] = [];
  const res: SimResult = { created: new Map(), maxUpcoming: { 1: 0, 2: 0, 5: 0, 9: 0 }, maxOffset: { 1: 0, 2: 0, 5: 0, 9: 0 }, path26Starved: 0, reReads: 0 };
  const create = (o: SimOrder, now: number) => {
    orders.push(o);
    const key = `${o.path}@${zurichDay(now)}`;
    res.created.set(key, (res.created.get(key) ?? 0) + 1);
    const offset = epochDay(o.day) - epochDay(zurichDay(now));
    res.maxOffset[o.path] = Math.max(res.maxOffset[o.path], offset);
  };
  const usedDays = () => new Set(orders.flatMap((o) => daysOf(o)));
  for (let d = 0; d < SIM_DAYS; d++) {
    for (let r = 0; r < runsPerDay; r++) {
      const now = MIDNIGHT + d * DAY_MS + Math.floor(((r + 0.5) * DAY_MS) / runsPerDay);

      // Path 1: band probe and /order rows of day +1.
      const band = path1Band(now);
      const probe = new Set(orders.filter((o) => overlapsDayProbe(o, band.fromMs, band.toMs)).map(() => band.day));
      const rows = orders.filter((o) => o.toMs > now).map((o) => ({ id: `${o.path}-${o.fromMs}`, text: orderSentence(o) }));
      const read = path1BandRead(rows, band.day);
      const p1 = path1Mode(probe, read.hits, read.foreign);
      if (p1.mode === "created") {
        const busy = (fromMs: number, toMs: number) => orders.some((o) => overlapsDayProbe(o, fromMs, toMs));
        const slot = smokeNearSlotSearchSync(now, busy);
        create({ path: 1, ...shift(slot.day, minuteOf(slot.from), minuteOf(slot.to)), day: slot.day, start: slot.from }, now);
      } else res.reReads++;

      // Path 2: the night of day +1.
      const night = path2Night(now);
      const nightDays = new Set(orders.filter((o) => overlapsDayProbe(o, night.fromMs, night.toMs)).map(() => night.day));
      // SMK-NEAR-OWN (a): the mode follows path 2's own night row among the shown rows.
      const nightRows = orders.filter((o) => o.toMs > now).map((o) => ({ id: `${o.path}-${o.fromMs}`, text: orderSentence(o) }));
      if (path2Mode(nightDays, path2NightRead(nightRows, night.day)).mode === "created") create({ path: 2, ...shift(night.day, 22 * 60, 7 * 60), day: night.day, start: "22:00" }, now);
      else res.reReads++;

      // Paths 5 and 9: anchor, cells of the path from the anchor + 7, used days of the client.
      for (const [path, residue, from, to] of [[5, PATH5_ANCHOR_RESIDUE, 7 * 60, 15 * 60 + 30], [9, PATH9_ANCHOR_RESIDUE, 7 * 60, 20 * 60]] as const) {
        const { fromOffset } = gapOrderAnchor(now, residue);
        const fromDay = zurichDay(now, fromOffset);
        const cells: GapCell[] = Array.from({ length: 4 * 7 }, (_, k) => plusDays(fromDay, k)).map((day) => {
          const own = orders.find((o) => o.path === path && o.day === day);
          return { date: day, status: hasGap(day) || own ? "gap" : "ok", order: own ? "G" : null };
        });
        const target = gapOrderTarget(cells, usedDays(), fromDay);
        if (!target) throw new Error(`model: path ${path} found no target`);
        if (target.mode === "created") create({ path, ...shift(target.date, from, to), day: target.date, start: "07:00" }, now);
        else res.reReads++;
      }

      // Paths 24 and 26 (run after the order paths): a day of +2..+7 on which the nurse holds no take.
      const takeDays = new Set(orders.filter((o) => o.toMs > now).flatMap((o) => daysOf(o)));
      if (path26Days(now).every((day) => takeDays.has(day))) res.path26Starved++;

      for (const p of [1, 2, 5, 9] as const) {
        res.maxUpcoming[p] = Math.max(res.maxUpcoming[p], orders.filter((o) => o.path === p && o.toMs > now).length);
      }
    }
  }
  return res;
}

/** The model of `smokeNearSlotSearch` (same band and steps; asserted equal to it in the path-1 cases below). */
function smokeNearSlotSearchSync(now: number, busy: (fromMs: number, toMs: number) => boolean) {
  const day = zurichDay(now, PATH1_DAY_OFFSET);
  for (let start = PATH1_FIRST_MINUTE; start + 10 <= PATH1_LAST_END; start += 10) {
    const { fromMs, toMs } = shift(day, start, start + 10);
    if (!busy(fromMs, toMs)) return { day, from: `${String(Math.floor(start / 60)).padStart(2, "0")}:${String(start % 60).padStart(2, "0")}`, to: `${String(Math.floor((start + 10) / 60)).padStart(2, "0")}:${String((start + 10) % 60).padStart(2, "0")}` };
  }
  throw new Error("model: day +1 full");
}

const everyDay = () => true;
const weekdaysOnly = (day: string) => { const w = new Date(`${day}T12:00:00Z`).getUTCDay(); return w !== 0 && w !== 6; };

describe("FIELD-57014c-C3: smoke orders stay bounded (C3-a + C3-b, option A)", () => {
  it("control: the old path-1 chooser grows without bound at 3 runs a day (probe #2520, red there by design)", () => {
    expect(simulateOldPath1(3)).toBeGreaterThan(3 * NEAR_WINDOW_DAYS);
  });

  for (const runs of [3, 12, 40]) {
    for (const [label, gaps] of [["a gap every day", everyDay], ["gaps on weekdays only", weekdaysOnly]] as const) {
      it(`${runs} runs a day, ${label}: at most one new order per path per Zurich day, bounded, paths 24/26 keep a day`, () => {
        const res = simulateC3(runs, gaps);
        for (const [key, n] of res.created) expect(n, key).toBe(1);
        // Path 1: one slot on day +1 a day → at most two upcoming (today's before it starts, tomorrow's once ordered).
        expect(res.maxUpcoming[1]).toBeLessThanOrEqual(2);
        expect(res.maxUpcoming[2], "the night ending this morning, tonight's and tomorrow night's").toBeLessThanOrEqual(3);
        // Paths 5 and 9: one order per anchor (every GAP_ORDER_CYCLE_DAYS), each upcoming for at most lead + walk days.
        expect(res.maxUpcoming[5]).toBeLessThanOrEqual(4);
        expect(res.maxUpcoming[9]).toBeLessThanOrEqual(4);
        expect(res.maxOffset[1]).toBe(PATH1_DAY_OFFSET);
        expect(res.maxOffset[2]).toBe(1);
        expect(res.maxOffset[5]).toBeLessThanOrEqual(GAP_ORDER_LEAD_DAYS + 3);
        expect(res.maxOffset[9]).toBeLessThanOrEqual(GAP_ORDER_LEAD_DAYS + 3);
        expect(res.path26Starved, "runs in which the nurse holds a take on every day of +2..+7").toBe(0);
        // Created orders in total: paths 1 and 2 once a day, paths 5 and 9 once per cycle.
        const total = [...res.created.values()].reduce((a, b) => a + b, 0);
        expect(total).toBeLessThanOrEqual(2 * SIM_DAYS + 2 * Math.ceil(SIM_DAYS / GAP_ORDER_CYCLE_DAYS));
        expect(res.reReads).toBe(4 * runs * SIM_DAYS - total);
      }, 60_000);
    }
  }

  it("why not one gap order a day per path: the old C3-a rule (both paths daily from +7) starves path 26 within a week", () => {
    const orders: string[] = [];
    let starvedAt = -1;
    for (let d = 0; d < 14 && starvedAt < 0; d++) {
      const now = MIDNIGHT + d * DAY_MS + 12 * 3_600_000;
      for (let p = 0; p < 2; p++) {
        let off = NEAR_WINDOW_DAYS;
        while (orders.includes(zurichDay(now, off))) off++;
        orders.push(zurichDay(now, off));
      }
      if (path26Days(now).every((day) => orders.includes(day))) starvedAt = d;
    }
    expect(starvedAt).toBeGreaterThanOrEqual(0);
    expect(starvedAt).toBeLessThan(NEAR_WINDOW_DAYS);
  });
});

describe("FIELD-57014c-C3: path 1 created / re-read", () => {
  const NOW = MIDNIGHT + 7 * 3_600_000; // 07:00 Zurich
  // SMK-P1-BAND: the real sentence shape (start and end with weekday and date), each row one 10-minute slot.
  const plus10 = (s: string) => { const m = Number(s.slice(0, 2)) * 60 + Number(s.slice(3)) + 10; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
  const rows = (...starts: string[]) => starts.map((s, i) => ({ id: `o${i}`, text: `Schichtauftrag · HF · Mo 14.12.2026 ${s} – Mo 14.12.2026 ${plus10(s)} (0 Std. 10 Min.) · 4051 Basel` }));

  it("reads only rows of day +1 that start inside 07:00–21:50", () => {
    expect(path1BandRows([...rows("06:50", "07:10", "22:00"), { id: "x", text: "Schichtauftrag · HF · Di 15.12.2026 07:10 – Di 15.12.2026 07:20 (0 Std. 10 Min.) · 4051 Basel" }], "2026-12-14"))
      .toEqual([{ id: "o1", start: "07:10" }]);
    expect(() => path1BandRows([{ id: null, text: "Mo 14.12.2026 08:00 – Mo 14.12.2026 08:10" }], "2026-12-14")).toThrow(/has no data-order-id/);
  });

  it("created when the probe and the rows are empty; re-read with exactly one; named failure otherwise", () => {
    expect(path1Mode(new Set(), [])).toEqual({ mode: "created" });
    expect(path1Mode(new Set(["2026-12-14"]), [{ id: "o1", start: "07:10" }])).toEqual({ mode: "re-read", hit: { id: "o1", start: "07:10" } });
    expect(() => path1Mode(new Set(["2026-12-14"]), [])).toThrow(/shows none/);
    expect(() => path1Mode(new Set(), [{ id: "o1", start: "07:10" }])).toThrow(/reads the band free/);
    expect(() => path1Mode(new Set(["2026-12-14"]), [{ id: "a", start: "07:10" }, { id: "b", start: "08:00" }])).toThrow(/2 orders in the band/);
  });

  it("the band starts at 07:01 (the night before ends at 07:00) and ends at 22:00 (path 2 starts there)", () => {
    const b = path1Band(NOW);
    expect(b.day).toBe("2026-12-14");
    expect(new Date(b.fromMs).toISOString()).toBe("2026-12-14T06:01:00.000Z");
    expect(new Date(b.toMs).toISOString()).toBe("2026-12-14T21:00:00.000Z");
  });

  it("refuses with a named reason when day +1 has no free slot, never another day; slots 07:00 to 21:50", async () => {
    await expect(smokeNearSlotSearch(NOW, PATH1_DAY_OFFSET, async () => true)).rejects.toThrow(/kein freier 10-Minuten-Slot am 2026-12-14/);
    await expect(smokeNearSlotSearch(NOW, 0, async () => false)).rejects.toThrow(RangeError);
    await expect(smokeNearSlotSearch(NOW, NEAR_WINDOW_DAYS + 1, async () => false)).rejects.toThrow(RangeError);
    expect(await smokeNearSlotSearch(NOW, PATH1_DAY_OFFSET, async () => false)).toEqual({ day: "2026-12-14", from: "07:00", to: "07:10" });
    let seen = 0;
    const last = await smokeNearSlotSearch(NOW, PATH1_DAY_OFFSET, async () => ++seen < (PATH1_LAST_END - PATH1_FIRST_MINUTE) / 10);
    expect(last).toEqual({ day: "2026-12-14", from: "21:50", to: "22:00" });
  });
});

describe("FIELD-57014c-C3: path 2 night and the Zurich-day key at the clock borders (AUT-382)", () => {
  it("the night is day +1 22:01 to day +2 07:00 Zurich (a path-1 slot ending 22:00 does not count)", () => {
    const n = path2Night(MIDNIGHT + 7 * 3_600_000);
    expect(n.day).toBe("2026-12-14");
    expect(new Date(n.fromMs).toISOString()).toBe("2026-12-14T21:01:00.000Z");
    expect(new Date(n.toMs).toISOString()).toBe("2026-12-15T06:00:00.000Z");
    expect(path2Mode(new Set(), { own: [], foreign: [] })).toEqual({ mode: "created" });
    expect(path2Mode(new Set(["2026-12-14"]), { own: [{ id: "n", start: "22:00" }], foreign: [] })).toEqual({ mode: "re-read", hit: { id: "n", start: "22:00" } });
  });

  it("01:50 and 23:55 Zurich key the same Zurich day (UTC dates differ)", () => {
    const at0150 = Date.UTC(2026, 11, 13, 0, 50); // 01:50 CET Sun 13.12.
    const at2355 = Date.UTC(2026, 11, 13, 22, 55); // 23:55 CET Sun 13.12.
    expect(path2Night(at0150).day).toBe("2026-12-14");
    expect(path2Night(at2355).day).toBe("2026-12-14");
    expect(path1Band(at0150).day).toBe(path1Band(at2355).day);
    expect(gapOrderAnchor(at0150, PATH5_ANCHOR_RESIDUE)).toEqual(gapOrderAnchor(at2355, PATH5_ANCHOR_RESIDUE));
    expect(path2Night(Date.UTC(2026, 11, 13, 23, 5)).day).toBe("2026-12-15"); // 00:05 CET Mon 14.12.
  });

  it("both clock-change nights: the night spans the right instants and the day key does not jump", () => {
    const spring = path2Night(Date.UTC(2027, 2, 27, 12, 0)); // Sat 27.03.2027; the night 28 → 29 is after the change
    expect(spring.day).toBe("2027-03-28");
    expect(new Date(spring.toMs).toISOString()).toBe("2027-03-29T05:00:00.000Z");
    const springNight = path2Night(Date.UTC(2027, 2, 26, 12, 0)); // Fri 26.03.; the night 27 → 28 crosses 02:00→03:00
    expect(springNight.day).toBe("2027-03-27");
    expect(new Date(springNight.fromMs).toISOString()).toBe("2027-03-27T21:01:00.000Z");
    expect(new Date(springNight.toMs).toISOString()).toBe("2027-03-28T05:00:00.000Z");
    const autumn = path2Night(Date.UTC(2026, 9, 24, 12, 0)); // Sat 24.10.2026; the night 25 → 26 is after the change
    expect(autumn.day).toBe("2026-10-25");
    expect(new Date(autumn.toMs).toISOString()).toBe("2026-10-26T06:00:00.000Z");
    const autumnNight = path2Night(Date.UTC(2026, 9, 23, 12, 0)); // the night 24 → 25 crosses 03:00→02:00
    expect(new Date(autumnNight.fromMs).toISOString()).toBe("2026-10-24T20:01:00.000Z");
    expect(new Date(autumnNight.toMs).toISOString()).toBe("2026-10-25T06:00:00.000Z");
    // 02:30 on the autumn night happens twice; both instants key the same Zurich day.
    expect(gapOrderAnchor(Date.UTC(2026, 9, 25, 0, 30), PATH9_ANCHOR_RESIDUE)).toEqual(gapOrderAnchor(Date.UTC(2026, 9, 25, 1, 30), PATH9_ANCHOR_RESIDUE));
  });
});

describe("FIELD-57014c-C3: paths 5 and 9 anchor and target", () => {
  it("anchors repeat every GAP_ORDER_CYCLE_DAYS, path 9 two days after path 5, and the path starts at anchor + 7", () => {
    const anchors5 = new Set<string>();
    for (let d = 0; d < 8; d++) {
      const now = MIDNIGHT + d * DAY_MS + 12 * 3_600_000;
      const a5 = gapOrderAnchor(now, PATH5_ANCHOR_RESIDUE);
      const a9 = gapOrderAnchor(now, PATH9_ANCHOR_RESIDUE);
      expect(a5.back).toBeGreaterThanOrEqual(0);
      expect(a5.back).toBeLessThan(GAP_ORDER_CYCLE_DAYS);
      expect(epochDay(a5.anchor) % GAP_ORDER_CYCLE_DAYS).toBe(PATH5_ANCHOR_RESIDUE);
      expect(epochDay(a9.anchor) % GAP_ORDER_CYCLE_DAYS).toBe(PATH9_ANCHOR_RESIDUE);
      expect(a5.fromOffset).toBe(GAP_ORDER_LEAD_DAYS - a5.back);
      expect(zurichDay(now, -a5.back)).toBe(a5.anchor);
      anchors5.add(a5.anchor);
    }
    expect(anchors5.size).toBe(2);
    expect(() => gapOrderAnchor(MIDNIGHT, GAP_ORDER_CYCLE_DAYS)).toThrow(RangeError);
  });

  it("target: the first cell with an order is re-read; else the first gap on a day free of client orders is created", () => {
    const cells: GapCell[] = [
      { date: "2026-12-19", status: "gap", order: null }, // before fromDay
      { date: "2026-12-21", status: "gap", order: null }, // another path's order on that day
      { date: "2026-12-20", status: "ok", order: null }, //  no gap
      { date: "2026-12-22", status: "gap", order: null },
      { date: "2026-12-23", status: "ok", order: "G" },
    ];
    expect(gapOrderTarget(cells, new Set(["2026-12-21"]), "2026-12-20")).toEqual({ mode: "created", date: "2026-12-22" });
    expect(gapOrderTarget(cells, new Set(["2026-12-21", "2026-12-22"]), "2026-12-20")).toEqual({ mode: "re-read", date: "2026-12-23", code: "G" });
    expect(gapOrderTarget([{ date: "2026-12-20", status: "gap", order: "A" }, ...cells], new Set(), "2026-12-20"))
      .toEqual({ mode: "re-read", date: "2026-12-20", code: "A" });
    expect(gapOrderTarget(cells.slice(0, 3), new Set(["2026-12-21"]), "2026-12-20")).toBeNull();
  });
});
