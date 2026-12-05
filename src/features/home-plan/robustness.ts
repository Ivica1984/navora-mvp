// HD-3b-0-H scope (3) (brief docs/agents/briefs/HD-3b-0-H.md, FE-141 (3), PO amendment 21:49 AUT-262/AUT-263): absence
// robustness of a draft, a MEASURE for the synthetic solver benchmark, not an optimization goal (that is HD-3b-0-P).
// A seeded Monte-Carlo simulation: in each scenario every worked day of every person is lost with an EXAMPLE rate that
// depends only on the shift class of that day (AUT-262: never a value per person). Measured per draft:
//   * the expected number of places open after the absences (and how many of them the absences opened), and
//   * how many of the opened places a person not planned that day, with the fitting grade and free time (every hard rule
//     through `planState().blockFor`), could take.
// Team numbers only (AUT-255): no staff id, no name, no value of one person in the result.
// Deterministic (AUT-263): the generator lives in this repository and is seeded; no `Math.random`, no clock.
// The rates are «Beispielwert, keine Statistik» (a test substitute); they say nothing about any real person.
import { planState, type DraftInput, type DraftRow, type ShiftClass } from "./draft";
import type { PlanCell } from "./rules";

/** The seeded generator of the simulation (mulberry32). Same seed, same sequence, on every machine. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const EXAMPLE_LABEL = "Beispielwert, keine Statistik";

/** Example absence rates per worked day, by shift class only (AUT-262). `none`: a shift type without a class. */
export type AbsenceExample = {
  label: typeof EXAMPLE_LABEL;
  seed: number;
  scenarios: number;
  rate_by_shift_class: Record<ShiftClass | "none", number>;
};

export type Robustness = {
  scenarios: number;
  seed: number;
  /** Mean over the scenarios: places open after the absences (in the period, cells with a staffing rule). */
  expected_open_after: number;
  /** Mean over the scenarios: places the absences opened. */
  expected_opened: number;
  /**
   * Mean over the scenarios: opened places a person not planned that day could take (grade and every hard rule). A lower
   * bound («mindestens», AUT-267): persons are matched first-fit, not by an optimal assignment.
   */
  expected_refillable: number;
  /**
   * HD-3b-0-P (CGR-300): mean over the scenarios: places WITHOUT THE REQUIRED GRADE that the absences opened (cells with a
   * required grade; missing grade after minus before, as `missingGradeByShiftClass` reads a cell), also when the total of
   * the cell is still met. `expected_opened` counts totals only and misses these.
   */
  expected_grade_gaps_opened: number;
  /**
   * HD-3b-0-P (CGR-300): mean over the scenarios: of those grade gaps, how many a person with the required grade who is
   * not planned that day could close (every hard rule through `blockFor`). A lower bound («mindestens»): first-fit.
   */
  expected_grade_refillable: number;
};

const key = (date: string, station: string, type: string) => `${date}|${station}|${type}`;
const round3 = (x: number) => Math.round(x * 1000) / 1000;

type Place = { cell: PlanCell; staff_id: string; stored: boolean };

export function absenceRobustness(input: DraftInput, rows: ReadonlyArray<DraftRow>, example: AbsenceExample): Robustness {
  if (example.label !== EXAMPLE_LABEL) throw new Error("absence rates must be labelled as example values");
  const types = new Map(input.shiftTypes.map((t) => [t.id, t]));
  const inPeriod = (d: string) => d >= input.from && d <= input.to;
  const staff = new Map(input.staff.map((s) => [s.id, s]));

  // The cells that count: in the period, a staffing rule, one entry per cell (as `scoreDraft`).
  const cells: PlanCell[] = [];
  const seen = new Set<string>();
  for (const c of [...input.cells].sort((a, b) => (key(a.date, a.station_id, a.shift_type_id) < key(b.date, b.station_id, b.shift_type_id) ? -1 : 1))) {
    const k = key(c.date, c.station_id, c.shift_type_id);
    if (!inPeriod(c.date) || !types.has(c.shift_type_id) || c.required_total === null || seen.has(k)) continue;
    seen.add(k);
    cells.push(c);
  }
  const cellByKey = new Map(cells.map((c) => [key(c.date, c.station_id, c.shift_type_id), c]));

  // Every place worked in the period: stored assignments that count as present, and the draft rows.
  const places: Place[] = [];
  for (const c of cells) {
    for (const a of c.assigned) if (!a.absent && !a.inactive) places.push({ cell: c, staff_id: a.staff_id, stored: true });
  }
  for (const r of rows) {
    const c = cellByKey.get(key(r.date, r.station_id, r.shift_type_id));
    if (c) places.push({ cell: c, staff_id: r.staff_id, stored: false });
  }
  // Worked days in a fixed order (person id, date); the class of a day is the class of its earliest shift.
  const days = new Map<string, { staff_id: string; date: string; cls: ShiftClass | "none"; start: string }>();
  for (const p of places) {
    const t = types.get(p.cell.shift_type_id)!;
    const k = `${p.staff_id}|${p.cell.date}`;
    const d = days.get(k);
    if (!d || t.starts_at < d.start) days.set(k, { staff_id: p.staff_id, date: p.cell.date, cls: t.shift_class ?? "none", start: t.starts_at });
  }
  const dayList = [...days.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map((e) => e[1]);

  const openOf = (c: PlanCell, present: number) => {
    const ext = c.order?.cover_state === "covered" ? 1 : 0;
    return Math.max((c.required_total ?? 0) - present - ext, 0);
  };
  // Present before the absences: the stored present persons (`present`, read by the database) plus the draft rows.
  const draftIn = new Map<string, number>();
  for (const p of places) {
    if (p.stored) continue;
    const k = key(p.cell.date, p.cell.station_id, p.cell.shift_type_id);
    draftIn.set(k, (draftIn.get(k) ?? 0) + 1);
  }
  const presentBase = (c: PlanCell) => c.present + (draftIn.get(key(c.date, c.station_id, c.shift_type_id)) ?? 0);

  // CGR-300: persons with the cell's required grade present before the absences (stored + draft rows), and the graded
  // places the cell needs (a covered external order of that grade counts, as in `missingGradeByShiftClass`).
  const gradedBase = (c: PlanCell) => {
    const k = key(c.date, c.station_id, c.shift_type_id);
    return c.grade_present + places.filter((p) => !p.stored && key(p.cell.date, p.cell.station_id, p.cell.shift_type_id) === k
      && staff.get(p.staff_id)?.grade === c.required_grade).length;
  };
  const gradeNeed = (c: PlanCell) => {
    if (!c.required_grade) return 0;
    const ext = c.order?.cover_state === "covered" && c.order?.grade === c.required_grade ? 1 : 0;
    return Math.max(c.required_grade_count - ext, 0);
  };
  const gradedBefore = new Map(cells.map((c) => [key(c.date, c.station_id, c.shift_type_id), gradedBase(c)]));

  const rnd = seededRandom(example.seed);
  let sumOpen = 0;
  let sumOpened = 0;
  let sumRefill = 0;
  let sumGradeOpened = 0;
  let sumGradeRefill = 0;
  for (let s = 0; s < example.scenarios; s++) {
    const lost = new Set<string>();
    for (const d of dayList) if (rnd() < example.rate_by_shift_class[d.cls]) lost.add(`${d.staff_id}|${d.date}`);
    // Places lost per cell.
    const lostByCell = new Map<string, Place[]>();
    for (const p of places) {
      if (!lost.has(`${p.staff_id}|${p.cell.date}`)) continue;
      const k = key(p.cell.date, p.cell.station_id, p.cell.shift_type_id);
      lostByCell.set(k, [...(lostByCell.get(k) ?? []), p]);
    }
    let open = 0;
    const opened: Array<{ cell: PlanCell; n: number; needGrade: boolean }> = [];
    const gradeOpened: Array<{ cell: PlanCell; n: number }> = [];
    for (const c of cells) {
      const k = key(c.date, c.station_id, c.shift_type_id);
      const gone = lostByCell.get(k) ?? [];
      if (c.required_grade) {
        const before = gradedBefore.get(k) ?? 0;
        const after = before - gone.filter((p) => staff.get(p.staff_id)?.grade === c.required_grade).length;
        const g = Math.max(gradeNeed(c) - after, 0) - Math.max(gradeNeed(c) - before, 0);
        if (g > 0) gradeOpened.push({ cell: c, n: g });
      }
      const before = openOf(c, presentBase(c));
      const after = openOf(c, presentBase(c) - gone.length);
      open += after;
      if (after > before) {
        // The fitting grade: when a lost person had the cell's required grade, the replacement needs it as well.
        const needGrade = c.required_grade !== null && gone.some((p) => staff.get(p.staff_id)?.grade === c.required_grade);
        opened.push({ cell: c, n: after - before, needGrade });
      }
    }
    sumOpen += open;
    const nOpened = opened.reduce((a, o) => a + o.n, 0);
    sumOpened += nOpened;
    const nGradeOpened = gradeOpened.reduce((a, o) => a + o.n, 0);
    sumGradeOpened += nGradeOpened;
    if (nOpened === 0 && nGradeOpened === 0) continue;

    // The plan state after the absences: lost places removed, lost days blocked as one-day absences.
    const lostDays = [...lost].sort();
    const scenarioInput: DraftInput = {
      ...input,
      absences: [
        ...input.absences,
        ...lostDays.map((k, n) => {
          const [staff_id, date] = k.split("|");
          return { id: `scenario-${n}`, staff_id, starts_on: date, ends_on: date };
        }),
      ],
      cells: input.cells.map((c) => ({ ...c, assigned: c.assigned.filter((a) => !lost.has(`${a.staff_id}|${c.date}`)) })),
    };
    const st = planState(scenarioInput, rows.filter((r) => !lost.has(`${r.staff_id}|${r.date}`)));
    const ordered = [...st.persons.values()].filter((p) => p.active);
    let refill = 0;
    const gradedRefill = new Map<string, number>();
    for (const o of opened) {
      const t = types.get(o.cell.shift_type_id)!;
      for (let n = 0; n < o.n; n++) {
        const q = ordered.find(
          (p) => !p.dates.has(o.cell.date) && (!o.needGrade || p.grade === o.cell.required_grade) && st.blockFor(p, o.cell.date, t) === null,
        );
        if (!q) break;
        st.addShift(q, o.cell.date, t, true);
        refill++;
        if (o.cell.required_grade && q.grade === o.cell.required_grade) {
          const k = key(o.cell.date, o.cell.station_id, o.cell.shift_type_id);
          gradedRefill.set(k, (gradedRefill.get(k) ?? 0) + 1);
        }
      }
    }
    sumRefill += refill;
    // CGR-300: a grade gap is closed by a refill above with the grade, else by one more person with the grade who is free
    // (the database accepts a graded person in a cell whose total is met while the grade is missing).
    for (const o of gradeOpened) {
      const k = key(o.cell.date, o.cell.station_id, o.cell.shift_type_id);
      const t = types.get(o.cell.shift_type_id)!;
      let closed = Math.min(gradedRefill.get(k) ?? 0, o.n);
      while (closed < o.n) {
        const q = ordered.find((p) => !p.dates.has(o.cell.date) && p.grade === o.cell.required_grade && st.blockFor(p, o.cell.date, t) === null);
        if (!q) break;
        st.addShift(q, o.cell.date, t, true);
        closed++;
      }
      sumGradeRefill += closed;
    }
  }
  const n = Math.max(example.scenarios, 1);
  return {
    scenarios: example.scenarios,
    seed: example.seed,
    expected_open_after: round3(sumOpen / n),
    expected_opened: round3(sumOpened / n),
    expected_refillable: round3(sumRefill / n),
    expected_grade_gaps_opened: round3(sumGradeOpened / n),
    expected_grade_refillable: round3(sumGradeRefill / n),
  };
}
