// HD-3b-0 (brief scope 1 and 4): the checked-in synthetic benchmark homes and the golden output of the greedy draft.
// (a) Drift guard: the generator output equals the checked-in JSON (fixtures are generated once, with a seed).
// (b) Behaviour guard for the `planState` refactor: `buildDraft` gives byte-identical output on every fixture to the
//     golden hash taken with the greedy BEFORE the refactor (recovery/main 2d6ac9db).
// Regenerate both only on purpose: HD3B0_WRITE=1 npx vitest run tests/unit/hd3b0-fixtures.test.ts
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { buildDraft, verifyDraft } from "@/features/home-plan/draft";
import { FIXTURE_MARK, generateBenchFixtures, type BenchFixture } from "../bench/home-plan/generate";

const dir = fileURLToPath(new URL("../bench/home-plan/fixtures/", import.meta.url));
const WRITE = process.env.HD3B0_WRITE === "1";
const sha = (v: unknown) => createHash("sha256").update(JSON.stringify(v)).digest("hex");

type Golden = Record<string, { rows: number; sha256: string }>;

export function loadBenchFixtures(): BenchFixture[] {
  return generateBenchFixtures().map((f) => JSON.parse(readFileSync(`${dir}${f.id}.json`, "utf8")) as BenchFixture);
}

describe("HD-3b-0 fixtures", () => {
  const generated = generateBenchFixtures();
  if (WRITE) {
    const golden: Golden = {};
    for (const f of generated) {
      writeFileSync(`${dir}${f.id}.json`, `${JSON.stringify(f, null, 1)}\n`);
      const r = buildDraft(f.input);
      golden[f.id] = { rows: r.result === "ok" ? r.rows.length : -1, sha256: sha(r) };
    }
    writeFileSync(`${dir}golden-greedy.json`, `${JSON.stringify(golden, null, 2)}\n`);
  }

  it("the checked-in JSON equals the generator output (drift guard)", () => {
    for (const f of generated) {
      const stored = JSON.parse(readFileSync(`${dir}${f.id}.json`, "utf8"));
      expect(stored).toEqual(JSON.parse(JSON.stringify(f)));
    }
  });

  it("every fixture is marked synthetic and has the agreed size (8, 20, 60 persons; one month; DST month)", () => {
    expect(generated.map((f) => [f.id, f.mark, f.input.staff.length])).toEqual([
      ["h08", FIXTURE_MARK, 8],
      ["h20", FIXTURE_MARK, 20],
      ["h60", FIXTURE_MARK, 60],
    ]);
    // Testheim A spans the clock change of 25.10.2026 (last Sunday of October).
    expect(generated[0].input.from <= "2026-10-25" && generated[0].input.to >= "2026-10-25").toBe(true);
    for (const f of generated) {
      const t = f.input;
      expect(new Set(t.shiftTypes.map((x) => x.shift_class))).toEqual(new Set(["early", "late", "night", "split"]));
      expect(t.absences.length).toBeGreaterThan(0);
      expect((t.wishes ?? []).length).toBeGreaterThan(0);
      expect(t.cells.some((c) => c.assigned.length > 0 && c.date >= t.from && c.date <= t.to)).toBe(true);
      expect(t.staff.some((s) => s.pensum_pct !== null)).toBe(true);
    }
    // At least one home has a person with a monthly target and one an external order.
    expect(generated.some((f) => (f.input.monthTargets ?? []).length > 0)).toBe(true);
    expect(generated.some((f) => f.input.cells.some((c) => c.order))).toBe(true);
  });

  it("buildDraft output is byte-identical to the golden greedy output (planState refactor changes no behaviour)", () => {
    const golden = JSON.parse(readFileSync(`${dir}golden-greedy.json`, "utf8")) as Golden;
    for (const f of loadBenchFixtures()) {
      const r = buildDraft(f.input);
      expect(r.result).toBe("ok");
      if (r.result !== "ok") continue;
      expect(verifyDraft(f.input, r.rows)).toEqual([]);
      expect({ id: f.id, rows: r.rows.length, sha256: sha(r) }).toEqual({ id: f.id, ...golden[f.id] });
    }
  });
});
