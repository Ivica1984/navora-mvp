// HD-3b-0 scope (5) and HD-3b-0-H scope (5): the database parity cases of the brief: the 7-place plan of probe #1922, a 20-person month
// and a month with the DST change (the 8-person home, March 2027), each with the rows the candidate proposes (for the
// probe: the 7-place plan of the oracle, which the candidate does not reach; the database must accept it as well).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildDraft } from "@/features/home-plan/draft";
import { optimizeDraft } from "@/features/home-plan/optimize";
import { repairDraft } from "@/features/home-plan/repair";
import type { BenchHome } from "./generate";
import type { ParityCase } from "./pgtap";
import { PROBE_FIXTURE, PROBE_SEVEN_PLACE_PLAN, PROBE_STATION } from "./probe-cases";

function home(key: string): BenchHome {
  return JSON.parse(readFileSync(join(__dirname, "fixtures", `${key}.json`), "utf8")) as BenchHome;
}

function candidateCase(key: string, title: string, solver: "repair" | "optimizer" = "repair"): ParityCase {
  const h = home(key);
  const g = buildDraft(h.input);
  if (g.result !== "ok") throw new Error(g.result);
  const rows = solver === "repair" ? repairDraft(h.input, g.rows).rows : optimizeDraft(h.input, g.rows).rows;
  return { key: solver === "repair" ? key : `${key}-opt`, title, input: h.input, stations: h.stations, rules: h.rules, existing: h.existing, rows };
}

/** HD-3b-0-H: the optimizer rows of probe §1 (its 7-place plan, found by the whole-period window). */
function probeOptimizerRows() {
  const g = buildDraft(PROBE_FIXTURE);
  if (g.result !== "ok") throw new Error(g.result);
  return optimizeDraft(PROBE_FIXTURE, g.rows).rows;
}

export function parityCases(): ParityCase[] {
  return [
    {
      key: "probe-7",
      title: "Probe #1922 §1: the 7-place plan (4 persons, one week, early and late, one place each).",
      input: PROBE_FIXTURE,
      stations: [{ id: PROBE_STATION, name: "Station Probe (Beispiel)" }],
      rules: PROBE_FIXTURE.shiftTypes.map((t) => ({
        station_id: PROBE_STATION,
        shift_type_id: t.id,
        required_total: 1,
        required_grade: null,
        required_grade_count: 0,
      })),
      existing: [],
      rows: PROBE_SEVEN_PLACE_PLAN,
    },
    candidateCase("home-20", "A 20-person month (December 2026): the candidate rows."),
    candidateCase("home-08-dst", "A month with the DST change (8 persons, March 2027, change on 28.3.): the candidate rows."),
    // HD-3b-0-H scope (5): the same three cases with the optimizer rows.
    {
      key: "probe-7-opt",
      title: "HD-3b-0-H: probe #1922 §1, the optimizer rows (7 of 7 places).",
      input: PROBE_FIXTURE,
      stations: [{ id: PROBE_STATION, name: "Station Probe (Beispiel)" }],
      rules: PROBE_FIXTURE.shiftTypes.map((t) => ({
        station_id: PROBE_STATION,
        shift_type_id: t.id,
        required_total: 1,
        required_grade: null,
        required_grade_count: 0,
      })),
      existing: [],
      rows: probeOptimizerRows(),
    },
    candidateCase("home-20", "HD-3b-0-H: the 20-person month (December 2026), the optimizer rows.", "optimizer"),
    candidateCase("home-08-dst", "HD-3b-0-H: the DST month (8 persons, March 2027), the optimizer rows.", "optimizer"),
  ];
}
