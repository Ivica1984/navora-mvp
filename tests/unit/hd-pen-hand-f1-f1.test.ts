// HD-PEN-HAND-F1-F1 (brief docs/agents/briefs/HD-PEN-HAND-F1-F1.md; CGR-293 (a)(b), AUT-251, UXR-321, UXR-322, PO
// amendment 2026-11-28 23:45 (a)-(c)). Display and navigation of the existing completeness check only: no rule, no
// threshold, no query changes. The database decides `hours_unknown` (pgTAP 188); a return never carries `confirm`.
// Synthetic ids only. Fixed rule, no AI.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  WARNING_RETURN_TEXT,
  hoursStillMissingText,
  hoursUnknownCountText,
  isoWeek,
  keepsWarning,
  warningReturnState,
  weekGapsText,
  weekRangeText,
  withMessage,
  withWarning,
  type Plan,
} from "@/features/home-plan/rules";

const ID = "00000000-0000-4000-a000-0000000000aa";
const STAFF = "00000000-0000-4000-a000-0000000000bb";
const pendingUrl = withWarning(`/heim?ansicht=personal&person=${STAFF}&datum=2026-12-09`,
  { staff: STAFF, station: ID, shift: ID, date: "2026-12-09", rules: ["hours_unknown"] });
const warnung = (url: string) => new URL(url, "http://x").searchParams.get("warnung");
const before = warnung(pendingUrl);

describe("CGR-293 (a): the week is named; «in dieser Woche» only for the current week", () => {
  const today = "2026-12-02"; // a Wednesday in KW 49
  it("current week (any day of it, and from its Monday) reads «in dieser Woche»", () => {
    expect(weekRangeText("2026-11-30", today)).toBe("in dieser Woche");
    expect(weekRangeText("2026-11-30", "2026-12-06")).toBe("in dieser Woche");
    expect(hoursUnknownCountText({ shifts: 1, confirmed: 0 }, "woche", "2026-11-30", today)).toBe("1 Dienst ohne Stundenprüfung in dieser Woche");
  });
  it("past and future weeks are named by their ISO week (negative: never «in dieser Woche»)", () => {
    expect(hoursUnknownCountText({ shifts: 2, confirmed: 0 }, "woche", "2026-11-23", today)).toBe("2 Dienste ohne Stundenprüfung in KW 48");
    expect(hoursUnknownCountText({ shifts: 2, confirmed: 1 }, "woche", "2026-12-07", today))
      .toBe("2 Dienste ohne Stundenprüfung in KW 50 (davon 1 von Hand bestätigt)");
    for (const from of ["2026-11-23", "2026-12-07", "2027-06-07"]) {
      expect(hoursUnknownCountText({ shifts: 1, confirmed: 0 }, "woche", from, today)).not.toContain("in dieser Woche");
      expect(weekGapsText(0, from, today)).not.toContain("in dieser Woche");
      expect(weekGapsText(3, from, today)).not.toContain("in dieser Woche");
    }
    // The next Monday is another week, even one day after the current Sunday.
    expect(weekRangeText("2026-12-07", "2026-12-06")).toBe("in KW 50");
  });
  it("over the year change: 2026 has a KW 53, then KW 1 of 2027", () => {
    expect(isoWeek("2026-12-28")).toBe(53);
    expect(weekRangeText("2026-12-28", today)).toBe("in KW 53");
    expect(weekRangeText("2027-01-04", today)).toBe("in KW 1/2027"); // HD-PEN-HAND-F1-F2 UXR-326 (b): another ISO year
    expect(weekRangeText("2025-12-29", today)).toBe("in KW 1"); // ISO week 1 of 2026 starts in December 2025
    expect(weekRangeText("2026-12-21", today)).toBe("in KW 52");
    // Across the year change the current week still reads «in dieser Woche».
    expect(weekRangeText("2026-12-28", "2027-01-01")).toBe("in dieser Woche");
  });
  it("the month form is unchanged (names its month whatever today is)", () => {
    expect(hoursUnknownCountText({ shifts: 1, confirmed: 0 }, "monat", "2026-12-01", today)).toBe("1 Dienst ohne Stundenprüfung im Dezember 2026");
    expect(hoursUnknownCountText({ shifts: 3, confirmed: 0 }, "monat", "2027-03-01", today)).toBe("3 Dienste ohne Stundenprüfung im März 2027");
  });
  it("PO amendment (a): the gap line names the same range", () => {
    expect(weekGapsText(0, "2026-11-30", today)).toBe("Keine Lücke in dieser Woche.");
    expect(weekGapsText(1, "2026-11-30", today)).toBe("1 Dienst mit Lücke in dieser Woche.");
    expect(weekGapsText(0, "2026-12-07", today)).toBe("Keine Lücke in KW 50.");
    expect(weekGapsText(2, "2026-12-28", today)).toBe("2 Dienste mit Lücke in KW 53.");
  });
});

describe("CGR-293 (b) / AUT-251: the three forms keep the pending assignment after every result", () => {
  const FORM_RESULTS = [
    // successes (as HD-PEN-HAND-F1)
    "staff_planning_saved", "monthly_target_saved", "limits_saved",
    // the removal
    "monthly_target_removed",
    // field errors of the three forms (planning-inputs.ts)
    "pensum_not_whole", "pensum_choice_missing", "pensum_conflict", "shift_model_unknown", "rest_not_whole", "days_not_whole",
    "weekly_not_number", "weekly_choice_missing", "weekly_conflict", "target_not_number", "target_choice_missing",
    "target_conflict", "month_not_valid",
    // command-level refusals and failures
    "input_not_valid", "changed_meanwhile", "expected_not_valid", "rejected", "failed",
  ];
  it("with `keepWarning` (the three forms) `warnung` survives unchanged", () => {
    expect(before).not.toBeNull();
    for (const code of FORM_RESULTS) expect(warnung(withMessage(pendingUrl, code, { keepWarning: true })), code).toBe(before);
  });
  it("regression: every other command still drops it after an error, an assignment or any other message", () => {
    for (const code of ["assigned", "assigned_with_warning", "failed", "changed_meanwhile", "rejected", "absence_saved",
      "input_not_valid", "pensum_not_whole", "monthly_target_removed"]) {
      expect(warnung(withMessage(pendingUrl, code)), code).toBeNull();
    }
    expect(keepsWarning("rule_warning")).toBe(true);
    expect(warnung(withMessage(pendingUrl, "rule_warning"))).toBe(before);
  });
  it("negative (safety): keeping it adds no confirmation to the URL", () => {
    for (const code of FORM_RESULTS) {
      const url = new URL(withMessage(pendingUrl, code, { keepWarning: true }), "http://x");
      expect(url.searchParams.has("confirm")).toBe(false);
      expect([...url.searchParams.keys()].sort()).toEqual(["ansicht", "datum", "meldung", "person", "warnung"]);
    }
  });
  it("the return state per result", () => {
    for (const code of ["staff_planning_saved", "monthly_target_saved", "limits_saved"]) expect(warningReturnState(code)).toBe("saved");
    expect(warningReturnState("monthly_target_removed")).toBe("removed");
    for (const code of ["pensum_not_whole", "weekly_not_number", "target_not_number", "changed_meanwhile", "failed", "rejected", "input_not_valid"]) {
      expect(warningReturnState(code), code).toBe("not_saved");
    }
    // The database's own warning and no message: the box as returned (offers «Trotzdem einteilen»), not a return.
    expect(warningReturnState("rule_warning")).toBeNull();
    expect(warningReturnState(undefined)).toBeNull();
    // HD-PEN-HAND-F1-F2 CGR-294 (a): a code without a text is a refusal too (was `null` before).
    expect(warningReturnState("unknown_code")).toBe("not_saved");
  });
  it("the sentences say the assignment is open; none claims a closed gap", () => {
    expect(WARNING_RETURN_TEXT.not_saved).toMatch(/Nichts gespeichert/);
    expect(WARNING_RETURN_TEXT.not_saved).toMatch(/bleibt hier offen/);
    expect(WARNING_RETURN_TEXT.removed).toMatch(/weiter offen/);
    // HD-PEN-HAND-F1-F2 UXR-325: the re-warning is said once, by `again` (was also in `removed`).
    expect(WARNING_RETURN_TEXT.removed).not.toMatch(/entfernt|erneut/);
    for (const t of Object.values(WARNING_RETURN_TEXT)) expect(t).not.toMatch(/geschlossen|vollständig|geprüft und gültig/);
  });
});

describe("UXR-321 / PO amendment (b): the return names what is still missing, and that the warning can come again", () => {
  const plan = (pensum: number | null, weekly: number | null, target: number | null = null) => ({
    from: "2026-12-01", to: "2026-12-31",
    institution: { weekly_target_hours: weekly },
    staff: [{ id: STAFF, display_name: "Pia", grade: "fage_efz", home_station_id: null, active: true, pensum_pct: pensum }],
    month_targets: target === null ? [] : [{ staff_id: STAFF, month: "2026-12-01", target_minutes: target }],
  }) as unknown as Pick<Plan, "staff" | "month_targets" | "institution" | "from" | "to">;
  const p = { staff: STAFF, date: "2026-12-09", rules: ["hours_unknown"] as const };
  it("two values missing, one entered: names the remaining one", () => {
    expect(hoursStillMissingText(plan(80, null), { ...p, rules: [...p.rules] })).toBe("Es fehlt noch: Wochensoll des Heims (oder ein Monatssoll Dezember 2026).");
    expect(hoursStillMissingText(plan(null, 42), { ...p, rules: [...p.rules] })).toBe("Es fehlt noch: Pensum (oder ein Monatssoll Dezember 2026).");
    expect(hoursStillMissingText(plan(null, null), { ...p, rules: [...p.rules] }))
      .toBe("Es fehlt noch: Pensum und Wochensoll des Heims (oder ein Monatssoll Dezember 2026).");
  });
  it("no gap left by the mirror, or a day outside the plan answer, or another rule: no line (the general sentence stays)", () => {
    expect(hoursStillMissingText(plan(80, 42), { ...p, rules: [...p.rules] })).toBeNull();
    expect(hoursStillMissingText(plan(null, null, 2400), { ...p, rules: [...p.rules] })).toBeNull();
    expect(hoursStillMissingText(plan(null, null), { ...p, date: "2027-01-05", rules: [...p.rules] })).toBeNull();
    expect(hoursStillMissingText(plan(null, null), { ...p, rules: ["rest"] })).toBeNull();
    expect(WARNING_RETURN_TEXT.again).toBe("Fehlt noch ein Wert oder gilt eine andere Regel, zeigt Yunelora die Warnung erneut.");
  });
});

describe("source guards on /heim and the commands", () => {
  const page = readFileSync("src/app/(protected)/heim/page.tsx", "utf8");
  const commands = readFileSync("src/features/home-plan/commands.ts", "utf8");
  it("UXR-322 / PO amendment (c): the action-guiding sentences are 14 px, not 12 px", () => {
    for (const id of ["heim-rule-next-return", "heim-hours-unknown-note", "heim-rule-next-lead"]) {
      const line = page.split("\n").find((l) => l.includes(`data-testid="${id}"`)) ?? "";
      expect(line, id).not.toBe("");
      expect(line, id).not.toMatch(/\btext-xs\b/);
      expect(line, id).toMatch(/\btext-sm\b/);
    }
  });
  it("negative (safety): «Jetzt einteilen» sends no `confirm`; only «Trotzdem einteilen» does", () => {
    const start = page.indexOf('data-testid="heim-rule-returned"');
    const end = page.indexOf('data-testid="heim-rule-assign-again"');
    expect(start).toBeGreaterThan(0);
    expect(end).toBeGreaterThan(start);
    expect(page.slice(start, end)).not.toMatch(/confirm/);
    const confirms = page.match(/confirm: pending\.rules\.join/g) ?? [];
    expect(confirms).toHaveLength(1);
    expect(page.indexOf("confirm: pending.rules.join")).toBeLessThan(page.indexOf('data-testid="heim-rule-confirm"'));
  });
  it("the three forms keep `warnung` on every redirect; the other commands do not", () => {
    const body = (name: string) => {
      const i = commands.indexOf(`export async function ${name}(`);
      const j = commands.indexOf("export async function", i + 10);
      return commands.slice(i, j === -1 ? undefined : j);
    };
    for (const name of ["setPlanningLimits", "setStaffPlanning", "setMonthlyTarget"]) {
      const b = body(name);
      const calls = b.match(/\b(withMessage|parse|run)\((?:[^()]|\([^()]*\))*\)/g) ?? [];
      // parse (the ids), readForm error, expected check and the command itself.
      expect(calls.length, name).toBeGreaterThanOrEqual(4);
      for (const c of calls) expect(c.includes("KEEP"), `${name}: ${c.slice(0, 80)}`).toBe(true);
    }
    for (const name of ["assignStaff", "setShiftClass", "setMonthlyTargetThreshold"]) expect(body(name), name).not.toContain("KEEP");
  });
});
