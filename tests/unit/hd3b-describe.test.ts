// HD-3b (brief docs/agents/briefs/HD-3b.md scope (1), (2)): `describeDraft` reads gaps, predicted cells and wishes of
// given rows (a stored proposal, changed by hand). Parity: for the rows of `buildDraft` it returns exactly what
// `buildDraft` returns, on the synthetic homes and the 200 probe cases. Synthetic data only; fixed rules; no AI.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildDraft, describeDraft, type DraftInput } from "@/features/home-plan/draft";
import { proposeDraft } from "@/features/home-plan/propose";
import { missingGradeByShiftClass } from "@/features/home-plan/score";
import type { BenchHome } from "../bench/planner/generate";
import { PROBE_CASES, probeCase } from "../bench/planner/probe-cases";

const FIX = join(__dirname, "..", "bench", "planner", "fixtures");
const home = (key: string) => JSON.parse(readFileSync(join(FIX, `${key}.json`), "utf8")) as BenchHome;

const parity = (input: DraftInput) => {
  const b = buildDraft(input);
  const d = describeDraft(input, b.result === "ok" ? b.rows : []);
  expect(d).toEqual(b);
};

describe("describeDraft parity with buildDraft", () => {
  for (const key of ["home-08-dst", "home-20", "home-60"]) {
    it(key, { timeout: 60_000 }, () => parity(home(key).input));
  }
  it(`${PROBE_CASES} probe cases`, { timeout: 60_000 }, () => {
    for (let seed = 1; seed <= PROBE_CASES; seed++) parity(probeCase(seed));
  });
  it("no weekly target: the same fail-closed answer", () => {
    const i = home("home-08-dst").input;
    const j = { ...i, limits: { ...i.limits, fullTimeMinutesPerWeek: null } };
    expect(describeDraft(j, [])).toEqual({ result: "pensum_reference_missing" });
  });
});

describe("describeDraft of a proposal", () => {
  it("home-20: gaps of the stored proposal match its missing places", { timeout: 60_000 }, () => {
    const i = home("home-20").input;
    const g = buildDraft(i);
    if (g.result !== "ok") throw new Error(g.result);
    const p = proposeDraft(i, g.rows);
    const d = describeDraft(i, p.rows);
    if (d.result !== "ok") throw new Error(d.result);
    const unfilled = d.gaps.filter((x) => x.kind === "unfilled");
    const missingGrade = unfilled.reduce((s, x) => s + x.missing_grade, 0);
    const byClass = missingGradeByShiftClass(i, p.rows);
    const ext = d.gaps.filter((x) => x.kind === "external_order").reduce((s, x) => s + x.missing_grade, 0);
    expect(missingGrade + ext).toBe(Object.values(byClass).reduce((s, x) => s + x, 0));
    expect(d.rows).toEqual(p.rows);
  });
  it("removing a row by hand opens exactly that place", () => {
    const i = home("home-08-dst").input;
    const g = buildDraft(i);
    if (g.result !== "ok") throw new Error(g.result);
    const [first, ...rest] = g.rows;
    const before = describeDraft(i, g.rows);
    const after = describeDraft(i, rest);
    if (before.result !== "ok" || after.result !== "ok") throw new Error("no draft");
    const total = (r: typeof before) => (r.result === "ok" ? r.gaps.reduce((s, x) => s + x.missing_total, 0) : 0);
    expect(total(after)).toBe(total(before) + 1);
    expect(after.gaps.some((x) => x.date === first.date && x.station_id === first.station_id && x.shift_type_id === first.shift_type_id)).toBe(true);
  });
});
