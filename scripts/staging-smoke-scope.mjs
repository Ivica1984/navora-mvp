#!/usr/bin/env node
// STAB1-F2 (PERF1 scope (4)): a merge into recovery/main that changes only documentation starts no staging click paths.
// The app and the database on navora-staging are unchanged by such a merge, so a smoke would only repeat the previous
// one and add load and orders to staging. Every other push, and every manual start, runs the smoke (fail open to RUN:
// any doubt, an unreadable diff or an empty file list, runs it).
//
// STG-SMOKE-1 (AI1 contract item 0, 2026-11-22): the diff is taken against the newest commit of recovery/main whose
// click paths last ran green (job «staging smoke …» conclusion success, on a recovery/main push or a
// `staging-smoke/**` push), not against `^1`. Reason: the `staging-smoke` concurrency group replaces a pending run by
// a newer one, so the run of a code merge (448e9c4) was cancelled and the next run (docs-only merge 4310526) skipped
// the click paths: the code merge was never smoked automatically. With the base «last green smoke» a skipped or
// cancelled code merge is carried into the next run. No green base found, or anything unreadable → run.
// SMK-WINDOW: a run with full=no (paths left out by their day window) is never a base (clickedFull below).
// SMK-MORNING: a merge that needs the click paths gets run=false, hours=closed outside 06:00–13:00 Zurich
// (scripts/staging-smoke-hours.mjs). That is no docs-only skip: the job `outside-hours` then says so and is not green.
// SMK-SCOPE-DOCS (brief docs/agents/briefs/SMK-SCOPE-DOCS.md, approved by `po` 2026-12-26 09:39 with P1 to P4): a
// docs-only merge in the morning window does not click again when the same app code was already clicked in that window,
// green or red (pickCovered below). It then prints run=false and covered=<run id>; the job `covered` repeats that run's
// verdict: green only if that run's full evidence job was green, red if its click-path job was red. A red morning
// therefore never turns green by a docs merge, and full=yes is never claimed for this commit. Any doubt clicks as today.
//   node scripts/staging-smoke-scope.mjs <event> <ref> <sha>   → prints run=true|false, hours=open|closed and, for a
//                                                                covered run, covered=, covered_sha=, covered_verdict=
//   node scripts/staging-smoke-scope.mjs covered               → env COVERED_RUN, COVERED_SHA, COVERED_VERDICT: the
//                                                                carried verdict in own words; exit 1 unless green
import { execFileSync } from "node:child_process";
import { inHours, mayStart, zurichDayMinute } from "./staging-smoke-hours.mjs";

/** Documentation only: under docs/, or a Markdown file anywhere. Code, tests, workflows, migrations are never docs. */
export function isDocsOnly(files) {
  if (!Array.isArray(files) || files.length === 0) return false;
  return files.every((f) => typeof f === "string" && f.length > 0 && (f.startsWith("docs/") || f.endsWith(".md")));
}

export function decide(event, ref, files) {
  if (event !== "push" || ref !== "refs/heads/recovery/main") return { run: true, why: "not a merge into recovery/main" };
  if (isDocsOnly(files)) return { run: false, why: `docs-only since the last green smoke (${files.length} file(s)): no click paths` };
  return { run: true, why: "since the last green smoke, code, tests, workflows or migrations changed (or the base is unknown)" };
}

/** SMK-MORNING: the decision above plus the hours. `hours` is «closed» only when paths are needed but may not start now. */
export function decideAt(event, ref, files, nowMs) {
  const d = decide(event, ref, files);
  if (!d.run || mayStart(event, ref, nowMs)) return { ...d, hours: "open" };
  return { run: false, hours: "closed", why: `${d.why}; outside 06:00–13:00 Zurich: the next morning run covers it` };
}

/** The job of a staging-smoke run that clicks the paths (the scope and notify jobs never count). */
const SMOKE_JOB = (name) => typeof name === "string" && name.startsWith("staging smoke (");
/** SMK-WINDOW (ii): the job that succeeds only when every path ran and is green (full=yes). */
export const FULL_JOB = (name) => typeof name === "string" && name.startsWith("staging smoke full evidence");

/**
 * SMK-WINDOW: did this run's click paths all run green? Since SMK-WINDOW a run whose paths were partly left out by
 * their day window succeeds with full=no, so it is not «clicked green» for the base: the run must have its full
 * evidence job green. A run from before SMK-WINDOW has no such job; there a successful click-path job was full
 * (the window gap failed the job then), so the old rule stands for it.
 * @param {Array<{name:string,conclusion:string|null}>} jobs
 */
export function clickedFull(jobs) {
  if (!Array.isArray(jobs) || !jobs.some((j) => SMOKE_JOB(j?.name) && j.conclusion === "success")) return false;
  const full = jobs.filter((j) => FULL_JOB(j?.name));
  return full.length === 0 ? true : full.some((j) => j.conclusion === "success");
}

/**
 * Pick the base commit: the newest successful staging-smoke run whose click-path job really ran green and whose
 * commit is an ancestor of `sha` (and not `sha` itself). Runs on `staging-smoke/**` count: they click the same paths
 * on a commit of recovery/main. A run whose click-path job was skipped (docs-only), cancelled or red never counts.
 * @param {Array<{id:number,head_sha:string,head_branch:string,event:string,conclusion:string|null}>} runs newest first
 * @param {(runId:number)=>Array<{name:string,conclusion:string|null}>|null} jobsOf jobs of a run, null if unreadable
 * @param {(ancestor:string, descendant:string)=>boolean} isAncestor
 * @param {string} sha the commit this run checks
 * @returns {{base:string|null, runId?:number, why:string}}
 */
export function pickBase(runs, jobsOf, isAncestor, sha) {
  for (const r of runs ?? []) {
    if (!r || r.conclusion !== "success" || r.event !== "push" || !r.head_sha || r.head_sha === sha) continue;
    if (r.head_branch !== "recovery/main" && !String(r.head_branch ?? "").startsWith("staging-smoke/")) continue;
    let ancestor = false;
    try {
      ancestor = isAncestor(r.head_sha, sha);
    } catch {
      ancestor = false;
    }
    if (!ancestor) continue;
    const jobs = jobsOf(r.id);
    if (!jobs) return { base: null, why: `jobs of run ${r.id} unreadable` }; // doubt → no base → run
    if (clickedFull(jobs)) {
      return { base: r.head_sha, runId: r.id, why: `last green smoke: run ${r.id} on ${r.head_sha}` };
    }
  }
  return { base: null, why: "no green smoke on an ancestor found" };
}

/** The step of the click-path job that runs the paths (skipped when the host was not ready or outside the hours). */
const PATHS_STEP = "Click paths on navora-staging";
const MAIN = "refs/heads/recovery/main";

/**
 * SMK-SCOPE-DOCS: did the paths of this run really start, and with which verdict? Only a click-path job that ended
 * `success` or `failure` and whose paths step ran (not skipped, not cancelled) counts. Verdict «green» needs the full
 * evidence job green (clickedFull); «red» is a click-path job that failed. A green job with full=no (paths left out by
 * their day window) is no clear verdict: null, so the push clicks as today.
 * @param {Array<{name:string,conclusion:string|null,steps?:Array<{name:string,conclusion:string|null,started_at?:string|null}>}>|null} jobs
 * @returns {{startedMs:number, verdict:"green"|"red"}|null}
 */
export function clickedRun(jobs) {
  if (!Array.isArray(jobs)) return null;
  const smoke = jobs.filter((j) => SMOKE_JOB(j?.name));
  if (smoke.length !== 1) return null; // none, or an unexpected shape: doubt
  const job = smoke[0];
  if (job.conclusion !== "success" && job.conclusion !== "failure") return null;
  const step = (job.steps ?? []).find((s) => s?.name === PATHS_STEP);
  if (!step || (step.conclusion !== "success" && step.conclusion !== "failure") || !step.started_at) return null;
  const startedMs = Date.parse(step.started_at);
  if (!Number.isFinite(startedMs)) return null;
  if (job.conclusion === "failure") return { startedMs, verdict: "red" };
  return clickedFull(jobs) ? { startedMs, verdict: "green" } : null;
}

/** Same Zurich morning window: same calendar day, both moments in 06:00 to 13:00. Unreadable → false. */
export function sameWindow(aMs, bMs) {
  try {
    return inHours(aMs) && inHours(bMs) && zurichDayMinute(aMs).day === zurichDayMinute(bMs).day;
  } catch {
    return false;
  }
}

/**
 * SMK-SCOPE-DOCS rule 1: is this push covered by an earlier click-path run in the same window on the same app code?
 * Takes the newest earlier run whose paths really started (clickedRun); runs without started paths (docs skips,
 * host not ready, outside the hours, cancelled) are passed over. Covered only if (a) this push against its first parent
 * is docs-only, (b) that run's commit is an ancestor and the diff from it to this commit is docs-only, (c) its paths
 * started in the same Zurich morning window as now. Anything unreadable or any other case → not covered (run).
 * @param {{ runs: Array<{id:number,head_sha:string,head_branch:string,event:string,status?:string,conclusion:string|null}>|null,
 *           jobsOf:(runId:number)=>Array<object>|null, isAncestor:(a:string,d:string)=>boolean,
 *           diffFiles:(from:string,to:string)=>string[]|null, sha:string, nowMs:number }} input  runs newest first
 * @returns {{covered:number|null, sha?:string, verdict?:"green"|"red", why:string}}
 */
export function pickCovered({ runs, jobsOf, isAncestor, diffFiles, sha, nowMs }) {
  const no = (why) => ({ covered: null, why });
  if (!Array.isArray(runs) || typeof sha !== "string" || !sha) return no("earlier runs unreadable");
  if (!sameWindow(nowMs, nowMs)) return no("now is outside 06:00–13:00 Zurich");
  let own = null;
  try {
    own = diffFiles(`${sha}^1`, sha);
  } catch {
    own = null;
  }
  if (!isDocsOnly(own)) return no("this push against its first parent is not docs-only (or unreadable)");
  for (const r of runs) {
    if (!r || r.event !== "push" || !r.head_sha || r.head_sha === sha) continue;
    if (r.status !== undefined && r.status !== "completed") continue;
    if (r.conclusion !== "success" && r.conclusion !== "failure") continue; // cancelled or skipped: no verdict
    if (r.head_branch !== "recovery/main" && !String(r.head_branch ?? "").startsWith("staging-smoke/")) continue;
    let ancestor = false;
    try {
      ancestor = isAncestor(r.head_sha, sha);
    } catch {
      ancestor = false;
    }
    if (!ancestor) continue;
    const jobs = jobsOf(r.id);
    if (!Array.isArray(jobs)) return no(`jobs of run ${r.id} unreadable`);
    const c = clickedRun(jobs);
    if (!c) continue; // its paths did not start (or no clear verdict): look further back
    if (!sameWindow(c.startedMs, nowMs)) return no(`newest clicked run ${r.id} is not in this morning window`);
    let between = null;
    try {
      between = diffFiles(r.head_sha, sha);
    } catch {
      between = null;
    }
    if (!isDocsOnly(between)) return no(`since run ${r.id} on ${r.head_sha} more than docs changed (or unreadable)`);
    return { covered: r.id, sha: r.head_sha, verdict: c.verdict, why: `same code clicked this window: run ${r.id} on ${r.head_sha}, ${c.verdict}` };
  }
  return no("no earlier clicked run on an ancestor");
}

/**
 * The whole scope decision of a push: STG-SMOKE-1 and SMK-MORNING as before (decideAt); only when that says «click
 * now» may SMK-SCOPE-DOCS replace it by a covered run. Manual starts are never covered (rule 4).
 * @returns {{run:boolean, hours:"open"|"closed", why:string, covered?:number, coveredSha?:string, coveredVerdict?:"green"|"red"}}
 */
export function decideWithCover(event, ref, files, nowMs, cover) {
  const d = decideAt(event, ref, files, nowMs);
  if (!d.run || event !== "push" || ref !== MAIN || !cover || !Number.isInteger(cover.covered)) return d;
  if (cover.verdict !== "green" && cover.verdict !== "red") return d;
  return {
    run: false,
    hours: "open",
    why: `docs-only; ${cover.why}: no second click-path run in this window`,
    covered: cover.covered,
    coveredSha: cover.sha,
    coveredVerdict: cover.verdict,
  };
}

/** The `$GITHUB_OUTPUT` lines of a decision. */
export function outputLines(d) {
  const lines = [`run=${d.run}`, `hours=${d.hours}`];
  if (Number.isInteger(d.covered)) lines.push(`covered=${d.covered}`, `covered_sha=${d.coveredSha ?? ""}`, `covered_verdict=${d.coveredVerdict}`);
  return `${lines.join("\n")}\n`;
}

/**
 * SMK-SCOPE-DOCS rule 2: the carried verdict in own words. Green only for «green»; anything else is red (exit 1).
 * It never says full=yes for this commit: that belongs to the covered run.
 * @returns {{ok:boolean, text:string}}
 */
export function coveredMessage({ run, sha, verdict }) {
  const id = /^\d+$/.test(String(run ?? "")) ? String(run) : "?";
  const at = typeof sha === "string" && /^[0-9a-f]{7,40}$/.test(sha) ? sha.slice(0, 8) : "?";
  const head = `Click paths already ran this window on the same app code: run ${id} on ${at}. This docs-only merge started no second run.`;
  if (verdict === "green" && id !== "?") {
    return { ok: true, text: `${head} Carried verdict: green (every path ran green in run ${id}; that evidence belongs to run ${id}, not to this commit).` };
  }
  if (verdict === "red" && id !== "?") {
    return { ok: false, text: `${head} Carried verdict: red (the click paths of run ${id} were red). A docs merge does not make a red morning green.` };
  }
  return { ok: false, text: `${head} Carried verdict unreadable (${String(verdict ?? "missing")}): red, never green.` };
}

function main([event, ref, sha]) {
  if (event === "covered") {
    const m = coveredMessage({ run: process.env.COVERED_RUN, sha: process.env.COVERED_SHA, verdict: process.env.COVERED_VERDICT });
    console.log(m.text);
    if (!m.ok) {
      console.log(`::error title=staging smoke (carried)::${m.text}`);
      process.exit(1);
    }
    return;
  }
  let files = [];
  let baseWhy = "";
  let cover = null;
  if (event === "push" && ref === MAIN) {
    try {
      const repo = process.env.GITHUB_REPOSITORY;
      if (!repo) throw new Error("GITHUB_REPOSITORY missing");
      const gh = (path) => JSON.parse(execFileSync("gh", ["api", path], { encoding: "utf8" }));
      const runs = [];
      for (let page = 1; page <= 3; page++) {
        const got = gh(`repos/${repo}/actions/workflows/staging-smoke.yml/runs?status=success&per_page=50&page=${page}`).workflow_runs ?? [];
        runs.push(...got);
        if (got.length < 50) break;
      }
      runs.sort((a, b) => b.id - a.id);
      const isAncestor = (a, d) => {
        try {
          execFileSync("git", ["merge-base", "--is-ancestor", a, d], { stdio: "ignore" });
          return true;
        } catch {
          return false;
        }
      };
      const jobsOf = (id) => {
        try {
          return gh(`repos/${repo}/actions/runs/${id}/jobs?per_page=50`).jobs ?? null;
        } catch {
          return null;
        }
      };
      const b = pickBase(runs, jobsOf, isAncestor, sha);
      baseWhy = b.why;
      if (b.base) {
        files = execFileSync("git", ["diff", "--name-only", b.base, sha], { encoding: "utf8" }).split("\n").filter(Boolean);
      }
      // SMK-SCOPE-DOCS: earlier runs with any end (a red click run counts), newest first.
      try {
        const done = gh(`repos/${repo}/actions/workflows/staging-smoke.yml/runs?status=completed&per_page=50`).workflow_runs ?? null;
        if (Array.isArray(done)) done.sort((a, b2) => b2.id - a.id);
        const diffFiles = (from, to) => {
          try {
            return execFileSync("git", ["diff", "--name-only", from, to], { encoding: "utf8" }).split("\n").filter(Boolean);
          } catch {
            return null;
          }
        };
        cover = pickCovered({ runs: done, jobsOf, isAncestor, diffFiles, sha, nowMs: Date.now() });
        baseWhy += `; cover: ${cover.why}`;
      } catch (e) {
        cover = null; // unreadable → run
        baseWhy += `; cover unreadable (${e instanceof Error ? e.message.split("\n")[0] : "error"})`;
      }
    } catch (e) {
      baseWhy = `base unreadable (${e instanceof Error ? e.message.split("\n")[0] : "error"})`;
      files = []; // unreadable → run
      cover = null;
    }
  }
  const d = decideWithCover(event, ref, files, Date.now(), cover);
  console.error(`staging-smoke scope: run=${d.run} (${d.why})${baseWhy ? `; ${baseWhy}` : ""}`);
  process.stdout.write(outputLines(d));
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
