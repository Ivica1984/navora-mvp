// HD-3b-0 (brief scope 4): the 200 small synthetic cases and the exhaustive oracle, taken over from probe #1922 (not
// merged). Synthetic data only; every value is a «Beispielwert». The oracle is `verifyDraft` (the independent checker,
// 0 violations) plus an exhaustive search; it measures rank (2), the number of filled places, only.
import {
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

export function staff(id: string, pensum: number, model: ShiftModel): DraftStaff {
  return { id, display_name: id, grade: "g", home_station_id: null, active: true, pensum_pct: pensum, shift_model: model };
}

/** One station, every early and late shift needs one person of any grade, nobody planned yet. */
export function input(people: DraftStaff[]): DraftInput {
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

export const row = (day: string, type: string, id: string): DraftRow => ({
  date: `2026-12-${day}`,
  station_id: "s1",
  shift_type_id: type,
  staff_id: id,
});

/** The most places any plan fills under `verifyDraft` (exhaustive; one person or nobody per cell). */
export function bestFill(i: DraftInput): number {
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
export function seeded(seed: number): DraftInput {
  const r = rng(seed);
  const people: DraftStaff[] = [];
  for (let n = 0; n < 4; n++) people.push(staff(`p${n}`, [20, 40, 60, 80][Math.floor(r() * 4)], MODELS[Math.floor(r() * 6)]));
  return input(people);
}

