// HD-3b-0 (brief docs/agents/briefs/HD-3b-0.md, scope 4): the generator of the three synthetic benchmark homes.
// Run once with a fixed seed; its output is checked in as JSON (`fixtures/*.json`). The drift test
// `tests/unit/hd3b0-fixtures.test.ts` fails when the generator and the checked-in JSON differ.
//
// SYNTHETIC DATA ONLY. Every number below is a «Beispielwert» of a simulated home (staffing per cell, Pensum, monthly
// target, rest hours, days in a row, absences, wishes); none is a planning, working-time or clinical rule, and none is
// derived from a real person. Grade codes and shift times are the vocabulary of the existing seed and unit tests.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { draftContextRange, shiftMinutes, type DraftInput, type DraftMonthTarget, type DraftShiftType, type DraftStaff, type DraftWish, type ShiftModel } from "@/features/home-plan/draft";
import { addDays, type Absence, type AssignedPerson, type PlanCell } from "@/features/home-plan/rules";

export const FIXTURE_MARK = "Beispielwert (synthetisch, HD-3b-0)";

const HF = "nurse_hf_fh";
const FAGE = "fage_efz";
const AGS = "ags_eba";

export const BENCH_TYPES: DraftShiftType[] = [
  { id: "t1-early", code: "F", label: "Früh", starts_at: "07:00", ends_at: "15:30", shift_class: "early" },
  { id: "t2-late", code: "S", label: "Spät", starts_at: "14:30", ends_at: "23:00", shift_class: "late" },
  { id: "t3-night", code: "N", label: "Nacht", starts_at: "22:45", ends_at: "07:15", shift_class: "night" },
  {
    id: "t4-split",
    code: "G",
    label: "Geteilt",
    starts_at: "07:00",
    ends_at: "20:00",
    shift_class: "split",
    block1_ends_at: "11:00",
    block2_starts_at: "16:00",
  },
];

export type BenchFixture = {
  id: string;
  mark: string;
  description: string;
  seed: number;
  input: DraftInput;
};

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

type Spec = { id: string; description: string; seed: number; persons: number; stations: number; from: string; to: string };

/** Staffing per shift (Beispielwerte): total and how many of them must have the grade HF. The split shift needs one. */
const STAFFING: Record<string, { total: number; hf: number }> = {
  "t1-early": { total: 2, hf: 1 },
  "t2-late": { total: 2, hf: 1 },
  "t3-night": { total: 1, hf: 1 },
  "t4-split": { total: 1, hf: 0 },
};

function build(spec: Spec): BenchFixture {
  const r = rng(spec.seed);
  const pickOf = <T,>(xs: ReadonlyArray<T>): T => xs[Math.floor(r() * xs.length)];
  const limits = { minRestHours: 11, maxConsecutiveDays: 5, fullTimeMinutesPerWeek: 42 * 60 };
  const ctx = draftContextRange(spec.from, spec.to, limits);
  const stations = Array.from({ length: spec.stations }, (_, i) => `st${i + 1}`);
  const models: ShiftModel[] = ["any", "any", "any", "any", "early_only", "late_only", "night_only", "no_night"];
  const grades = [HF, HF, FAGE, FAGE, AGS];

  // Persons: Pensum, a few with a monthly target instead (R-m), a few without either (never planned), one inactive.
  const staff: DraftStaff[] = [];
  const withTarget = new Set<string>();
  for (let i = 0; i < spec.persons; i++) {
    const id = `${spec.id}-p${String(i + 1).padStart(2, "0")}`;
    const kind = r();
    const pensum = kind < 0.12 ? null : pickOf([40, 50, 60, 80, 80, 90, 100, 100]);
    if (kind < 0.1) withTarget.add(id);
    staff.push({
      id,
      display_name: `Person ${String(i + 1).padStart(2, "0")}`,
      grade: pickOf(grades),
      home_station_id: stations[i % stations.length],
      active: i !== spec.persons - 1,
      pensum_pct: pensum,
      shift_model: pickOf(models),
    });
  }
  const byId = new Map(staff.map((s) => [s.id, s]));

  // Absences: about a quarter of the persons, 2 to 8 days, some reaching into the context days.
  const absences: Absence[] = [];
  for (const s of staff) {
    if (r() < 0.25) {
      const start = addDays(spec.from, Math.floor(r() * 34) - 3);
      absences.push({ id: `${s.id}-ab1`, staff_id: s.id, starts_on: start, ends_on: addDays(start, 1 + Math.floor(r() * 7)) });
    }
  }
  const isAbsent = (id: string, d: string) => absences.some((a) => a.staff_id === id && a.starts_on <= d && a.ends_on >= d);

  // Existing hand assignments (the home's, fixed): a few per person, inside the period and in the context days. Each one
  // is placed only on a free, not absent day, one per day and person, so the fixture itself is plausible.
  type Ex = { date: string; station: string; type: string; staff: string };
  const existing: Ex[] = [];
  const taken = new Set<string>();
  for (const s of staff) {
    if (!s.active) continue;
    const n = Math.floor(r() * 3);
    for (let k = 0; k < n; k++) {
      const date = addDays(ctx.from, Math.floor(r() * 40));
      if (date > ctx.to || isAbsent(s.id, date) || taken.has(`${s.id}|${date}`) || taken.has(`${s.id}|${addDays(date, -1)}`)) continue;
      const type = pickOf(BENCH_TYPES.filter((t) => t.shift_class !== "split"));
      taken.add(`${s.id}|${date}`);
      existing.push({ date, station: s.home_station_id ?? stations[0], type: type.id, staff: s.id });
    }
  }

  // Cells over the whole context range; the split shift only on station 1.
  const types = new Map(BENCH_TYPES.map((t) => [t.id, t]));
  const cells: PlanCell[] = [];
  let aid = 0;
  for (let d = ctx.from; d <= ctx.to; d = addDays(d, 1)) {
    for (const st of stations) {
      for (const t of BENCH_TYPES) {
        if (t.shift_class === "split" && st !== stations[0]) continue;
        const need = STAFFING[t.id];
        const assigned: AssignedPerson[] = existing
          .filter((e) => e.date === d && e.station === st && e.type === t.id)
          .map((e) => {
            const p = byId.get(e.staff)!;
            return { assignment_id: `${spec.id}-a${++aid}`, staff_id: p.id, display_name: p.display_name, grade: p.grade, absent: false, inactive: !p.active };
          });
        const counted = assigned.filter((a) => !a.absent && !a.inactive);
        const present = counted.length;
        const gradePresent = need.hf > 0 ? counted.filter((a) => a.grade === HF).length : 0;
        cells.push({
          date: d,
          station_id: st,
          shift_type_id: t.id,
          required_total: need.total,
          required_grade: need.hf > 0 ? HF : null,
          required_grade_count: need.hf,
          example: true,
          assigned,
          present,
          grade_present: gradePresent,
          missing: Math.max(need.total - present, 0),
          status: present >= need.total && gradePresent >= need.hf ? "ok" : "gap",
          external_covered: 0,
          order: null,
        });
      }
    }
  }
  // Two cells inside the period carry an external order (one covered, one sent and not yet covered).
  const inPeriod = cells.filter((c) => c.date >= spec.from && c.date <= spec.to && c.status === "gap");
  const ordered = [inPeriod[Math.floor(r() * inPeriod.length)], inPeriod[Math.floor(r() * inPeriod.length)]];
  ordered.forEach((c, k) => {
    if (c.order) return;
    c.order = {
      gap_order_id: `${spec.id}-go${k + 1}`,
      state: "sent",
      order_id: `${spec.id}-o${k + 1}`,
      grade: c.required_grade,
      grade_fixed: false,
      starts_at: null,
      cover_state: k === 0 ? "covered" : "open",
      cover_detail: null,
      latest_cover_at: null,
    };
    c.external_covered = k === 0 ? 1 : 0;
  });

  // Monthly targets (R-m) for the persons marked above: a target per calendar month of the context range; the stored
  // minutes are the working minutes of the existing assignments with a work date in that month (as `institution_plan`).
  const monthTargets: DraftMonthTarget[] = [];
  const months = new Set<string>();
  for (let d = ctx.from; d <= ctx.to; d = addDays(d, 1)) months.add(`${d.slice(0, 7)}-01`);
  for (const id of [...withTarget].sort()) {
    for (const month of [...months].sort()) {
      let planned = 0;
      for (const e of existing) if (e.staff === id && e.date.slice(0, 7) === month.slice(0, 7)) planned += shiftMinutes(e.date, types.get(e.type)!);
      monthTargets.push({ staff_id: id, month, target_minutes: pickOf([60, 80, 100, 120]) * 60, planned_minutes: planned });
    }
  }

  // Wishes: about a third of the persons, a work wish (weekday + shift type) or an off wish (weekday).
  const wishes: DraftWish[] = [];
  for (const s of staff) {
    const w = r();
    if (w < 0.2) wishes.push({ staff_id: s.id, weekday: 1 + Math.floor(r() * 7), kind: "work", shift_type_id: pickOf(BENCH_TYPES).id });
    else if (w < 0.35) wishes.push({ staff_id: s.id, weekday: 1 + Math.floor(r() * 7), kind: "off", shift_type_id: null });
  }

  return {
    id: spec.id,
    mark: FIXTURE_MARK,
    description: spec.description,
    seed: spec.seed,
    input: { from: spec.from, to: spec.to, shiftTypes: BENCH_TYPES, staff, absences, cells, limits, wishes, monthTargets },
  };
}

export const BENCH_SPECS: ReadonlyArray<Spec> = [
  {
    id: "h08",
    description: "Testheim A: 8 Personen, 1 Station, Oktober 2026 mit Zeitumstellung (25.10.)",
    seed: 3_801,
    persons: 8,
    stations: 1,
    from: "2026-10-01",
    to: "2026-10-31",
  },
  {
    id: "h20",
    description: "Testheim B: 20 Personen, 2 Stationen, November 2026",
    seed: 3_802,
    persons: 20,
    stations: 2,
    from: "2026-11-01",
    to: "2026-11-30",
  },
  {
    id: "h60",
    description: "Testheim C: 60 Personen, 4 Stationen, Dezember 2026",
    seed: 3_803,
    persons: 60,
    stations: 4,
    from: "2026-12-01",
    to: "2026-12-31",
  },
];

export function generateBenchFixtures(): BenchFixture[] {
  return BENCH_SPECS.map(build);
}

/** The checked-in fixtures (what every benchmark and test reads; the generator is only for the drift guard). */
export function loadBenchFixtures(): BenchFixture[] {
  const dir = fileURLToPath(new URL("./fixtures/", import.meta.url));
  return BENCH_SPECS.map((s) => JSON.parse(readFileSync(`${dir}${s.id}.json`, "utf8")) as BenchFixture);
}
