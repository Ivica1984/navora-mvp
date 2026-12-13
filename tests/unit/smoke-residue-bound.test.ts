import { describe, expect, it } from "vitest";
import {
  NEAR_WINDOW_DAYS,
  PATH1_DAY_OFFSET,
  PATH1_FIRST_MINUTE,
  PATH1_LAST_END,
  PATH2_NIGHT_OFFSET,
  freeDayOffset,
  path24Days,
  path26Days,
  path2Mode,
  path2Night,
  path5StartDay,
  smokeNearSlotSearch,
  zurichInstants,
} from "../staging-smoke/target";
import { zurichDay } from "../e2e/support/durchgang-time";

// FIELD-57014c-C3 (STG-SMK-GROWTH; PO decision 2026-12-13 00:39, brief FIELD-57014c.md; design note
// docs/engineering/FIELD-57014c-C3_DESIGN.md). Probe #2520 showed path 1's old chooser (`freeDayOffset(now, 40, used)`,
// one order per client day) red: at 3 runs a day «upcoming» grew linearly and never aged out. These cases simulate the
// order paths with the C3 choosers over SIM_DAYS days and RUNS_PER_DAY runs a day; orders whose day is past drop out.

const NOW = Date.UTC(2026, 11, 13, 6, 0); // Sun 2026-12-13 07:00 Zurich (CET)
const DAY_MS = 86_400_000;
const SIM_DAYS = 60;
/** Days simulated for the C3 choosers: three near windows (steady state is reached after two days); kept short because
 * every slot probe formats Zurich instants. */
const SIM_DAYS_C3 = 3 * NEAR_WINDOW_DAYS;

/** Path 1 with the old chooser (the probe's model): the first whole day free of client orders from +40. */
function simulateOldPath1(runsPerDay: number) {
  const used = new Set<string>();
  for (let d = 0; d < SIM_DAYS; d++) {
    const now = NOW + d * DAY_MS;
    const today = zurichDay(now);
    for (const day of [...used]) if (day < today) used.delete(day);
    for (let r = 0; r < runsPerDay; r++) used.add(zurichDay(now, freeDayOffset(now, 40, used)));
  }
  return used.size;
}

/**
 * Paths 1 and 2 with the C3 choosers. Busy = every order slot of the client (a superset of the nurse's takes, which the
 * spec reads on /field as well). Each run of path 1 orders the slot `smokeNearSlotSearch` returns; path 2 orders the
 * night only when `path2Mode` reads the night free. Returns the upcoming orders at the end and the largest offset used.
 */
async function simulateC3(runsPerDay: number) {
  let orders: Array<{ fromMs: number; toMs: number }> = [];
  let maxOffset = 0;
  let created2 = 0;
  for (let d = 0; d < SIM_DAYS_C3; d++) {
    const now = NOW + d * DAY_MS;
    orders = orders.filter((o) => o.toMs > now); // ended orders no longer count as upcoming (and no longer block)
    for (let r = 0; r < runsPerDay; r++) {
      // runs spread over the same Zurich day 07:00–24:00 (the concurrency group serialises them)
      const runNow = now + r * Math.floor((17 * 60) / runsPerDay) * 60_000;
      const busy = async (fromMs: number, toMs: number) => orders.some((o) => o.fromMs < toMs && o.toMs > fromMs);
      const slot = await smokeNearSlotSearch(runNow, PATH1_DAY_OFFSET, busy);
      const startMin = Number(slot.from.slice(0, 2)) * 60 + Number(slot.from.slice(3));
      orders.push({ fromMs: Math.min(...zurichInstants(slot.day, startMin)), toMs: Math.max(...zurichInstants(slot.day, startMin + 10)) });
      maxOffset = Math.max(maxOffset, PATH1_DAY_OFFSET);
      const night = path2Night(runNow);
      const nightDays = new Set(orders.filter((o) => o.fromMs < night.toMs && o.toMs > night.fromMs).map(() => night.day));
      if (path2Mode(nightDays) === "created") {
        orders.push({ fromMs: night.fromMs, toMs: night.toMs });
        created2++;
      }
      maxOffset = Math.max(maxOffset, PATH2_NIGHT_OFFSET);
    }
  }
  const end = NOW + SIM_DAYS_C3 * DAY_MS;
  return { upcoming: orders.filter((o) => o.toMs > end).length, maxOffset, created2 };
}

describe("FIELD-57014c-C3: smoke orders stay bounded", () => {
  it("control: the old path-1 chooser grows without bound at 3 runs a day (probe #2520, red there by design)", () => {
    expect(simulateOldPath1(3)).toBeGreaterThan(3 * NEAR_WINDOW_DAYS);
  });

  for (const runs of [3, 12, 40]) {
    it(`paths 1 and 2 at ${runs} runs a day: upcoming orders stay within ${runs} × ${NEAR_WINDOW_DAYS}, every offset within the near window`, async () => {
      const { upcoming, maxOffset, created2 } = await simulateC3(runs);
      expect(upcoming).toBeLessThanOrEqual(runs * NEAR_WINDOW_DAYS);
      expect(maxOffset).toBeLessThanOrEqual(NEAR_WINDOW_DAYS);
      expect(created2, "C3-b: one path-2 night per Zurich day").toBe(SIM_DAYS_C3);
    }, 60_000);
  }

  it("path 1 refuses with a named reason when day +1 has no free slot, never another day", async () => {
    await expect(smokeNearSlotSearch(NOW, PATH1_DAY_OFFSET, async () => true)).rejects.toThrow(/kein freier 10-Minuten-Slot am 2026-12-14/);
    await expect(smokeNearSlotSearch(NOW, 0, async () => false)).rejects.toThrow(RangeError);
    await expect(smokeNearSlotSearch(NOW, NEAR_WINDOW_DAYS + 1, async () => false)).rejects.toThrow(RangeError);
  });

  it("path 1 slots lie between 07:00 and 22:00 of day +1 (clear of path 2's nights on both sides)", async () => {
    const first = await smokeNearSlotSearch(NOW, PATH1_DAY_OFFSET, async () => false);
    expect(first).toEqual({ day: "2026-12-14", from: "07:00", to: "07:10" });
    let seen = 0;
    const last = await smokeNearSlotSearch(NOW, PATH1_DAY_OFFSET, async () => ++seen < (PATH1_LAST_END - PATH1_FIRST_MINUTE) / 10);
    expect(last).toEqual({ day: "2026-12-14", from: "21:50", to: "22:00" });
  });

  it("path 2's night is day +1 22:00 to day +2 07:00 Zurich, also across the spring clock change", () => {
    const n = path2Night(NOW);
    expect(n.day).toBe("2026-12-14");
    expect(new Date(n.fromMs).toISOString()).toBe("2026-12-14T21:00:00.000Z");
    expect(new Date(n.toMs).toISOString()).toBe("2026-12-15T06:00:00.000Z");
    const spring = path2Night(Date.UTC(2027, 2, 27, 12, 0)); // Sat 2027-03-27; the night 28 → 29 is after the change
    expect(spring.day).toBe("2027-03-28");
    expect(new Date(spring.toMs).toISOString()).toBe("2027-03-29T05:00:00.000Z");
    expect(path2Mode(new Set())).toBe("created");
    expect(path2Mode(new Set(["2026-12-14"]))).toBe("re-read");
  });

  it("paths 24 and 26 keep a day without a take: paths 1 and 2 touch only days +1 and +2, paths 5 and 9 start at +7", () => {
    const touched = new Set([zurichDay(NOW, PATH1_DAY_OFFSET), zurichDay(NOW, PATH2_NIGHT_OFFSET), zurichDay(NOW, PATH2_NIGHT_OFFSET + 1)]);
    expect(path24Days(NOW).filter((d) => !touched.has(d) && d < zurichDay(NOW, NEAR_WINDOW_DAYS)).length).toBeGreaterThan(0);
    expect(path26Days(NOW).filter((d) => !touched.has(d) && d < zurichDay(NOW, NEAR_WINDOW_DAYS)).length).toBeGreaterThan(0);
    expect(path5StartDay(NOW, NEAR_WINDOW_DAYS, new Set())).toBe(zurichDay(NOW, NEAR_WINDOW_DAYS));
  });

  // NAMED LIMIT (for `po`, not a pass condition of the bound): each run of path 5 (and of path 9) consumes the one
  // Rhein 2 Früh gap (GS gap) of a day, and any client order excludes the day. With r runs a day the start of paths 5
  // and 9 therefore still moves forward about r − 1 days a day from +7: C3-a alone does not bound them. This case
  // measures that front so the gap is visible; C3-b for paths 5 and 9 would close it (proposal in the PR).
  it("named limit: with C3-a only, paths 5 and 9 move forward about r − 1 days a day from +7", () => {
    const used = new Set<string>();
    let front = 0;
    for (let d = 0; d < SIM_DAYS; d++) {
      const now = NOW + d * DAY_MS;
      const today = zurichDay(now);
      for (const day of [...used]) if (day < today) used.delete(day);
      for (let r = 0; r < 3; r++) {
        const off = freeDayOffset(now, NEAR_WINDOW_DAYS, used);
        front = off;
        used.add(zurichDay(now, off));
      }
    }
    expect(front).toBeGreaterThan(NEAR_WINDOW_DAYS + SIM_DAYS); // 3 runs a day: about +127 after 60 days
  });
});
