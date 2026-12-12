// HD-PEN-HAND-F1-F2 (brief docs/agents/briefs/HD-PEN-HAND-F1-F2.md; CGR-294 (a)(b), UXR-325, UXR-326 (a)(b)). Text and
// state of the existing completeness check on /heim only: no rule, no threshold, no query, no migration. The database
// decides `hours_unknown` (pgTAP 188); no return carries `confirm` (source guard in hd-pen-hand-f1-f1.test.ts).
// Synthetic values only. Fixed rule, no AI.
import { describe, expect, it } from "vitest";
import {
  PROBLEM_CODES,
  WARNING_RETURN_CODES,
  WARNING_RETURN_TEXT,
  hoursUnknownCountText,
  isoWeek,
  isoWeekYear,
  messageText,
  warningReturnState,
  weekGapsText,
  weekRangeText,
} from "@/features/home-plan/rules";

describe("CGR-294 (a) / UXR-326 (a): every non-success result of the three forms reads «Nichts gespeichert»", () => {
  it("an invented, unknown code (no text: `messageText` gives null) reads `not_saved`", () => {
    for (const code of ["zz_unknown_problem_code", "pensum_out_of_range_v2", "not_lead"]) {
      expect(messageText(code), code).toBeNull();
      expect(warningReturnState(code), code).toBe("not_saved");
    }
  });
  it("every existing problem code reads `not_saved`, except the database's own warning", () => {
    expect(PROBLEM_CODES.length).toBeGreaterThan(40);
    for (const code of PROBLEM_CODES) {
      expect(warningReturnState(code), code).toBe(code === "rule_warning" ? null : "not_saved");
    }
  });
  it("the field errors of the three forms read `not_saved` (planning-inputs.ts)", () => {
    for (const code of ["pensum_not_whole", "pensum_choice_missing", "pensum_conflict", "shift_model_unknown", "rest_not_whole",
      "days_not_whole", "weekly_not_number", "weekly_choice_missing", "weekly_conflict", "target_not_number",
      "target_choice_missing", "target_conflict", "month_not_valid", "input_not_valid", "changed_meanwhile",
      "expected_not_valid", "rejected", "failed"]) {
      expect(warningReturnState(code), code).toBe("not_saved");
    }
  });
  it("unchanged: the three success codes, the removal, the database box and no message", () => {
    expect([...WARNING_RETURN_CODES]).toEqual(["staff_planning_saved", "monthly_target_saved", "limits_saved"]);
    for (const code of WARNING_RETURN_CODES) expect(warningReturnState(code)).toBe("saved");
    expect(warningReturnState("monthly_target_removed")).toBe("removed");
    expect(warningReturnState("rule_warning")).toBeNull();
    expect(warningReturnState(undefined)).toBeNull();
    expect(warningReturnState("")).toBeNull();
  });
});

describe("UXR-325: after «Monatssoll entfernen» each statement appears once", () => {
  const still = "Es fehlt noch: Wochensoll des Heims (oder ein Monatssoll Dezember 2026).";
  const count = (text: string, word: RegExp) => (text.match(word) ?? []).length;
  it("page message plus box: «entfernt» once, «erneut» once", () => {
    const shown = [messageText("monthly_target_removed")!.text, "Noch nicht eingeteilt.", WARNING_RETURN_TEXT.removed, still,
      WARNING_RETURN_TEXT.again].join(" ");
    expect(count(shown, /entfernt/g)).toBe(1);
    expect(count(shown, /erneut/g)).toBe(1);
  });
  it("the box sentence says only that the shift is open; the page message keeps the removal", () => {
    expect(WARNING_RETURN_TEXT.removed).toBe("Der Dienst ist weiter offen.");
    expect(messageText("monthly_target_removed")!.text).toMatch(/^Monatssoll entfernt\./);
    expect(WARNING_RETURN_TEXT.again).toMatch(/erneut/);
  });
});

describe("CGR-294 (b): «Nichts gespeichert» without nested quotation marks", () => {
  it("the sentence quotes no button, so quoting it nests no guillemets", () => {
    expect(WARNING_RETURN_TEXT.not_saved).toBe("Nichts gespeichert. Die Einteilung bleibt hier offen: Wert korrigieren und speichern, danach hier einteilen.");
    expect(WARNING_RETURN_TEXT.not_saved).not.toMatch(/[«»‹›"„“]/);
    for (const t of Object.values(WARNING_RETURN_TEXT)) expect(t).not.toMatch(/«[^»]*«/);
  });
});

describe("UXR-326 (b): a week of another ISO year carries the year", () => {
  it("ISO week-numbering year, not the calendar year", () => {
    expect([isoWeek("2024-12-30"), isoWeekYear("2024-12-30")]).toEqual([1, 2025]); // a Monday in December, KW 1 of 2025
    expect([isoWeek("2027-01-01"), isoWeekYear("2027-01-01")]).toEqual([53, 2026]); // a Friday in January, KW 53 of 2026
    expect([isoWeek("2026-12-02"), isoWeekYear("2026-12-02")]).toEqual([49, 2026]);
    expect([isoWeek("2025-12-29"), isoWeekYear("2025-12-29")]).toEqual([1, 2026]);
  });
  it("current week → «in dieser Woche»; same ISO year → «in KW n»; another ISO year → «in KW n/JJJJ»", () => {
    const today = "2026-12-02"; // KW 49 of 2026
    expect(weekRangeText("2026-11-30", today)).toBe("in dieser Woche");
    expect(weekRangeText("2026-12-07", today)).toBe("in KW 50");
    expect(weekRangeText("2026-01-05", today)).toBe("in KW 2");
    expect(weekRangeText("2027-01-04", today)).toBe("in KW 1/2027");
    expect(weekRangeText("2028-03-13", today)).toBe("in KW 11/2028"); // about 470 days ahead (staging path 12)
    expect(weekRangeText("2025-12-22", today)).toBe("in KW 52/2025");
  });
  it("over the year change: KW 53 → KW 1, and a late-December day that belongs to KW 1 of the next year", () => {
    expect(weekRangeText("2027-01-04", "2026-12-30")).toBe("in KW 1/2027"); // today KW 53 of 2026
    expect(weekRangeText("2026-12-28", "2027-01-05")).toBe("in KW 53/2026"); // today KW 1 of 2027
    expect(weekRangeText("2024-12-30", "2024-12-15")).toBe("in KW 1/2025");
    expect(weekRangeText("2024-12-31", "2024-12-15")).toBe("in KW 1/2025"); // any day of that week
  });
  it("negative: never «in dieser Woche» for another week; never the calendar year instead of the ISO year", () => {
    // 2027-01-01 is in KW 53 of 2026: same ISO year as today, so no year, although its calendar year is 2027.
    expect(weekRangeText("2027-01-01", "2026-12-02")).toBe("in KW 53");
    expect(weekRangeText("2027-01-01", "2026-12-02")).not.toContain("2027");
    // 2024-12-30 is in KW 1 of 2025: the year is 2025, never 2024.
    expect(weekRangeText("2024-12-30", "2024-12-15")).not.toContain("2024");
    // today 2025-12-30 is in KW 1 of 2026: a week of 2026 carries no year, although today's calendar year is 2025.
    expect(weekRangeText("2026-01-12", "2025-12-30")).toBe("in KW 3");
    // the current week across the year change still reads «in dieser Woche».
    expect(weekRangeText("2026-12-28", "2027-01-01")).toBe("in dieser Woche");
    for (const from of ["2026-12-07", "2027-01-04", "2025-12-22", "2028-03-13"]) {
      expect(weekRangeText(from, "2026-12-02")).not.toBe("in dieser Woche");
    }
  });
  it("the count line and the gap line carry the same range; the month form is unchanged", () => {
    expect(hoursUnknownCountText({ shifts: 1, confirmed: 0 }, "woche", "2027-01-04", "2026-12-02")).toBe("1 Dienst ohne Stundenprüfung in KW 1/2027");
    expect(weekGapsText(2, "2027-01-04", "2026-12-02")).toBe("2 Dienste mit Lücke in KW 1/2027.");
    expect(weekGapsText(0, "2026-12-07", "2026-12-02")).toBe("Keine Lücke in KW 50.");
    expect(hoursUnknownCountText({ shifts: 3, confirmed: 0 }, "monat", "2027-03-01", "2026-12-02")).toBe("3 Dienste ohne Stundenprüfung im März 2027");
  });
});
