// HD-3b-0 scope (6): the solver benchmark report. `npm run bench:planner` writes bench-results/planner.json (a CI
// artifact): per synthetic home both score tuples, the runtime and whether the safety net decided; on the 200 probe cases
// how often greedy and candidate reach the exhaustive oracle. Runtime is measured on the machine that runs it: in CI a
// GitHub runner, NOT Render (an estimate frame only). Fixed, checkable rules plus a deterministic search; no AI model.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildDraft, verifyDraft, type DraftInput } from "@/features/home-plan/draft";
import { repairDraft, type RepairOutcome } from "@/features/home-plan/repair";
import { compareScores } from "@/features/home-plan/score";
import { HOME_SPECS, type BenchHome } from "./generate";
import { PROBE_CASES, bestFill, probeCase } from "./probe-cases";

const RUNS = 20;
const OUT = join(process.cwd(), "bench-results");

const percentile = (xs: number[], q: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil(q * s.length) - 1)];
};
const round = (x: number) => Math.round(x * 10) / 10;

function greedyRows(input: DraftInput) {
  const r = buildDraft(input);
  if (r.result !== "ok") throw new Error(r.result);
  return r.rows;
}

describe("bench:planner (HD-3b-0)", () => {
  it("measures the three homes and the 200 probe cases and writes the report", () => {
    const homes = HOME_SPECS.map((s) => JSON.parse(readFileSync(join(__dirname, "fixtures", `${s.key}.json`), "utf8")) as BenchHome);
    const perHome = homes.map((home) => {
      const greedyMs: number[] = [];
      const candidateMs: number[] = [];
      let first: RepairOutcome | null = null;
      let firstGreedy: string | null = null;
      for (let k = 0; k < RUNS; k++) {
        const t0 = performance.now();
        const g = greedyRows(home.input);
        const t1 = performance.now();
        const c = repairDraft(home.input, g);
        const t2 = performance.now();
        greedyMs.push(t1 - t0);
        candidateMs.push(t2 - t1);
        // Determinism: identical rows over every run.
        if (first === null) {
          first = c;
          firstGreedy = JSON.stringify(g);
        } else {
          expect(JSON.stringify(g)).toBe(firstGreedy);
          expect(c.rows).toEqual(first.rows);
        }
      }
      const c = first!;
      expect(verifyDraft(home.input, c.rows)).toEqual([]);
      return {
        home: home.key,
        persons: home.input.staff.length,
        period: `${home.input.from}..${home.input.to}`,
        greedy: c.greedy_score,
        candidate: c.score,
        candidate_source: c.source,
        candidate_reason: c.reason,
        candidate_steps: c.steps,
        candidate_iterations: c.iterations,
        safety_net: c.safety_net,
        verify_violations: { greedy: 0, candidate: verifyDraft(home.input, c.rows).length },
        runs: RUNS,
        runtime_ms: {
          label: process.env.GITHUB_ACTIONS ? "GitHub-Runner, nicht Render (Schätzrahmen)" : "lokale Maschine, nicht Render (Schätzrahmen)",
          greedy_median: round(percentile(greedyMs, 0.5)),
          greedy_p95: round(percentile(greedyMs, 0.95)),
          candidate_median: round(percentile(candidateMs, 0.5)),
          candidate_p95: round(percentile(candidateMs, 0.95)),
        },
        compare: compareScores(c.score, c.greedy_score) < 0 ? "candidate_better" : "equal",
      };
    });

    let greedyAtOracle = 0;
    let candidateAtOracle = 0;
    let candidateAboveGreedy = 0;
    for (let seed = 1; seed <= PROBE_CASES; seed++) {
      const i = probeCase(seed);
      const g = greedyRows(i);
      const c = repairDraft(i, g);
      const best = bestFill(i);
      if (g.length === best) greedyAtOracle++;
      if (c.rows.length === best) candidateAtOracle++;
      if (c.rows.length > g.length) candidateAboveGreedy++;
    }

    // «Kandidat besser»: tuple >= greedy on every home and > on at least one (brief, acceptance «Ergebnis»).
    const better = perHome.every((h) => h.compare !== "worse") && perHome.some((h) => h.compare === "candidate_better");
    const report = {
      package: "HD-3b-0",
      note: "Synthetisch; Messgrössen für den Vergleich, keine Planungs-, Arbeitszeit- oder klinische Regel.",
      ai_label: "feste, prüfbare Regeln plus deterministische Suche; kein Testersatz; kein KI-Modell angebunden",
      ranks: {
        "1": "Lücken nach fehlender Qualifikationsstufe (Plätze), weniger",
        "2": "offene Plätze gesamt, weniger",
        "3": "Σ |geplante − Soll-Minuten| je Person mit Monatssoll, weniger; ohne Monatssoll: Anzahl «nicht messbar»",
        "4": "Spannweite unbeliebter Dienste je 100 % Pensum, kleiner; ohne Pensum: Anzahl «nicht messbar»",
        "5": "Zellen mit externem Auftrag: konstant per Bau",
        "6": "geänderte Zeilen gegen den zuletzt kommunizierten Plan: UNKNOWN (kein Plan-Lebenszyklus), konstant per Bau",
        "7": "erfüllte Wünsche, mehr",
      },
      homes: perHome,
      probe: { cases: PROBE_CASES, greedy_at_oracle: greedyAtOracle, candidate_at_oracle: candidateAtOracle, candidate_above_greedy: candidateAboveGreedy },
      verdict: better ? "Kandidat besser (Tupel ≥ Greedy überall, > auf mindestens einem Heim)" : "Kandidat nicht besser: der Greedy bleibt",
    };
    const text = JSON.stringify(report, null, 2);
    // Privacy (AUT-255): no staff id and no name in the report.
    for (const home of homes) {
      for (const p of home.input.staff) {
        expect(text).not.toContain(p.id);
        expect(text).not.toContain(p.display_name);
      }
    }
    mkdirSync(OUT, { recursive: true });
    writeFileSync(join(OUT, "planner.json"), `${text}\n`);
    console.log(text);

    // Acceptance «Laufzeit»: candidate p95 <= 5 s on the 60-person home (runner, an estimate frame, not Render).
    const big = perHome.find((h) => h.persons === 60)!;
    expect(big.runtime_ms.candidate_p95).toBeLessThanOrEqual(5000);
  });
});
