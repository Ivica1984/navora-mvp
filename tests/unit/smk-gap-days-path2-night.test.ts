import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TAKE_HEADING } from "@/features/field/heading";
import { TAKE_ENDED_STATUS } from "@/features/field/take-end";
import * as target from "../staging-smoke/target";
import type { FieldCardFacts } from "../staging-smoke/target";

// SMK-GAP-DAYS step 1b (brief docs/agents/briefs/SMK-GAP-DAYS.md, PO amendment 2026-12-28 14:39; `aia` AUT-466,
// review 244). Path 2 expects exactly one «22:00 – 07:00» article on her /field day +1 and that it is a take card. By
// design (CGR-242) /field keeps a released take on her day with the status «Nicht mehr deine Schicht»
// (TAKE_ENDED_STATUS). Such an ended night card next to today's live take made the count 2, a red that says nothing
// about the product. The rule: an ended take card is left out of the count, with the same exact compare as
// `liveTakeOnDay` (an unknown or empty status reads as live). Every other article at that time still counts, so a
// second live card or a non-take card at 22:00 – 07:00 stays red. Fixed rule; no AI.

const night = (status: string, name = `Einsatz 22:00 – 07:00, ${TAKE_HEADING}`): FieldCardFacts => ({ name, status, responsible: "du" });

type NightRule = (cards: readonly FieldCardFacts[]) => FieldCardFacts[];
// Read through an optional cast so that the red commit (before the helper existed) fails per case, not at compile time.
const path2NightCards = (target as unknown as { path2NightCards?: NightRule }).path2NightCards;

describe("SMK-GAP-DAYS step 1b: path 2 counts no ended night take card", () => {
  it("target exports path2NightCards (the count rule of path 2)", () => {
    expect(typeof path2NightCards).toBe("function");
  });

  it("one ended night card and no live card: no night article is counted", () => {
    expect(path2NightCards?.([night(TAKE_ENDED_STATUS)])).toEqual([]);
  });

  it("one live and one ended night card: exactly the live one is counted", () => {
    const live = night("Geplant", `Einsatz 22:00 – 07:00, ${TAKE_HEADING}, 1 von 2 zu dieser Zeit`);
    const ended = night(TAKE_ENDED_STATUS, `Einsatz 22:00 – 07:00, ${TAKE_HEADING}, 2 von 2 zu dieser Zeit`);
    expect(path2NightCards?.([ended, live])).toEqual([live]);
  });

  it("an unknown or empty status reads as live (fails closed: the card still counts)", () => {
    expect(path2NightCards?.([night("")])).toHaveLength(1);
    expect(path2NightCards?.([night("Nicht mehr deine Schicht (alt)")])).toHaveLength(1);
    expect(path2NightCards?.([night(` ${TAKE_ENDED_STATUS} `)])).toHaveLength(0); // whitespace as in textContent
  });

  it("two live night cards both count (the «exactly one» failure stays)", () => {
    expect(path2NightCards?.([night("Geplant"), night("Unterwegs")])).toHaveLength(2);
  });

  it("a non-take card at 22:00 – 07:00 still counts, even with the ended text", () => {
    const visit = night(TAKE_ENDED_STATUS, "Einsatz 22:00 – 07:00, Kundin S.");
    expect(path2NightCards?.([visit])).toEqual([visit]);
  });
});

describe("SMK-GAP-DAYS step 1b: path 2's /field check uses the rule", () => {
  const spec = readFileSync(join(__dirname, "../staging-smoke/founder-click-paths.spec.ts"), "utf8");
  it("path 2 counts through path2NightCards and still checks the heading of the one card", () => {
    const start = spec.indexOf('test("path 2:');
    expect(start, "path 2 present").toBeGreaterThan(-1);
    const body = spec.slice(start, spec.indexOf("\ntest(", start + 1));
    expect(body, "path 2 body").toMatch(/path2NightCards/);
    expect(body, "heading check kept").toMatch(/TAKE_HEADING/);
  });
});
