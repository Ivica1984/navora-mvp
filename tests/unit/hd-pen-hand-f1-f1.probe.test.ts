// RED PROBE HD-PEN-HAND-F1-F1 (brief docs/agents/briefs/HD-PEN-HAND-F1-F1.md, PO PR #1906; CGR-293 (a)(b), AUT-251,
// UXR-322). Not to merge (FE-099 working mode 7). Each `it` reproduces one finding on recovery/main and is expected RED
// until the package is built; the helper guards (isoWeek, unchanged success codes) are expected GREEN.
// UXR-321 (return-box sentence) and the 390 px flows are reproduced in the package's e2e spec, not here: the sentence
// does not exist yet and its wording is `cra`'s.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { hoursUnknownCountText, isoWeek, withMessage } from "@/features/home-plan/rules";

const PENDING = "/heim?ansicht=personal&datum=2026-12-07&person=p&warnung=abc";
const kept = (code: string) => new URL(withMessage(PENDING, code), "http://x").searchParams.get("warnung");

describe("CGR-293 (a): the week count line names its week", () => {
  it("RED: a week that is not the current one never reads «in dieser Woche»", () => {
    const text = hoursUnknownCountText({ shifts: 2, confirmed: 0 }, "woche", "2026-12-07");
    expect(text).not.toContain("in dieser Woche");
    expect(text).toMatch(/KW 50|7\.12\./);
  });
  it("GREEN guard: isoWeek over the 2026/27 year change (2026 has a KW 53)", () => {
    expect(isoWeek("2026-01-01")).toBe(1);
    expect(isoWeek("2026-12-21")).toBe(52);
    expect(isoWeek("2026-12-28")).toBe(53);
    expect(isoWeek("2027-01-01")).toBe(53);
    expect(isoWeek("2027-01-04")).toBe(1);
  });
});

describe("CGR-293 (b) / AUT-251: the pending hand assignment survives a failed save and «Monatssoll entfernen»", () => {
  // Field errors of the three forms the warning box links to (planning-inputs.ts, readMonthTargetForm) and the removal.
  const lost = ["pensum_not_whole", "pensum_choice_missing", "pensum_conflict", "shift_model_unknown",
    "rest_not_whole", "days_not_whole", "weekly_not_number", "weekly_choice_missing", "weekly_conflict",
    "target_not_number", "target_choice_missing", "target_conflict", "month_not_valid", "monthly_target_removed"];
  for (const code of lost) {
    it(`RED: «warnung» is kept after ${code}`, () => expect(kept(code)).toBe("abc"));
  }
  it("GREEN guard: the three success codes and rule_warning keep it as today", () => {
    for (const code of ["staff_planning_saved", "monthly_target_saved", "limits_saved", "rule_warning"]) expect(kept(code)).toBe("abc");
  });
});

describe("UXR-322: the two action-guiding sentences are not 12 px", () => {
  const page = readFileSync("src/app/(protected)/heim/page.tsx", "utf8");
  for (const id of ["heim-rule-next-return", "heim-hours-unknown-note"]) {
    it(`RED: ${id} carries no text-xs`, () => {
      const line = page.split("\n").find((l) => l.includes(`data-testid="${id}"`)) ?? "";
      expect(line).not.toBe("");
      expect(line).not.toMatch(/\btext-xs\b/);
    });
  }
});
