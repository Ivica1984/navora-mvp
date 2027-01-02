#!/usr/bin/env node
// SMK-HOST-READY (brief docs/agents/briefs/SMK-HOST-READY.md; `po` 2026-12-14 21:39 and 22:39: «may start»; red probe
// #2610). The staging smoke starts its click paths only on a ready database host. Since 2026-12-14 several push
// smokes went red at their first sign-in inside minutes in which `pg_cron` on navora-staging itself logged «job
// startup timeout». Such a red says nothing about the paths and still uses up an R6 window.
//
// Fixed, checkable rule (no AI, infrastructure data only, no care data):
//   a minute (UTC) is clean when each of the every-minute pg_cron jobs (`navora-sig1-signals`, `navora-bk-c2-lapse`)
//   has exactly one run that started in it, at most 2 s after the minute began (SMK-HOST-LAG), with status `succeeded`,
//   a known end and a duration of at most 30 s;
//   the host is ready when the last 3 finished minutes before `now` are clean (the running minute does not count).
//   Anything that cannot be read (query error, no rows, no job ids, malformed rows) is NOT ready (fail closed).
// SMK-HOST-LAG (`po` 2026-12-15 07:42, #2623): a late start is the early sign of a host stall. R6 windows 13 and 14 passed
// the rule without it, with jobs that started up to 9.6 s late and then succeeded. The 2 s were chosen on 72 h of
// staging data (normal start: about 0.4 s); they are an estimate, not a guarantee of a quiet host.
//
// Modes (node built-ins only: no npm package ever runs next to the database secret):
//   node scripts/staging-smoke-host-ready.mjs check   → polls every 30 s for at most 15 min; writes ready=yes|no,
//                                                      clean=…, bad=…, waited=…, checked_at=… to GITHUB_OUTPUT
//   node scripts/staging-smoke-host-ready.mjs window  → log only: the bad minutes between HOST_CHECKED_AT, PATHS_FROM
//                                                      and PATHS_TO, and in the minute the paths ended in plus the
//                                                      one after it; reads twice, 2 minutes apart (SMK-HOST-LAG;
//                                                      never changes a verdict; always exits 0)
// Both read the query from HOST_QUERY (kept in the workflow next to the secret, so a reviewer sees the exact text) and
// the connection from STAGING_DB_URL, and run it with `psql` (preinstalled on the runner) in a read-only transaction.
// No psql error text is printed (it could name the host); only the exit code.
import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";

export const JOB_NAMES = ["navora-sig1-signals", "navora-bk-c2-lapse"];
export const CLEAN_MINUTES = 3;
export const MAX_RUN_SECONDS = 30;
export const MAX_START_LAG_SECONDS = 2;
export const POLL_SECONDS = 30;
export const MAX_WAIT_MINUTES = 15;
export const REREAD_SECONDS = 120;

const MINUTE = 60_000;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:?\d{2})$/;

const toMs = (v) => {
  if (typeof v !== "string" || !v) return NaN;
  const ms = Date.parse(v);
  return Number.isFinite(ms) ? ms : NaN;
};
const label = (ms) => new Date(ms).toISOString().slice(11, 16); // «HH:MM» UTC

/**
 * Judge each whole UTC minute in [fromMs, toMs) by the rule above.
 * @returns {{ ok: boolean, clean: string[], bad: string[] }} ok=false when the input is unreadable (fail closed)
 */
function judgeMinutes({ rows, jobs, fromMs, toMs: endMs, error }) {
  if (error) return { ok: false, clean: [], bad: [] };
  if (!Array.isArray(rows) || !Array.isArray(jobs) || jobs.length === 0) return { ok: false, clean: [], bad: [] };
  if (!jobs.every((j) => Number.isInteger(j))) return { ok: false, clean: [], bad: [] };
  if (!Number.isFinite(fromMs) || !Number.isFinite(endMs) || endMs <= fromMs) return { ok: false, clean: [], bad: [] };
  const byMinute = new Map(); // minuteMs → Map(jobid → runs[])
  for (const r of rows) {
    if (!r || typeof r !== "object" || !Number.isInteger(r.jobid) || typeof r.status !== "string") return { ok: false, clean: [], bad: [] };
    const start = toMs(r.start_time);
    if (!Number.isFinite(start)) return { ok: false, clean: [], bad: [] };
    const m = Math.floor(start / MINUTE) * MINUTE;
    if (!byMinute.has(m)) byMinute.set(m, new Map());
    const perJob = byMinute.get(m);
    if (!perJob.has(r.jobid)) perJob.set(r.jobid, []);
    perJob.get(r.jobid).push({ status: r.status, start, end: r.end_time == null ? NaN : toMs(r.end_time) });
  }
  const clean = [];
  const bad = [];
  for (let m = Math.floor(fromMs / MINUTE) * MINUTE; m + MINUTE <= endMs; m += MINUTE) {
    const perJob = byMinute.get(m) ?? new Map();
    const ok = jobs.every((j) => {
      const runs = perJob.get(j) ?? [];
      if (runs.length !== 1) return false;
      const [run] = runs;
      if (run.start - m > MAX_START_LAG_SECONDS * 1000) return false;
      return run.status === "succeeded" && Number.isFinite(run.end) && run.end - run.start <= MAX_RUN_SECONDS * 1000;
    });
    (ok ? clean : bad).push(label(m));
  }
  return { ok: true, clean, bad };
}

/**
 * Is the host ready now? The last CLEAN_MINUTES finished minutes before `now` must all be clean.
 * @param {{ rows: unknown, jobs: number[], now: string, error?: string }} input
 * @returns {{ ready: boolean, clean: string[], bad: string[], reason: string }}
 */
export function hostReady({ rows, jobs, now, error }) {
  const nowMs = toMs(now);
  if (error) return { ready: false, clean: [], bad: [], reason: "query failed" };
  if (!Number.isFinite(nowMs)) return { ready: false, clean: [], bad: [], reason: "no database time" };
  if (!Array.isArray(jobs) || jobs.length === 0) return { ready: false, clean: [], bad: [], reason: "pg_cron jobs not found" };
  if (!Array.isArray(rows) || rows.length === 0) return { ready: false, clean: [], bad: [], reason: "no pg_cron runs read" };
  const end = Math.floor(nowMs / MINUTE) * MINUTE; // start of the running minute: it does not count
  const j = judgeMinutes({ rows, jobs, fromMs: end - CLEAN_MINUTES * MINUTE, toMs: end });
  if (!j.ok) return { ready: false, clean: [], bad: [], reason: "pg_cron runs unreadable" };
  const ready = j.bad.length === 0 && j.clean.length === CLEAN_MINUTES;
  return { ready, clean: j.clean, bad: j.bad, reason: ready ? `${CLEAN_MINUTES} clean minutes` : `bad minutes ${j.bad.join(", ")}` };
}

/**
 * Log only: the bad minutes between `from` and `to` (every whole minute that started at or after `from` and ended by
 * `to`; a minute cut by `from` counts too, so a stall at the very start is not hidden).
 * @param {{ rows: unknown, jobs: number[], from: string, to: string, error?: string }} input
 * @returns {{ ok: boolean, minutes: number, bad: string[] }}
 */
export function windowMinutes({ rows, jobs, from, to, error }) {
  const f = toMs(from);
  const t = toMs(to);
  if (!Number.isFinite(f) || !Number.isFinite(t)) return { ok: false, minutes: 0, bad: [] };
  const end = Math.floor(t / MINUTE) * MINUTE;
  const j = judgeMinutes({ rows, jobs, fromMs: f, toMs: end, error });
  if (!j.ok) return { ok: false, minutes: 0, bad: [] };
  return { ok: true, minutes: j.clean.length + j.bad.length, bad: j.bad };
}

/**
 * SMK-HOST-LAG, log only: judge the minutes around the click paths from two reads, REREAD_SECONDS apart (exactly one
 * re-read, no loop). The second read is the better one: it sees the minute the paths ended in and the one after it (R6
 * window 15: the stall showed there), and it usually lies outside a stall that swallowed the first read (window 12). If
 * it fails, the first read stands. A minute a read could not have seen finished is unreadable, never «not bad».
 * @param {{ checked: string, from: string, to: string,
 *           query: (since: string) => Promise<{ error?: string, now?: string, jobs?: number[], rows?: unknown }>,
 *           sleep?: (ms: number) => Promise<void> }} input
 * @returns {Promise<{ paths: ReturnType<typeof windowMinutes>, gap: ReturnType<typeof windowMinutes>, after: ReturnType<typeof windowMinutes>, read: 0 | 1 | 2 }>}
 *   read: the read the figures come from (0 = none)
 */
export async function windowReport({ checked, from, to, query, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  const none = { ok: false, minutes: 0, bad: [] };
  const since = ISO.test(checked) ? checked : from;
  if (!ISO.test(since) || !ISO.test(from) || !ISO.test(to)) return { paths: none, gap: none, after: none, read: 0 };
  const sinceIso = new Date(toMs(since) - MINUTE).toISOString();
  const readOnce = async () => {
    try {
      const q = await query(sinceIso);
      return q && !q.error && Array.isArray(q.jobs) && q.jobs.length > 0 && Array.isArray(q.rows) && Number.isFinite(toMs(q.now)) ? q : null;
    } catch {
      return null;
    }
  };
  const first = await readOnce();
  await sleep(REREAD_SECONDS * 1000);
  const second = await readOnce();
  const q = second ?? first;
  if (!q) return { paths: none, gap: none, after: none, read: 0 };
  /** Like windowMinutes, but only when the read happened after the last judged minute had ended. */
  const judged = (a, b) => (Math.floor(toMs(b) / MINUTE) * MINUTE <= toMs(q.now) ? windowMinutes({ rows: q.rows, jobs: q.jobs, from: a, to: b }) : none);
  const end = Math.floor(toMs(to) / MINUTE) * MINUTE; // start of the minute the paths ended in (not in `paths`)
  return {
    paths: judged(from, to),
    gap: ISO.test(checked) ? judged(checked, from) : none,
    after: judged(new Date(end).toISOString(), new Date(end + 2 * MINUTE).toISOString()),
    read: second ? 2 : 1,
  };
}

/**
 * Parse the one JSON line the query prints: { now, jobs: [{ jobid, jobname }], rows: [...] }. Fail closed: both job
 * names must be present exactly once, otherwise `jobs` is empty (never ready).
 */
export function parseQueryOutput(text) {
  try {
    const o = JSON.parse(String(text ?? "").trim());
    const jobs = Array.isArray(o?.jobs) ? o.jobs : [];
    const ids = JOB_NAMES.map((n) => jobs.filter((x) => x?.jobname === n));
    const ok = ids.every((m) => m.length === 1 && Number.isInteger(m[0].jobid));
    return { now: typeof o?.now === "string" ? o.now : "", jobs: ok ? ids.map((m) => m[0].jobid) : [], rows: Array.isArray(o?.rows) ? o.rows : [] };
  } catch {
    return { now: "", jobs: [], rows: [], error: "unparsable output" };
  }
}

/** Same project check as the `ci` `staging` job: the URL must name the navora-staging project ref (never prod). */
export function stagingUrl(url, ref) {
  if (!/^[a-z0-9]{20}$/.test(ref ?? "")) return false;
  const u = String(url ?? "");
  return u.includes(`postgres.${ref}:`) || u.includes(`@db.${ref}.supabase.co`);
}

/**
 * Run HOST_QUERY with psql (read-only transaction in the query text), since = ISO time. Never throws.
 * @param {string} since
 * @param {Record<string, string | undefined>} [env]
 */
export function runQuery(since, env = process.env) {
  const url = env.STAGING_DB_URL ?? "";
  const query = env.HOST_QUERY ?? "";
  if (!url) return { error: "STAGING_DB_URL not set" };
  if (!stagingUrl(url, env.STAGING_PROJECT_REF ?? "")) return { error: "STAGING_DB_URL does not name the project navora-staging" };
  if (!/begin transaction read only/i.test(query)) return { error: "HOST_QUERY is not a read-only transaction" };
  if (!ISO.test(since)) return { error: "bad since" };
  const r = spawnSync("psql", [url, "-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1", "-v", `since=${since}`, "-f", "-"], {
    input: query,
    encoding: "utf8",
    timeout: 25_000,
    env: { PATH: env.PATH ?? "/usr/bin:/bin", PGCONNECT_TIMEOUT: "10", PGAPPNAME: "staging-smoke-host-ready" },
  });
  if (r.error || r.status !== 0) return { error: `psql exit ${r.status ?? "none"}${r.error ? " (timeout or spawn error)" : ""}` };
  const line = String(r.stdout).split("\n").map((s) => s.trim()).filter((s) => s.startsWith("{")).pop() ?? "";
  return parseQueryOutput(line);
}

/**
 * Poll until ready or the deadline. Injected clock, sleep and query for the unit test.
 * @returns {Promise<{ ready: boolean, clean: string[], bad: string[], waitedSeconds: number, polls: number, reason: string, checkedAt: string }>}
 */
export async function pollReady({ query, nowMs = () => Date.now(), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), maxWaitMs = MAX_WAIT_MINUTES * MINUTE, pollMs = POLL_SECONDS * 1000, log = () => {} }) {
  const t0 = nowMs();
  let polls = 0;
  let last = { ready: false, clean: [], bad: [], reason: "not checked" };
  const seenBad = new Set();
  for (;;) {
    polls += 1;
    const since = new Date(nowMs() - (CLEAN_MINUTES + 3) * MINUTE).toISOString();
    let q;
    try {
      q = await query(since);
    } catch {
      q = { error: "query threw" };
    }
    last = q?.error ? { ready: false, clean: [], bad: [], reason: q.error } : hostReady({ rows: q.rows, jobs: q.jobs, now: q.now });
    for (const b of last.bad) seenBad.add(b);
    log(`poll ${polls}: ${last.ready ? "ready" : "not ready"} (${last.reason})`);
    const waited = nowMs() - t0;
    if (last.ready) {
      return { ...last, bad: [...seenBad], waitedSeconds: Math.round(waited / 1000), polls, checkedAt: q.now || new Date(nowMs()).toISOString() };
    }
    if (waited + pollMs > maxWaitMs) {
      return { ...last, ready: false, bad: [...seenBad], waitedSeconds: Math.round(waited / 1000), polls, checkedAt: new Date(nowMs()).toISOString() };
    }
    await sleep(pollMs);
  }
}

function out(env, text) {
  if (!env.GITHUB_OUTPUT) return;
  try {
    appendFileSync(env.GITHUB_OUTPUT, text);
  } catch {
    // the log line carries the result; a missing output reads as «not ready» downstream (fail closed)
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

async function main(args, env = process.env) {
  if (args[0] === "check") {
    const r = await pollReady({ query: async (since) => runQuery(since, env), log: (s) => console.log(s) });
    const bad = r.bad.length ? r.bad.join(", ") : "none";
    if (r.ready) {
      console.log(`::notice title=host readiness::Host bereit: ${CLEAN_MINUTES} saubere pg_cron-Minuten ${r.clean.join(", ")} UTC; gewartet ${r.waitedSeconds} s (${r.polls} Abfragen); schlechte Minuten während des Wartens: ${bad}`);
    } else {
      console.log(`::warning title=host readiness::Host nicht bereit (pg_cron), kein R6-Fenster, kein Liefernachweis: nach ${r.waitedSeconds} s (${r.polls} Abfragen) keine ${CLEAN_MINUTES} sauberen Minuten; schlechte Minuten UTC: ${bad}; letzter Grund: ${r.reason}`);
    }
    out(env, `ready=${r.ready ? "yes" : "no"}\nclean=${r.clean.join(", ")}\nbad=${r.bad.join(", ")}\nwaited=${r.waitedSeconds}\nchecked_at=${r.checkedAt}\n`);
    summary(env, `### host readiness (pg_cron on navora-staging)\n\nready=${r.ready ? "yes" : "no"}; clean=${r.clean.join(", ") || "none"}; bad=${bad}; waited=${r.waitedSeconds} s\n`);
    return;
  }
  if (args[0] === "window") {
    const checked = env.HOST_CHECKED_AT ?? "";
    const from = env.PATHS_FROM ?? "";
    const to = env.PATHS_TO ?? "";
    const { paths, gap, after, read } = await windowReport({ checked, from, to, query: async (since) => runQuery(since, env) });
    const fmt = (w) => (w.ok ? `${w.bad.length} of ${w.minutes} minutes bad${w.bad.length ? ` (${w.bad.join(", ")} UTC)` : ""}` : "unreadable");
    // Log only (brief, «After the paths»): a red path inside a bad minute stays red; this line changes no verdict.
    console.log(`::notice title=host minutes (log only)::pg_cron during the click paths ${from || "?"} → ${to || "?"}: ${fmt(paths)}; between the readiness check and the paths: ${fmt(gap)}; the minute the paths ended in and the next one: ${fmt(after)}; read ${read} of 2. Log only, changes no verdict.`);
    summary(env, `### pg_cron minutes during the click paths (log only)\n\npaths: ${fmt(paths)}\ngap after the readiness check: ${fmt(gap)}\nminute of the end and the next one: ${fmt(after)}\nread ${read} of 2\n`);
    return;
  }
  console.error("usage: staging-smoke-host-ready.mjs check|window");
  process.exitCode = 2;
}

if (import.meta.url === `file://${process.argv[1]}`) await main(process.argv.slice(2));
