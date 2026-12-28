import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TAKE_HEADING } from "@/features/field/heading";
import { TAKE_ENDED_STATUS } from "@/features/field/take-end";
import * as target from "../staging-smoke/target";
import type { FieldCardFacts } from "../staging-smoke/target";

// PROBE, do not merge. SMK-GAP-DAYS (B′) (PLANNED, not approved; `eng` count on #3012, 2026-12-28 11:12; AUT-465: red
// probe first). Staging case: daily window run 52237338441 (job 161538910812), paths 24 and 26 red before any action
// with «the nurse holds a take on every day 2–12 (2–7) days ahead». The read-only count on `navora-staging` showed one
// live take in +2..+14 (30.12.) and, from 31.12., one cancelled visit per day whose take was released (`withdrawn`).
// `/field` keeps such a card with the heading «Übernommene Schicht» and the status «Nicht mehr deine Schicht»
// (TAKE_ENDED_STATUS, CGR-242). The day loops of paths 24 and 26 count every card with TAKE_HEADING, ended ones too,
// although their own comment names `member_take_window` (live takes only). Path 23's busy reading already drops ended
// takes (`path23BusyFromFieldCards`), and the spec drops them at its take-card filter (line ~1297).
// Expected red on `recovery/main` 7640fd52: no helper `liveTakeOnDay`, and both day loops lack the filter.
// The fix keeps the whole-day rule (a day with any LIVE take is skipped); no assertion is weakened. Fixed rule; no AI.

const card = (status: string, name = `Einsatz 07:00 – 15:00, ${TAKE_HEADING}`): FieldCardFacts => ({ name, status, responsible: "du" });

type LiveTakeOnDay = (cards: readonly FieldCardFacts[]) => boolean;
const liveTakeOnDay = (target as unknown as { liveTakeOnDay?: LiveTakeOnDay }).liveTakeOnDay;

describe("SMK-GAP-DAYS (B′): a released take does not make her day busy for paths 24 and 26", () => {
  it("target exports liveTakeOnDay (the day rule of paths 24 and 26)", () => {
    expect(typeof liveTakeOnDay).toBe("function");
  });

  it("a day with only an ended take card («Nicht mehr deine Schicht») is free", () => {
    expect(liveTakeOnDay?.([card(TAKE_ENDED_STATUS)])).toBe(false);
  });

  it("a day with a live take card stays busy (the whole-day rule is kept)", () => {
    expect(liveTakeOnDay?.([card("Geplant")])).toBe(true);
    expect(liveTakeOnDay?.([card("Abgeschlossen")])).toBe(true); // a signed take stays live (SMK-P23 (b))
  });

  it("an ended take next to a live take keeps the day busy", () => {
    expect(liveTakeOnDay?.([card(TAKE_ENDED_STATUS), card("Geplant", `Einsatz 16:00 – 20:00, ${TAKE_HEADING}`)])).toBe(true);
  });

  it("a day without take cards is free (client visits are not takes)", () => {
    expect(liveTakeOnDay?.([card("Geplant", "Einsatz 09:00 – 09:30, Kundin S.")])).toBe(false);
    expect(liveTakeOnDay?.([])).toBe(false);
  });
});

describe("SMK-GAP-DAYS (B′): the day loops of paths 24 and 26 use the live-take rule", () => {
  const spec = readFileSync(join(__dirname, "../staging-smoke/founder-click-paths.spec.ts"), "utf8");
  const loop = (days: string) => {
    const start = spec.indexOf(`for (const candidate of ${days}(Date.now()))`);
    expect(start, `${days} loop present`).toBeGreaterThan(-1);
    return spec.slice(start, spec.indexOf("if (day === null)", start));
  };

  for (const days of ["path24Days", "path26Days"]) {
    it(`${days}: an ended take card does not count as busy`, () => {
      const body = loop(days);
      expect(/liveTakeOnDay|TAKE_ENDED_STATUS/.test(body), `${days} loop:\n${body}`).toBe(true);
    });
  }
});
