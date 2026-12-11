#!/usr/bin/env node
// SMK-WINDOW (iii), option A (contract approved by `po` 2026-12-11 04:39 on #2468): a standing `eng` duty. An `eng` run
// between 02:20 and 18:00 Zurich that finds no full smoke yet today for the newest `recovery/main` head pushes
// `staging-smoke/daily-<YYYY-MM-DD>` to that head (GitHub runs `schedule:` only on the default branch `main`, which is
// not touched). This script decides «already done today» with a fixed table (fail closed: anything unreadable → no
// push, the run reports it):
//   outside-hours ⇐ now is before 02:20 or after 18:00 Zurich
//   done          ⇐ a staging-smoke run on the head, created today (Zurich), has its job «staging smoke full
//                   evidence» green (full=yes: every path ran and is green); a run from before SMK-WINDOW has no such
//                   job and counts with its click-path job green (then a window gap failed the job)
//   running       ⇐ otherwise, a staging-smoke run on the head created today is queued or in progress (wait for it)
//   push          ⇐ otherwise (no run today, or only runs with full=no, red, skipped or cancelled)
// It never pushes itself; it prints the decision and, for `push`, the one git command the `eng` run executes. The
// daily branch only moves forward (recovery/main grows by merge commits); never force-pushed.
//   node scripts/staging-smoke-daily.mjs [<head sha>]   → env GITHUB_REPOSITORY or `gh` default; prints JSON
import { execFileSync } from "node:child_process";
import { clickedFull } from "./staging-smoke-scope.mjs";

export const DAY_FROM_MINUTE = 2 * 60 + 20; // 02:20 Zurich, the earliest window start of the click paths (path 23)
export const DAY_TO_MINUTE = 18 * 60; // 18:00 Zurich, so a full run of about 50 min ends inside every path window

const zurich = (ms) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Zurich",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(ms));
  const get = (t) => parts.find((p) => p.type === t)?.value ?? "";
  return { day: `${get("year")}-${get("month")}-${get("day")}`, minute: Number(get("hour")) * 60 + Number(get("minute")) };
};

/** The Zurich calendar day (YYYY-MM-DD) and minute of day of a moment. */
export function zurichDayMinute(ms) {
  if (!Number.isFinite(ms)) throw new Error("staging-smoke-daily: no valid time");
  return zurich(ms);
}

export const dailyBranch = (day) => `staging-smoke/daily-${day}`;

const SHA = /^[0-9a-f]{40}$/;

/**
 * @param {{ nowMs: number, head: string,
 *           runs: Array<{ id: number, event: string, head_sha: string, created_at: string, status: string, conclusion: string | null,
 *                         jobs?: Array<{ name: string, conclusion: string | null }> | null }> }} input
 *   runs: staging-smoke workflow runs (any branch); jobs null = unreadable.
 * @returns {{ action: "outside-hours" | "done" | "running" | "push" | "unknown", day: string, why: string,
 *             branch?: string, runId?: number }}
 */
export function decideDaily({ nowMs, head, runs }) {
  const now = zurichDayMinute(nowMs);
  const day = now.day;
  if (!SHA.test(head ?? "")) return { action: "unknown", day, why: "head of recovery/main unreadable (no push)" };
  if (now.minute < DAY_FROM_MINUTE || now.minute > DAY_TO_MINUTE) {
    return { action: "outside-hours", day, why: "outside 02:20–18:00 Zurich: the duty runs only inside these hours" };
  }
  if (!Array.isArray(runs)) return { action: "unknown", day, why: "staging-smoke runs unreadable (no push)" };
  // push runs only (recovery/main or staging-smoke/**): a manual selection (workflow_dispatch) is never a full smoke
  const today = runs.filter(
    (r) => r && r.event === "push" && r.head_sha === head && zurichDayMinute(Date.parse(r.created_at)).day === day,
  );
  for (const r of today) {
    if (r.status !== "completed") continue;
    if (r.jobs === null || r.jobs === undefined) return { action: "unknown", day, why: `jobs of run ${r.id} unreadable (no push)` };
    // same rule as the scope base: the full evidence job green (a run from before SMK-WINDOW: click-path job green)
    if (clickedFull(r.jobs)) {
      return { action: "done", day, runId: r.id, why: `full smoke today on ${head.slice(0, 8)}: run ${r.id}` };
    }
  }
  const open = today.find((r) => r.status !== "completed");
  if (open) return { action: "running", day, runId: open.id, why: `run ${open.id} on ${head.slice(0, 8)} is ${open.status}; wait for its verdict` };
  return {
    action: "push",
    day,
    branch: dailyBranch(day),
    why: today.length
      ? `no full smoke today on ${head.slice(0, 8)} (${today.length} run(s) today, none with full=yes)`
      : `no staging-smoke run today on ${head.slice(0, 8)}`,
  };
}

function main([headArg]) {
  const repo = process.env.GITHUB_REPOSITORY || "Ivica1984/navora-mvp";
  const gh = (path) => JSON.parse(execFileSync("gh", ["api", path], { encoding: "utf8" }));
  let head = headArg ?? "";
  let runs = null;
  try {
    if (!head) head = gh(`repos/${repo}/commits/recovery/main`).sha;
    const got = gh(`repos/${repo}/actions/workflows/staging-smoke.yml/runs?head_sha=${head}&per_page=50`).workflow_runs ?? [];
    runs = got.map((r) => {
      let jobs = null;
      if (r.status === "completed") {
        try {
          jobs = gh(`repos/${repo}/actions/runs/${r.id}/jobs?per_page=50`).jobs ?? null;
        } catch {
          jobs = null;
        }
      }
      return { id: r.id, event: r.event, head_sha: r.head_sha, created_at: r.created_at, status: r.status, conclusion: r.conclusion, jobs };
    });
  } catch {
    runs = null;
  }
  const d = decideDaily({ nowMs: Date.now(), head, runs });
  const out = { ...d, head };
  if (d.action === "push") out.command = `git push origin ${head}:refs/heads/${d.branch}`;
  process.stdout.write(`${JSON.stringify(out)}\n`);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
