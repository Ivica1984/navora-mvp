import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TAKE_HEADING } from "@/features/field/heading";
import { TAKE_ENDED_STATUS } from "@/features/field/take-end";
import * as target from "../staging-smoke/target";
import type { FieldCardFacts } from "../staging-smoke/target";

// SMK-GAP-DAYS step 1 (B′) (brief docs/agents/briefs/SMK-GAP-DAYS.md; PO 2026-12-28 12:39; red probe #3051 at
// 3444ef60, 7 of 7 red on recovery/main 7640fd52). Staging case: daily window run 52237338441 (job 161538910812), paths
// 24 and 26 red before any action with «the nurse holds a take on every day 2–12 (2–7) days ahead». The read-only count
// on `navora-staging` (eng 2026-12-28 11:12 on #3012) showed no live take on +3..+14 and, from 31.12., one cancelled
// visit per day whose take was released (`withdrawn`). `/field` keeps such a card with the heading «Übernommene
// Schicht» and the status «Nicht mehr deine Schicht» (TAKE_ENDED_STATUS, CGR-242). The day loops of paths 24 and 26
// counted every card with TAKE_HEADING, ended ones too, although their comment names `member_take_window` (live takes
// only). The fix keeps the whole-day rule (a day with any LIVE take is skipped); no assertion is weakened. Fixed rule;
// no AI.

const card = (status: string, name = `Einsatz 07:00 – 15:00, ${TAKE_HEADING}`): FieldCardFacts => ({ name, status, responsible: "du" });

type LiveTakeOnDay = (cards: readonly FieldCardFacts[]) => boolean;
// Read through an optional cast so that the probe commit (before the helper existed) failed per case, not at compile time.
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

  it("a take card sharing its slot («, 1 von 2 zu dieser Zeit») is still read as a take", () => {
    const shared = `Einsatz 07:00 – 15:00, ${TAKE_HEADING}, 1 von 2 zu dieser Zeit`;
    expect(target.isFieldTakeCardName(shared)).toBe(true);
    expect(liveTakeOnDay?.([card("Geplant", shared)])).toBe(true);
    expect(target.isFieldTakeCardName("Einsatz 09:00 – 09:30, Kundin S.")).toBe(false);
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
