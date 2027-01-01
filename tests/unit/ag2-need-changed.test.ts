// AG-2 AUT-484 (migration 0262): a care need changed after the team search opened is marked on the offer card of a team
// that has not decided; the time is the stored instant shown in Zurich, never a guessed date.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { needChangedText } from "@/features/intake/rules";

describe("offer card: «Bedarf geändert am …» (AUT-484)", () => {
  it("names the time of the change in Zurich time", () => {
    expect(needChangedText("2026-12-31T22:40:00Z", false)).toBe("Bedarf geändert am 31.12.2026, 23:40");
    expect(needChangedText("2026-07-01T06:05:00+00:00", false)).toBe("Bedarf geändert am 01.07.2026, 08:05");
  });

  it("says nothing when the need never changed, or the team already declined", () => {
    expect(needChangedText(null, false)).toBeNull();
    expect(needChangedText(undefined, false)).toBeNull();
    expect(needChangedText("", false)).toBeNull();
    expect(needChangedText("2026-12-31T22:40:00Z", true)).toBeNull();
  });

  it("an unreadable time gives no mark, never a guessed date", () => {
    expect(needChangedText("gestern", false)).toBeNull();
  });

  it("the /team card renders the mark through the rule, with the team's own decision", () => {
    const src = readFileSync("src/app/(protected)/team/team-client.tsx", "utf8");
    expect(src).toContain("needChangedText(offer.required_services_changed_at, offer.my_team_declined)");
    expect(src).toContain('data-testid="need-changed"');
  });
});
