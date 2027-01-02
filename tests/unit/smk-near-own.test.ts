import { describe, expect, it } from "vitest";
import { orderRowsCoverUntil, path1BandRead, path1DayRows, path1Mode, path1OrderBusy, path2Mode, path2NightRead, smokeNearSlotSearch, zurichInstants } from "../staging-smoke/target";

// SMK-NEAR-OWN (PO decision 2027-01-02 07:39 on #3101, variant (a) + (b′); `eng` finding 07:25 on #3101). Window run of
// 02.01. (run 53256069354's predecessor, job 164912760804): the late shift 03.01. 14:30–23:00 that path 6 ordered and
// withdrew on 26.12. (run 51927799259, job 160568330388) had aged onto day +1. With an early shift 07:00–15:30 (origin
// UNKNOWN) it filled path 1's band, so `smokeNearSlotSearch` found no free slot; and it overlapped path 2's night probe
// (22:01–23:00), so `path2Mode` read «re-read» with no night of path 2 at all. Test code only.

const DAY = "2027-01-03";
const NEXT = "2027-01-04";
/** Sat 02.01.2027 09:00 Zurich (CET): day +1 is Sun 03.01. */
const NOW = Date.UTC(2027, 0, 2, 8, 0);

// The /order row shapes (`private.client_order_check` sentence; `order-cover-state` headline, `clientCoverLines`).
const early = {
  id: "early",
  state: "Gedeckt · Person benannt, geprüft für HF",
  text: "Gedeckt · Person benannt, geprüft für HFSchichtauftrag · HF · So 03.01.2027 07:00 – So 03.01.2027 15:30 (8 Std. 30 Min.) · 4051 BaselFrühUmkreis 10 km",
};
const lateWithdrawn = {
  id: "late",
  state: "Zurückgezogen · Beginn So 03.01., 14:30",
  text: "Zurückgezogen · Beginn So 03.01., 14:30Dieser Auftrag wurde zurückgezogen. Es läuft kein Angebot.Schichtauftrag · HF · So 03.01.2027 14:30 – So 03.01.2027 23:00 (8 Std. 30 Min.) · 4051 BaselSpätUmkreis 10 km",
};
const lateActive = { ...lateWithdrawn, id: "late-active", state: "Noch nicht gedeckt", text: lateWithdrawn.text.replace(/^Zurückgezogen · Beginn So 03\.01\., 14:30Dieser Auftrag wurde zurückgezogen\. Es läuft kein Angebot\./, "Noch nicht gedeckt") };
const ownNight = {
  id: "night",
  state: "Gedeckt · Person benannt, geprüft für HF",
  text: "Gedeckt · Person benannt, geprüft für HFSchichtauftrag · HF · So 03.01.2027 22:00 – Mo 04.01.2027 07:00 (9 Std.) · 4051 BaselUmkreis 10 km",
};
const ownSlot = {
  id: "slot",
  state: "Noch nicht gedeckt",
  text: "Noch nicht gedecktSchichtauftrag · HF · So 03.01.2027 15:40 – So 03.01.2027 15:50 (0 Std. 10 Min.) · 4051 BaselUmkreis 10 km",
};

const minute = (ms: number) => {
  const [h, m] = new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(ms).split(":");
  return Number(h) * 60 + Number(m);
};
/** The real probe rule of `client_order_days()` (migration …0218) over the rows of the day: starts_at < to, ends_at >= from. */
const probeOver = (windows: { start: number; end: number }[]) => (fromMs: number, toMs: number) =>
  windows.some((w) => w.start < (minute(toMs) || 24 * 60) && w.end >= minute(fromMs));

describe("SMK-NEAR-OWN (a): path 2 decides from its own night row in /order", () => {
  it("the 03.01. rows (early, withdrawn late, no night): «created», the foreign late row named with its status", () => {
    const read = path2NightRead([early, lateWithdrawn], DAY);
    expect(read).toEqual({ own: [], foreign: ["14:30 – 23:00 [Zurückgezogen]"] });
    // The day probe reads the night (22:01–23:00 of the late row); before SMK-NEAR-OWN this was «re-read».
    expect(path2Mode(new Set([DAY]), read)).toEqual({ mode: "created", besides: ["14:30 – 23:00 [Zurückgezogen]"] });
  });

  it("its own night row (22:00 – next day 07:00) is re-read, the foreign late row beside it is not", () => {
    const read = path2NightRead([early, lateWithdrawn, ownNight], DAY);
    expect(read.own).toEqual([{ id: "night", start: "22:00" }]);
    expect(path2Mode(new Set([DAY]), read)).toEqual({ mode: "re-read", hit: { id: "night", start: "22:00" } });
  });

  it("red: own row missing while the probe reads the night and nothing foreign explains it", () => {
    expect(() => path2Mode(new Set([DAY]), path2NightRead([early], DAY)))
      .toThrow(/path 2: the day probe reads an order in the night of 2027-01-03 but \/order shows none/);
  });

  it("red: own row shown while the probe reads the night free, two own rows, a cut list, a withdrawn own row", () => {
    expect(() => path2Mode(new Set(), path2NightRead([ownNight], DAY))).toThrow(/the day probe reads the night free but \/order shows a row in it/);
    expect(() => path2Mode(new Set([DAY]), path2NightRead([ownNight, { ...ownNight, id: "night2" }], DAY))).toThrow(/2 night rows of path 2/);
    expect(() => path2Mode(new Set([DAY]), path2NightRead([lateWithdrawn], DAY), false)).toThrow(/row cap/);
    const ownWithdrawn = { ...ownNight, state: "Zurückgezogen · Beginn So 03.01., 22:00" };
    expect(() => path2NightRead([ownWithdrawn], DAY)).toThrow(/path 2's night row of 2027-01-03 reads «Zurückgezogen»/);
  });

  it("rows that do not touch the night are not named; a row starting on the next morning before 07:00 is", () => {
    const morning = { id: "m", state: "Noch nicht gedeckt", text: "Noch nicht gedecktSchichtauftrag · HF · Mo 04.01.2027 06:00 – Mo 04.01.2027 14:00 (8 Std.) · 4051 Basel" };
    expect(path2NightRead([early, morning], DAY)).toEqual({ own: [], foreign: [`${NEXT.split("-").reverse().join(".")} 06:00 – 14:00 [Noch nicht gedeckt]`] });
  });

  it("a night row of the day whose end cannot be read fails named", () => {
    expect(() => path2NightRead([{ id: "x", text: "Schichtauftrag · HF · So 03.01.2027 22:00 – bis Schichtende" }], DAY)).toThrow(/path 2: the end of a row of 2027-01-03 22:00 cannot be read/);
  });

  it("without the probe and without rows the night is «created» (unchanged)", () => {
    expect(path2Mode(new Set(), path2NightRead([], DAY))).toEqual({ mode: "created" });
  });
});

describe("SMK-NEAR-OWN (b′): path 1's slot search counts only a withdrawn foreign row as free", () => {
  it("the 03.01. rows: the first free slot is 15:40–15:50 (after the active early row, inside the withdrawn late row)", async () => {
    const rows = path1DayRows([early, lateWithdrawn], DAY);
    const probe = probeOver(rows);
    const slot = await smokeNearSlotSearch(NOW, 1, async (fromMs, toMs) =>
      path1OrderBusy(probe(fromMs, toMs), minute(fromMs), minute(toMs) || 24 * 60, rows, true));
    expect(slot).toEqual({ day: DAY, from: "15:40", to: "15:50" });
  });

  it("before SMK-NEAR-OWN the same rows fill the band: the search refuses (the red of 02.01.)", async () => {
    const probe = probeOver(path1DayRows([early, lateWithdrawn], DAY));
    await expect(smokeNearSlotSearch(NOW, 1, async (f, t) => probe(f, t))).rejects.toThrow(/kein freier 10-Minuten-Slot am 2027-01-03/);
  });

  it("red: an active foreign row stays busy; with the late row active the band is full", async () => {
    const rows = path1DayRows([early, lateActive], DAY);
    const probe = probeOver(rows);
    await expect(smokeNearSlotSearch(NOW, 1, async (f, t) => path1OrderBusy(probe(f, t), minute(f), minute(t) || 24 * 60, rows, true)))
      .rejects.toThrow(/kein freier 10-Minuten-Slot am 2027-01-03/);
  });

  it("red: a cut /order list never frees a slot; a probe hit no row explains stays busy", () => {
    const rows = path1DayRows([lateWithdrawn], DAY);
    expect(path1OrderBusy(true, 16 * 60, 16 * 60 + 10, rows, true)).toBe(false);
    expect(path1OrderBusy(true, 16 * 60, 16 * 60 + 10, rows, false)).toBe(true);
    expect(path1OrderBusy(true, 8 * 60, 8 * 60 + 10, rows, true)).toBe(true); // nothing shown at 08:00: an order not listed
    expect(path1OrderBusy(false, 8 * 60, 8 * 60 + 10, rows, true)).toBe(false);
  });

  it("a slot starting where a shown row starts stays busy (its «DD.MM.YYYY HH:MM –» text would name two rows)", () => {
    expect(path1OrderBusy(true, 14 * 60 + 30, 14 * 60 + 40, path1DayRows([lateWithdrawn], DAY), true)).toBe(true);
  });

  it("red: path 1's own row missing while the probe reads the band and nothing foreign is shown still fails named", () => {
    const read = path1BandRead([], DAY);
    expect(() => path1Mode(new Set([DAY]), read.hits, read.foreign)).toThrow(/the day probe reads an order in the band of day \+1 but \/order shows none/);
  });

  it("the 03.01. rows with path 1's own slot: re-read, foreign rows named with their status", () => {
    const read = path1BandRead([early, lateWithdrawn, ownSlot], DAY);
    expect(read).toEqual({ hits: [{ id: "slot", start: "15:40" }], foreign: ["07:00 – 15:30 [Gedeckt]", "14:30 – 23:00 [Zurückgezogen]"] });
    expect(path1Mode(new Set([DAY]), read.hits, read.foreign)).toEqual({ mode: "re-read", hit: { id: "slot", start: "15:40" } });
  });

  it("the day rows carry start, end, withdrawn and own (path 1's 10-minute shape)", () => {
    expect(path1DayRows([early, lateWithdrawn, ownSlot], DAY)).toEqual([
      { start: 420, end: 930, withdrawn: false, own: false },
      { start: 870, end: 1380, withdrawn: true, own: false },
      { start: 940, end: 950, withdrawn: false, own: true },
    ]);
  });

  it("the slot instants of 15:40 are the Zurich minutes the rule reads", () => {
    expect(minute(Math.min(...zurichInstants(DAY, 940)))).toBe(940);
  });
});

describe("SMK-NEAR-OWN: a /order list at the API row cap (the smoke client shows 1000 rows, job 164912760804)", () => {
  const later = { id: "later", state: "Zurückgezogen · Beginn So 10.01., 14:30", text: "Zurückgezogen · Beginn So 10.01., 14:30Schichtauftrag · HF · So 10.01.2027 14:30 – So 10.01.2027 23:00 (8 Std. 30 Min.) · 4051 Basel" };

  it("below the cap the list is whole", () => {
    expect(orderRowsCoverUntil([early], false, DAY, 24 * 60 - 1)).toBe(true);
  });

  it("at the cap it is whole up to a shown row starting later (upcoming rows rank by start ascending)", () => {
    expect(orderRowsCoverUntil([early, lateWithdrawn, later], true, DAY, 24 * 60 - 1)).toBe(true);
    expect(orderRowsCoverUntil([early, lateWithdrawn, later], true, NEXT, 7 * 60 - 1)).toBe(true);
  });

  it("red: at the cap with no shown row after the window a row may be cut: not whole, so nothing is freed", () => {
    expect(orderRowsCoverUntil([early, lateWithdrawn], true, DAY, 24 * 60 - 1)).toBe(false);
    expect(orderRowsCoverUntil([early, ownNight], true, NEXT, 7 * 60 - 1)).toBe(false);
  });
});

describe("SMK-NEAR-OWN review R-1 (#3159, 09:09): an active foreign row from the day before stays busy", () => {
  const overnight = {
    id: "overnight",
    state: "Gedeckt · Person benannt, geprüft für HF",
    text: "Gedeckt · Person benannt, geprüft für HFSchichtauftrag · HF · Sa 02.01.2027 22:00 – So 03.01.2027 07:30 (9 Std. 30 Min.) · 4051 Basel",
  };
  const withdrawnMorning = {
    id: "wm",
    state: "Zurückgezogen · Beginn So 03.01., 06:30",
    text: "Zurückgezogen · Beginn So 03.01., 06:30Schichtauftrag · HF · So 03.01.2027 06:30 – So 03.01.2027 14:00 (7 Std. 30 Min.) · 4051 Basel",
  };

  it("red: the overnight active row and a withdrawn row on 07:10–07:20: busy", () => {
    expect(path1OrderBusy(true, 7 * 60 + 10, 7 * 60 + 20, path1DayRows([overnight, withdrawnMorning], DAY), true)).toBe(true);
  });

  it("the overnight row is read as a row of day +1 from 00:00 to its end, active and not path 1's", () => {
    expect(path1DayRows([overnight], DAY)).toEqual([{ start: 0, end: 450, withdrawn: false, own: false }]);
  });

  it("after the overnight row ends, the withdrawn row alone frees the slot", () => {
    expect(path1OrderBusy(true, 7 * 60 + 40, 7 * 60 + 50, path1DayRows([overnight, withdrawnMorning], DAY), true)).toBe(false);
  });

  it("a row of the day before that ends that day is not a row of day +1", () => {
    const evening = { id: "e", state: "Gedeckt", text: "GedecktSchichtauftrag · HF · Sa 02.01.2027 14:00 – Sa 02.01.2027 20:00 (6 Std.) · 4051 Basel" };
    expect(path1DayRows([evening], DAY)).toEqual([]);
  });
});
