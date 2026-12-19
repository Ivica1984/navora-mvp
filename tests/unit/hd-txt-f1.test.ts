import { describe, expect, it } from "vitest";
import { isoWeek, isoWeekYear, weekGapsText, weekRangeText, weekTitle } from "@/features/home-plan/rules";
import {
  MEMBER_TAKE_WINDOW_SELF_TEXT,
  memberTakeWindowText,
  TAKE_WINDOW_NEXT_STEP,
  TAKE_WINDOW_REFUSED,
  TAKE_WINDOW_RULE,
} from "@/features/visits/member-overlap-rules";

/**
 * HD-TXT-F1 (PO brief docs/agents/briefs/HD-TXT-F1.md). Display only, fixed checkable rules, no AI, synthetic labels.
 * UXR-328 (HD-WEEK-YEAR): the week title on /heim carries the ISO week-numbering year under the condition of
 * `weekRangeText`. UXR-324: the take-window note says refusal, «So wird nicht gespeichert.», the step, then the rule.
 */
describe("UXR-328: week title with the ISO year", () => {
  const today = "2026-11-29"; // Sunday of KW 48/2026

  it("the current week keeps its title without a year", () => {
    expect(weekTitle("2026-11-23", "2026-11-29", today)).toBe("KW 48 · Mo 23.11. bis So 29.11.");
  });
  it("another week of the same ISO year keeps its title without a year", () => {
    expect(weekTitle("2026-12-07", "2026-12-13", today)).toBe("KW 50 · Mo 7.12. bis So 13.12.");
    expect(weekTitle("2026-12-28", "2027-01-03", today)).toBe("KW 53 · Mo 28.12. bis So 3.1.");
  });
  it("a week of another ISO year carries that year", () => {
    expect(weekTitle("2028-01-03", "2028-01-09", today)).toBe("KW 1/2028 · Mo 3.1. bis So 9.1.");
    expect(weekTitle("2025-11-24", "2025-11-30", today)).toBe("KW 48/2025 · Mo 24.11. bis So 30.11.");
  });
  it("uses the ISO year (year of the Thursday), never the calendar year of the Monday", () => {
    // Mon 2029-12-31 is KW 1 of 2030; seen from 2029 the title says 2030, not 2029.
    expect(isoWeekYear("2029-12-31")).toBe(2030);
    expect(weekTitle("2029-12-31", "2030-01-06", "2029-12-20")).toBe("KW 1/2030 · Mo 31.12. bis So 6.1.");
    // Mon 2027-01-04 is KW 1/2027; seen from 2026-12-31 (KW 53/2026) it carries 2027. Never «/2026».
    expect(weekTitle("2027-01-04", "2027-01-10", "2026-12-31")).toBe("KW 1/2027 · Mo 4.1. bis So 10.1.");
    // Fri 2027-01-01 lies in KW 53/2026: from that day the week of 2026-12-28 is the same ISO year, no year.
    expect(weekTitle("2026-12-28", "2027-01-03", "2027-01-01")).toBe("KW 53 · Mo 28.12. bis So 3.1.");
  });
  it("names the week like the count and gap lines (same KW, same year or none)", () => {
    for (const from of ["2026-11-30", "2026-12-28", "2027-01-04", "2028-01-03", "2025-12-29"]) {
      const kw = weekTitle(from, from, today).split(" · ")[0];
      const range = weekRangeText(from, today);
      if (range === "in dieser Woche") continue;
      expect(range).toBe(`in ${kw}`);
      expect(weekGapsText(0, from, today)).toBe(`Keine Lücke in ${kw}.`);
      expect(kw.startsWith(`KW ${isoWeek(from)}`)).toBe(true);
    }
  });
});

describe("UXR-324: the take-window note leads with the action", () => {
  const texts = [MEMBER_TAKE_WINDOW_SELF_TEXT, memberTakeWindowText("Synth A")];

  it("order: refusal, «So wird nicht gespeichert.», step, then the rule for split takes", () => {
    for (const t of texts) {
      const refusal = t.indexOf("eine laufende Übernahme aus einem Auftrag.");
      const saved = t.indexOf(TAKE_WINDOW_REFUSED);
      const step = t.indexOf(TAKE_WINDOW_NEXT_STEP);
      const rule = t.indexOf(TAKE_WINDOW_RULE);
      expect(refusal).toBeGreaterThanOrEqual(0);
      expect(refusal).toBeLessThan(saved);
      expect(saved).toBeLessThan(step);
      expect(step).toBeLessThan(rule);
      expect(t.endsWith(TAKE_WINDOW_RULE)).toBe(true);
    }
  });
  it("exact wording (PROPOSED; `cra` confirms)", () => {
    expect(MEMBER_TAKE_WINDOW_SELF_TEXT).toBe(
      "Du hast zu dieser Zeit eine laufende Übernahme aus einem Auftrag. So wird nicht gespeichert. Andere Zeit oder andere Person wählen. Bei einer geteilten Übernahme gilt auch die Pause als belegt.",
    );
  });
  it("CGR-292 content unchanged: no claim that this take is split, no time, no order kind (CGR-137)", () => {
    for (const t of texts) {
      expect(t).not.toContain("eine laufende geteilte Übernahme");
      expect(t).not.toMatch(/\d{1,2}:\d{2}/);
      expect(t).not.toMatch(/Heim/);
    }
  });
});
