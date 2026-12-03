// HEIM-VIEWS-F2 (brief HEIM-VIEWS-F2, criteria 1–3): rule sign in week and day, rule and inactive items in «Zu erledigen»,
// and the 14-day window from today. Pure derivations from `institution_plan` facts; synthetic data only; no new rule.
import { describe, expect, it } from "vitest";
import type { AssignedPerson, Plan, PlanCell } from "@/features/home-plan/rules";
import {
  cellRuleMark, RULE_MARK_TEXT, ruleMark, todoItems, todoWindow, unconfirmedRules,
} from "@/features/home-plan/views";

const F = "11111111-1111-4111-8111-111111111111";
const cell = (date: string, p: Partial<PlanCell> = {}): PlanCell => ({
  date, station_id: "r2", shift_type_id: F, required_total: 1, required_grade: null, required_grade_count: 0,
  example: false, assigned: [], present: 0, grade_present: 0, missing: 1, status: "gap", ...p,
});
const person = (p: Partial<AssignedPerson> = {}): AssignedPerson => ({
  assignment_id: "a1", staff_id: "p1", display_name: "Lea M.", grade: "fage_efz", absent: false, inactive: false, ...p,
});
const staffed = (date: string, a: Partial<AssignedPerson> = {}): PlanCell =>
  cell(date, { assigned: [person(a)], present: 1, missing: 0, status: "ok" });
const plan = (cells: PlanCell[], from = "2026-11-30", to = "2026-12-20"): Plan => ({
  institution: { id: "i", display_name: "Testheim", simulation: true, role: "lead", station_id: null },
  from, to,
  stations: [{ id: "r2", name: "Rhein 2" }],
  shift_types: [{ id: F, code: "F", label: "Früh", starts_at: "07:00", ends_at: "15:30" }],
  staff: [], absences: [], cells,
});

describe("HEIM-VIEWS-F2 criterion 3: «Zu erledigen» reads today and the next 13 days", () => {
  it("is today to today + 13, independent of the shown week", () => {
    expect(todoWindow("2026-12-05")).toEqual({ from: "2026-12-05", to: "2026-12-18" });
  });

  it("lists a gap of the following Monday on a Saturday, not yesterday's gap and not day 15", () => {
    const today = "2026-12-05"; // Saturday
    const t = todoItems(plan([cell("2026-12-04"), cell("2026-12-07"), cell("2026-12-18"), cell("2026-12-19")]), todoWindow(today));
    expect(t.map((x) => x.date)).toEqual(["2026-12-07", "2026-12-18"]);
  });
});

describe("HEIM-VIEWS-F2 criterion 2: rule and inactive items", () => {
  it("lists an assigned person with a rule breach nobody confirmed, with the rule in words", () => {
    const [x, ...rest] = todoItems(plan([staffed("2026-12-07", { rules: ["rest"], override_rules: null })]));
    expect(rest).toHaveLength(0);
    expect(x.kind).toBe("rule");
    expect(x.title).toBe("Lea M. · Mo 7.12. · Rhein 2 · Früh");
    expect(x.sub).toBe("Regel: Ruhezeit zu kurz · nicht bestätigt");
  });

  it("does not list a breach confirmed by hand (negative), and lists only the unconfirmed part of a mixed one", () => {
    expect(todoItems(plan([staffed("2026-12-07", { rules: ["rest"], override_rules: ["rest"] })]))).toHaveLength(0);
    const [x] = todoItems(plan([staffed("2026-12-07", { rules: ["rest", "consecutive"], override_rules: ["rest"] })]));
    expect(x.sub).toBe("Regel: zu viele Arbeitstage in Folge · nicht bestätigt");
  });

  it("names an assigned person who is no longer active instead of a bare gap, with «Öffnen» (no replacement link)", () => {
    const c = cell("2026-12-07", { assigned: [person({ inactive: true })] });
    const t = todoItems(plan([c]));
    expect(t).toHaveLength(1);
    expect(t[0].kind).toBe("inactive");
    expect(t[0].assignment_id).toBeUndefined();
    expect(t[0].title).toBe("Lea M. nicht mehr aktiv · Mo 7.12. · Rhein 2 · Früh");
    expect(t[0].sub).toBe("0 von 1 · Lücke: 1 fehlt · noch eingeteilt");
  });

  it("gives no rule item for an absent or inactive person (she does not work the shift)", () => {
    const c = cell("2026-12-07", { assigned: [person({ absent: true, rules: ["rest"] })] });
    expect(todoItems(plan([c])).map((x) => x.kind)).toEqual(["absent"]);
  });

  it("keeps the gap line next to a rule item of another person in the same shift", () => {
    const c = cell("2026-12-07", { required_total: 2, present: 1, missing: 1, assigned: [person({ rules: ["pensum_full"] })] });
    expect(todoItems(plan([c])).map((x) => x.kind)).toEqual(["gap", "rule"]);
  });
});

describe("HEIM-VIEWS-F2 criterion 1: the rule sign of a shift", () => {
  it("is none without a warning, open for an unconfirmed breach and confirmed when all were confirmed", () => {
    expect(ruleMark(person())).toBe("none");
    expect(ruleMark(person({ rules: [] , override_rules: ["rest"] }))).toBe("none");
    expect(ruleMark(person({ rules: ["rest"] }))).toBe("open");
    expect(ruleMark(person({ rules: ["rest"], override_rules: ["rest"] }))).toBe("confirmed");
    expect(unconfirmedRules(person({ rules: ["rest", "consecutive"], override_rules: ["rest"] }))).toEqual(["consecutive"]);
  });

  it("shows the strongest sign of a shift (open before confirmed) and ignores absent and inactive persons", () => {
    const both = cell("2026-12-07", { assigned: [
      person({ assignment_id: "a", rules: ["rest"], override_rules: ["rest"] }),
      person({ assignment_id: "b", staff_id: "p2", rules: ["consecutive"] }),
    ] });
    expect(cellRuleMark(both)).toBe("open");
    expect(cellRuleMark(cell("2026-12-07", { assigned: [person({ absent: true, rules: ["rest"] })] }))).toBe("none");
    expect(cellRuleMark(cell("2026-12-07"))).toBe("none");
  });

  it("says the sign in words, different for open and confirmed (never colour alone)", () => {
    expect(RULE_MARK_TEXT.open).not.toBe(RULE_MARK_TEXT.confirmed);
    expect(RULE_MARK_TEXT.open).toMatch(/nicht bestätigt/);
  });
});
