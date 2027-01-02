// HD-3b-0 scope (4) and the behaviour check of scope (1): the checked-in synthetic homes equal the generator, and the
// greedy draft (`buildDraft`) gives exactly the rows, gaps and wishes recorded before the `planState` refactor.
// Fixed, checkable rules; no AI. Synthetic data only (every value a «Beispielwert»).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildDraft } from "@/features/home-plan/draft";
import { HOME_SPECS, generateHome, type BenchHome } from "../bench/planner/generate";

const DIR = join(__dirname, "..", "bench", "planner", "fixtures");
const WRITE = process.env.BENCH_WRITE_FIXTURES === "1";

function readJson<T>(name: string): T {
  return JSON.parse(readFileSync(join(DIR, name), "utf8")) as T;
}

describe("HD-3b-0 fixtures: three synthetic homes, generated once from a seed", () => {
  if (WRITE) {
    it("writes the fixtures and the greedy golden files (BENCH_WRITE_FIXTURES=1)", () => {
      if (!existsSync(DIR)) mkdirSync(DIR, { recursive: true });
      for (const spec of HOME_SPECS) {
        const home = generateHome(spec);
        writeFileSync(join(DIR, `${spec.key}.json`), `${JSON.stringify(home, null, 1)}\n`);
        writeFileSync(join(DIR, `${spec.key}.greedy.json`), `${JSON.stringify(buildDraft(home.input), null, 1)}\n`);
      }
    });
    return;
  }

  for (const spec of HOME_SPECS) {
    it(`${spec.key}: the checked-in file equals the generator (drift guard)`, () => {
      expect(readJson<BenchHome>(`${spec.key}.json`)).toEqual(generateHome(spec));
    });

    it(`${spec.key}: ${spec.persons} persons, one month, every value marked as example, the DST month where named`, () => {
      const home = readJson<BenchHome>(`${spec.key}.json`);
      expect(home.input.staff).toHaveLength(spec.persons);
      expect(home.note).toContain("Beispielwert");
      expect(home.input.cells.every((c) => c.example)).toBe(true);
      expect(home.input.from.slice(0, 7)).toBe(home.input.to.slice(0, 7));
      expect(new Set(home.input.shiftTypes.map((t) => t.shift_class))).toEqual(new Set(["early", "late", "night", "split"]));
      expect(home.input.absences.length).toBeGreaterThan(0);
      expect(home.existing.length).toBeGreaterThan(0);
      expect((home.input.wishes ?? []).length).toBeGreaterThan(0);
      expect(home.input.staff.some((p) => p.pensum_pct === null)).toBe(true);
      if (spec.key.includes("dst")) expect(home.input.from <= "2027-03-28" && home.input.to >= "2027-03-28").toBe(true);
    });

    it(`${spec.key}: buildDraft gives exactly the recorded greedy result (behaviour unchanged by planState)`, () => {
      const home = readJson<BenchHome>(`${spec.key}.json`);
      expect(buildDraft(home.input)).toEqual(readJson(`${spec.key}.greedy.json`));
    });
  }
});
