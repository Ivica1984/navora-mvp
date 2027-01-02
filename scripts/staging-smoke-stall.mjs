#!/usr/bin/env node
// AUT-427 (a) (`aia`, placed by `po` 2026-12-22 17:39 in the TEAM list; TEAM-FOLLOWUPS, founder order #3011): a fixed
// check instead of a person reading the Postgres log second by second. For every red click-path test of a staging-smoke
// run it writes one verdict, joined with the `57014` lines (statement timeout) of the same window:
//   stall       a 57014 line lies inside [end of the red test − STALL_WINDOW_MS, end + STALL_AFTER_MS]
//   not stall   57014 lines are known for the window and none lies there
//   unknown     no 57014 source for this run (never read as «not stall»)
// Log only: the verdict never decides the job, no state, rerun, full or exit code depends on it (the acceptance rule
// «full=yes without 57014» is unchanged; changing it is the founder's decision, AUT-427 (b)). Test instrument.
//
// Source of the 57014 lines: a JSON-lines file, one {"at": ISO time, "code": "57014"} per line, given as the second
// argument. OPEN: the CI has no read access to the Postgres or Render log of navora-staging today (no secret); until
// the founder adds one, every red step is «unknown» and says why. No text of a log line, no person and no path text
// beyond the «path N» label is written.
//   node scripts/staging-smoke-stall.mjs <report.json> [lines.jsonl]
import { appendFileSync, readFileSync } from "node:fs";

/** A red test whose 57014 came up to this long before its end counts as a stall (the test waits up to 60 s on a read). */
export const STALL_WINDOW_MS = 60_000;
/** A log line is written a moment after the statement ends; a line this soon after the end still belongs to it. */
export const STALL_AFTER_MS = 5_000;

const label = (t) => /^(path \d+)\b/.exec(t)?.[1] ?? (t.startsWith("staging is up") ? "sign-in check" : "unknown test");

/** Red tests of a Playwright JSON report: { label, end } (end = start + duration of the last failed result, ISO). */
export function redSteps(report) {
  let r;
  try {
    r = typeof report === "string" ? JSON.parse(report) : report;
  } catch {
    return [];
  }
  const out = [];
  const walk = (suite) => {
    for (const sp of suite?.specs ?? []) {
      for (const t of sp?.tests ?? []) {
        const failed = (t?.results ?? []).filter((x) => x?.status === "failed" || x?.status === "timedOut");
        const last = failed[failed.length - 1];
        const start = Date.parse(last?.startTime ?? "");
        if (!last || Number.isNaN(start)) continue;
        out.push({ label: label(String(sp.title ?? "")), end: new Date(start + (Number(last.duration) || 0)).toISOString() });
      }
    }
    for (const s of suite?.suites ?? []) walk(s);
  };
  for (const s of r?.suites ?? []) walk(s);
  return out;
}

/** Parses the 57014 lines; null when there is no source (missing or unreadable file). Other codes are ignored. */
export function stallLines(text) {
  if (typeof text !== "string") return null;
  const out = [];
  for (const raw of text.split("\n")) {
    if (raw.trim() === "") continue;
    try {
      const x = JSON.parse(raw);
      const at = Date.parse(x?.at ?? "");
      if (String(x?.code) === "57014" && !Number.isNaN(at)) out.push(at);
    } catch {
      return null; // a broken source is no source: «unknown», never «not stall»
    }
  }
  return out;
}

/** One verdict per red step. `lines` null → «unknown». */
export function stallVerdicts(steps, lines) {
  return steps.map((s) => {
    if (lines === null) return { ...s, verdict: "unknown" };
    const end = Date.parse(s.end);
    const hit = lines.some((at) => at >= end - STALL_WINDOW_MS && at <= end + STALL_AFTER_MS);
    return { ...s, verdict: hit ? "stall" : "not stall" };
  });
}

export function summaryText(verdicts, sourceKnown) {
  if (verdicts.length === 0) return "No red click-path test: nothing to join.";
  const head = sourceKnown ? "57014 join (log only):" : "57014 join (log only): unknown, no 57014 source in CI (OPEN: log access for navora-staging).";
  return [head, ...verdicts.map((v) => `- ${v.label} ended ${v.end}: ${v.verdict}`)].join("\n");
}

function main(args) {
  let report = "";
  try {
    report = readFileSync(args[0] ?? "", "utf8");
  } catch {
    report = "";
  }
  let source = null;
  if (args[1]) {
    try {
      source = readFileSync(args[1], "utf8");
    } catch {
      source = null;
    }
  }
  const lines = stallLines(source);
  const text = summaryText(stallVerdicts(redSteps(report), lines), lines !== null);
  process.stdout.write(`${text}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    try {
      appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### staging-smoke 57014 join (AUT-427 a)\n\n${text}\n`);
    } catch {
      // a convenience; the log line above carries it
    }
  }
}

// Log only: whatever happens here, the step never fails the job (no continue-on-error needed, STG-SMOKE-3 catalogue).
if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    main(process.argv.slice(2));
  } catch {
    process.stdout.write("57014 join (log only): not computed (unexpected input).\n");
  }
  process.exitCode = 0;
}
