// HD-3b-0 scope (5) (AUT-254): drift guard of the generated pgTAP parity file. Red when the checked-in SQL and the
// generator (fixtures, candidate rows, setup commands) differ. Regenerate on purpose only:
//   BENCH_WRITE_FIXTURES=1 npx vitest run tests/unit/hd3b0-pgtap-drift.test.ts
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { verifyDraft } from "@/features/home-plan/draft";
import { parityCases } from "../bench/planner/parity-cases";
import { PGTAP_FILE, parityPgtap } from "../bench/planner/pgtap";

const FILE = join(__dirname, "..", "..", PGTAP_FILE);

describe("HD-3b-0 database parity: generated pgTAP file", () => {
  const cases = parityCases();
  const sql = parityPgtap(cases);
  if (process.env.BENCH_WRITE_FIXTURES === "1") {
    it("writes the pgTAP file (BENCH_WRITE_FIXTURES=1)", () => {
      writeFileSync(FILE, sql);
    });
    return;
  }
  it("the checked-in SQL equals the generator output (drift guard)", () => {
    expect(readFileSync(FILE, "utf8")).toBe(sql);
  });
  it("each parity case sends rows that break no hard rule (verifyDraft = 0), and at least one row", () => {
    for (const c of cases) {
      expect(c.rows.length).toBeGreaterThan(0);
      expect(verifyDraft(c.input, c.rows)).toEqual([]);
    }
  });
  it("the rows span at most 31 days and at most 2000 rows (the input checks of institution_apply_draft)", () => {
    for (const c of cases) {
      const dates = c.rows.map((r) => r.date).sort();
      const span = (Date.parse(dates[dates.length - 1]) - Date.parse(dates[0])) / 86_400_000;
      expect(span).toBeLessThanOrEqual(30);
      expect(c.rows.length).toBeLessThanOrEqual(2000);
    }
  });
});
