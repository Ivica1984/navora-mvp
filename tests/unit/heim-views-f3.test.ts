// HEIM-VIEWS-F3 (brief docs/agents/briefs/HEIM-VIEWS-F3.md, criteria 1, 2, 4, 6, 7; PO amendment 2026-12-03 15:39).
// Pure derivations from `institution_plan` facts; no new rule, no threshold, no AI. Synthetic data only.
// Fixtures carry `rules: []` as the database returns it: since criterion 6 a missing `rules` key is unreadable (open).
import { describe, expect, it } from "vitest";
import { ruleWarning, UNKNOWN_RULE_TEXT, withKnownRules, type AssignedPerson, type Plan, type PlanCell } from "@/features/home-plan/rules";
import {
  cellRuleMark, onlyHoursUnknownOpen, PLAN_RELOAD_LABEL, RULE_MARK_GLYPH, RULE_MARK_TEXT, ruleMark, stationDays, todoCount, todoItems,
  todoWindow, unconfirmedRuleWords, unconfirmedRules,
} from "@/features/home-plan/views";
import { SIGNALS_RETRY_LABEL } from "@/features/signals/banner-state";
import { OPEN_REPORTS_RETRY_LABEL } from "@/features/admin/rules";
import { VISIT_ALERTS_RELOAD_LABEL } from "@/features/team/aux-list";

const F = "11111111-1111-4111-8111-111111111111";
const person = (p: Partial<AssignedPerson> = {}): AssignedPerson => ({
  assignment_id: "a1", staff_id: "p1", display_name: "Lea M.", grade: "fage_efz", absent: false, inactive: false, rules: [], ...p,
});
const cell = (date: string, p: Partial<PlanCell> = {}): PlanCell => ({
  date, station_id: "r1", shift_type_id: F, required_total: 1, required_grade: null, required_grade_count: 0,
  example: false, assigned: [], present: 0, grade_present: 0, missing: 1, status: "gap", ...p,
});
const staffed = (date: string, a: Partial<AssignedPerson> = {}): PlanCell =>
  cell(date, { assigned: [person(a)], present: 1, missing: 0, status: "ok" });
const plan = (cells: PlanCell[], from: string, to: string): Plan => ({
  institution: { id: "i", display_name: "Testheim", simulation: true, role: "lead", station_id: null },
  from, to,
  stations: [{ id: "r1", name: "Rhein 1" }],
  shift_types: [{ id: F, code: "F", label: "Früh", starts_at: "07:00", ends_at: "15:30" }],
  staff: [], absences: [], cells,
});
/** A raw plan answer as JSON gives it (before `withKnownRules`), with any `rules` value. */
const raw = (rules: unknown, override: unknown = null): Plan =>
  plan([cell("2026-12-03", { assigned: [{ ...person(), rules, override_rules: override } as unknown as AssignedPerson], present: 1, missing: 0, status: "ok" })],
    "2026-12-03", "2026-12-09");

describe("HEIM-VIEWS-F3 criterion 1 (CGR-322): a breach confirmed by hand stays a breach, without ✓", () => {
  it("words the confirmed sign with «Regelverletzung» and gives it the warning glyph, never ✓", () => {
    expect(RULE_MARK_TEXT.confirmed).toBe("Regelverletzung von Hand bestätigt");
    expect(RULE_MARK_TEXT.confirmed).not.toContain("✓");
    expect(RULE_MARK_GLYPH.confirmed).toBe("⚠");
    expect(RULE_MARK_GLYPH.open).toBe("⚠");
    expect(RULE_MARK_TEXT.open).toBe("Regel verletzt, nicht bestätigt");
  });

  it("marks a confirmed breach «confirmed», an open one «open»; a shift without a warning gets no sign (negative)", () => {
    expect(ruleMark(person({ rules: ["rest"], override_rules: ["rest"] }))).toBe("confirmed");
    expect(ruleMark(person({ rules: ["rest"], override_rules: null }))).toBe("open");
    expect(ruleMark(person())).toBe("none");
    expect(cellRuleMark(staffed("2026-12-07"))).toBe("none");
  });

  it("keeps the breach in the opened shift's warning line (the rule is named, «bestätigt» only added)", () => {
    expect(ruleWarning(person({ rules: ["rest"], override_rules: ["rest"] }))).toBe("Regel: Ruhezeit zu kurz (von Hand bestätigt)");
  });
});

describe("HEIM-VIEWS-F3 criterion 2 (CGR-323, PO decision «offenes Zeichen»): the A1 day field", () => {
  const today = "2026-12-03";
  const day20 = "2026-12-23"; // today + 20, outside «Zu erledigen»

  it("shows the open sign, not ✓, for a staffed day outside today + 13 with an open breach; the list keeps its window", () => {
    const p = plan([staffed(day20, { rules: ["rest"] })], "2026-12-21", "2026-12-27");
    expect(todoItems(p, todoWindow(today))).toHaveLength(0);
    const field = stationDays(p, "r1").find((d) => d.date === day20)!;
    expect(field.mark).toBe("⚠");
    expect(field.mark).not.toBe("✓");
    expect(field.tone).toBe("rule");
  });

  it("negative: a fully staffed day without a breach is ✓", () => {
    const field = stationDays(plan([staffed(day20)], "2026-12-21", "2026-12-27"), "r1").find((d) => d.date === day20)!;
    expect(field).toMatchObject({ mark: "✓", tone: "ok" });
  });

  it("a breach confirmed by hand does not open the day field (its words stand in Woche, Tag and the shift)", () => {
    const field = stationDays(plan([staffed(day20, { rules: ["rest"], override_rules: ["rest"] })], "2026-12-21", "2026-12-27"), "r1")
      .find((d) => d.date === day20)!;
    expect(field.mark).toBe("✓");
  });

  it("an absent or inactive person's breach does not open the field (the gap or the list names her)", () => {
    const c = cell(day20, { assigned: [person({ absent: true, rules: ["rest"] })], present: 1, missing: 0, status: "ok" });
    expect(stationDays(plan([c], "2026-12-21", "2026-12-27"), "r1").find((d) => d.date === day20)!.mark).toBe("✓");
  });

  it("a day with a gap keeps the number (scope of the brief: only the ✓ case changes)", () => {
    const p = plan([cell(day20, { assigned: [person({ rules: ["rest"] })] })], "2026-12-21", "2026-12-27");
    expect(stationDays(p, "r1").find((d) => d.date === day20)!).toMatchObject({ mark: "1", tone: "gap" });
  });

  it("an unknown open code (F2 R-1) opens the field as well", () => {
    const p = withKnownRules(plan([staffed(day20, { rules: ["new_rule_x" as never] })], "2026-12-21", "2026-12-27"));
    expect(stationDays(p, "r1").find((d) => d.date === day20)!.mark).toBe("⚠");
  });
});

describe("HEIM-VIEWS-F3 criterion 4 (AUT-309): «Stunden nicht prüfbar» counts once while the hours line stands", () => {
  const today = "2026-12-03";
  const w = todoWindow(today);

  it("drops the rule point of a shift whose only open rule is hours_unknown when the hours line is shown", () => {
    const p = plan([staffed(today, { rules: ["hours_unknown"] })], today, "2026-12-16");
    const items = todoItems(p, w, { hoursLine: true });
    expect(items.filter((t) => t.kind === "rule")).toHaveLength(0);
    // (n): the hours line is one point, the shift is not counted a second time.
    expect(todoCount(items.length, { hours: true, notes: false })).toBe(1);
  });

  it("keeps the rule point when the shift has another open rule next to hours_unknown", () => {
    const p = plan([staffed(today, { rules: ["hours_unknown", "rest"] })], today, "2026-12-16");
    const rule = todoItems(p, w, { hoursLine: true }).filter((t) => t.kind === "rule");
    expect(rule).toHaveLength(1);
    expect(rule[0].sub).toContain("Ruhezeit zu kurz");
  });

  it("negative: without the hours line the rule point stays", () => {
    const p = plan([staffed(today, { rules: ["hours_unknown"] })], today, "2026-12-16");
    expect(todoItems(p, w, { hoursLine: false }).filter((t) => t.kind === "rule")).toHaveLength(1);
    expect(todoItems(p, w).filter((t) => t.kind === "rule")).toHaveLength(1);
  });

  it("keeps the rule point when hours_unknown is confirmed but another rule is open, or an unknown code is open", () => {
    expect(onlyHoursUnknownOpen(person({ rules: ["hours_unknown", "rest"], override_rules: ["hours_unknown"] }))).toBe(false);
    expect(onlyHoursUnknownOpen(person({ rules: ["hours_unknown"], unknown_open: 1 }))).toBe(false);
    expect(onlyHoursUnknownOpen(person({ rules: ["hours_unknown"] }))).toBe(true);
  });
});

describe("HEIM-VIEWS-F3 criterion 6 (CGR-324 (a)): unreadable `rules` is open, never «no rule»", () => {
  for (const [name, value] of [["null", null], ["missing", undefined], ["a string", "x"]] as const) {
    it(`rules ${name}: open sign and one counted item`, () => {
      const p = withKnownRules(raw(value));
      const a = p.cells[0].assigned[0];
      expect(a.unknown_open).toBe(1);
      expect(ruleMark(a)).toBe("open");
      expect(cellRuleMark(p.cells[0])).toBe("open");
      expect(ruleWarning(a)).toBe(`Regel: ${UNKNOWN_RULE_TEXT}`);
      const items = todoItems(p, todoWindow("2026-12-03"));
      expect(items.filter((t) => t.kind === "rule")).toHaveLength(1);
      expect(items[0].sub).toBe(`Regel: ${UNKNOWN_RULE_TEXT} · nicht bestätigt`);
      // the hours line never absorbs an unreadable shift (AUT-309 applies only to a readable hours_unknown)
      expect(todoItems(p, todoWindow("2026-12-03"), { hoursLine: true }).filter((t) => t.kind === "rule")).toHaveLength(1);
      expect(stationDays(p, "r1")[0].mark).toBe("⚠");
    });
  }

  it("an override that confirms everything cannot close an unreadable rules value", () => {
    const a = withKnownRules(raw(null, ["rest"])).cells[0].assigned[0];
    expect(ruleMark(a)).toBe("open");
  });

  it("the pure functions read a raw unreadable value the same way (no `?? []` default to «no rule»)", () => {
    const rawPerson = { rules: null } as unknown as AssignedPerson;
    expect(unconfirmedRules(rawPerson)).toEqual([]);
    expect(unconfirmedRuleWords(rawPerson)).toEqual([UNKNOWN_RULE_TEXT]);
    expect(ruleMark(rawPerson)).toBe("open");
    expect(ruleWarning(rawPerson)).toBe(`Regel: ${UNKNOWN_RULE_TEXT}`);
  });

  it("negative: rules [] is readable and gives no sign", () => {
    const p = withKnownRules(raw([]));
    const a = p.cells[0].assigned[0];
    expect(a.unknown_open).toBeUndefined();
    expect(ruleMark(a)).toBe("none");
    expect(ruleWarning(a)).toBeNull();
    expect(todoItems(p, todoWindow("2026-12-03"))).toHaveLength(0);
  });
});

describe("HEIM-VIEWS-F3 criterion 7 (UXR-390): one word for «load again»", () => {
  it("the plan reload reads «Erneut laden», like S-1, RLS4-C3 and PERF1", () => {
    expect(PLAN_RELOAD_LABEL).toBe("Erneut laden");
    expect(new Set([PLAN_RELOAD_LABEL, SIGNALS_RETRY_LABEL, OPEN_REPORTS_RETRY_LABEL, VISIT_ALERTS_RELOAD_LABEL]).size).toBe(1);
  });
});
