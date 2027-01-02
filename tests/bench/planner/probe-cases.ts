// HD-3b-0: the 200 small synthetic cases of probe #1922 (branch probe/hd3b0-greedy-headroom-red, head 4bbb8354) and
// its exhaustive oracle, moved into the package (PO amendment 17:39 (4)). Synthetic only; every value a «Beispielwert».
// The oracle is `verifyDraft` (the independent checker, 0 violations) plus an exhaustive search over one person or
// nobody per cell; it measures rank (2), the number of filled places, only.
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
import { rng } from "./generate";

// The shift types of the probe, with fixed synthetic UUIDs so the same rows also go to the database (pgTAP parity).
export const PROBE_TYPES: DraftShiftType[] = [
  { id: "00000000-0000-4000-b3b0-000100000001", code: "F", label: "Früh", starts_at: "07:00", ends_at: "15:30", shift_class: "early" },
  { id: "00000000-0000-4000-b3b0-000100000002", code: "S", label: "Spät", starts_at: "14:30", ends_at: "23:00", shift_class: "late" },
];
export const PROBE_STATION = "00000000-0000-4000-b3b0-000200000001";
// Beispielwerte: 11 h rest, at most 2 days in a row, 42 h per week at 100 %.
export const PROBE_LIMITS = { minRestHours: 11, maxConsecutiveDays: 2, fullTimeMinutesPerWeek: 42 * 60 };
// Monday 2026-12-07 to Thursday 2026-12-10: one ISO week, one month, no DST change.
export const PROBE_FROM = "2026-12-07";
export const PROBE_TO = "2026-12-10";

export const probeStaffId = (n: number) => `00000000-0000-4000-b3b0-0003000000${String(n).padStart(2, "0")}`;
export function probeStaff(n: number, pensum: number, model: ShiftModel): DraftStaff {
  return { id: probeStaffId(n), display_name: `p${n}`, grade: "fage_efz", home_station_id: null, active: true, pensum_pct: pensum, shift_model: model };
}

/** One station, every early and late shift needs one person of any grade, nobody planned yet. */
export function probeInput(people: DraftStaff[]): DraftInput {
  const ctx = draftContextRange(PROBE_FROM, PROBE_TO, PROBE_LIMITS);
  const cells: PlanCell[] = [];
  for (let d = ctx.from; d <= ctx.to; d = addDays(d, 1)) {
    for (const t of PROBE_TYPES) {
      cells.push({
        date: d,
        station_id: PROBE_STATION,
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
  return { from: PROBE_FROM, to: PROBE_TO, shiftTypes: PROBE_TYPES, staff: people, absences: [], cells, limits: PROBE_LIMITS };
}

/**
 * The fixture of probe §1 (= seed 1 of `probeCase`). Capacity: 60 % = 1512 min per week = 2 shifts of 510 min; 80 % =
 * 2016 min = 3 shifts; p3 is `night_only` and there is no night shift. So at most 2 + 2 + 3 = 7 of the 8 places.
 */
export const PROBE_FIXTURE = probeInput([
  probeStaff(0, 60, "any"),
  probeStaff(1, 60, "no_night"),
  probeStaff(2, 80, "any"),
  probeStaff(3, 60, "night_only"),
]);

const row = (day: string, type: number, n: number): DraftRow => ({
  date: `2026-12-${day}`,
  station_id: PROBE_STATION,
  shift_type_id: PROBE_TYPES[type].id,
  staff_id: probeStaffId(n),
});
/** The 7-place plan of probe §1 (breaks no hard rule). */
export const PROBE_SEVEN_PLACE_PLAN: DraftRow[] = [
  row("07", 0, 0),
  row("07", 1, 2),
  row("08", 0, 0),
  row("08", 1, 1),
  row("09", 0, 2),
  row("09", 1, 1),
  row("10", 0, 2),
];

const MODELS: ShiftModel[] = ["any", "any", "early_only", "late_only", "night_only", "no_night"];
/** Case `seed` of the 200 probe cases: 4 persons with a random Pensum and shift model. */
export function probeCase(seed: number): DraftInput {
  const r = rng(seed);
  const people: DraftStaff[] = [];
  for (let n = 0; n < 4; n++) people.push(probeStaff(n, [20, 40, 60, 80][Math.floor(r() * 4)], MODELS[Math.floor(r() * 6)]));
  return probeInput(people);
}
export const PROBE_CASES = 200;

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
