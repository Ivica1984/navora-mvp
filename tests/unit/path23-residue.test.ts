import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cardAccessibleName } from "@/features/visits/overlap-rules";
import { LAST_SLOT_END_MINUTE } from "../e2e/support/durchgang-time";
import {
  PATH23_NO_SPAN_REFUSAL,
  PATH23_RESIDUE_OUTCOME,
  PATH23_SPAN_MINUTES,
  PATH23_WINDOW_REFUSAL,
  fieldCardClient,
  path23Names,
  path23ResidueReading,
  path23SlotRefusal,
  path23Slots,
  path25Names,
  type FieldCardFacts,
} from "../staging-smoke/target";

// PATH23-RESIDUE (FE-175 package 4; option (A) approved by `po` 2026-12-30 16:39 on the `eng` note of #3094 16:20).
// staging-smoke 52723311870 (30.12., second click-path run of the day): path 23 refused «kein freies Zeitfenster von 90
// Minuten mehr heute», because the morning's window run had filled the Basel nurse's day. The refusal read like any
// other red path. Now that case carries the named outcome «not-run (smoke residue, second run today)», and stays red.
// On the base (recovery/main 4db63174) this file is red: the new exports are missing and the spec does not call them.

const spec = readFileSync(join(__dirname, "../staging-smoke/founder-click-paths.spec.ts"), "utf8");

// 31.12.2026 08:20 Zurich (07:20 UTC) and an earlier minute of the same day.
const NOW = Date.UTC(2026, 11, 31, 7, 20);
const EARLIER = Date.UTC(2026, 11, 31, 5, 40);

const own = path23Names(900, 1, NOW);
const card = (time: string, client: string, status: string, responsible = "du"): FieldCardFacts => ({
  name: cardAccessibleName(time, client, undefined),
  status,
  responsible,
});
const clientOf = (n: { first: string; last: string }) => `${n.first} ${n.last}`;
const NO_SPAN = new Error(
  `staging-smoke path 23: Vorbedingung fehlt: kein freies Zeitfenster von ${PATH23_SPAN_MINUTES} Minuten mehr heute vor 23:40 (Übernahmen und Einsätze der Pflegekraft belegen den Tag)`,
);

describe("PATH23-RESIDUE: the named outcome of a full day left by an earlier run today", () => {
  it("reads the client from a /field card name, with or without the same-slot line", () => {
    expect(fieldCardClient("Einsatz 12:10 – 12:40, Test Teamablaufjjb")).toBe("Test Teamablaufjjb");
    expect(fieldCardClient(cardAccessibleName("ab 09:00", "Anna Muster", { index: 0, total: 2 }))).toBe("Anna Muster");
    expect(fieldCardClient("Zeit offen, Anna")).toBeNull();
    expect(fieldCardClient("Übernahme Früh")).toBeNull();
  });

  it("an earlier run's path-23 card today (finished too) is evidence; the counts name smoke and other busy cards", () => {
    const earlier = path23Names(899, 1, EARLIER);
    const week = path25Names(899, 1, EARLIER);
    const cards = [
      card("07:00 – 07:45", clientOf(earlier), "Abgeschlossen"),
      card("08:00 – 08:30", clientOf(earlier), "Geplant"),
      card("09:00 – 09:45", clientOf(week), "Geplant"),
      card("10:00 – 10:30", "Anna Muster", "Geplant"),
      card("11:00 – 11:30", "Berta Beispiel", "Geplant", "Ben"),
    ];
    const reading = path23ResidueReading(cards, own);
    expect(reading.earlierRuns).toEqual([[899, 1]]);
    expect(reading).toMatchObject({ smokeBusy: 2, otherBusy: 1 });
    const refusal = path23SlotRefusal(NO_SPAN, reading);
    expect(refusal).not.toBe(NO_SPAN);
    expect(refusal.message).toMatch(new RegExp(`^staging-smoke path 23: ${PATH23_RESIDUE_OUTCOME.replace(/[()]/g, "\\$&")}: Vorbedingung fehlt: kein freies Zeitfenster`));
    expect(refusal.message).toContain("(run 899)");
    expect(refusal.message).toContain("2 of 3 busy card(s) are staging-smoke rows");
    expect(refusal.message).toContain("full=no");
  });

  it("an earlier attempt of the same run is a second run; this run's own first pass is not", () => {
    const ownSecond = path23Names(900, 2, NOW);
    const firstAttempt = path23Names(900, 1, EARLIER);
    expect(path23ResidueReading([card("07:00 – 07:45", clientOf(firstAttempt), "Abgeschlossen")], ownSecond).earlierRuns).toEqual([[900, 1]]);
    expect(path23SlotRefusal(NO_SPAN, path23ResidueReading([card("07:00 – 07:45", clientOf(firstAttempt), "Abgeschlossen")], ownSecond)).message)
      .toContain("(run 900)");
    // The one --last-failed rerun of the same run and attempt: its first pass left the card a few minutes earlier.
    const firstPass = path23Names(900, 1, NOW - 30 * 60_000);
    const reading = path23ResidueReading([card("07:00 – 07:45", clientOf(firstPass), "Geplant")], own);
    expect(reading.earlierRuns).toEqual([]);
    expect(path23SlotRefusal(NO_SPAN, reading)).toBe(NO_SPAN);
  });

  it("without path-23 evidence of an earlier run, the refusal stays as it was", () => {
    const later = path23Names(901, 1, NOW);
    const week = path25Names(899, 1, EARLIER);
    const cards = [card("07:00 – 07:45", "Anna Muster", "Geplant"), card("08:00 – 08:45", clientOf(week), "Geplant"), card("09:00 – 09:45", clientOf(later), "Geplant")];
    const reading = path23ResidueReading(cards, own);
    expect(reading.earlierRuns).toEqual([]);
    expect(path23SlotRefusal(NO_SPAN, reading)).toBe(NO_SPAN);
  });

  it("a run without a readable key of its own (a local run) has no evidence", () => {
    const local = path23Names(0, 1, NOW);
    const earlier = path23Names(899, 1, EARLIER);
    expect(path23ResidueReading([card("07:00 – 07:45", clientOf(earlier), "Abgeschlossen")], local).earlierRuns).toEqual([]);
  });

  it("no other error is re-labelled, even with evidence", () => {
    const earlier = path23Names(899, 1, EARLIER);
    const reading = path23ResidueReading([card("07:00 – 07:45", clientOf(earlier), "Abgeschlossen")], own);
    const window = new Error(PATH23_WINDOW_REFUSAL);
    expect(path23SlotRefusal(window, reading)).toBe(window);
    const timeout = new Error("locator.click: Timeout 20000ms exceeded");
    expect(path23SlotRefusal(timeout, reading)).toBe(timeout);
    expect(path23SlotRefusal("kein freies Zeitfenster", reading).message).toBe("kein freies Zeitfenster");
  });

  it("the pattern matches what path23Slots really throws on a full day", () => {
    const fullDay: [number, number][] = [[0, LAST_SLOT_END_MINUTE]];
    let thrown: unknown = null;
    try {
      path23Slots(NOW, fullDay);
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(Error);
    expect((thrown as Error).message).toMatch(PATH23_NO_SPAN_REFUSAL);
  });

  it("path 23 in the spec names the outcome and still throws (never a skip)", () => {
    const start = spec.indexOf('test("path 23:');
    const body = spec.slice(start, spec.indexOf("\ntest(", start + 1));
    expect(body).toContain("path23SlotRefusal(failed, path23ResidueReading(dayCards, names))");
    expect(body).toMatch(/throw refusal;/);
    expect(body).not.toMatch(/test\.skip|test\.fixme/);
  });
});
