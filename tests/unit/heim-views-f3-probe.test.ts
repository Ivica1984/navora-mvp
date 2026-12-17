// PROBE (do not merge): HEIM-VIEWS-F3 red reproductions for CGR-322, CGR-323 and AUT-309 on `recovery/main`
// (brief docs/agents/briefs/HEIM-VIEWS-F3.md). Each test states the brief's expected behaviour and is red today.
// The package PR will carry the final tests; this file only shows the faults exist. Synthetic data only.
import { describe, expect, it } from "vitest";
import type { Plan, PlanCell } from "@/features/home-plan/rules";
import { RULE_MARK_TEXT, stationDays, todoItems, todoWindow } from "@/features/home-plan/views";

const F = "11111111-1111-4111-8111-111111111111";
const person = (rules: string[], override: string[] = []) => ({
  assignment_id: "a1", staff_id: "p1", display_name: "Lea M.", grade: "fage_efz", absent: false, inactive: false,
  rules, override_rules: override,
});
const staffed = (date: string, rules: string[], override: string[] = []): PlanCell => ({
  date, station_id: "r1", shift_type_id: F, required_total: 1, required_grade: null, required_grade_count: 0,
  example: false, assigned: [person(rules, override)] as PlanCell["assigned"], present: 1, grade_present: 0, missing: 0,
  status: "ok",
});
const plan = (cells: PlanCell[], from: string, to: string): Plan => ({
  institution: { id: "i", display_name: "Testheim", simulation: true, role: "lead", station_id: null },
  from, to,
  stations: [{ id: "r1", name: "Rhein 1" }],
  shift_types: [{ id: F, code: "F", label: "Früh", starts_at: "07:00", ends_at: "15:30" }],
  staff: [{ id: "p1", display_name: "Lea M.", grade: "fage_efz", home_station_id: "r1", active: true }],
  absences: [],
  cells,
} as Plan);

describe("PROBE HEIM-VIEWS-F3 (red on recovery/main)", () => {
  it("CGR-323: a fully staffed A1 day field outside today + 13 with an open breach does not show ✓", () => {
    const today = "2026-12-03";
    const day20 = "2026-12-23"; // today + 20, outside the «Zu erledigen» window
    const p = plan([staffed(day20, ["rest"])], "2026-12-21", "2026-12-27");
    expect(todoItems(p, todoWindow(today))).toHaveLength(0); // the list keeps its window (unchanged)
    const field = stationDays(p, "r1").find((d) => d.date === day20)!;
    expect(field.mark).not.toBe("✓"); // RED today: ✓ although a rule is broken and not confirmed
  });

  it("CGR-322: the words for a breach confirmed by hand keep the breach", () => {
    expect(RULE_MARK_TEXT.confirmed).toMatch(/verletz/i); // RED today: «Regel von Hand bestätigt»
  });

  it("AUT-309: a shift whose only open rule is hours_unknown is not a second rule point while the hours line stands", () => {
    const today = "2026-12-03";
    const p = plan([staffed(today, ["hours_unknown"])], today, "2026-12-16");
    // Planned shape (assumption of this probe): the caller says whether the hours line is shown.
    const items = (todoItems as unknown as (pl: Plan, w: { from: string; to: string }, o: { hoursLine: boolean }) => ReturnType<typeof todoItems>)(
      p, todoWindow(today), { hoursLine: true });
    expect(items.filter((t) => t.kind === "rule")).toHaveLength(0); // RED today: counted again as a rule point
  });
});
