import { describe, expect, it } from "vitest";
import { path1BandRead, path1BandRows, path1Mode, untaggedOfferCardError } from "../staging-smoke/target";

// SMK-P1-BAND (brief docs/agents/briefs/SMK-P1-BAND.md; red probe #3091, `dd26f2c7`). staging-smoke window run
// 52684627234 on 30.12. (job 163047064050): a path-5 Rhein 2 «Früh» gap order of the same client `kunde` (07:00 to
// 15:30) had aged onto day +1, `path1BandRows` took it for path 1's order («re-read») and `reReadOwnTake` waited 180 s
// for a tag the nurse's released card does not carry.

const DAY = "2026-12-31";

describe("SMK-P1-BAND: the probe's cases (#3091, unchanged; red on recovery/main, green here)", () => {
  const pathOneRow = { id: "p1", text: "Schichtauftrag · HF · Do 31.12.2026 08:00 – 08:10 · Noch nicht gedeckt" };
  const fruehGapRow = { id: "p5", text: "Schichtauftrag · HF · Do 31.12.2026 07:00 – 15:00 · Gedeckt" };

  it("does not take a path-5 Früh gap order (07:00 – 15:00) for path 1's order", () => {
    expect(path1BandRows([fruehGapRow], DAY)).toEqual([]);
  });

  it("with the Früh gap order and path 1's own row, re-reads path 1's row (not «2 orders in the band»)", () => {
    const hits = path1BandRows([fruehGapRow, pathOneRow], DAY);
    expect(path1Mode(new Set([DAY]), hits)).toEqual({ mode: "re-read", hit: { id: "p1", start: "08:00" } });
  });

  it("still reads path 1's own 10-minute row (guard)", () => {
    expect(path1BandRows([pathOneRow], DAY)).toEqual([{ id: "p1", start: "08:00" }]);
  });
});

describe("SMK-P1-BAND: the real /order row shape", () => {
  // Read-only on navora-staging, 2026-12-30 (synthetic order 36dd6ac0…, the row path 1 took on 30.12.; shift label «Früh»):
  const stagingFrueh = { id: "36dd6ac0", text: "Gedeckt · Person benannt, geprüft für HFSchichtauftrag · HF · Do 31.12.2026 07:00 – Do 31.12.2026 15:30 (8 Std. 30 Min.) · 4051 BaselFrühUmkreis 10 km" };
  // `private.client_order_check` shape of path 1's own order (as `tests/unit/staging-smoke-target.test.ts`).
  const ownRow = { id: "own", text: "Noch nicht gedecktSchichtauftrag · HF · Do 31.12.2026 15:30 – Do 31.12.2026 15:40 (0 Std. 10 Min.) · 4051 BaselUmkreis 10 km" };
  // `private.order_split_sentence` shape: two blocks, the end of block 1 has no date.
  const splitRow = { id: "split", text: "Schichtauftrag · HF · Do 31.12.2026 07:00 – 11:30 und 16:00 – 20:00 (8 Std. 30 Min.) · 4102 Binningen" };
  // A night starting on day +1 at 21:50 ends the next day.
  const nightRow = { id: "night", text: "Schichtauftrag · HF · Do 31.12.2026 21:50 – Fr 01.01.2027 07:00 (9 Std. 10 Min.) · 4051 Basel" };

  it("the staging Früh row is foreign, path 1's own row is a hit", () => {
    expect(path1BandRead([stagingFrueh, ownRow], DAY)).toEqual({ hits: [{ id: "own", start: "15:30" }], foreign: ["07:00 – 15:30"] });
  });

  it("a split shift and a night that ends the next day are foreign, never path 1's", () => {
    expect(path1BandRead([splitRow, nightRow], DAY)).toEqual({ hits: [], foreign: ["07:00 – 11:30 (geteilt)", "21:50 – 01.01.2027 07:00"] });
  });

  it("a 10-minute row whose end lies on another day is not path 1's", () => {
    const odd = { id: "odd", text: "Schichtauftrag · HF · Do 31.12.2026 08:00 – Fr 01.01.2027 08:10 (24 Std. 10 Min.) · 4051 Basel" };
    expect(path1BandRows([odd], DAY)).toEqual([]);
  });

  it("a row of the day whose end cannot be read fails named; nothing is counted silently", () => {
    expect(() => path1BandRead([{ id: "x", text: "Schichtauftrag · HF · Do 31.12.2026 07:00 – bis Schichtende" }], DAY))
      .toThrow(/the end of a row of 2026-12-31 07:00 cannot be read; nothing is ordered/);
  });

  it("a path-1 row without data-order-id still fails named; a foreign row without one does not need it", () => {
    expect(() => path1BandRead([{ ...ownRow, id: null }], DAY)).toThrow(/has no data-order-id/);
    expect(path1BandRead([{ ...stagingFrueh, id: null }], DAY).foreign).toEqual(["07:00 – 15:30"]);
  });

  it("rows touching the band only at its edges are neither hits nor foreign", () => {
    const before = { id: "b", text: "Schichtauftrag · HF · Do 31.12.2026 06:00 – Do 31.12.2026 07:00 (1 Std.) · 4051 Basel" };
    const after = { id: "a", text: "Schichtauftrag · HF · Do 31.12.2026 22:00 – Fr 01.01.2027 07:00 (9 Std.) · 4051 Basel" };
    expect(path1BandRead([before, after], DAY)).toEqual({ hits: [], foreign: [] });
  });
});

describe("SMK-P1-BAND: path1Mode with orders of other paths in the band", () => {
  const probe = new Set([DAY]);

  it("probe reads the day, no path-1 row, a visible foreign row explains it: created, naming the row", () => {
    expect(path1Mode(probe, [], ["07:00 – 15:30"])).toEqual({ mode: "created", besides: ["07:00 – 15:30"] });
  });

  it("the PO condition of 2026-12-13 01:39 stays: zero rows, a row while the probe is empty, two path-1 rows", () => {
    expect(() => path1Mode(probe, [], [])).toThrow(/shows none/);
    expect(() => path1Mode(new Set(), [], ["07:00 – 15:30"])).toThrow(/reads the band free/);
    expect(() => path1Mode(new Set(), [{ id: "o", start: "08:00" }])).toThrow(/reads the band free/);
    expect(() => path1Mode(probe, [{ id: "a", start: "08:00" }, { id: "b", start: "15:30" }], ["07:00 – 15:30"])).toThrow(/2 orders in the band/);
    expect(path1Mode(new Set(), [], [])).toEqual({ mode: "created" });
  });

  it("with a foreign row and path 1's own row, re-reads path 1's row", () => {
    expect(path1Mode(probe, [{ id: "own", start: "15:30" }], ["07:00 – 15:30"])).toEqual({ mode: "re-read", hit: { id: "own", start: "15:30" } });
  });
});

describe("SMK-P1-BAND: a nurse card without tag fails named", () => {
  it("names the path, the start and the card's release line", () => {
    const e = untaggedOfferCardError("path 1", "31.12.2026 07:00 –", "  Freigegeben:\n die Schicht ist wieder offen ");
    expect(e.message).toBe("path 1 (re-read): the nurse's offer card for 31.12.2026 07:00 – carries no tag (neither «Neues Angebot» nor «Übernommen»); the card reads «Freigegeben: die Schicht ist wieder offen»; nothing is taken");
  });

  it("says so when the card shows no state line", () => {
    expect(untaggedOfferCardError("path 1", "31.12.2026 07:00 –", null).message).toMatch(/the card reads no state line; nothing is taken$/);
  });
});
