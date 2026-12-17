// PROBE (unmerged, red by design) for HD-3b: CGR-299 (2) safe default. Today `optimizeDraft` may move a missing
// required-grade place from one shift class to another while the total stays equal or improves. The HD-3b contract
// is to make this green (class guard) or to replace it by a class notice (po/cra decision on ADR-237). Synthetic data.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildDraft, type DraftInput, type DraftRow } from "@/features/home-plan/draft";
import { optimizeDraft } from "@/features/home-plan/optimize";
import { repairDraft } from "@/features/home-plan/repair";
import { missingGradeByShiftClass } from "@/features/home-plan/score";
import type { BenchHome } from "../bench/planner/generate";

const FIX = join(__dirname, "..", "bench", "planner", "fixtures");
const home = (key: string) => JSON.parse(readFileSync(join(FIX, `${key}.json`), "utf8")) as BenchHome;
const greedy = (input: DraftInput): DraftRow[] => {
  const r = buildDraft(input);
  if (r.result !== "ok") throw new Error(r.result);
  return r.rows;
};

describe("CGR-299 (2) probe: no shift class gets more missing grade places than in the repair draft", () => {
  for (const key of ["home-08-dst", "home-20", "home-60"]) {
    it(key, { timeout: 60_000 }, () => {
      const h = home(key);
      const g = greedy(h.input);
      const r = missingGradeByShiftClass(h.input, repairDraft(h.input, g).rows);
      const o = missingGradeByShiftClass(h.input, optimizeDraft(h.input, g).rows);
      console.log(key, JSON.stringify({ repair: r, optimizer: o }));
      for (const c of Object.keys(r)) expect(o[c], `${key} class ${c}`).toBeLessThanOrEqual(r[c]);
    });
  }
});
