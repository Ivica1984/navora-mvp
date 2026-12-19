import { describe, expect, it } from "vitest";
import { getVisitStatusLabel } from "@/features/visits/types";
import { TAKE_ENDED_STATUS } from "@/features/field/take-end";
import { cardAccessibleName } from "@/features/visits/overlap-rules";
import {
  FIELD_FINAL_STATUS,
  nurseBusyFromFieldCards,
  overlapsBusyMinutes,
  smokePath3SlotSearch,
  type FieldCardFacts,
} from "../staging-smoke/target";

// STG-SMK-RESIDUE (PO decision 2026-12-08 18:39 CET on #2319, comment 7526096914): a failed path must never leave state
// that reddens a later run. staging-smoke 48098140704 and 48109383743 were red on path 3 because path 23 of an earlier,
// red run left the Basel nurse's care visit 17:40–18:25 in status `started`; order_member_step step 3 counts a live
// visit of hers (planned, on_the_way, started, paused) on the slot, so the database correctly offered path 3's order to
// no team (`no_member_available`). Path 3 read only the client's orders, so it chose a slot inside that visit.
// Path 3 now also reads her own, not finished cards of today's /field and treats their times as busy.

const at = (h: number, m: number) => Date.UTC(2026, 11, 8, h - 1, m); // 2026-12-08 hh:mm Zurich (CET, UTC+1)
const card = (time: string, status: string, responsible = "du", client = "Test Teamablauf"): FieldCardFacts => ({
  name: cardAccessibleName(time, client, undefined),
  status,
  responsible,
});

describe("nurseBusyFromFieldCards", () => {
  it("counts her live visit of staging-smoke 48098140704 (17:40–18:25, Gestartet)", () => {
    expect(nurseBusyFromFieldCards([card("17:40 – 18:25", getVisitStatusLabel("started"))])).toEqual([[17 * 60 + 40, 18 * 60 + 25]]);
  });

  it("counts every status the database counts (planned, on_the_way, started, paused) and a suspended card", () => {
    for (const s of ["planned", "on_the_way", "started", "paused"]) {
      expect(nurseBusyFromFieldCards([card("09:00 – 09:30", getVisitStatusLabel(s))]), s).toEqual([[540, 570]]);
    }
    expect(nurseBusyFromFieldCards([card("09:00 – 09:30", "pausiert · Spitalaufenthalt")])).toEqual([[540, 570]]);
  });

  it("ignores finished cards and cards of other team members or nobody", () => {
    const finished = ["completed", "cancelled", "no_show", "interrupted"].map((s) => card("10:00 – 11:00", getVisitStatusLabel(s)));
    expect(FIELD_FINAL_STATUS).toEqual(finished.map((c) => c.status));
    expect(nurseBusyFromFieldCards(finished)).toEqual([]);
    expect(nurseBusyFromFieldCards([card("10:00 – 11:00", "Gestartet", "Teammitglied")])).toEqual([]);
    expect(nurseBusyFromFieldCards([card("10:00 – 11:00", "Geplant", "noch niemand – im Team klären")])).toEqual([]);
  });

  it("keeps an ended take (superset: it only moves the slot later)", () => {
    expect(nurseBusyFromFieldCards([card("12:00 – 12:10", TAKE_ENDED_STATUS, "du", "Übernommene Schicht")])).toEqual([[720, 730]]);
  });

  it("reads «ab HH:MM» and «Zeit offen» to the end of the day, and an overnight card on both sides", () => {
    expect(nurseBusyFromFieldCards([card("ab 20:15", "Geplant")])).toEqual([[1215, 1440]]);
    expect(nurseBusyFromFieldCards([card("Zeit offen", "Geplant")])).toEqual([[0, 1440]]);
    expect(nurseBusyFromFieldCards([card("22:00 – 07:00", "Gestartet")])).toEqual([[0, 420], [1320, 1440]]);
  });

  it("fails closed on a card name it cannot read (never treats it as free)", () => {
    expect(() => nurseBusyFromFieldCards([{ name: "Einsatz irgendwann, X", status: "Geplant", responsible: "du" }])).toThrow(/cannot read/);
  });
});

describe("overlapsBusyMinutes", () => {
  it("is half-open like the database ranges", () => {
    const day = "2026-12-08";
    const busy: Array<[number, number]> = [[17 * 60 + 40, 18 * 60 + 25]];
    expect(overlapsBusyMinutes(day, busy, at(18, 10), at(18, 20))).toBe(true);
    expect(overlapsBusyMinutes(day, busy, at(18, 25), at(18, 35))).toBe(false);
    expect(overlapsBusyMinutes(day, busy, at(17, 30), at(17, 40))).toBe(false);
  });
});

describe("path 3 slot with the residue of a red path 23", () => {
  it("moves past her live visit (red before STG-SMK-RESIDUE: 17:50 chose 18:10, inside 17:40–18:25)", async () => {
    const now = at(17, 50);
    const busy = nurseBusyFromFieldCards([card("17:40 – 18:25", "Gestartet")]);
    const clientOnly = await smokePath3SlotSearch(now, async () => false);
    expect(clientOnly.from).toBe("18:10"); // the old choice: blocked for her by order_member_step step 3
    const slot = await smokePath3SlotSearch(now, async (f, t) => overlapsBusyMinutes("2026-12-08", busy, f, t));
    expect(slot).toEqual({ day: "2026-12-08", from: "18:30", to: "18:40" });
  });
});
