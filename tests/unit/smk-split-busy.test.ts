import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TAKE_HEADING, takeBlocksLine } from "@/features/field/heading";
import { TAKE_ENDED_STATUS } from "@/features/field/take-end";
import { cardAccessibleName } from "@/features/visits/overlap-rules";
import { getVisitStatusLabel } from "@/features/visits/types";
import { durchgangSlots, type Slot } from "../e2e/support/durchgang-time";
import * as target from "../staging-smoke/target";

// SMK-SPLIT-BUSY (brief docs/agents/briefs/SMK-SPLIT-BUSY.md; PO 2026-12-18 11:39, answer on #2809). Staging case:
// the first morning window of the SMK-MORNING trial, staging-smoke 50259222362 on 346a1610 (rerun on 20e81fe6), was
// red on path 23: `plan_visit` refused an assessment 11:30–12:15 correctly, because the Basel nurse had a split take
// 07:00–11:30 and 16:00–20:00 and the product counts the pause between the blocks as busy
// (`src/features/team/take-window.ts`, HD-3s). The smoke read each block's card on its own, so the pause looked free.
// Paths 24 to 26 choose their slot the same way. Fixed rule in test code, no AI.
//
// On the base (recovery/main e021736c) this file is red: `splitTakeBusyFromFieldCards` and
// `teamFlowBusyFromFieldCards` are missing, `nurseBusyOn` does not read the block line, and paths 23 to 26 read
// `path23BusyFromFieldCards`.

const { assessmentSlot, path23BusyFromFieldCards, path23CareBusyFromFieldCards, path23Slots, splitTakeBusyFromFieldCards, teamFlowBusyFromFieldCards } = target;

const BLOCKS = "07:00 – 11:30 und 16:00 – 20:00"; // the `take_blocks` text of public.field_visits (to_char … ' – ' … ' und ')
const RUN = Date.parse("2026-12-18T11:20:00+01:00"); // CET; durchgangSlots(RUN).assessment = 11:30–12:15, as refused
const minute = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const overlaps = (a: Slot, from: number, to: number) => minute(a.from) < to && from < minute(a.to);

type Card = target.FieldCardFacts;
const takeCard = (time: string, block: 1 | 2 | null, status = getVisitStatusLabel("planned")): Card => ({
  name: cardAccessibleName(time, TAKE_HEADING, undefined),
  status,
  responsible: "",
  blocks: takeBlocksLine(block, block === null ? null : BLOCKS) ?? "",
});
const SPLIT_DAY: Card[] = [takeCard("07:00 – 11:30", 1), takeCard("16:00 – 20:00", 2)];
const PAUSE: [number, number] = [minute("11:30"), minute("16:00")];

const spec = readFileSync(join(__dirname, "../staging-smoke/founder-click-paths.spec.ts"), "utf8");
function pathSource(path: number): string {
  const start = spec.indexOf(`test("path ${path}: `);
  expect(start, `path ${path} exists in the spec`).toBeGreaterThanOrEqual(0);
  return spec.slice(start, spec.indexOf("\n});\n", start));
}
function fnSource(name: string): string {
  const start = spec.indexOf(`async function ${name}(`);
  expect(start, `${name} exists in the spec`).toBeGreaterThanOrEqual(0);
  return spec.slice(start, spec.indexOf("\n}\n", start) + 2);
}

describe("SMK-SPLIT-BUSY: the recorded refusal of staging-smoke 50259222362", () => {
  it("control: the block line the smoke reads is the one /field renders", () => {
    expect(SPLIT_DAY[0].blocks).toBe("Teil 1 von 2 · Geteilter Dienst 07:00 – 11:30 und 16:00 – 20:00");
  });

  it("control: with the old busy rule the slot lies in the pause (the run's refused 11:30–12:15)", () => {
    expect(durchgangSlots(RUN)!.assessment).toEqual({ from: "11:30", to: "12:15" });
    const old = path23Slots(RUN, path23BusyFromFieldCards(SPLIT_DAY), path23CareBusyFromFieldCards(SPLIT_DAY))!;
    expect(old.assessment).toEqual({ from: "11:30", to: "12:15" });
    expect(overlaps(old.assessment, ...PAUSE)).toBe(true);
  });

  it("(1) one split take, now before the pause: path 23 starts after the end of the last block", () => {
    const slots = path23Slots(RUN, teamFlowBusyFromFieldCards(SPLIT_DAY), path23CareBusyFromFieldCards(SPLIT_DAY))!;
    expect(slots.assessment).toEqual({ from: "20:00", to: "20:45" });
    expect(minute(slots.care.from)).toBeGreaterThanOrEqual(minute("20:00"));
  });

  for (const path of [24, 25, 26]) {
    it(`(1) path ${path}: the assessment comes after the end of the last block`, () => {
      expect(assessmentSlot(path, RUN, teamFlowBusyFromFieldCards(SPLIT_DAY))).toEqual({ from: "20:00", to: "20:45" });
    });
  }

  it("(1) when the span after the last block no longer fits, the path names its window refusal in its own words", () => {
    const late: Card[] = [takeCard("07:00 – 11:30", 1), { ...takeCard("16:00 – 20:00", 2), blocks: "Teil 2 von 2 · Geteilter Dienst 07:00 – 11:30 und 16:00 – 23:10" }];
    expect(() => path23Slots(RUN, teamFlowBusyFromFieldCards(late))).toThrow(/^staging-smoke path 23: Vorbedingung fehlt: kein freies Zeitfenster/);
    expect(() => assessmentSlot(25, RUN, teamFlowBusyFromFieldCards(late))).toThrow(/^staging-smoke path 25: Vorbedingung fehlt: kein freies Zeitfenster/);
  });

  it("the span counts even when only one block's card is on the day, and for a signed take («Abgeschlossen»)", () => {
    expect(splitTakeBusyFromFieldCards([SPLIT_DAY[0]])).toEqual([[minute("07:00"), minute("20:00")]]);
    expect(splitTakeBusyFromFieldCards([takeCard("16:00 – 20:00", 2, getVisitStatusLabel("completed"))])).toEqual([[minute("07:00"), minute("20:00")]]);
  });

  it("a take that no longer holds adds nothing", () => {
    expect(splitTakeBusyFromFieldCards([takeCard("07:00 – 11:30", 1, TAKE_ENDED_STATUS)])).toEqual([]);
  });

  it("a night take (last end at or before the first start) is read widest: both sides of the day", () => {
    const night = { ...takeCard("20:00 – 23:00", 1), blocks: "Teil 1 von 2 · Geteilter Dienst 20:00 – 23:00 und 01:00 – 06:00" };
    expect(splitTakeBusyFromFieldCards([night])).toEqual([[0, minute("06:00")], [minute("20:00"), 24 * 60]]);
  });

  it("a block line that does not read as two blocks fails closed, naming the line", () => {
    const half = { ...takeCard("07:00 – 11:30", 1), blocks: "Teil 1 von 2 · Geteilter Dienst 07:00 – 11:30" };
    expect(() => splitTakeBusyFromFieldCards([half])).toThrow(/cannot read the blocks of her split take «Teil 1 von 2 · Geteilter Dienst 07:00 – 11:30»/);
  });
});

describe("SMK-SPLIT-BUSY: unchanged where there is no split take", () => {
  it("(2) a take with one block: unchanged", () => {
    const one = [takeCard("08:50 – 09:00", null, getVisitStatusLabel("completed"))];
    expect(one[0].blocks).toBe("");
    expect(teamFlowBusyFromFieldCards(one)).toEqual(path23BusyFromFieldCards(one));
    expect(assessmentSlot(24, RUN, teamFlowBusyFromFieldCards(one))).toEqual(assessmentSlot(24, RUN, path23BusyFromFieldCards(one)));
  });

  it("(3) a card without a block line (her own visit, another member's card, no `blocks` at all): unchanged", () => {
    const cards: Card[] = [
      { name: cardAccessibleName("12:00 – 12:30", "Klientin Test", undefined), status: getVisitStatusLabel("planned"), responsible: "du" },
      { name: cardAccessibleName("13:00 – 13:30", "Klient Test", undefined), status: getVisitStatusLabel("planned"), responsible: "Teammitglied", blocks: "" },
    ];
    expect(splitTakeBusyFromFieldCards(cards)).toEqual([]);
    expect(teamFlowBusyFromFieldCards(cards)).toEqual(path23BusyFromFieldCards(cards));
  });

  it("a block line on a card that is no take card adds nothing (only «Übernommene Schicht» carries it)", () => {
    const visit: Card = { name: cardAccessibleName("12:00 – 12:30", "Klientin Test", undefined), status: getVisitStatusLabel("planned"), responsible: "du", blocks: "Teil 1 von 2 · Geteilter Dienst 07:00 – 11:30 und 16:00 – 20:00" };
    expect(splitTakeBusyFromFieldCards([visit])).toEqual([]);
  });
});

describe("SMK-SPLIT-BUSY: the busy time only grows (no slot moves earlier)", () => {
  const days: Card[][] = [
    SPLIT_DAY,
    [SPLIT_DAY[1]],
    [takeCard("08:50 – 09:00", null)],
    [...SPLIT_DAY, { name: cardAccessibleName("21:00 – 21:30", "Klientin Test", undefined), status: getVisitStatusLabel("planned"), responsible: "du" }],
    [],
  ];
  const starts = ["06:00", "07:10", "09:45", "11:20", "13:05", "15:55", "19:40"].map((t) => Date.parse(`2026-12-18T${t}:00+01:00`));

  it("the new busy intervals contain every old one", () => {
    for (const day of days) expect(teamFlowBusyFromFieldCards(day)).toEqual(expect.arrayContaining(path23BusyFromFieldCards(day)));
  });

  it("for every day and start time, the new slot is never earlier than the old one", () => {
    const at = (f: () => { from: string } | null) => { try { return f()?.from ?? "none"; } catch { return "refused"; } };
    for (const day of days) {
      for (const now of starts) {
        for (const path of [24, 25, 26]) {
          const before = at(() => assessmentSlot(path, now, path23BusyFromFieldCards(day)));
          const after = at(() => assessmentSlot(path, now, teamFlowBusyFromFieldCards(day)));
          if (before === "none" || before === "refused") expect(after).toBe(before);
          else if (after !== "refused") expect(minute(after)).toBeGreaterThanOrEqual(minute(before));
        }
        const before = at(() => path23Slots(now, path23BusyFromFieldCards(day), path23CareBusyFromFieldCards(day))?.assessment ?? null);
        const after = at(() => path23Slots(now, teamFlowBusyFromFieldCards(day), path23CareBusyFromFieldCards(day))?.assessment ?? null);
        if (before === "none" || before === "refused") expect(after).toBe(before);
        else if (after !== "refused") expect(minute(after)).toBeGreaterThanOrEqual(minute(before));
      }
    }
  });
});

describe("SMK-SPLIT-BUSY: wiring in the spec", () => {
  it("nurseBusyOn reads the block line of each card", () => {
    expect(fnSource("nurseBusyOn")).toContain(`blocks: a.querySelector('[data-testid="take-blocks"]')?.textContent ?? ""`);
  });

  it("path 23 chooses its slots from teamFlowBusyFromFieldCards", () => {
    const src = pathSource(23);
    const read = src.indexOf("return teamFlowBusyFromFieldCards(cards);");
    expect(read).toBeGreaterThanOrEqual(0);
    expect(src.indexOf("path23Slots(Date.now(), busy, careBusy)")).toBeGreaterThan(read);
  });

  for (const path of [24, 25, 26]) {
    it(`path ${path} chooses its slot from teamFlowBusyFromFieldCards`, () => {
      expect(pathSource(path)).toContain(`nurseBusyOn(page, zurichDay(), "path ${path}", teamFlowBusyFromFieldCards)`);
    });
  }

  it("path 1 is outside this brief and keeps path23BusyFromFieldCards", () => {
    expect(pathSource(1)).toContain(`nurseBusyOn(page, band.day, "path 1", path23BusyFromFieldCards)`);
  });
});
