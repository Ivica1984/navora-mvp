#!/usr/bin/env node
// STAB1 scope (e) (brief docs/agents/briefs/STAB1.md, founder FE-099 (2), ADR-222 point 7): after every push to
// recovery/main, `staging-smoke` must click the proven paths on navora-staging — but only once that commit is really
// there. Two preconditions, both read only from the GitHub API and the public /api/version endpoint:
//   1. the `ci` push run on the merge commit has finished and its `staging` job (migrations → navora-staging) is green;
//   2. Render serves that commit or a later commit of recovery/main.
// STG-SMOKE-1: with `--ci-only` only precondition 1 is awaited (used by `staging-version`, which must not compare the
// app with the database before the `staging` job has applied the migrations: race on 448e9c4, run 44995151963).
// The decisions are pure functions (unit test tests/unit/stab1-staging-smoke-after-merge.test.ts); `main()` polls.
// No secret is read here: the GitHub token is the job's own read token, /api/version is public.
// CI-SMOKE-CI-WAIT (ADR-293, brief docs/agents/briefs/CI-SMOKE-CI-WAIT.md): the `ci` wait is no second constant any
// more. Unless WAIT_CI_MINUTES is set by hand, it is read at run time from the checked-out `.github/workflows/ci.yml`
// (the file the `ci` run of the same commit uses): the slowest job the `staging` job needs, plus the `staging` job,
// plus one earlier `staging` job it may queue behind (concurrency group `staging-navora`), plus runner queue slack.
// Both waits run against a wall-clock deadline, so the time the API calls take counts too.
// tests/unit/ci-smoke-ci-wait.test.ts holds the job limits of `staging-version` and `staging-smoke` to this wait.

/** Runner queue slack (minutes) on top of the job limits of `ci`: start of the run, start of the `staging` job. */
export const CI_QUEUE_SLACK_MINUTES = 10;
/** How long the smoke waits for Render to serve the merge commit (minutes), unless WAIT_RENDER_MINUTES is set. */
export const RENDER_WAIT_MINUTES = 20;

/**
 * Jobs of a workflow as text: key → its block (from `  key:` at two spaces to the next job key at two spaces).
 * Only what the budget needs is read: `timeout-minutes` at four spaces and `needs: [..]`.
 * @param {string} yaml
 * @returns {Map<string, {timeout:number, needs:string[]}>}
 */
export function workflowJobs(yaml) {
  const body = String(yaml ?? "").split(/\njobs:\n/)[1] ?? "";
  const jobs = new Map();
  const re = /^  ([a-z][a-z0-9_-]*):\n((?:(?!  [a-z][a-z0-9_-]*:\n)(?:[^\n]*\n|[^\n]+$))*)/gm;
  for (const m of body.matchAll(re)) {
    const block = m[2];
    const timeout = Number(/^    timeout-minutes: (\d+)/m.exec(block)?.[1]);
    const needsLine = /^    needs: \[([^\]]*)\]/m.exec(block)?.[1] ?? "";
    const needs = needsLine.split(",").map((n) => n.trim()).filter(Boolean);
    jobs.set(m[1], { timeout, needs });
  }
  return jobs;
}

/**
 * The longest a `ci` push run on recovery/main can take until its `staging` job has finished (minutes).
 * Throws when ci.yml cannot be read that way (fail closed: the check ends red and says why, it never guesses).
 * @param {string} ciYaml text of .github/workflows/ci.yml
 * @returns {{minutes:number, slowestNeed:string, slowestNeedMinutes:number, stagingMinutes:number, slack:number}}
 */
export function ciBudgetMinutes(ciYaml) {
  const jobs = workflowJobs(ciYaml);
  const staging = jobs.get("staging");
  if (!staging || !Number.isFinite(staging.timeout) || staging.timeout <= 0) {
    throw new Error("ci.yml: no `staging` job with a timeout-minutes; the ci wait cannot be derived");
  }
  if (staging.needs.length === 0) throw new Error("ci.yml: the `staging` job needs no job; the ci wait cannot be derived");
  let slowestNeed = "";
  let slowestNeedMinutes = 0;
  for (const n of staging.needs) {
    const t = jobs.get(n)?.timeout;
    if (!Number.isFinite(t) || t <= 0) throw new Error(`ci.yml: job \`${n}\` (needed by staging) has no timeout-minutes`);
    if (t > slowestNeedMinutes) [slowestNeed, slowestNeedMinutes] = [n, t];
  }
  const minutes = slowestNeedMinutes + 2 * staging.timeout + CI_QUEUE_SLACK_MINUTES;
  return { minutes, slowestNeed, slowestNeedMinutes, stagingMinutes: staging.timeout, slack: CI_QUEUE_SLACK_MINUTES };
}

/**
 * The `ci` wait in minutes: WAIT_CI_MINUTES when set by hand (a positive number), else the budget of ci.yml.
 * @param {string|undefined} envValue
 * @param {() => string} readCiYaml
 */
export function resolveCiWaitMinutes(envValue, readCiYaml) {
  if (envValue !== undefined && envValue !== "") {
    const n = Number(envValue);
    if (!Number.isFinite(n) || n <= 0) throw new Error(`WAIT_CI_MINUTES=${envValue} is not a positive number`);
    return { minutes: n, source: "WAIT_CI_MINUTES" };
  }
  const b = ciBudgetMinutes(readCiYaml());
  return {
    minutes: b.minutes,
    source: `ci.yml: ${b.slowestNeed} ${b.slowestNeedMinutes} + staging ${b.stagingMinutes} + one queued staging ${b.stagingMinutes} + slack ${b.slack}`,
  };
}

/**
 * Poll `step` until it answers something other than «wait» or the wall-clock deadline has passed. The time `step`
 * itself takes counts (the iteration count does not), and the last sleep never runs past the deadline.
 * @template {{state:string}} R
 * @param {{step:() => (R | Promise<R>), minutes:number, intervalS:number,
 *          now?:() => number, sleep:(s:number) => Promise<void>}} o
 * @returns {Promise<{last:R, calls:number}>}
 */
export async function pollUntil({ step, minutes, intervalS, now = Date.now, sleep }) {
  const deadline = now() + minutes * 60_000;
  let calls = 0;
  let last;
  for (;;) {
    last = await step();
    calls += 1;
    if (last.state !== "wait") break;
    const left = deadline - now();
    if (left <= 0) break;
    await sleep(Math.min(intervalS, left / 1000));
  }
  return { last, calls };
}

/**
 * Decide from the `ci` runs on one commit whether the smoke may start.
 * @param {Array<{id:number,name:string,head_branch:string,event:string,status:string,conclusion:string|null}>} runs
 * @param {(runId:number)=>Array<{name:string,status:string,conclusion:string|null}>|null} jobsOf jobs of a run (or null if not read yet)
 * @returns {{state:'wait'|'go'|'fail', reason:string, runId?:number}}
 */
export function decideCi(runs, jobsOf) {
  const ci = (runs ?? [])
    .filter((r) => r.name === "ci" && r.event === "push" && r.head_branch === "recovery/main")
    .sort((a, b) => b.id - a.id)[0];
  if (!ci) return { state: "wait", reason: "no ci push run for this commit yet" };
  if (ci.status !== "completed") return { state: "wait", reason: `ci run ${ci.id} is ${ci.status}`, runId: ci.id };
  const jobs = jobsOf(ci.id);
  if (!jobs) return { state: "wait", reason: `jobs of ci run ${ci.id} not read yet`, runId: ci.id };
  const staging = jobs.find((j) => j.name.startsWith("staging"));
  if (!staging) return { state: "fail", reason: `ci run ${ci.id} has no staging job`, runId: ci.id };
  if (staging.conclusion !== "success") {
    return {
      state: "fail",
      reason: `ci run ${ci.id}: staging job ${staging.conclusion ?? staging.status}; migrations may not be on navora-staging`,
      runId: ci.id,
    };
  }
  return { state: "go", reason: `ci run ${ci.id}: staging job success`, runId: ci.id };
}

/**
 * Decide whether the commit Render serves is the merge commit or a later one.
 * @param {string} want merge commit
 * @param {string} served commit from /api/version (may be empty)
 * @param {(ancestor:string, descendant:string)=>boolean} isAncestor git merge-base --is-ancestor
 * @returns {{state:'wait'|'go', reason:string}}
 */
export function decideServed(want, served, isAncestor) {
  if (!served) return { state: "wait", reason: "/api/version gave no commit (deploy running or instance asleep)" };
  if (served === want) return { state: "go", reason: `Render serves ${served}` };
  let later = false;
  try {
    later = isAncestor(want, served);
  } catch {
    later = false; // served commit not fetched yet, or not on recovery/main: not good enough
  }
  if (later) return { state: "go", reason: `Render serves ${served}, a later commit that contains ${want}` };
  return { state: "wait", reason: `Render still serves ${served}, not ${want}` };
}

async function main() {
  const { execFileSync } = await import("node:child_process");
  const repo = process.env.GITHUB_REPOSITORY;
  const want = process.env.GITHUB_SHA;
  const appUrl = process.env.APP_URL ?? "https://navora-staging.onrender.com";
  const { readFileSync } = await import("node:fs");
  const ciWait = resolveCiWaitMinutes(process.env.WAIT_CI_MINUTES, () => readFileSync(".github/workflows/ci.yml", "utf8"));
  const ciMinutes = ciWait.minutes;
  const renderMinutes = Number(process.env.WAIT_RENDER_MINUTES ?? RENDER_WAIT_MINUTES);
  const ciOnly = process.argv.includes("--ci-only");
  const title = ciOnly ? "staging-version" : "staging-smoke";
  const stopped = ciOnly ? "the app and database versions were not compared" : "the smoke was not started";
  if (!repo || !want) throw new Error("GITHUB_REPOSITORY and GITHUB_SHA are required");
  const gh = (path) => JSON.parse(execFileSync("gh", ["api", path], { encoding: "utf8" }));
  const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));

  console.log(`ci: waiting at most ${ciMinutes} min (${ciWait.source})`);
  const { last: ci } = await pollUntil({
    minutes: ciMinutes,
    intervalS: 60,
    sleep,
    step: () => {
      const runs = gh(`repos/${repo}/actions/runs?head_sha=${want}&event=push&per_page=50`).workflow_runs;
      const d = decideCi(runs, (id) => gh(`repos/${repo}/actions/runs/${id}/jobs?per_page=50`).jobs);
      console.log(`ci: ${d.state} (${d.reason})`);
      return d;
    },
  });
  if (ci.state !== "go") {
    console.log(`::error title=${title} precondition::${ci.state === "wait" ? `after ${ciMinutes} min: ` : ""}${ci.reason}; ${stopped}`);
    process.exit(1);
  }
  // STG-SMOKE-1: `staging-version` only needs the migrations on navora-staging before it compares; it waits for
  // Render itself (and for exactly the merge commit), so it stops here.
  if (ciOnly) {
    console.log(`::notice title=${title}::${ci.reason}; the migrations are on navora-staging`);
    return;
  }

  const isAncestor = (a, d) => {
    execFileSync("git", ["fetch", "--no-tags", "-q", "origin", "recovery/main"]);
    try {
      execFileSync("git", ["merge-base", "--is-ancestor", a, d]);
      return true;
    } catch {
      return false;
    }
  };
  const { last: served } = await pollUntil({
    minutes: renderMinutes,
    intervalS: 30,
    sleep,
    step: async () => {
      let commit = "";
      try {
        const res = await fetch(`${appUrl}/api/version`, { signal: AbortSignal.timeout(20_000) });
        if (res.ok) commit = String((await res.json()).commit ?? "");
      } catch {
        commit = "";
      }
      const d = decideServed(want, commit, isAncestor);
      console.log(`render: ${d.state} (${d.reason})`);
      return d;
    },
  });
  if (served.state !== "go") {
    console.log(`::error title=staging-smoke precondition::after ${renderMinutes} min: ${served.reason}; the smoke was not started`);
    process.exit(1);
  }
  console.log(`::notice title=staging-smoke::${ci.reason}; ${served.reason}; starting the click paths`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => {
    console.log(`::error title=staging-smoke precondition::${e.message}`);
    process.exit(1);
  });
}
