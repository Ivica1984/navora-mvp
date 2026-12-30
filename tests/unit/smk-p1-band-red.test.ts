import { describe, expect, it } from "vitest";
import { path1BandRows, path1Mode } from "../staging-smoke/target";

// PROBE SMK-P1-BAND (working name; red reproduction, do not merge). staging-smoke window run 52684627234 on 30.12.
// (job 163047064050, `5dd7503f`): path 1 went red. A path-5 Rhein 2 «Früh» gap order of the same client `kunde`
// (start 07:00, created GAP_ORDER_LEAD_DAYS ahead and aged down to day +1) lies in path 1's day-+1 band. `path1BandRows`
// counts every row that *starts* between 07:00 and 21:50, whatever its length, so `path1Mode` returned «re-read» on
// that order and `reReadOwnTake` waited for a tag the nurse's released card does not carry (180 s timeout).
// Path 1 only ever orders one 10-minute slot (SLOT_MINUTES), so a row whose end is not start + 10 min is not its order.
// These cases state the expected rule and are red on `recovery/main` until the fix is released by `po`.
// The second half of the finding (a card without `shift-offer-tag` should fail with a name at once) lives in the spec
// (`reReadOwnTake`) and is not reproduced here: no pure helper exists for it.

const DAY = "2026-12-31";
const pathOneRow = { id: "p1", text: "Schichtauftrag · HF · Do 31.12.2026 08:00 – 08:10 · Noch nicht gedeckt" };
// The shape of the row of a home's Früh gap order: same client, same day, start 07:00, a whole shift long.
const fruehGapRow = { id: "p5", text: "Schichtauftrag · HF · Do 31.12.2026 07:00 – 15:00 · Gedeckt" };

describe("SMK-P1-BAND (red probe): path 1 counts only its own 10-minute rows in the band", () => {
  it("does not take a path-5 Früh gap order (07:00 – 15:00) for path 1's order", () => {
    expect(path1BandRows([fruehGapRow], DAY)).toEqual([]);
  });

  it("with the Früh gap order and path 1's own row, re-reads path 1's row (not «2 orders in the band»)", () => {
    const hits = path1BandRows([fruehGapRow, pathOneRow], DAY);
    expect(path1Mode(new Set([DAY]), hits)).toEqual({ mode: "re-read", hit: { id: "p1", start: "08:00" } });
  });

  it("still reads path 1's own 10-minute row (green today, must stay green)", () => {
    expect(path1BandRows([pathOneRow], DAY)).toEqual([{ id: "p1", start: "08:00" }]);
  });
});
