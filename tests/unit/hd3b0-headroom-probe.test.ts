// PROBE HD-3b-0 (ADR-234 DRAFT; do not merge). Red on purpose: it measures whether the rule-based draft `buildDraft`
// leaves places open that a plan within the same hard rules fills. Synthetic data only; every value is a «Beispielwert».
// The oracle is `verifyDraft` (the independent checker, 0 violations) plus an exhaustive search over small instances.
// It says nothing about clinical criticality (rank (1) of FE-134 needs a definition by `po`/`cra`); it measures rank (2),
// the number of filled places, only. The database re-check (`institution_apply_draft`) was not run on these plans.
import { describe, expect, it } from "vitest";
import {
  buildDraft,
  draftContextRange,
  verifyDraft,
  type DraftInput,
  type DraftRow,
  type DraftShiftType,
  type DraftStaff,
  type ShiftModel,
} from "@/features/home-plan/draft";
import { addDays, type PlanCell } from "@/features/home-plan/rules";

const TYPES: DraftShiftType[] = [
  { id: "t1-early", code: "F", label: "Früh", starts_at: "07:00", ends_at: "15:30", shift_class: "early" },
  { id: "t2-late", code: "S", label: "Spät", starts_at: "14:30", ends_at: "23:00", shift_class: "late" },
];
// Beispielwerte: 11 h rest, at most 2 days in a row, 42 h per week at 100 %.
const LIMITS = { minRestHours: 11, maxConsecutiveDays: 2, fullTimeMinutesPerWeek: 42 * 60 };
// Monday 2026-12-07 to Thursday 2026-12-10: one ISO week, one month, no DST change.
const FROM = "2026-12-07";
const TO = "2026-12-10";

function staff(id: string, pensum: number, model: ShiftModel): DraftStaff {
  return { id, display_name: id, grade: "g", home_station_id: null, active: true, pensum_pct: pensum, shift_model: model };
}

/** One station, every early and late shift needs one person of any grade, nobody planned yet. */
function input(people: DraftStaff[]): DraftInput {
  const ctx = draftContextRange(FROM, TO, LIMITS);
  const cells: PlanCell[] = [];
  for (let d = ctx.from; d <= ctx.to; d = addDays(d, 1)) {
    for (const t of TYPES) {
      cells.push({
        date: d,
        station_id: "s1",
        shift_type_id: t.id,
        required_total: 1,
        required_grade: null,
        required_grade_count: 0,
        example: true,
        assigned: [],
        present: 0,
        grade_present: 0,
        missing: 1,
        status: "gap",
        external_covered: 0,
        order: null,
      });
    }
  }
  return { from: FROM, to: TO, shiftTypes: TYPES, staff: people, absences: [], cells, limits: LIMITS };
}

const row = (day: string, type: string, id: string): DraftRow => ({
  date: `2026-12-${day}`,
  station_id: "s1",
  shift_type_id: type,
  staff_id: id,
});

/** The most places any plan fills under `verifyDraft` (exhaustive; one person or nobody per cell). */
function bestFill(i: DraftInput): number {
  const open = i.cells.filter((c) => c.date >= i.from && c.date <= i.to && c.required_total !== null);
  const rows: DraftRow[] = [];
  let best = 0;
  const go = (k: number) => {
    if (rows.length + (open.length - k) <= best) return;
    if (k === open.length) {
      best = rows.length;
      return;
    }
    const c = open[k];
    for (const s of i.staff) {
      rows.push({ date: c.date, station_id: c.station_id, shift_type_id: c.shift_type_id, staff_id: s.id });
      if (verifyDraft(i, rows).length === 0) go(k + 1);
      rows.pop();
    }
    go(k + 1);
  };
  go(0);
  return best;
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const MODELS: ShiftModel[] = ["any", "any", "early_only", "late_only", "night_only", "no_night"];
function seeded(seed: number): DraftInput {
  const r = rng(seed);
  const people: DraftStaff[] = [];
  for (let n = 0; n < 4; n++) people.push(staff(`p${n}`, [20, 40, 60, 80][Math.floor(r() * 4)], MODELS[Math.floor(r() * 6)]));
  return input(people);
}

describe("PROBE HD-3b-0: places the greedy draft leaves open that a valid plan fills (red on purpose)", () => {
  // Fixture = seed 1 of `seeded`. Capacity: 60 % = 1512 min per week = 2 shifts of 510 min; 80 % = 2016 min = 3 shifts;
  // p3 is `night_only` and there is no night shift. So at most 2 + 2 + 3 = 7 of the 8 places can be filled.
  const fixture = input([staff("p0", 60, "any"), staff("p1", 60, "no_night"), staff("p2", 80, "any"), staff("p3", 60, "night_only")]);

  it("§1 a plan with 7 filled places exists and breaks no hard rule (verifyDraft = 0)", () => {
    const plan = [
      row("07", "t1-early", "p0"),
      row("07", "t2-late", "p2"),
      row("08", "t1-early", "p0"),
      row("08", "t2-late", "p1"),
      row("09", "t1-early", "p2"),
      row("09", "t2-late", "p1"),
      row("10", "t1-early", "p2"),
    ];
    expect(verifyDraft(fixture, plan)).toEqual([]);
    expect(bestFill(fixture)).toBe(7);
  });

  it("§2 RED: the greedy draft fills as many places as that plan (it fills 6: p2 on Tue+Wed blocks her on Thu)", () => {
    const r = buildDraft(fixture);
    if (r.result !== "ok") throw new Error(r.result);
    expect(verifyDraft(fixture, r.rows)).toEqual([]);
    expect(r.rows.length).toBe(7);
  });

  it("§3 RED: over 200 seeded instances the greedy draft never leaves a fillable place open", () => {
    const behind: Array<{ seed: number; greedy: number; best: number }> = [];
    for (let seed = 1; seed <= 200; seed++) {
      const i = seeded(seed);
      const r = buildDraft(i);
      if (r.result !== "ok") throw new Error(r.result);
      expect(verifyDraft(i, r.rows)).toEqual([]);
      const best = bestFill(i);
      if (r.rows.length < best) behind.push({ seed, greedy: r.rows.length, best });
    }
    expect({ behind: behind.length, seeds: behind }).toEqual({ behind: 0, seeds: [] });
  }, 120_000);
});
