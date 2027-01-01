// TEAM-AUTOPLAN-2 (FE-175, contract W3): the line names a distance decision in words only, and only where
// plan3_choose may use distance (tiers 3 and 4). Never a figure. Wording open for `uxa`.
import { describe, expect, it } from "vitest";

import { DAY_PLAN_BY_DISTANCE, lineReasonText } from "@/features/planning/day-plan-labels";

describe("TEAM-AUTOPLAN-2 distance label", () => {
  it("adds the sentence to a free-capacity line decided by distance", () => {
    expect(lineReasonText("free_capacity", 0, true)).toBe(`freie Kapazität · ${DAY_PLAN_BY_DISTANCE}`);
  });

  it("adds it after the known visits of a knows-client line", () => {
    expect(lineReasonText("knows_client", 2, true)).toBe(`kennt Klient:in (2 Besuche) · ${DAY_PLAN_BY_DISTANCE}`);
  });

  it("never on a primary nurse or deputy line, even if the flag were set", () => {
    expect(lineReasonText("primary_nurse", null, true)).toBe("Bezugspflegende");
    expect(lineReasonText("deputy", null, true)).toBe("Stellvertretung");
  });

  it("without the flag (false, or an older line) the text is exactly as before", () => {
    expect(lineReasonText("free_capacity", 0, false)).toBe("freie Kapazität");
    expect(lineReasonText("free_capacity", 0)).toBe("freie Kapazität");
    expect(lineReasonText("knows_client", 1, false)).toBe("kennt Klient:in (1 Besuch)");
  });

  it("contains no number: no km figure reaches the screen", () => {
    expect(DAY_PLAN_BY_DISTANCE).not.toMatch(/\d|km/i);
    expect(lineReasonText("free_capacity", 0, true)).not.toMatch(/\d|km/i);
  });

  it("an unknown reason stays null", () => {
    expect(lineReasonText("unknown", 0, true)).toBeNull();
  });
});
