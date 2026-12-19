#!/usr/bin/env node
// STG-SMK-SELECT (founder decision 2026-12-03 ca. 22:15, live session with `eng`: «Beides»): a manual `staging-smoke`
// may run a named subset of click paths, so one path can be proven in a quiet window. Cause, read on 2026-12-03 from
// the `navora-staging` logs: the Free-tier database is throttled at times, even without traffic (pg_cron
// `evaluate_all_signals` takes 10–30 s instead of 0.4 s; 17h and 20h UTC had fewer than 80 requests). Then the sign-in
// check or an early path times out, and every later path of the serial file is «did not run», so path 22 never ran.
//
// A selection never counts as a full smoke: the verdict state is `green-selected` and names the paths that ran. Only
// pushes to recovery/main count as the base «last green smoke» (scripts/staging-smoke-scope.mjs), never a manual run.
// The sign-in check («staging is up …») always runs first, since every path needs it.
//
//   node scripts/staging-smoke-select.mjs   → env SMOKE_PATHS (e.g. "22" or "12, 22"; empty = every path)
//     → GITHUB_OUTPUT lines  selected=<path labels or empty>  grep=<Playwright --grep pattern or empty>
//     → exit 1 with an ::error line on any malformed or unknown path (fail closed, never an empty selection)
import { readFileSync } from "node:fs";

export const SPEC = "tests/staging-smoke/founder-click-paths.spec.ts";
export const SIGN_IN = "staging is up and each demo account can sign in";

/** The path numbers of the spec file, read from its `test("path N: …"` titles. */
export function pathNumbers(source) {
  const out = new Set();
  for (const m of String(source).matchAll(/^test\("path (\d+):/gm)) out.add(Number(m[1]));
  return out;
}

/**
 * @param {string} input the dispatch input, e.g. "22" or "12, 22"; empty or blank = every path
 * @param {Set<number>} known path numbers of the spec file
 * @returns {{ ok: true, selected: string[], grep: string } | { ok: false, error: string }}
 */
export function select(input, known) {
  const raw = String(input ?? "").trim();
  if (raw === "") return { ok: true, selected: [], grep: "" };
  if (!/^\d{1,3}(\s*,\s*\d{1,3})*$/.test(raw)) {
    return { ok: false, error: `paths «${raw}» is not a comma-separated list of path numbers (e.g. "22" or "12, 22")` };
  }
  const nums = [...new Set(raw.split(",").map((s) => Number(s.trim())))].sort((a, b) => a - b);
  const unknown = nums.filter((n) => !known.has(n));
  if (unknown.length) return { ok: false, error: `unknown path number(s) ${unknown.join(", ")}; the spec file has ${[...known].sort((a, b) => a - b).join(", ")}` };
  const selected = nums.map((n) => `path ${n}`);
  // A title is «path 22: …»; the colon keeps «path 2» from matching «path 22», \b keeps «path 2» out of «path 12».
  const grep = `(${[SIGN_IN, ...nums.map((n) => `\\bpath ${n}:`)].join("|")})`;
  return { ok: true, selected, grep };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = select(process.env.SMOKE_PATHS ?? "", pathNumbers(readFileSync(SPEC, "utf8")));
  if (!r.ok) {
    console.error(`::error title=staging-smoke selection::${r.error}`);
    process.exit(1);
  }
  if (r.selected.length) {
    console.error(`::notice title=staging-smoke selection::only ${r.selected.join(", ")} (and the sign-in check) run; this is not a full staging-smoke`);
  }
  process.stdout.write(`selected=${r.selected.join(",")}\ngrep=${r.grep}\n`);
}
