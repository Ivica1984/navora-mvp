#!/usr/bin/env node
// READ-COST-PAA measurement verdict (fix forward after the red `db` step on the merge commit bb533779, asked by `po`
// on #3069, 2026-12-29 14:02 Europe/Zurich). The measurement times public.propose_after_absence with the PREVIOUS and
// the CURRENT private.plan3_lines in the same CI run, on the same runner. Shared runners differ by more than 2 x in
// speed (previous body 4,699-10,061 ms over the first eight runs), so an absolute line alone turns red on a slow
// runner with no regression. The verdict therefore judges the current body against the previous body of the same
// run, and keeps an absolute line at the statement limit, where a call is lost for the user.
//
// RED (exit 1) when any of these holds:
//   1. the two bodies give different rows on any day (diffs != 0), or the difference count is unreadable;
//   2. a current call takes at least LIMIT_MS (8,000 ms: the statement_timeout of `authenticated`);
//   3. the slowest current call takes at least RATIO x the fastest previous call of the same run (default 0.6;
//      the first eight runs measured 0.434-0.478, a return to the previous body measures about 1.0);
//   4. a timing list is empty or holds a value that is not a whole number of milliseconds (fail closed).
// The brief's figure of TARGET_MS (4,000 ms) is still reported on every run, as «met» or «not met on this runner»;
// it is not a red line on its own (named for `po`'s brief amendment on #3069, never silently).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const DEFAULTS = Object.freeze({ ratio: 0.6, limitMs: 8000, targetMs: 4000 });

function wholeMs(list) {
  if (!Array.isArray(list) || list.length === 0) return null;
  const out = [];
  for (const v of list) {
    const s = String(v).trim();
    if (!/^\d+$/.test(s)) return null;
    out.push(Number(s));
  }
  return out;
}

export function verdict({ before, current, diffs, ratio = DEFAULTS.ratio, limitMs = DEFAULTS.limitMs, targetMs = DEFAULTS.targetMs }) {
  const b = wholeMs(before);
  const c = wholeMs(current);
  const d = /^\d+$/.test(String(diffs ?? "").trim()) ? Number(String(diffs).trim()) : null;
  const reasons = [];
  if (b === null) reasons.push("previous timings unreadable");
  if (c === null) reasons.push("current timings unreadable");
  if (d === null) reasons.push("row difference count unreadable");
  else if (d !== 0) reasons.push(`${d} rows differ between the two bodies`);
  let summary = "timings unreadable";
  if (b && c) {
    const bestB = Math.min(...b), worstB = Math.max(...b), bestC = Math.min(...c), worstC = Math.max(...c);
    const r = bestB > 0 ? worstC / bestB : Infinity;
    const rs = Number.isFinite(r) ? r.toFixed(3) : "n/a";
    if (worstC >= limitMs) reasons.push(`a current call took ${worstC} ms, at or above the ${limitMs} ms statement limit`);
    if (!(r < ratio)) reasons.push(`current/previous ratio ${rs} is not below ${ratio}`);
    const target = worstC < targetMs ? `target < ${targetMs} ms met` : `target < ${targetMs} ms not met on this runner`;
    summary = `previous body: ${bestB}-${worstB} ms; current body: ${bestC}-${worstC} ms per call; ratio slowest current / fastest previous ${rs} (red at >= ${ratio}); limit ${limitMs} ms; ${target}; rows differing: ${d ?? "?"}`;
  }
  const red = reasons.length > 0;
  return { red, line: `${red ? "RED" : "green"}: ${summary}${red ? ` (${reasons.join("; ")})` : ""}` };
}

function readList(path) {
  try {
    return readFileSync(path, "utf8").split("\n").filter((l) => l.trim() !== "");
  } catch {
    return [];
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [beforeFile, currentFile, diffs] = process.argv.slice(2);
  const env = process.env;
  const v = verdict({
    before: readList(beforeFile ?? ""),
    current: readList(currentFile ?? ""),
    diffs,
    ratio: env.RATIO ? Number(env.RATIO) : DEFAULTS.ratio,
    limitMs: env.LIMIT_MS ? Number(env.LIMIT_MS) : DEFAULTS.limitMs,
    targetMs: env.TARGET_MS ? Number(env.TARGET_MS) : DEFAULTS.targetMs,
  });
  console.log(v.line);
  process.exit(v.red ? 1 : 0);
}
