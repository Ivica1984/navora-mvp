// HD-3b-0 (brief scope 1 and 2): the shared plan state and the measured ranking. Synthetic data only.
import { describe, expect, it } from "vitest";
import { buildDraft, planState, verifyDraft, wishSummary, type DraftInput, type DraftRow, type DraftShiftType } from "@/features/home-plan/draft";
import { compareScore, scoreDraft, type DraftScore } from "@/features/home-plan/score";
import { addDays, type PlanCell } from "@/features/home-plan/rules";
import { loadBenchFixtures } from "../bench/home-plan/generate";

const fixtures = loadBenchFixtures();
const ok = (i: DraftInput) => {
  const r = buildDraft(i);
  if (r.result !== "ok") throw new Error(r.result);
  return r;
};

describe("HD-3b-0 planState: one rule source for the greedy and the candidate", () => {
  it("every greedy row is permitted again when it alone is taken out (the state reads the same rules)", () => {
    for (const f of fixtures) {
      const r = ok(f.input);
      const st = planState(f.input, r.rows);
      for (const row of r.rows) {
        const p = st.persons.get(row.staff_id)!;
        const t = st.types.get(row.shift_type_id)!;
        expect(st.blockFor(p, row.date, t)).not.toBeNull(); // she holds it now: busy
        expect(st.remove(p, row.date, t.id)).toBe(true);
        expect({ id: f.id, row, block: st.blockFor(p, row.date, t) }).toEqual({ id: f.id, row, block: null });
        st.add(p, row.date, t, true);
      }
    }
  });

  it("remove undoes add exactly (shifts, days, minutes in the period, monthly target)", () => {
    const f = fixtures[1];
    const r = ok(f.input);
    const st = planState(f.input, r.rows);
    const snap = () =>
      JSON.stringify(
        [...st.persons.values()].map((p) => [p.id, p.shifts.length, [...p.dates].sort(), p.minutesInPeriod, [...p.targets].sort()]),
      );
    const before = snap();
    const p = [...st.persons.values()].find((x) => x.targets.size > 0 && x.active)!;
    const t = st.types.get("t1-early")!;
    st.add(p, f.input.from, t, true);
    expect(snap()).not.toBe(before);
    expect(st.remove(p, f.input.from, t.id)).toBe(true);
    expect(snap()).toBe(before);
    // A stored (not proposed) shift is never removed.
    const stored = f.input.cells.find((c) => c.assigned.length > 0)!;
    const sp = st.persons.get(stored.assigned[0].staff_id)!;
    expect(st.remove(sp, stored.date, stored.shift_type_id)).toBe(false);
  });

  it("wishSummary(st) equals the greedy's own wish summary, and the per-person counts add up to it", () => {
    for (const f of fixtures) {
      const r = ok(f.input);
      const st = planState(f.input, r.rows);
      expect(wishSummary(st)).toEqual(r.wishes);
      let met = 0;
      for (const p of st.persons.values()) met += wishSummary(st, p.id).met;
      expect(met).toBe(r.wishes.met);
    }
  });
});

describe("HD-3b-0 scoreDraft: the PO's measures, team numbers only", () => {
  it("rank (1) and rank (2) equal the greedy's own gaps on every fixture (parity)", () => {
    for (const f of fixtures) {
      const r = ok(f.input);
      const s = scoreDraft(f.input, r.rows);
      expect(s.rank1GradeGapPlaces).toBe(r.gaps.reduce((a, g) => a + g.missing_grade, 0));
      expect(s.rank2OpenPlaces).toBe(r.gaps.reduce((a, g) => a + g.missing_total, 0));
      expect(s.rank7WishesMet).toBe(r.wishes.met);
      expect(s.rank5ExternalOrderCells).toBe(f.input.cells.filter((c) => c.order && c.date >= f.input.from && c.date <= f.input.to).length);
      expect(s.rank6ChangedRows).toBeNull();
    }
  });

  it("privacy (AUT-255): the score holds no staff id and no value of one person, only these team numbers", () => {
    for (const f of fixtures) {
      const s = scoreDraft(f.input, ok(f.input).rows);
      const text = JSON.stringify(s);
      for (const p of f.input.staff) {
        expect(text).not.toContain(p.id);
        expect(text).not.toContain(p.display_name);
      }
      expect(Object.keys(s).sort()).toEqual(
        [
          "rank1GradeGapPlaces",
          "rank2OpenPlaces",
          "rank3NotMeasurable",
          "rank3TargetDeviationMinutes",
          "rank4NotMeasurable",
          "rank4UnpopularSpread",
          "rank5ExternalOrderCells",
          "rank6ChangedRows",
          "rank7WishesMet",
        ].sort(),
      );
      for (const v of Object.values(s)) expect(v === null || typeof v === "number").toBe(true);
    }
  });

  // A tiny hand-made home for the definitions of ranks (3) and (4): one station, Fri 4.12. to Sun 6.12.2026.
  const T: DraftShiftType[] = [
    { id: "e", code: "F", label: "Früh", starts_at: "07:00", ends_at: "15:00", shift_class: "early" },
    { id: "n", code: "N", label: "Nacht", starts_at: "22:00", ends_at: "06:00", shift_class: "night" },
  ];
  function tiny(): DraftInput {
    const cells: PlanCell[] = [];
    for (let d = "2026-12-04"; d <= "2026-12-06"; d = addDays(d, 1)) {
      for (const t of T) {
        cells.push({
          date: d,
          station_id: "s",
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
    return {
      from: "2026-12-04",
      to: "2026-12-06",
      shiftTypes: T,
      staff: [
        { id: "a", display_name: "A", grade: "g", home_station_id: null, active: true, pensum_pct: 100, shift_model: "any" },
        { id: "b", display_name: "B", grade: "g", home_station_id: null, active: true, pensum_pct: 50, shift_model: "any" },
        { id: "c", display_name: "C", grade: "g", home_station_id: null, active: true, pensum_pct: null, shift_model: "any" },
        { id: "d", display_name: "D", grade: "g", home_station_id: null, active: false, pensum_pct: 100, shift_model: "any" },
      ],
      absences: [],
      cells,
      limits: { minRestHours: 11, maxConsecutiveDays: 5, fullTimeMinutesPerWeek: 42 * 60 },
      monthTargets: [{ staff_id: "c", month: "2026-12-01", target_minutes: 600, planned_minutes: 120 }],
    };
  }
  const row = (date: string, type: string, id: string): DraftRow => ({ date, station_id: "s", shift_type_id: type, staff_id: id });

  it("rank (3): |stored + proposed − target| for persons with a target; the others are «nicht messbar» (counted)", () => {
    const i = tiny();
    // c: 120 stored + 480 proposed = 600 = target → 0. a and b have no target → 2 not measurable; d inactive is left out.
    expect(scoreDraft(i, [row("2026-12-04", "e", "c")])).toMatchObject({ rank3TargetDeviationMinutes: 0, rank3NotMeasurable: 2 });
    expect(scoreDraft(i, [])).toMatchObject({ rank3TargetDeviationMinutes: 480, rank3NotMeasurable: 2 });
  });

  it("rank (4): night, Saturday/Sunday or split count once, per 100 % Pensum; persons without Pensum are «nicht messbar»", () => {
    const i = tiny();
    // a (100 %): Sat night = 1 (night AND weekend counts once) → 1 per 100 %. b (50 %): Fri early = 0. Spread 1 − 0 = 1.
    expect(scoreDraft(i, [row("2026-12-05", "n", "a"), row("2026-12-04", "e", "b")])).toMatchObject({
      rank4UnpopularSpread: 1,
      rank4NotMeasurable: 1, // c has a target but no Pensum (PO amendment 17:39 (2))
    });
    // b (50 %): Sun early = 1 → 2 per 100 %; a: 0 → spread 2.
    expect(scoreDraft(i, [row("2026-12-06", "e", "b")])).toMatchObject({ rank4UnpopularSpread: 2 });
    // Fri night counts as night (Zurich work date Friday).
    expect(scoreDraft(i, [row("2026-12-04", "n", "a")])).toMatchObject({ rank4UnpopularSpread: 1 });
  });

  it("ranks (1) and (2) count places per cell, the grade only for the exact grade (no hierarchy)", () => {
    const base = tiny();
    const i: DraftInput = {
      ...base,
      cells: base.cells.map((c, k) => (k === 0 ? { ...c, required_total: 2, required_grade: "hf", required_grade_count: 1, missing: 2 } : c)),
    };
    expect(scoreDraft(i, [])).toMatchObject({ rank1GradeGapPlaces: 1, rank2OpenPlaces: 7 });
    // A person of another grade fills a place but not the grade.
    expect(scoreDraft(i, [row("2026-12-04", "e", "a")])).toMatchObject({ rank1GradeGapPlaces: 1, rank2OpenPlaces: 6 });
  });

  it("compareScore is lexicographic (1) → (2) → (3) → (4) → (5) → (7, more is better); (6) decides nothing", () => {
    const base: DraftScore = {
      rank1GradeGapPlaces: 1,
      rank2OpenPlaces: 5,
      rank3TargetDeviationMinutes: 100,
      rank3NotMeasurable: 0,
      rank4UnpopularSpread: 2,
      rank4NotMeasurable: 0,
      rank5ExternalOrderCells: 1,
      rank6ChangedRows: null,
      rank7WishesMet: 3,
    };
    const better = (o: Partial<DraftScore>) => compareScore({ ...base, ...o }, base) < 0;
    expect(better({ rank1GradeGapPlaces: 0, rank2OpenPlaces: 99, rank7WishesMet: 0 })).toBe(true);
    expect(better({ rank2OpenPlaces: 4, rank3TargetDeviationMinutes: 9999 })).toBe(true);
    expect(better({ rank3TargetDeviationMinutes: 99, rank4UnpopularSpread: 99 })).toBe(true);
    expect(better({ rank4UnpopularSpread: 1.5, rank7WishesMet: 0 })).toBe(true);
    expect(better({ rank7WishesMet: 4 })).toBe(true);
    expect(better({ rank7WishesMet: 2 })).toBe(false);
    expect(compareScore(base, { ...base, rank3NotMeasurable: 7, rank4NotMeasurable: 7 })).toBe(0);
  });

  it("the greedy rows of every fixture break no hard rule (verifyDraft = 0)", () => {
    for (const f of fixtures) expect(verifyDraft(f.input, ok(f.input).rows)).toEqual([]);
  });
});
