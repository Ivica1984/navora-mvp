// HD-3b-0 scope (6), extended by HD-3b-0-H scope (4): the solver benchmark report. `npm run bench:planner` writes bench-results/planner.json (a CI
// artifact): per synthetic home both score tuples, the runtime and whether the safety net decided; on the 200 probe cases
// how often greedy and candidate reach the exhaustive oracle. Runtime is measured on the machine that runs it: in CI a
// GitHub runner, NOT Render (an estimate frame only). Fixed, checkable rules plus a deterministic search; no AI model.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildDraft, verifyDraft, type DraftInput } from "@/features/home-plan/draft";
import { repairDraft, type RepairOutcome } from "@/features/home-plan/repair";
import { optimizeDraft, type OptimizeOutcome } from "@/features/home-plan/optimize";
import { PROPOSE_SAFETY_MS, proposeDraft, type ProposeOutcome } from "@/features/home-plan/propose";
import { absenceRobustness, type AbsenceExample } from "@/features/home-plan/robustness";
import { compareScores, missingGradeByShiftClass, notMeasurableSums, scoreDraft } from "@/features/home-plan/score";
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
    const example = JSON.parse(readFileSync(join(__dirname, "fixtures", "absence-example.json"), "utf8")) as AbsenceExample;
    const homes = HOME_SPECS.map((s) => JSON.parse(readFileSync(join(__dirname, "fixtures", `${s.key}.json`), "utf8")) as BenchHome);
    const perHome = homes.map((home) => {
      const greedyMs: number[] = [];
      const candidateMs: number[] = [];
      const optimizerMs: number[] = [];
      const proposeMs: number[] = [];
      let firstProp: ProposeOutcome | null = null;
      let first: RepairOutcome | null = null;
      let firstOpt: OptimizeOutcome | null = null;
      let firstGreedy: string | null = null;
      for (let k = 0; k < RUNS; k++) {
        const t0 = performance.now();
        const g = greedyRows(home.input);
        const t1 = performance.now();
        const c = repairDraft(home.input, g);
        const t2 = performance.now();
        // The optimizer starts with its own repair pass, so its time includes that pass.
        const o = optimizeDraft(home.input, g);
        const t3 = performance.now();
        greedyMs.push(t1 - t0);
        candidateMs.push(t2 - t1);
        optimizerMs.push(t3 - t2);
        // HD-3b: the stored proposal (class guard against greedy, scope (5); limits of scope (8)).
        const p = proposeDraft(home.input, g);
        const t4 = performance.now();
        proposeMs.push(t4 - t3);
        if (firstProp === null) firstProp = p;
        else expect(p.rows).toEqual(firstProp.rows);
        if (firstOpt === null) firstOpt = o;
        else expect(o.rows).toEqual(firstOpt.rows);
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
      const o = firstOpt!;
      const p = firstProp!;
      const g = greedyRows(home.input);
      expect(verifyDraft(home.input, p.rows)).toEqual([]);
      // HD-3b class guard (CGR-299 (2)): the proposal is never worse than greedy in any shift class, counted again here.
      const gClass = missingGradeByShiftClass(home.input, g);
      const pClass = missingGradeByShiftClass(home.input, p.rows);
      for (const k of Object.keys(pClass)) expect(pClass[k], `${home.key} class ${k}`).toBeLessThanOrEqual(gClass[k] ?? 0);
      // Acceptance «Pflichtregeln»: 0 violations for all three candidates.
      expect(verifyDraft(home.input, g)).toEqual([]);
      expect(verifyDraft(home.input, c.rows)).toEqual([]);
      expect(verifyDraft(home.input, o.rows)).toEqual([]);
      // Never worse (acceptance): optimizer >= repair >= greedy, lexicographically.
      expect(compareScores(o.score, c.score)).toBeLessThanOrEqual(0);
      expect(compareScores(c.score, c.greedy_score)).toBeLessThanOrEqual(0);
      const perCandidate = (rows: typeof g) => ({
        rank1_by_shift_class: missingGradeByShiftClass(home.input, rows),
        not_measurable: notMeasurableSums(home.input, rows),
        absence_robustness: absenceRobustness(home.input, rows, example),
      });
      return {
        home: home.key,
        persons: home.input.staff.length,
        period: `${home.input.from}..${home.input.to}`,
        greedy: c.greedy_score,
        candidate: c.score,
        optimizer: o.score,
        optimizer_source: o.source,
        optimizer_reason: o.reason,
        optimizer_windows: o.windows,
        optimizer_windows_kept: o.kept,
        optimizer_work: o.work,
        optimizer_safety_net: o.safety_net,
        report: { greedy: perCandidate(g), candidate: perCandidate(c.rows), optimizer: perCandidate(o.rows), proposal: perCandidate(p.rows) },
        // HD-3b (AUT-269): what the stored proposal would be, and whether the class guard decided (team level, per home).
        proposal: {
          score: scoreDraft(home.input, p.rows),
          solver: p.solver,
          reason: p.reason,
          class_held: p.class_held,
          class_worse_fallbacks: p.reason === "class_worse" ? 1 : 0,
          work: p.work,
          safety_net: p.safety_net,
        },
        candidate_source: c.source,
        candidate_reason: c.reason,
        candidate_steps: c.steps,
        candidate_iterations: c.iterations,
        safety_net: c.safety_net,
        verify_violations: { greedy: verifyDraft(home.input, g).length, candidate: verifyDraft(home.input, c.rows).length, optimizer: verifyDraft(home.input, o.rows).length },
        runs: RUNS,
        runtime_ms: {
          label: process.env.GITHUB_ACTIONS ? "GitHub-Runner, nicht Render (Schätzrahmen)" : "lokale Maschine, nicht Render (Schätzrahmen)",
          greedy_median: round(percentile(greedyMs, 0.5)),
          greedy_p95: round(percentile(greedyMs, 0.95)),
          candidate_median: round(percentile(candidateMs, 0.5)),
          candidate_p95: round(percentile(candidateMs, 0.95)),
          optimizer_median: round(percentile(optimizerMs, 0.5)),
          optimizer_p95: round(percentile(optimizerMs, 0.95)),
          propose_median: round(percentile(proposeMs, 0.5)),
          propose_p95: round(percentile(proposeMs, 0.95)),
          propose_safety_net_ms: PROPOSE_SAFETY_MS,
        },
        compare: compareScores(c.score, c.greedy_score) < 0 ? "candidate_better" : "equal",
        compare_optimizer: compareScores(o.score, c.score) < 0 ? "optimizer_better_than_candidate" : "equal",
      };
    });

    let greedyAtOracle = 0;
    let candidateAtOracle = 0;
    let candidateAboveGreedy = 0;
    let optimizerAtOracle = 0;
    let optimizerExact = 0;
    const optimizerMisses: Array<{ case: number; filled: number; oracle: number; source: string; reason: string; exact: boolean }> = [];
    let probe1: { filled: number; oracle: number } | null = null;
    for (let seed = 1; seed <= PROBE_CASES; seed++) {
      const i = probeCase(seed);
      const g = greedyRows(i);
      const c = repairDraft(i, g);
      const best = bestFill(i);
      if (g.length === best) greedyAtOracle++;
      if (c.rows.length === best) candidateAtOracle++;
      if (c.rows.length > g.length) candidateAboveGreedy++;
      const o = optimizeDraft(i, g);
      expect(verifyDraft(i, g)).toEqual([]);
      expect(verifyDraft(i, c.rows)).toEqual([]);
      expect(verifyDraft(i, o.rows)).toEqual([]);
      expect(compareScores(o.score, c.score)).toBeLessThanOrEqual(0);
      if (o.exact) optimizerExact++;
      if (o.rows.length === best) optimizerAtOracle++;
      else optimizerMisses.push({ case: seed, filled: o.rows.length, oracle: best, source: o.source, reason: o.reason, exact: o.exact });
      if (seed === 1) probe1 = { filled: o.rows.length, oracle: best };
    }

    // «Kandidat besser»: tuple >= greedy on every home and > on at least one (brief, acceptance «Ergebnis»).
    const better = perHome.every((h) => h.compare !== "worse") && perHome.some((h) => h.compare === "candidate_better");
    const report = {
      package: "HD-3b-0 + HD-3b-0-H + HD-3b",
      note: "Synthetisch; Messgrössen für den Vergleich, keine Planungs-, Arbeitszeit- oder klinische Regel.",
      ai_label:
        "feste, prüfbare Regeln plus mathematische Optimierung (deterministische Suche, Branch and Bound); Ausfallwahrscheinlichkeiten = Testsubstitut (Beispielwert); kein KI-Modell angebunden",
      candidates: {
        greedy: "buildDraft",
        candidate: "repairDraft (HD-3b-0)",
        optimizer: "optimizeDraft (HD-3b-0-H)",
        proposal: "proposeDraft (HD-3b): Optimierer mit Klassenwächter gegen Greedy",
      },
      absence_example: { label: example.label, seed: example.seed, scenarios: example.scenarios, rate_by_shift_class: example.rate_by_shift_class },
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
      probe: {
        cases: PROBE_CASES,
        greedy_at_oracle: greedyAtOracle,
        candidate_at_oracle: candidateAtOracle,
        candidate_above_greedy: candidateAboveGreedy,
        optimizer_at_oracle: optimizerAtOracle,
        optimizer_exact_cases: optimizerExact,
        optimizer_misses: optimizerMisses,
        probe_1: probe1,
      },
      verdict: better ? "Kandidat besser (Tupel ≥ Greedy überall, > auf mindestens einem Heim)" : "Kandidat nicht besser: der Greedy bleibt",
      verdict_optimizer: perHome.some((h) => h.compare_optimizer === "optimizer_better_than_candidate")
        ? "Optimierer besser (Tupel ≥ Reparaturlauf überall, > auf mindestens einem Heim)"
        : "Optimierer nicht besser: nichts wird eingeschaltet",
      // AUT-267 / CGR-299: the optimizer verdict above compares tuples only; what /heim offers is the proposal below.
      verdict_proposal:
        "Vorschlag (HD-3b) in keiner Dienstklasse mit mehr Plätzen ohne verlangte Stufe als Greedy (geprüft je Heim); Gewicht je Dienstklasse UNKNOWN (D-27)",
      class_worse_fallbacks_total: perHome.reduce((s, h) => s + h.proposal.class_worse_fallbacks, 0),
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
    // HD-3b-0-H acceptance «Laufzeit»: optimizer p95 <= 5 s on the 60-person home (runner); above it the safety net
    // returns the repair draft, which the report names (optimizer_safety_net).
    expect(big.runtime_ms.optimizer_p95).toBeLessThanOrEqual(5000);
    // HD-3b scope (8) (AUT-266): the stored proposal stops on a deterministic work limit with a margin of four against
    // its safety net on the 60-person home (runner, not Render), and the safety net never decided.
    expect(big.runtime_ms.propose_p95).toBeLessThanOrEqual(PROPOSE_SAFETY_MS / 4);
    for (const h of perHome) expect(h.proposal.safety_net, h.home).toBe(false);
  });
});
