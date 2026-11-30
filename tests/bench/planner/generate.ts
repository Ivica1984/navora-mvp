// HD-3b-0 (brief docs/agents/briefs/HD-3b-0.md scope (4)): the synthetic test homes of the solver benchmark. Generated
// once from a fixed seed and checked in as JSON (tests/bench/planner/fixtures/*.json); the unit test
// `hd3b0-fixtures.test.ts` fails when the checked-in file and this generator drift apart.
//
// Every value here is a «Beispielwert» (example value): synthetic persons, synthetic rules, no real home and no real
// person. The vocabulary (grades, shift classes, shift models, absence kinds) is the one of the existing seed and of the
// database commands; no planning, working-time or clinical rule is invented here (CGR-295): the rules applied are the
// ones `verifyDraft` and `institution_apply_draft` already check, with the limits as parameters of the home.
//
// Regenerate (only when the generator is meant to change): BENCH_WRITE_FIXTURES=1 npx vitest run tests/unit/hd3b0-fixtures.test.ts
import {
  draftContextRange,
  shiftMinutes,
  verifyDraft,
  type DraftInput,
  type DraftRow,
  type DraftShiftType,
  type DraftStaff,
  type DraftWish,
  type DraftMonthTarget,
  type ShiftModel,
} from "@/features/home-plan/draft";
import { addDays, type Absence, type AssignedPerson, type PlanCell } from "@/features/home-plan/rules";

/** A benchmark home: the planner input plus what the database mirror (pgTAP) needs to rebuild it. */
export type BenchHome = {
  key: string;
  note: string;
  stations: { id: string; name: string }[];
  /** Staffing rule per station and shift type (the database keeps one rule per pair, not per day). */
  rules: { station_id: string; shift_type_id: string; required_total: number; required_grade: string | null; required_grade_count: number }[];
  /** Existing assignments of the home (fixed: the draft and the candidate never move them). */
  existing: DraftRow[];
  /** Cells with an active, covered external order (the draft never plans them; rank (5)). Not mirrored in pgTAP. */
  orders: { date: string; station_id: string; shift_type_id: string; grade: string | null }[];
  input: DraftInput;
};

export type HomeSpec = { key: string; seed: number; persons: number; stations: number; from: string; to: string };

/** The three homes of the brief: 8, 20 and 60 persons; one month each; the 8-person month has the DST change (28.3.2027). */
export const HOME_SPECS: ReadonlyArray<HomeSpec> = [
  { key: "home-08-dst", seed: 8008, persons: 8, stations: 1, from: "2027-03-01", to: "2027-03-31" },
  { key: "home-20", seed: 2020, persons: 20, stations: 2, from: "2026-12-01", to: "2026-12-31" },
  { key: "home-60", seed: 6060, persons: 60, stations: 4, from: "2027-01-01", to: "2027-01-31" },
];

export const NOTE =
  "Synthetisch. Jeder Wert ist ein Beispielwert (keine reale Person, kein reales Heim, keine Planungs-, Arbeitszeit- oder klinische Regel).";

/** Deterministic pseudo random numbers (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hex = (n: number, width = 12) => n.toString(16).padStart(width, "0");
/** A fixed synthetic UUID per home and object kind (`b3b0` marks the benchmark). */
const uid = (home: number, kind: number, n: number) => `00000000-0000-4000-b3b0-${hex(home, 2)}${hex(kind, 2)}${hex(n, 8)}`;

// Beispielwerte of the homes: 11 h rest and 42 h as the test home of the seed; 5 days in a row, stricter than the database
// default of 6 (`institutions.max_consecutive_days`). Changing it would change every checked-in fixture (HD-3b nit).
const LIMITS = { minRestHours: 11, maxConsecutiveDays: 5, fullTimeMinutesPerWeek: 42 * 60 };
const GRADES = ["nurse_hf_fh", "fage_efz", "ags_eba"] as const;
const MODELS: ShiftModel[] = ["any", "any", "any", "no_night", "early_only", "late_only", "night_only"];
const PENSA: Array<number | null> = [100, 80, 80, 60, 60, 50, 40];

function shiftTypes(h: number): DraftShiftType[] {
  return [
    { id: uid(h, 1, 1), code: "F", label: "Früh (Beispiel)", starts_at: "07:00", ends_at: "15:30", shift_class: "early" },
    { id: uid(h, 1, 2), code: "S", label: "Spät (Beispiel)", starts_at: "14:30", ends_at: "23:00", shift_class: "late" },
    { id: uid(h, 1, 3), code: "N", label: "Nacht (Beispiel)", starts_at: "22:45", ends_at: "07:15", shift_class: "night" },
    {
      id: uid(h, 1, 4), code: "G", label: "Geteilt (Beispiel)", starts_at: "07:00", ends_at: "20:00", shift_class: "split",
      block1_ends_at: "11:00", block2_starts_at: "16:00",
    },
  ];
}

export function generateHome(spec: HomeSpec): BenchHome {
  const h = HOME_SPECS.indexOf(spec) + 1;
  const r = rng(spec.seed);
  const pickOf = <T>(xs: ReadonlyArray<T>): T => xs[Math.floor(r() * xs.length)];
  const types = shiftTypes(h);
  const [early, late, night, split] = types;
  const stations = Array.from({ length: spec.stations }, (_, i) => ({ id: uid(h, 2, i + 1), name: `Station ${i + 1} (Beispiel)` }));
  // Staffing rules (Beispielwerte): early and late need one HF/FH each, the night one HF/FH, the split shift anyone.
  const rules: BenchHome["rules"] = [];
  for (const s of stations) {
    rules.push({ station_id: s.id, shift_type_id: early.id, required_total: 2, required_grade: "nurse_hf_fh", required_grade_count: 1 });
    rules.push({ station_id: s.id, shift_type_id: late.id, required_total: spec.persons <= 8 ? 1 : 2, required_grade: "nurse_hf_fh", required_grade_count: 1 });
    rules.push({ station_id: s.id, shift_type_id: night.id, required_total: 1, required_grade: "nurse_hf_fh", required_grade_count: 1 });
    rules.push({ station_id: s.id, shift_type_id: split.id, required_total: 1, required_grade: null, required_grade_count: 0 });
  }

  const staff: DraftStaff[] = [];
  for (let i = 0; i < spec.persons; i++) {
    // About a third HF/FH, so the grade is scarce on some cells (rank (1)).
    const grade = i % 3 === 0 ? GRADES[0] : pickOf(GRADES.slice(1));
    const model = i % 3 === 0 ? pickOf(["any", "any", "no_night", "night_only"] as ShiftModel[]) : pickOf(MODELS);
    staff.push({
      id: uid(h, 3, i + 1),
      display_name: `Beispielperson ${String(i + 1).padStart(2, "0")}`,
      grade,
      home_station_id: null,
      active: true,
      pensum_pct: pickOf(PENSA),
      shift_model: model,
    });
  }
  // One person without Pensum (rank (4) «nicht messbar»); in the bigger homes one of them has a monthly target instead.
  staff[spec.persons - 1].pensum_pct = null;
  staff[spec.persons - 1].shift_model = "any";
  // One inactive person in the bigger homes (never planned).
  if (spec.persons >= 20) staff[spec.persons - 2].active = false;

  const month = `${spec.from.slice(0, 7)}-01`;
  const days = Number(spec.to.slice(8, 10));
  const monthTargetsDraft: { staff_id: string; target_minutes: number }[] = [];
  for (const p of staff) {
    if (!p.active) continue;
    const withTarget = p.pensum_pct === null ? spec.persons >= 20 : r() < 0.2;
    if (!withTarget) continue;
    const pct = p.pensum_pct ?? 60;
    // About the Pensum of the month, rounded to whole hours (a Beispielwert, no rule).
    const minutes = Math.round((pct / 100) * 42 * (days / 7)) * 60;
    monthTargetsDraft.push({ staff_id: p.id, target_minutes: minutes });
  }

  const absences: Absence[] = [];
  let absenceNo = 0;
  for (const p of staff) {
    if (r() >= 0.3) continue;
    const start = addDays(spec.from, Math.floor(r() * days) - 2);
    absences.push({ id: uid(h, 4, ++absenceNo), staff_id: p.id, starts_on: start, ends_on: addDays(start, 2 + Math.floor(r() * 7)) });
  }

  const wishes: DraftWish[] = [];
  for (const p of staff) {
    if (!p.active || r() >= 0.35) continue;
    const weekday = 1 + Math.floor(r() * 7);
    if (r() < 0.5) wishes.push({ staff_id: p.id, weekday, kind: "off", shift_type_id: null });
    else wishes.push({ staff_id: p.id, weekday, kind: "work", shift_type_id: pickOf([early, late]).id });
  }

  const ctx = draftContextRange(spec.from, spec.to, LIMITS);
  const dates: string[] = [];
  for (let d = ctx.from; d <= ctx.to; d = addDays(d, 1)) dates.push(d);

  // External orders (rank (5)): one covered order per station in the period, on a night.
  const orders: BenchHome["orders"] = stations.map((s, i) => ({
    date: addDays(spec.from, 9 + 5 * i),
    station_id: s.id,
    shift_type_id: night.id,
    grade: "nurse_hf_fh",
  }));

  // Existing assignments: a few hand assignments, in the period and in the three days before it, each kept only when
  // it breaks no rule together with the ones kept before (same check as the draft; the database checks it again).
  const baseInput = (existing: DraftRow[]): DraftInput => ({
    from: spec.from,
    to: spec.to,
    shiftTypes: types,
    staff,
    absences,
    cells: cellsOf(existing),
    limits: LIMITS,
    wishes,
    monthTargets: monthTargetsOf(existing),
  });
  const staffById = new Map(staff.map((p) => [p.id, p]));
  const typeById = new Map(types.map((t) => [t.id, t]));
  const monthTargetsOf = (existing: DraftRow[]): DraftMonthTarget[] =>
    monthTargetsDraft.map((m) => ({
      staff_id: m.staff_id,
      month,
      target_minutes: m.target_minutes,
      planned_minutes: existing
        .filter((e) => e.staff_id === m.staff_id && e.date.slice(0, 7) === month.slice(0, 7))
        .reduce((sum, e) => sum + shiftMinutes(e.date, typeById.get(e.shift_type_id)!), 0),
    }));
  const cellsOf = (existing: DraftRow[]): PlanCell[] => {
    const cells: PlanCell[] = [];
    for (const date of dates) {
      for (const rule of rules) {
        const assigned: AssignedPerson[] = existing
          .filter((e) => e.date === date && e.station_id === rule.station_id && e.shift_type_id === rule.shift_type_id)
          .map((e) => {
            const p = staffById.get(e.staff_id)!;
            return {
              assignment_id: uid(h, 5, existing.indexOf(e) + 1),
              staff_id: p.id,
              display_name: p.display_name,
              grade: p.grade,
              absent: false,
              inactive: false,
            };
          });
        const present = assigned.length;
        const gradePresent = assigned.filter((a) => a.grade === rule.required_grade).length;
        const order = orders.find((o) => o.date === date && o.station_id === rule.station_id && o.shift_type_id === rule.shift_type_id);
        const ext = order ? 1 : 0;
        const missing = Math.max(rule.required_total - present - ext, 0);
        cells.push({
          date,
          station_id: rule.station_id,
          shift_type_id: rule.shift_type_id,
          required_total: rule.required_total,
          required_grade: rule.required_grade,
          required_grade_count: rule.required_grade_count,
          example: true,
          assigned,
          present,
          grade_present: gradePresent,
          missing,
          status: missing === 0 && gradePresent + (order ? 1 : 0) >= rule.required_grade_count ? "ok" : "gap",
          external_covered: ext,
          order: order
            ? {
                gap_order_id: uid(h, 6, orders.indexOf(order) + 1),
                state: "sent",
                order_id: uid(h, 7, orders.indexOf(order) + 1),
                grade: order.grade,
                grade_fixed: true,
                starts_at: null,
                cover_state: "covered",
                cover_detail: null,
                latest_cover_at: null,
              }
            : null,
        });
      }
    }
    return cells;
  };

  const existing: DraftRow[] = [];
  const wanted = spec.stations * 6;
  const window = [-3, -2, -1, ...Array.from({ length: days }, (_, i) => i)];
  for (let k = 0; k < wanted * 4 && existing.length < wanted; k++) {
    const rule = pickOf(rules);
    const date = addDays(spec.from, pickOf(window));
    const p = pickOf(staff);
    if (!p.active) continue;
    if (orders.some((o) => o.date === date && o.station_id === rule.station_id && o.shift_type_id === rule.shift_type_id)) continue;
    const row: DraftRow = { date, station_id: rule.station_id, shift_type_id: rule.shift_type_id, staff_id: p.id };
    const inCell = existing.filter((e) => e.date === date && e.station_id === row.station_id && e.shift_type_id === row.shift_type_id).length;
    if (inCell >= rule.required_total) continue;
    if (existing.some((e) => e.staff_id === p.id && e.date === date && e.shift_type_id === row.shift_type_id)) continue;
    // Checked as if proposed (every rule applies to it), over a period that also covers the days before.
    const check: DraftInput = { ...baseInput(existing), from: addDays(spec.from, -3) };
    if (verifyDraft(check, [row]).length > 0) continue;
    existing.push(row);
  }
  existing.sort((a, b) => (a.date + a.station_id + a.shift_type_id + a.staff_id < b.date + b.station_id + b.shift_type_id + b.staff_id ? -1 : 1));

  return { key: spec.key, note: NOTE, stations, rules, existing, orders, input: baseInput(existing) };
}
