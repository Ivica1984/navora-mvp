// HD-3b-0-P (founder decision 2026-12-01 ca. 01:30, #1994 7296174841; CGR-300): the absence robustness counts places
// without the required grade that absences open, also when the cell's total is still met, and how many a free person
// with that grade could close. Example rates only (AUT-262: by shift class, never per person). Synthetic; no AI.
import { describe, expect, it } from "vitest";
import type { DraftInput, DraftRow, DraftShiftType, DraftStaff } from "@/features/home-plan/draft";
import type { PlanCell } from "@/features/home-plan/rules";
import { EXAMPLE_LABEL, absenceRobustness, type AbsenceExample } from "@/features/home-plan/robustness";

const D = "2026-12-09";
const ST = "st-1";
const TYPES: DraftShiftType[] = [
  { id: "t-early", code: "F", label: "Früh", starts_at: "07:00", ends_at: "15:30", shift_class: "early" },
  { id: "t-night", code: "N", label: "Nacht", starts_at: "22:45", ends_at: "07:15", shift_class: "night" },
];
const person = (id: string, grade: string): DraftStaff =>
  ({ id, display_name: id, grade, home_station_id: null, active: true, pensum_pct: 100, shift_model: "any" });
const cell = (type: string, total: number, grade: string | null, count: number): PlanCell => ({
  date: D, station_id: ST, shift_type_id: type, required_total: total, required_grade: grade, required_grade_count: count,
  example: false, assigned: [], present: 0, grade_present: 0, missing: total, status: "open", order: null,
} as unknown as PlanCell);
const row = (staff: string, type: string): DraftRow => ({ date: D, station_id: ST, shift_type_id: type, staff_id: staff });

/**
 * Night cell: 2 required, 1 HF; planned HF + two FaGe (3 present). The two FaGe also work the early shift that day, so
 * their day is of class «early» (rate 0); the HF's day is «night» (rate 1): only the HF is lost in every scenario.
 */
function home(withFreeHf: boolean): { input: DraftInput; rows: DraftRow[] } {
  const staff = [person("hf", "nurse_hf_fh"), person("fa", "fage_efz"), person("fb", "fage_efz")];
  if (withFreeHf) staff.push(person("hf2", "nurse_hf_fh"));
  const input = {
    from: D, to: D, shiftTypes: TYPES, staff, absences: [],
    cells: [cell("t-night", 2, "nurse_hf_fh", 1), cell("t-early", 2, null, 0)],
    limits: { minRestHours: 0, maxConsecutiveDays: 6, fullTimeMinutesPerWeek: 42 * 60 },
  } as unknown as DraftInput;
  return { input, rows: [row("hf", "t-night"), row("fa", "t-night"), row("fb", "t-night"), row("fa", "t-early"), row("fb", "t-early")] };
}
const EXAMPLE: AbsenceExample = {
  label: EXAMPLE_LABEL, seed: 1, scenarios: 4, rate_by_shift_class: { early: 0, late: 0, night: 1, split: 0, none: 0 },
};

describe("CGR-300: grade gaps opened by absences", () => {
  it("3 present / 2 required / 1 HF, the HF lost: no place opened in total, one grade gap opened", () => {
    const { input, rows } = home(false);
    const r = absenceRobustness(input, rows, EXAMPLE);
    expect(r.expected_opened).toBe(0);
    expect(r.expected_refillable).toBe(0);
    expect(r.expected_grade_gaps_opened).toBe(1);
    // Nobody else has the grade: the gap stays.
    expect(r.expected_grade_refillable).toBe(0);
  });
  it("with a free HF, the grade gap is refillable (lower bound, first-fit)", () => {
    const { input, rows } = home(true);
    const r = absenceRobustness(input, rows, EXAMPLE);
    expect(r.expected_grade_gaps_opened).toBe(1);
    expect(r.expected_grade_refillable).toBe(1);
  });
  it("no absences, no grade gap; the figures are never negative and never above what was opened", () => {
    const { input, rows } = home(true);
    const r = absenceRobustness(input, rows, { ...EXAMPLE, rate_by_shift_class: { early: 0, late: 0, night: 0, split: 0, none: 0 } });
    expect(r.expected_grade_gaps_opened).toBe(0);
    expect(r.expected_grade_refillable).toBe(0);
  });
  it("AUT-255: the result holds team numbers only (no person id)", () => {
    const { input, rows } = home(true);
    const text = JSON.stringify(absenceRobustness(input, rows, EXAMPLE));
    for (const id of ["hf", "hf2", "fa", "fb"]) expect(text).not.toContain(`"${id}"`);
  });
});
