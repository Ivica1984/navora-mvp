#!/usr/bin/env node
// SMK-MORNING (brief docs/agents/briefs/SMK-MORNING.md, trial of three days, approved by `po` 2026-12-17 23:39): after a
// merge into recovery/main the staging click paths start by themselves only if the start lies between 06:00 and 13:00
// Europe/Zurich (13:00 itself is too late). Reason: all 18 long stalls of the staging database between 12 and
// 17 December began while the paths ran, 17 of them in runs started at other times
// (docs/engineering/R6_STALL_ONSET_2026-12-17.md). A strong hint, not a proof.
//
// A start by hand (a `staging-smoke/**` push or workflow_dispatch) is never held back here.
//
//   node scripts/staging-smoke-hours.mjs check     → env GITHUB_EVENT_NAME, GITHUB_REF; prints open=yes|no for
//                                                    $GITHUB_OUTPUT. Read again right before the paths, because the
//                                                    waits for `ci`, Render and the host can take over an hour.
//   node scripts/staging-smoke-hours.mjs closed    → the result of a run outside the hours: own words, exit code 1
//                                                    (never green). Also asks whether the last morning had a run; if
//                                                    not, it opens one issue for that day.
//   node scripts/staging-smoke-hours.mjs morning   → read only, for the `eng` run: did the last finished morning have a
//                                                    run? Prints JSON.
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";

export const HOURS_FROM_MINUTE = 6 * 60; // 06:00 Zurich, included
export const HOURS_TO_MINUTE = 13 * 60; // 13:00 Zurich, not included
const MAIN = "refs/heads/recovery/main";

const ZURICH = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Zurich",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** The Zurich calendar day (YYYY-MM-DD) and minute of day (0–1439) of a moment. */
export function zurichDayMinute(ms) {
  if (!Number.isFinite(ms)) throw new Error("staging-smoke: no valid time");
  const p = Object.fromEntries(ZURICH.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, minute: Number(p.hour) * 60 + Number(p.minute) };
}

export function inHours(ms) {
  const { minute } = zurichDayMinute(ms);
  return minute >= HOURS_FROM_MINUTE && minute < HOURS_TO_MINUTE;
}

/** Only a merge (a push to recovery/main) starts the paths by itself; everything else is a start by hand. */
export const startsByItself = (event, ref) => event === "push" && ref === MAIN;

/** May the click paths start at this moment? */
export const mayStart = (event, ref, ms) => !startsByItself(event, ref) || inHours(ms);

/** The last morning that is over at this moment: today from 13:00, before that yesterday (calendar day, Zurich). */
export function lastMorning(ms) {
  const { day, minute } = zurichDayMinute(ms);
  if (minute >= HOURS_TO_MINUTE) return day;
  const d = new Date(`${day}T12:00:00Z`); // noon: one calendar day back, also when the clocks change
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

const SMOKE_JOB = (name) => typeof name === "string" && name.startsWith("staging smoke (");
const PATHS_STEP = "Click paths on navora-staging";

/** Did the click paths of this run begin in the hours of `day`? A red result counts: the question is only the start. */
export function startedInMorning(jobs, day) {
  return jobs.filter((j) => SMOKE_JOB(j?.name)).some((j) =>
    (j.steps ?? []).some((s) => {
      if (s?.name !== PATHS_STEP || s.conclusion === "skipped" || !s.started_at) return false;
      const ms = Date.parse(s.started_at);
      return Number.isFinite(ms) && zurichDayMinute(ms).day === day && inHours(ms);
    }),
  );
}

/**
 * @param {{ day: string, runs: Array<{ id: number, event: string, created_at: string }> | null,
 *           jobsOf: (id: number) => Array<{ name: string, steps?: Array<object> }> | null }} input
 *   A selection of single paths (workflow_dispatch) is no run for everything merged, so it does not count.
 * @returns {{ day: string, state: "started" | "missed" | "unknown", runId?: number }} unreadable is never «started»
 *   and never «missed».
 */
export function morningState({ day, runs, jobsOf }) {
  if (!Array.isArray(runs)) return { day, state: "unknown" };
  let unread = false;
  for (const r of runs) {
    if (r?.event !== "push") continue;
    const c = zurichDayMinute(Date.parse(r.created_at));
    if (c.day > day || (c.day === day && c.minute >= HOURS_TO_MINUTE)) continue; // created after that morning
    const jobs = jobsOf(r.id);
    if (!Array.isArray(jobs)) unread = true;
    else if (startedInMorning(jobs, day)) return { day, state: "started", runId: r.id };
  }
  return { day, state: unread ? "unknown" : "missed" };
}

export const missedTitle = (day) => `staging-smoke: am ${day} ist zwischen 06:00 und 13:00 kein Rundgang gestartet`;

export function closedMessage(morning) {
  const tail = {
    started: `Am ${morning.day} ist am Morgen ein Rundgang gestartet (Lauf ${morning.runId}).`,
    missed: `Achtung: Am ${morning.day} ist zwischen 06:00 und 13:00 kein Rundgang gestartet.`,
    unknown: `Ob am Morgen des ${morning.day} ein Rundgang gestartet ist, war nicht lesbar.`,
  }[morning.state];
  return `Nicht gelaufen (Uhrzeit): Nach einem Merge starten die Klickpfade nur zwischen 06:00 und 13:00 (Europe/Zurich). Kein Klickpfad ist gelaufen. Kein Fehler der App, aber auch nicht grün: kein Liefernachweis, kein R6-Fenster. Der nächste Lauf am Morgen prüft alles seit dem letzten grünen Lauf. ${tail}`;
}

const gh = (args) => JSON.parse(execFileSync("gh", ["api", ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }));

function readMorning(repo, nowMs) {
  const day = lastMorning(nowMs);
  // Runs wait for each other, so a run created up to a few hours before 06:00 can start its paths in the hours.
  const since = new Date(Date.parse(`${day}T00:00:00Z`) - 3 * 3600_000).toISOString().slice(0, 19) + "Z";
  let runs = [];
  try {
    for (let page = 1; ; page++) {
      const got = gh([`repos/${repo}/actions/workflows/staging-smoke.yml/runs?created=%3E%3D${since}&per_page=100&page=${page}`]).workflow_runs;
      runs.push(...got);
      if (got.length < 100) break;
      if (page === 5) throw new Error("too many runs");
    }
  } catch {
    runs = null;
  }
  const jobsOf = (id) => {
    try {
      return gh([`repos/${repo}/actions/runs/${id}/jobs?per_page=50`]).jobs ?? null;
    } catch {
      return null;
    }
  };
  return morningState({ day, runs, jobsOf });
}

/** One issue per missed morning: none if one with this title exists, open or closed. */
function reportMissed(repo, day, runUrl) {
  const title = missedTitle(day);
  const seen = gh([`repos/${repo}/issues?state=all&labels=agents&sort=created&direction=desc&per_page=100`]);
  if (seen.some((i) => i.title === title)) return;
  const body = `SMK-MORNING: Was seit dem letzten grünen Lauf gemergt wurde, ist auf Staging nicht geprüft. Gefunden von ${runUrl}.\n\nFür \`eng\`: am nächsten Morgen \`node scripts/staging-smoke-daily.mjs\` ausführen und den genannten Befehl starten. Ausserhalb von 06:00 bis 13:00 braucht ein Start von Hand während des Versuchs eine Begründung.`;
  const made = gh([`repos/${repo}/issues`, "-f", `title=${title}`, "-f", `body=${body}`, "-f", "labels[]=agents"]);
  console.log(`issue: ${made.html_url}`);
}

function main([mode]) {
  const e = process.env;
  const repo = e.GITHUB_REPOSITORY || "Ivica1984/navora-mvp";
  const now = Date.now();
  if (mode === "check") {
    process.stdout.write(`open=${mayStart(e.GITHUB_EVENT_NAME, e.GITHUB_REF, now) ? "yes" : "no"}\n`);
  } else if (mode === "morning") {
    process.stdout.write(`${JSON.stringify(readMorning(repo, now))}\n`);
  } else if (mode === "closed") {
    process.exitCode = 1; // first, so that nothing below can make this run green
    const m = readMorning(repo, now);
    const text = closedMessage(m);
    console.log(`::${m.state === "started" ? "warning" : "error"} title=staging-smoke nicht gelaufen (Uhrzeit)::${text}`);
    if (e.GITHUB_STEP_SUMMARY) appendFileSync(e.GITHUB_STEP_SUMMARY, `### staging-smoke: nicht gelaufen (Uhrzeit)\n\n${text}\n\nstate=not-run-hours\nfull=no\n`);
    if (m.state === "missed") reportMissed(repo, m.day, `${e.GITHUB_SERVER_URL}/${repo}/actions/runs/${e.GITHUB_RUN_ID}`);
  } else {
    throw new Error("usage: staging-smoke-hours.mjs check | closed | morning");
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
