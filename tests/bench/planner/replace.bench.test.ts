// HD-3d-0 (PO brief docs/agents/briefs/HD-3d-0.md, open question 2): runtime of the replacement options on the largest
// synthetic home (home-60, 60 persons), planned with its greedy draft as if stored (a full month of shifts). Every stored
// shift of the busiest day is made the shift of an absent person in turn, and
// the options are computed for it. Reports p50/p95/max in the log («HD-3d-0 options …»); the bound is a safety net only
// (the measured values are the figure for the ready report). Synthetic data only; no AI.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildDraft, type DraftInput } from "@/features/home-plan/draft";
import { replacementOptions } from "@/features/home-plan/replace";
import type { BenchHome } from "./generate";

const home = JSON.parse(readFileSync(join(__dirname, "fixtures", "home-60.json"), "utf8")) as BenchHome;

describe("HD-3d-0 options runtime (home-60)", () => {
  it("computes the options for every stored shift of the busiest day", { timeout: 120_000 }, () => {
    // The greedy draft as stored shifts (so every person carries a realistic month of shifts for the rules).
    const draft = buildDraft(home.input);
    if (draft.result !== "ok") throw new Error(draft.result);
    const staff = new Map(home.input.staff.map((p) => [p.id, p]));
    let n = 0;
    const input: DraftInput = {
      ...home.input,
      cells: home.input.cells.map((c) => {
        const add = draft.rows.filter((r) => r.date === c.date && r.station_id === c.station_id && r.shift_type_id === c.shift_type_id);
        const assigned = [...c.assigned, ...add.map((r) => {
          const p = staff.get(r.staff_id)!;
          return { assignment_id: `bench-a${n++}`, staff_id: p.id, display_name: p.display_name, grade: p.grade, absent: false, inactive: !p.active };
        })];
        const present = assigned.filter((a) => !a.absent && !a.inactive).length;
        const gp = assigned.filter((a) => !a.absent && !a.inactive && a.grade === c.required_grade).length;
        return { ...c, assigned, present, grade_present: gp };
      }),
    };
    const byDay = new Map<string, number>();
    for (const c of input.cells) byDay.set(c.date, (byDay.get(c.date) ?? 0) + c.assigned.length);
    const day = [...byDay.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0];
    const times: number[] = [];
    let offered = 0;
    for (const c of input.cells.filter((x) => x.date === day)) {
      for (const a of c.assigned) {
        if (a.absent) continue;
        const absence = { id: `bench-${a.assignment_id}`, staff_id: a.staff_id, starts_on: day, ends_on: day };
        const cell = { ...c, assigned: c.assigned.map((x) => (x.assignment_id === a.assignment_id ? { ...x, absent: true } : x)),
                       present: c.present - 1, grade_present: c.grade_present - (a.grade === c.required_grade ? 1 : 0) };
        const withAbsence = { ...input, absences: [...input.absences, absence], cells: input.cells.map((x) => (x === c ? cell : x)) };
        const t0 = performance.now();
        const r = replacementOptions(withAbsence, cell, a.assignment_id, true);
        times.push(performance.now() - t0);
        expect(r.result).toBe("ok");
        if (r.result === "ok") offered += r.options.length;
      }
    }
    times.sort((x, y) => x - y);
    const q = (p: number) => times[Math.min(times.length - 1, Math.floor(p * times.length))];
    console.log(`HD-3d-0 options home-60 ${day}: ${times.length} shifts, p50 ${q(0.5).toFixed(1)} ms, p95 ${q(0.95).toFixed(1)} ms, max ${times[times.length - 1].toFixed(1)} ms, ${offered} options shown`);
    expect(times.length).toBeGreaterThan(0);
    expect(q(0.95)).toBeLessThan(5_000);
  });
});
