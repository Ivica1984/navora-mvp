#!/usr/bin/env node
// SMK-GO-ON (brief docs/agents/briefs/SMK-GO-ON.md): one log line after the click paths (and after the one rerun) that
// names, by path, what did not run: a path held back because a path it needs failed or did not run («not run, because
// path N failed», tests/staging-smoke/go-on.ts), a path that did not finish (stopped at the job limit by Playwright's
// globalTimeout, or a lost worker), and a path that never started. Log only: it decides nothing; the verdict
// (scripts/staging-smoke-verdict.mjs) stays the only step that decides the job, and it is red whenever a path is red or
// did not run.
//   node scripts/staging-smoke-go-on.mjs <ledger.jsonl> <report.json>
import { readFileSync } from "node:fs";

const label = (title) => {
  const m = /^(path \d+)\b/.exec(title);
  if (m) return m[1];
  return title.startsWith("staging is up") ? "sign-in check" : title;
};

/** Labels of the report's tests in file order (an empty list when the report cannot be read). */
export function reportLabels(report) {
  try {
    const r = typeof report === "string" ? JSON.parse(report) : report;
    const out = [];
    const walk = (suite) => {
      for (const sp of suite?.specs ?? []) out.push(label(String(sp?.title ?? "")));
      for (const s of suite?.suites ?? []) walk(s);
    };
    for (const s of r?.suites ?? []) walk(s);
    return out;
  } catch {
    return [];
  }
}

/**
 * @param {string} ledgerText the run's ledger (one JSON object per line)
 * @param {unknown} report Playwright's JSON report of the same invocation
 * @returns {{ held: string[], unfinished: string[], notStarted: string[], line: string }}
 */
export function goOnSummary(ledgerText, report) {
  const started = new Set();
  const ended = new Map();
  const by = new Map();
  let unreadable = false;
  for (const raw of String(ledgerText ?? "").split("\n")) {
    if (raw.trim() === "") continue;
    try {
      const e = JSON.parse(raw);
      if (e.event === "start") started.add(e.label);
      else if (e.event === "blocked") by.set(e.label, e.by);
      else if (e.event === "end") ended.set(e.label, e.status);
      else unreadable = true;
    } catch {
      unreadable = true;
    }
  }
  const labels = reportLabels(report);
  const held = [...by].map(([l, b]) => `${l} (${b})`);
  const unfinished = [...started].filter((l) => !by.has(l) && (!ended.has(l) || ended.get(l) === "interrupted"));
  const notStarted = labels.filter((l) => !started.has(l));
  const parts = [];
  if (held.length) parts.push(`not run, because a needed path failed or did not run: ${held.join(", ")}`);
  if (unfinished.length) parts.push(`did not finish (job limit or lost worker): ${unfinished.join(", ")}`);
  if (notStarted.length) parts.push(`did not start: ${notStarted.join(", ")}`);
  if (unreadable || labels.length === 0) parts.push("ledger or report not fully readable: the list may be incomplete");
  const line = parts.length ? `SMK-GO-ON: ${parts.join("; ")}` : "SMK-GO-ON: every path of this invocation started and finished; none was held back";
  return { held, unfinished, notStarted, line };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const read = (f) => {
    try {
      return readFileSync(f, "utf8");
    } catch {
      return "";
    }
  };
  const s = goOnSummary(read(process.argv[2] ?? ""), read(process.argv[3] ?? ""));
  const level = s.held.length || s.unfinished.length || s.notStarted.length ? "warning" : "notice";
  console.log(`::${level} title=staging-smoke go-on::${s.line}`);
}
