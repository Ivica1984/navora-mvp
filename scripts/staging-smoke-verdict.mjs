#!/usr/bin/env node
// STG-SMOKE-3 (b) (brief docs/agents/briefs/STG-SMOKE-3.md, PO 2026-11-27 06:39): the verdict of the staging click
// paths. Since 26.11. every red `staging-smoke` run was of one class: Render switched to a newer commit while the
// paths ran (mostly a docs-only merge), and a person had to restart and explain it. The workflow now runs the paths
// with `continue-on-error`, records the commit Render serves before (SERVED_BEFORE) and after (SERVED_AFTER), and runs
// exactly one `--last-failed` rerun only when the paths were red AND both values are known AND they differ. This script
// decides the job (fixed decision table, no heuristics):
//   green  ⇐ (i) the first run is green and no rerun ran, or
//              (ii) a deploy change is proven, the first run named ≥ 1 failed path and the one rerun is green
//                   (then a ::warning and a summary line: «green after one rerun of N failed paths; deploy …»);
//   red    ⇐ everything else: red without a change, a red rerun, an empty before/after value, a rerun that ran
//              without a proven change, an unknown outcome (fail closed).
// N is the size of Playwright's own `--last-failed` set from the first run (`.last-run.json`: failed tests plus the
// tests a serial group did not run after a failure), read before the rerun overwrites it.
//   node scripts/staging-smoke-verdict.mjs count   → prints N (or nothing when unreadable)
//   node scripts/staging-smoke-verdict.mjs names <report.json> → SMK-WINDOW: the path labels of the --last-failed set
//                                                     («path 25, path 26»), read from the first run's JSON report
//   node scripts/staging-smoke-verdict.mjs         → env PATHS_OUTCOME, RERUN_OUTCOME, SERVED_BEFORE, SERVED_AFTER,
//                                                     FAILED_PATHS, PRECONDITION_MISSING, PRECONDITION_PATHS,
//                                                     OUTSIDE_PATHS, SELECTED_PATHS, RERUN_PATHS; exits 1 unless
//                                                     green, green-selected or not-run-window; writes
//                                                     state=<green|green-selected|red|precondition-missing|
//                                                     not-run-window|host-not-ready> and full=<yes|no> to GITHUB_OUTPUT
// STG-SMK-PRE (PO 2026-12-02 22:39): a missing precondition (scripts/staging-smoke-preconditions.mjs: secrets of
// accounts the founder makes by hand) is its own non-green state. The paths that need it did not run; the others
// decide as above. State «precondition-missing» only when everything that ran is green; a red path stays «red» and
// the message names the missing precondition too. Never green while a precondition is missing.
// STG-SMK-SELECT (founder 2026-12-03): a manual run of selected paths (scripts/staging-smoke-select.mjs) ends in its
// own state `green-selected` (job success; the message names the paths that ran and says it is not a full smoke) or
// `red`. A precondition counts only when one of its paths was selected.
// TEAM-1-F1 (PO 2026-12-05 02:39): a path left out because the click paths started outside its Zurich day window
// (scripts/staging-smoke-preconditions.mjs TIME_WINDOWS) gave (until SMK-WINDOW, below) the own non-green state `outside-window` («ausserhalb
// Zeitfenster») when everything that ran is green; a red path stays `red`, a missing precondition stays
// `precondition-missing` (the founder step is the more important message); each message names the other class too.
// SMK-WINDOW (contract approved by `po` 2026-12-11 04:39 on #2468, items (i) and (ii); red probe #2473):
//   (i)  the window-only case is no longer a failure: state `not-run-window` («nicht gelaufen (Zeitfenster)»), job
//        success with a warning that names the paths and says «kein Liefernachweis». A red path stays `red`, a missing
//        precondition stays `precondition-missing` (both non-green, unchanged). No path, assertion or window changes.
//   (ii) `full` is true only for state `green`: every path ran and each is green in its final result within the one
//        rerun this table already allows (a proven deploy grants no extra rerun). `green-selected`, `not-run-window`,
//        `precondition-missing` and `red` are never full. The job writes full=yes|no and the summary names the rerun
//        paths (rerun=…); delivery and acceptance evidence is a run with full=yes (job «staging smoke full evidence»).
// SMK-HOST-READY (brief docs/agents/briefs/SMK-HOST-READY.md; red probe #2610): the job `host-ready` decides from
// pg_cron on navora-staging whether the database host is ready (scripts/staging-smoke-host-ready.mjs). Input
// HOST_READY: when it is given at all, anything but «yes» (also empty: the job output is missing) is the own state
// `host-not-ready`: no click path ran, job failure, never green, never full, and it counts as no R6 window. It
// outranks every other state, because no evidence about any path exists. Without the input (older callers, the
// existing unit cases) the table is unchanged.
// SMK-RESTART-NAME (approved by `po` 2026-12-16 on #2623): the result line also says whether the app instance was
// replaced while the paths ran (start time of the process on /api/version: STARTED_BEFORE, STARTED_AFTER, and
// STARTED_END after a rerun). It only names: `verdict()` does not know these values, so no state, rerun, full or exit
// code can depend on them. An unreadable value is said as such, never as «no restart».
// SMK-MORNING: after a merge, HOURS_OPEN=no means the waits for `ci`, Render and the host lasted until 13:00, so the
// paths were not started: own state `not-run-hours`, job failure, never green, never full. Any other value changes
// nothing: if the step that writes it did not run, the paths did not run either and the verdict is `red` as before.
import { appendFileSync, readFileSync } from "node:fs";

export const LAST_RUN = "test-results/staging-smoke/.last-run.json";
const SHA = /^[0-9a-f]{7,40}$/;
const STARTED = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;

/** Number of tests Playwright would rerun with --last-failed, or null when the file is missing or malformed. */
export function countFailed(json) {
  try {
    const info = typeof json === "string" ? JSON.parse(json) : json;
    return Array.isArray(info?.failedTests) ? info.failedTests.length : null;
  } catch {
    return null;
  }
}

/** A proven deploy change: both commits read from /api/version, well-formed, and different. */
export function deployChanged(before, after) {
  return SHA.test(before ?? "") && SHA.test(after ?? "") && before !== after;
}

/**
 * SMK-RESTART-NAME: one sentence about the app instance, for the result line only.
 * @param {{ startBefore?: string, startAfter?: string, startEnd?: string, rerun?: boolean, before?: string, after?: string }} input
 *   startEnd is read only after a rerun; before/after are the commits Render served.
 * @returns {string}
 */
export function instanceNote({ startBefore = "", startAfter = "", startEnd = "", rerun = false, before = "", after = "" }) {
  const readings = [["vor den Pfaden", startBefore], ["nach den Pfaden", startAfter]];
  if (rerun) readings.push(["nach der Wiederholung", startEnd]);
  const starts = [...new Set(readings.map(([, v]) => v).filter((v) => STARTED.test(v)))];
  const unread = readings.filter(([, v]) => !STARTED.test(v)).map(([when]) => when);
  const gap = unread.length ? `Startzeit der App-Instanz nicht lesbar (${unread.join(", ")}): ein Neustart ist nicht ausgeschlossen` : "";
  if (starts.length > 1) {
    const deploy = deployChanged(before, after) ? "mit Deploy in dieser Zeit" : SHA.test(before) && before === after ? "ohne Deploy" : "Deploy unbekannt";
    return `App-Instanz während der Pfade gewechselt (${deploy}; Start ${starts.join(" → ")})${gap ? `. ${gap}` : ""}`;
  }
  return gap || `App-Instanz während der Pfade nicht gewechselt (Start ${starts[0]})`;
}

const ran = (outcome) => outcome === "success" || outcome === "failure" || outcome === "cancelled";

/**
 * @param {{ paths: string, rerun?: string, before?: string, after?: string, failed?: number | string | null }} input
 *   paths/rerun are GitHub step outcomes (`success`, `failure`, `cancelled`, `skipped`, or empty when not run).
 * @returns {{ green: boolean, rerun: boolean, message: string }}
 */
function baseVerdict({ paths, rerun = "", before = "", after = "", failed = null }) {
  const b = before || "unknown";
  const a = after || "unknown";
  const rerunRan = ran(rerun);
  const changed = deployChanged(before, after);
  if (paths === "success") {
    if (rerunRan) return { green: false, rerun: true, message: `red: a rerun ran although the click paths were green (deploy ${b} → ${a})` };
    return { green: true, rerun: false, message: `green: click paths green on the first run (deploy ${b} → ${a})` };
  }
  if (paths !== "failure" && paths !== "cancelled") {
    return { green: false, rerun: rerunRan, message: `red: the click paths did not run (outcome «${paths || "none"}»)` };
  }
  if (!changed) {
    if (rerunRan) return { green: false, rerun: true, message: `red: a rerun ran without a proven deploy change (deploy ${b} → ${a})` };
    return { green: false, rerun: false, message: `red: click paths red with no proven deploy change (deploy ${b} → ${a}); no rerun` };
  }
  const n = Number(failed);
  if (!Number.isInteger(n) || n < 1) {
    return { green: false, rerun: rerunRan, message: `red: deploy ${b} → ${a} changed, but the failed paths of the first run are unknown; no valid rerun` };
  }
  if (rerun === "success") {
    return { green: true, rerun: true, message: `green after one rerun of ${n} failed paths; deploy \`${b}\` → \`${a}\`; rerun against \`${a}\`` };
  }
  if (rerunRan) return { green: false, rerun: true, message: `red: the one rerun of ${n} failed paths against \`${a}\` was red too (deploy \`${b}\` → \`${a}\`)` };
  return { green: false, rerun: false, message: `red: deploy ${b} → ${a} changed, but the rerun did not run` };
}

/**
 * SMK-WINDOW: the labels («path 25», «sign-in check») of the tests in Playwright's --last-failed set, read from the
 * first run's JSON report (spec id → title). Only the label before the first «:» of a title is returned, never an
 * error text. Unknown ids are named «unknown test»; a missing or malformed report gives [].
 * @param {unknown} report parsed Playwright JSON report (or its text)
 * @param {unknown} lastRun parsed `.last-run.json` (or its text)
 * @returns {string[]}
 */
export function rerunLabels(report, lastRun) {
  try {
    const r = typeof report === "string" ? JSON.parse(report) : report;
    const l = typeof lastRun === "string" ? JSON.parse(lastRun) : lastRun;
    const ids = Array.isArray(l?.failedTests) ? l.failedTests : [];
    const titles = new Map();
    const walk = (suite) => {
      for (const sp of suite?.specs ?? []) if (sp && typeof sp.id === "string") titles.set(sp.id, String(sp.title ?? ""));
      for (const s of suite?.suites ?? []) walk(s);
    };
    for (const s of r?.suites ?? []) walk(s);
    const label = (t) => {
      const m = /^(path \d+)\b/.exec(t);
      if (m) return m[1];
      return t.startsWith("staging is up") ? "sign-in check" : "unknown test";
    };
    const out = [];
    for (const id of ids) {
      const t = titles.get(id);
      const x = t === undefined ? "unknown test" : label(t);
      if (!out.includes(x)) out.push(x);
    }
    return out;
  } catch {
    return [];
  }
}

const list = (v) => (Array.isArray(v) ? v : String(v ?? "").split(",")).map((x) => String(x).trim()).filter(Boolean);

/**
 * @param {{ paths: string, rerun?: string, before?: string, after?: string, failed?: number | string | null,
 *           missing?: string | string[], skipped?: string | string[], outside?: string | string[],
 *           selected?: string | string[], hostReady?: string | null, hostBad?: string | string[], hoursOpen?: string}} input
 *   missing: secret names of an unmet precondition; skipped: the path labels that therefore did not run;
 *   selected: STG-SMK-SELECT, the path labels of a manual selection (empty = every path).
 * @returns {{ green: boolean, rerun: boolean, full: boolean,
 *             state: "green" | "green-selected" | "red" | "precondition-missing" | "not-run-window" | "host-not-ready" | "not-run-hours",
 *             message: string }}
 */
export function verdict(input) {
  if (input && input.hostReady !== undefined && input.hostReady !== null && input.hostReady !== "yes") {
    const bad = list(input.hostBad);
    return {
      green: false,
      rerun: false,
      full: false,
      state: "host-not-ready",
      message: `Host nicht bereit (pg_cron auf navora-staging): keine Klickpfade gelaufen, kein R6-Fenster, kein Liefernachweis${bad.length ? `; schlechte Minuten UTC: ${bad.join(", ")}` : ""}. Not a product or test finding; the next smoke in a quiet window decides.`,
    };
  }
  if (input?.hoursOpen === "no") {
    return {
      green: false,
      rerun: false,
      full: false,
      state: "not-run-hours",
      message: "Nicht gelaufen (Uhrzeit): Als die Klickpfade hätten starten können, war es nicht mehr zwischen 06:00 und 13:00 (Europe/Zurich). Kein Klickpfad ist gelaufen; kein Liefernachweis, kein R6-Fenster. Not a product or test finding; the next morning run covers it.",
    };
  }
  const v = decideState(input);
  // SMK-WINDOW (ii): full evidence only for a plain `green` (every path ran; final result green within the one rerun).
  return { ...v, full: v.state === "green" && v.green === true };
}

function decideState(input) {
  const base = baseVerdict(input);
  const selected = list(input.selected);
  const pick = (v) => (selected.length ? list(v).filter((p) => selected.includes(p)) : list(v));
  // STG-SMK-SELECT: in a selection, only a precondition or window of a selected path matters (the others were not asked for).
  const skipped = pick(input.skipped);
  const missing = selected.length && !skipped.length ? [] : list(input.missing);
  const outside = pick(input.outside);
  const win = outside.length ? `ausserhalb Zeitfenster: ${outside.join(", ")} not run (the click paths started outside the path's Zurich day window; not a regression)` : "";
  if (!missing.length && !outside.length && selected.length) {
    if (!base.green) return { ...base, state: "red", message: `${base.message} (selection: only ${selected.join(", ")} and the sign-in check ran)` };
    return {
      ...base,
      state: "green-selected",
      message: `green for the selected paths only: ${selected.join(", ")} and the sign-in check (${base.message}). The other paths did not run: this is not a full staging-smoke.`,
    };
  }
  if (!missing.length && !outside.length) return { ...base, state: base.green ? "green" : "red" };
  if (!missing.length) {
    if (!base.green) return { green: false, rerun: base.rerun, state: "red", message: `${base.message}; also ${win}` };
    // SMK-WINDOW (i): not a failure (job success with a warning), never full evidence.
    return {
      green: true,
      rerun: base.rerun,
      state: "not-run-window",
      message: `${win}. Every path that ran: ${base.message}. Nicht gelaufen (Zeitfenster), kein Fehler; full=no: kein Liefernachweis, delivery or acceptance needs a run in which every path ran (full=yes).`,
    };
  }
  const pre = `Vorbedingung fehlt: ${skipped.length ? skipped.join(", ") : "paths with a precondition"} not run; missing secrets ${missing.join(", ")} (founder step)`;
  const also = win ? `; also ${win}` : "";
  if (!base.green) return { green: false, rerun: base.rerun, state: "red", message: `${base.message}; also ${pre}${also}` };
  return {
    green: false,
    rerun: base.rerun,
    state: "precondition-missing",
    message: `${pre}${also}. Every path that ran: ${base.message}. Not green until the precondition exists and those paths ran.`,
  };
}

function main(args) {
  if (args[0] === "names") {
    let labels = [];
    try {
      labels = rerunLabels(readFileSync(args[1] ?? "", "utf8"), readFileSync(LAST_RUN, "utf8"));
    } catch {
      labels = [];
    }
    process.stdout.write(labels.join(", "));
    return;
  }
  if (args[0] === "count") {
    let n = null;
    try {
      n = countFailed(readFileSync(LAST_RUN, "utf8"));
    } catch {
      n = null;
    }
    process.stdout.write(n === null ? "" : String(n));
    return;
  }
  const e = process.env;
  const v = verdict({
    paths: e.PATHS_OUTCOME ?? "",
    rerun: e.RERUN_OUTCOME ?? "",
    before: e.SERVED_BEFORE ?? "",
    after: e.SERVED_AFTER ?? "",
    failed: e.FAILED_PATHS === "" || e.FAILED_PATHS === undefined ? null : e.FAILED_PATHS,
    missing: e.PRECONDITION_MISSING ?? "",
    skipped: e.PRECONDITION_PATHS ?? "",
    outside: e.OUTSIDE_PATHS ?? "",
    selected: e.SELECTED_PATHS ?? "",
    // SMK-HOST-READY: absent env = no host input (table unchanged); present but empty = output missing = not ready.
    hostReady: e.HOST_READY,
    hostBad: e.HOST_BAD ?? "",
    hoursOpen: e.HOURS_OPEN ?? "",
  });
  const full = v.full ? "yes" : "no";
  const rerunPaths = list(e.RERUN_PATHS ?? "");
  const rerunLine = `rerun=${v.rerun ? (rerunPaths.length ? rerunPaths.join(", ") : "unknown paths") : "none"}`;
  // SMK-RESTART-NAME: only when paths ran; read after the decision, so it cannot change it.
  const note = v.state !== "host-not-ready" && ran(e.PATHS_OUTCOME ?? "")
    ? instanceNote({
        startBefore: e.STARTED_BEFORE, startAfter: e.STARTED_AFTER, startEnd: e.STARTED_END, rerun: ran(e.RERUN_OUTCOME ?? ""),
        before: e.SERVED_BEFORE, after: e.SERVED_AFTER,
      })
    : "";
  const level = !v.green ? "error" : v.rerun || !v.full ? "warning" : "notice";
  console.log(`::${level} title=staging-smoke verdict::${v.message} (full=${full}; ${rerunLine})${note ? ` ${note}.` : ""}`);
  if (e.GITHUB_OUTPUT) {
    try {
      appendFileSync(e.GITHUB_OUTPUT, `state=${v.state}\nfull=${full}\n`);
    } catch {
      // the exit code below still decides the job
    }
  }
  if (e.GITHUB_STEP_SUMMARY) {
    try {
      appendFileSync(e.GITHUB_STEP_SUMMARY, `### staging-smoke verdict\n\n${v.message}\n\nstate=${v.state}\nfull=${full}\n${rerunLine}\n${note ? `\n${note}.\n` : ""}`);
    } catch {
      // the summary is a convenience; the log line above carries the verdict
    }
  }
  process.exitCode = v.green ? 0 : 1;
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
