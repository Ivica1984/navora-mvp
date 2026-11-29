// HD-3b-0 scope (5): the three database parity cases of the brief: the 7-place plan of probe #1922, a 20-person month
// and a month with the DST change (the 8-person home, March 2027), each with the rows the candidate proposes (for the
// probe: the 7-place plan of the oracle, which the candidate does not reach; the database must accept it as well).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildDraft } from "@/features/home-plan/draft";
import { repairDraft } from "@/features/home-plan/repair";
import type { BenchHome } from "./generate";
import type { ParityCase } from "./pgtap";
import { PROBE_FIXTURE, PROBE_SEVEN_PLACE_PLAN, PROBE_STATION } from "./probe-cases";

function home(key: string): BenchHome {
  return JSON.parse(readFileSync(join(__dirname, "fixtures", `${key}.json`), "utf8")) as BenchHome;
}

function candidateCase(key: string, title: string): ParityCase {
  const h = home(key);
  const g = buildDraft(h.input);
  if (g.result !== "ok") throw new Error(g.result);
  const c = repairDraft(h.input, g.rows);
  return { key, title, input: h.input, stations: h.stations, rules: h.rules, existing: h.existing, rows: c.rows };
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
  ];
}
