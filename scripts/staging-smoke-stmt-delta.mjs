#!/usr/bin/env node
// SMK-STMT-DELTA (brief docs/agents/briefs/SMK-STMT-DELTA.md, approved by `po` 2026-12-29 13:39 CET; red probe #3080).
// Smoke path 26 failed on navora-staging with 57014 inside the daily smoke window, while every slow or late pg_cron run
// of 7 days also sat inside a smoke window (eng's reads on #3066). Cumulative `pg_stat_statements` figures since the
// last reset cannot separate those minutes from the rest. This script takes two snapshots per smoke run and logs the
// difference, so the window itself says which statements used its time.
//
// Log only: it never changes a verdict and always exits 0. A failed read is a ::notice::, never an ::error::.
// Read only: STMT_QUERY (kept in the workflow next to the secret, so a reviewer sees the exact text) must be a
// read-only transaction; the script never calls a statistics reset function and writes nothing to the database.
// Privacy: the snapshot keeps the entry key, the counters and a masked first line of the normalised statement text
// (string, number and dollar-quoted literals and comments masked, at most 100 characters). No parameter values,
// no table data. pg_stat_statements already replaces constants of planned statements with $n.
//
// Modes (node built-ins only: no npm package ever runs next to the database secret):
//   node scripts/staging-smoke-stmt-delta.mjs before  → snapshot to STMT_SNAPSHOT_DIR/before.json (end of host-ready)
//   node scripts/staging-smoke-stmt-delta.mjs after   → second snapshot, delta, top list in the log (start of host-after)
//
// Snapshot window (design point PROPOSED to `po` on #3080): the database secret lives only in the two host jobs, so
// the first snapshot is taken at the end of `host-ready` (just after the host was found ready, just before the click
// paths) and the second at the start of `host-after`. The window is therefore a little wider than the paths; the log
// names both snapshot times next to PATHS_FROM / PATHS_TO.
import { spawnSync } from "node:child_process";
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { stagingUrl } from "./staging-smoke-host-ready.mjs";

export const TOP_N = 20;
export const LABEL_MAX = 100;
const TITLE = "statements in the smoke window (log only)";
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
const COUNTERS = [
  ["calls", "calls"],
  ["total_exec_time", "totalMs"],
  ["rows", "rows"],
  ["shared_blks_hit", "hit"],
  ["shared_blks_read", "read"],
];

/**
 * First line of a normalised statement, literals and comments masked, at most LABEL_MAX characters.
 * @param {unknown} text
 */
export function statementLabel(text) {
  let s = String(text ?? "");
  s = s.replace(/\/\*[\s\S]*?(\*\/|$)/g, " "); // block comments (also unterminated)
  s = s.replace(/\$([A-Za-z_][A-Za-z0-9_]*)?\$[\s\S]*?(\$\1\$|$)/g, "?"); // dollar-quoted bodies
  s = s.replace(/[Ee]?'(?:[^']|'')*('|$)/g, "?"); // string literals (also unterminated)
  const first = s.split(/\r?\n/).map((l) => l.trim()).find((l) => l !== "") ?? "";
  let line = first.replace(/--.*$/, "");
  line = line.replace(/(?<![$\w.])\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/g, "?"); // numbers, never $1 or t1
  line = line.replace(/\s+/g, " ").trim();
  return line.length > LABEL_MAX ? `${line.slice(0, LABEL_MAX - 1)}…` : line;
}

const num = (v) => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN);
const r1 = (x) => Math.round(x * 10) / 10;
const keyOf = (r) => `${r.userid}:${r.dbid}:${r.queryid}:${r.toplevel}`;
const timeOk = (t) => typeof t === "string" && ISO.test(t) && !Number.isNaN(Date.parse(t));

/**
 * Difference of two snapshots. Never throws; anything it cannot judge is a named state, never a figure.
 * state: ok | unreadable | unknown-reset | error
 */
export function stmtDelta(before, after) {
  const base = { state: "error", reason: "", from: "", to: "", top: [], unknown: 0, gone: 0, listed: 0, windowCalls: 0, windowTotalMs: 0 };
  if (!before || typeof before !== "object" || !after || typeof after !== "object") {
    return { ...base, reason: !before ? "first snapshot missing" : "second snapshot missing" };
  }
  if (before.readable === false || after.readable === false) {
    return { ...base, state: "unreadable", reason: "pg_stat_statements is not readable by the smoke role", from: before.taken_at ?? "", to: after.taken_at ?? "" };
  }
  if (before.error || after.error) return { ...base, reason: String(before.error || after.error) };
  if (!timeOk(before.taken_at) || !timeOk(after.taken_at)) return { ...base, reason: "snapshot time missing or malformed" };
  if (Date.parse(after.taken_at) <= Date.parse(before.taken_at)) return { ...base, reason: "second snapshot is not later than the first", from: before.taken_at, to: after.taken_at };
  const span = { from: before.taken_at, to: after.taken_at };
  if (!Array.isArray(before.rows) || !Array.isArray(after.rows)) return { ...base, ...span, reason: "snapshot rows missing" };
  if ((before.stats_reset ?? null) !== (after.stats_reset ?? null)) {
    return { ...base, ...span, state: "unknown-reset", reason: "pg_stat_statements was reset between the snapshots (stats_reset changed)" };
  }

  const prev = new Map(before.rows.map((r) => [keyOf(r), r]));
  const seen = new Set();
  const list = [];
  let unknown = 0;
  for (const a of after.rows) {
    const k = keyOf(a);
    seen.add(k);
    const b = prev.get(k);
    const d = { queryid: String(a.queryid), userid: a.userid, role: a.role ?? "", toplevel: a.toplevel, label: statementLabel(a.query), status: b ? "delta" : "new" };
    let bad = false;
    for (const [src, dst] of COUNTERS) {
      const av = num(a[src]);
      const bv = b ? num(b[src]) : 0;
      if (!Number.isFinite(av) || !Number.isFinite(bv) || av < bv) bad = true;
      d[dst] = av - bv;
    }
    if (bad) {
      unknown += 1; // reset or evicted in between, or unreadable figures: UNKNOWN, never negative, never ranked
      continue;
    }
    if (d.calls <= 0) continue;
    d.totalMs = r1(d.totalMs);
    d.meanMs = r1(d.totalMs / d.calls);
    const mx = num(a.max_exec_time);
    d.maxSinceEntryMs = Number.isFinite(mx) ? r1(mx) : null;
    list.push(d);
  }
  const gone = before.rows.filter((r) => !seen.has(keyOf(r))).length;
  list.sort((x, y) => y.totalMs - x.totalMs);
  return {
    ...base,
    ...span,
    state: "ok",
    reason: "",
    top: list.slice(0, TOP_N),
    unknown,
    gone,
    listed: list.length,
    windowCalls: list.reduce((s, d) => s + d.calls, 0),
    windowTotalMs: r1(list.reduce((s, d) => s + d.totalMs, 0)),
  };
}

const NOTE =
  "pg_stat_statements.track = top: statements inside functions (for example plan3_lines inside propose_after_absence) are not listed on their own; " +
  "cancelled calls (57014 statement timeout) are not counted; «max since entry» is the maximum since the entry was created, not a window maximum. Log only, changes no verdict.";

/** Log text for a delta. Every non-ok state is one ::notice:: line. */
export function formatReport(d, paths = {}) {
  const span = `${d?.from || "?"} → ${d?.to || "?"} UTC`;
  const pathSpan = paths.from || paths.to ? `; click paths ${paths.from || "?"} → ${paths.to || "?"}` : "";
  if (!d || d.state === "error") {
    return `::notice title=${TITLE}::not read (${d?.reason || "no result"}); no top list this run. Log only, changes no verdict.\n`;
  }
  if (d.state === "unreadable") {
    return `::notice title=${TITLE}::pg_stat_statements is not readable by the smoke role; it would need membership in pg_read_all_stats (a grant on navora-staging, not added by this package). Step stopped, log only.\n`;
  }
  if (d.state === "unknown-reset") {
    return `::notice title=${TITLE}::window ${span}${pathSpan}: UNKNOWN, pg_stat_statements was reset between the snapshots; no top list. Log only, changes no verdict.\n`;
  }
  const lines = [
    `::notice title=${TITLE}::window ${span}${pathSpan}: ${d.listed} statements ran, ${d.windowCalls} calls, ${d.windowTotalMs} ms in total; top ${d.top.length} by window total time below; ${d.unknown} entries UNKNOWN (reset or evicted in between), ${d.gone} gone. Log only, changes no verdict.`,
    `window ${span}${pathSpan}`,
    "rank | total ms | calls | mean ms | max since entry ms | rows | shared hit | shared read | role | status | statement (first line, literals masked)",
  ];
  d.top.forEach((t, i) => {
    lines.push(`${i + 1} | ${t.totalMs} | ${t.calls} | ${t.meanMs} | ${t.maxSinceEntryMs ?? "?"} | ${t.rows} | ${t.hit} | ${t.read} | ${t.role || t.userid} | ${t.status} | ${t.label}`);
  });
  lines.push(NOTE);
  return `${lines.join("\n")}\n`;
}

/** Parse the psql output line into a snapshot; labels are masked here, before anything is written. */
export function parseSnapshot(text) {
  try {
    const o = JSON.parse(String(text ?? "").trim());
    if (!o || typeof o !== "object") return { error: "unparsable output" };
    const rows = Array.isArray(o.rows) ? o.rows : [];
    return {
      taken_at: typeof o.taken_at === "string" ? o.taken_at : "",
      stats_reset: o.stats_reset ?? null,
      dealloc: o.dealloc ?? null,
      readable: o.readable === true,
      rows: rows.map((r) => ({
        userid: r.userid, dbid: r.dbid, queryid: String(r.queryid), toplevel: r.toplevel === true, role: typeof r.role === "string" ? r.role : "",
        query: statementLabel(r.query),
        calls: r.calls, total_exec_time: r.total_exec_time, max_exec_time: r.max_exec_time, rows: r.rows,
        shared_blks_hit: r.shared_blks_hit, shared_blks_read: r.shared_blks_read,
      })),
    };
  } catch {
    return { error: "unparsable output" };
  }
}

/** Run STMT_QUERY with psql. Never throws; no psql error text is printed (it could name the host). */
export function takeSnapshot(env = process.env) {
  const url = env.STAGING_DB_URL ?? "";
  const query = env.STMT_QUERY ?? "";
  if (!url) return { error: "STAGING_DB_URL not set" };
  if (!stagingUrl(url, env.STAGING_PROJECT_REF ?? "")) return { error: "STAGING_DB_URL does not name the project navora-staging" };
  if (!/^\s*begin transaction read only;/i.test(query)) return { error: "STMT_QUERY is not a read-only transaction" };
  if (/_reset\s*\(/i.test(query)) return { error: "STMT_QUERY calls a reset" };
  const r = spawnSync("psql", [url, "-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1", "-f", "-"], {
    input: query,
    encoding: "utf8",
    timeout: 30_000,
    maxBuffer: 64 * 1024 * 1024,
    env: { PATH: env.PATH ?? "/usr/bin:/bin", PGCONNECT_TIMEOUT: "10", PGAPPNAME: "staging-smoke-stmt-delta" },
  });
  if (r.error || r.status !== 0) return { error: `psql exit ${r.status ?? "none"}${r.error ? " (timeout or spawn error)" : ""}` };
  const line = String(r.stdout).split("\n").map((s) => s.trim()).filter((s) => s.startsWith("{")).pop() ?? "";
  return parseSnapshot(line);
}

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}
function summary(env, text) {
  if (!env.GITHUB_STEP_SUMMARY) return;
  try {
    appendFileSync(env.GITHUB_STEP_SUMMARY, text);
  } catch {
    // convenience only
  }
}

export async function main(args, env = process.env, take = takeSnapshot) {
  const dir = env.STMT_SNAPSHOT_DIR || "stmt-delta";
  try {
    if (args[0] === "before") {
      const s = take(env);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, "before.json"), JSON.stringify(s));
      if (s.error) console.log(`::notice title=${TITLE}::first snapshot not read (${s.error}); the second step will log no top list. Log only.`);
      else if (!s.readable) console.log(formatReport({ state: "unreadable" }).trimEnd());
      else console.log(`::notice title=${TITLE}::first snapshot at ${s.taken_at} UTC, ${s.rows.length} entries. Log only.`);
      return;
    }
    if (args[0] === "after") {
      const before = readJson(join(dir, "before.json"));
      const after = take(env);
      const d = stmtDelta(before, after);
      const text = formatReport(d, { from: env.PATHS_FROM ?? "", to: env.PATHS_TO ?? "" });
      process.stdout.write(text);
      summary(env, `### statements in the smoke window (log only)\n\n\`\`\`\n${text.replace(/^::notice title=[^:]*::/, "")}\`\`\`\n`);
      return;
    }
    console.log(`::notice title=${TITLE}::usage: staging-smoke-stmt-delta.mjs before|after; nothing read. Log only.`);
  } catch {
    console.log(`::notice title=${TITLE}::not read (script error); no top list this run. Log only, changes no verdict.`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) await main(process.argv.slice(2));
