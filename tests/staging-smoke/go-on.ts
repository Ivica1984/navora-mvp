import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

// SMK-GO-ON (brief docs/agents/briefs/SMK-GO-ON.md, approved by `po` 2026-12-18 13:39): the staging smoke goes on after a
// red path. The file no longer runs in serial mode; instead every path names the earlier paths whose data it needs
// (read in the code of founder-click-paths.spec.ts, not guessed). Before a path starts, `gate` reads the run's ledger:
// if one of those paths ran in this invocation and did not pass, the path FAILS with «not run, because path N failed».
// It fails rather than skips, so it is not green, stays in Playwright's --last-failed set (the one rerun of
// STG-SMOKE-3 (b) runs it again), and the verdict (scripts/staging-smoke-verdict.mjs) is unchanged: red if any path is
// red or did not run, full=yes only when every path ran green. A path not in this invocation at all (not selected, left
// out by a precondition or its day window, or green in the first run before a rerun) blocks nothing, as before.
// Fixed rules in test code; no model.

export const SIGN_IN_CHECK = "sign-in check";

/** The label of a test of the click-path file: «path 12», «sign-in check», or the title itself. */
export function pathLabel(title: string): string {
  const m = /^(path \d+)\b/.exec(title);
  if (m) return m[1];
  return title.startsWith("staging is up") ? SIGN_IN_CHECK : title;
}

/**
 * Which earlier tests each path needs, in file order. Every path needs the sign-in check: it is the outage check of the
 * host and of the three demo accounts every path signs in with (a dependence that is unclear counts as dependent).
 * Beyond it, two data dependences are in the code:
 *   path 12 → path 7: «Needs the home's Wochensoll (path 7 fills it when «nicht eingetragen»)» (assertion «path 12 needs
 *     the home's Wochensoll (path 7)»); path 12 itself does not call fillMissingPlanningInputs.
 *   path 20 → path 19: the staff member must read Ben's day of heimAclDay() as «abwesend»; path 19 records that absence
 *     (path 20 grants the accesses again itself, but writes no absence).
 * Paths without a further entry give themselves what they need (the example data of the home, planning inputs via
 * fillMissingPlanningInputs, the split type via ensureSplitType, their own case, order or absence, accesses again via
 * heimAclLeadSetup) and clear residue of an aborted earlier run at their start; that residue is the same a red path
 * leaves today when a window stops. Path 21 is the clean-up of 19 and 20 and needs neither: it runs also when they fail.
 */
export const PATH_NEEDS: Readonly<Record<string, readonly string[]>> = {
  [SIGN_IN_CHECK]: [],
  "path 1": [SIGN_IN_CHECK],
  "path 2": [SIGN_IN_CHECK],
  "path 3": [SIGN_IN_CHECK],
  "path 4": [SIGN_IN_CHECK],
  "path 5": [SIGN_IN_CHECK],
  "path 6": [SIGN_IN_CHECK],
  "path 7": [SIGN_IN_CHECK],
  "path 8": [SIGN_IN_CHECK],
  "path 9": [SIGN_IN_CHECK],
  "path 11": [SIGN_IN_CHECK],
  "path 12": [SIGN_IN_CHECK, "path 7"],
  "path 13": [SIGN_IN_CHECK],
  "path 14": [SIGN_IN_CHECK],
  "path 15": [SIGN_IN_CHECK],
  "path 16": [SIGN_IN_CHECK],
  "path 17": [SIGN_IN_CHECK],
  "path 23": [SIGN_IN_CHECK],
  "path 24": [SIGN_IN_CHECK],
  "path 25": [SIGN_IN_CHECK],
  "path 26": [SIGN_IN_CHECK],
  "path 18": [SIGN_IN_CHECK],
  "path 22": [SIGN_IN_CHECK],
  "path 27": [SIGN_IN_CHECK],
  "path 28": [SIGN_IN_CHECK],
  "path 29": [SIGN_IN_CHECK],
  "path 19": [SIGN_IN_CHECK],
  "path 20": [SIGN_IN_CHECK, "path 19"],
  "path 21": [SIGN_IN_CHECK],
};

/** One line of the run's ledger (JSON per line). */
export type LedgerEntry =
  | { label: string; event: "start" }
  | { label: string; event: "blocked"; by: string }
  | { label: string; event: "end"; status: string };

/** What the ledger says about one test of this invocation. Anything but «passed» blocks the paths that need it. */
export type PathState = "passed" | "failed" | "not-run" | "unfinished";

/** States of the tests of this invocation; null when the ledger cannot be read (then every dependence blocks). */
export function ledgerStates(text: string): Map<string, PathState> | null {
  const states = new Map<string, PathState>();
  const blocked = new Set<string>();
  for (const line of text.split("\n")) {
    if (line.trim() === "") continue;
    let e: LedgerEntry;
    try {
      e = JSON.parse(line) as LedgerEntry;
    } catch {
      return null;
    }
    if (!e || typeof e.label !== "string") return null;
    if (e.event === "start") states.set(e.label, "unfinished");
    else if (e.event === "blocked") blocked.add(e.label);
    else if (e.event === "end") states.set(e.label, e.status === "passed" ? "passed" : "failed");
    else return null;
  }
  for (const b of blocked) states.set(b, "not-run");
  return states;
}

export type Block = { by: string; why: Exclude<PathState, "passed"> | "unreadable" };

/**
 * The first needed path that ran in this invocation and did not pass, or null. A label without an entry in `needs`
 * throws: a new path must name what it needs (tests/unit/smk-go-on.test.ts checks the file too).
 */
export function blockedBy(label: string, states: Map<string, PathState> | null, needs = PATH_NEEDS): Block | null {
  const mine = needs[label];
  if (!mine) throw new Error(`SMK-GO-ON: ${label} names no needed paths in PATH_NEEDS (tests/staging-smoke/go-on.ts)`);
  for (const dep of mine) {
    if (states === null) return { by: dep, why: "unreadable" };
    const s = states.get(dep);
    if (s === undefined || s === "passed") continue;
    return { by: dep, why: s };
  }
  return null;
}

/** The one sentence of a path that did not run: «path 20: not run, because path 19 failed». */
export function notRunMessage(label: string, b: Block): string {
  const why = {
    failed: "failed",
    "not-run": "did not run",
    unfinished: "did not finish",
    unreadable: "cannot be read from the run's ledger",
  }[b.why];
  return `${label}: not run, because ${b.by} ${why}`;
}

/** The run's ledger: reset by the global setup of each invocation (first run and the one rerun alike). */
export const LEDGER = "test-results/staging-smoke-ledger/paths.jsonl";

export function resetLedger(file = LEDGER) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, "");
}

export function appendLedger(entry: LedgerEntry, file = LEDGER) {
  mkdirSync(dirname(file), { recursive: true });
  appendFileSync(file, `${JSON.stringify(entry)}\n`);
}

export function readLedger(file = LEDGER): Map<string, PathState> | null {
  try {
    return ledgerStates(readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

/**
 * Called before each test: records its start and fails it when a needed path did not pass. Returns the message of a
 * blocked path (for the log) or null.
 */
export function gate(title: string, file = LEDGER): string | null {
  const label = pathLabel(title);
  const b = blockedBy(label, readLedger(file));
  appendLedger({ label, event: "start" }, file);
  if (!b) return null;
  appendLedger({ label, event: "blocked", by: b.by }, file);
  return notRunMessage(label, b);
}

/**
 * SMK-GO-ON: the click paths end at the job's own limit, not later. The workflow writes SMOKE_PATHS_DEADLINE_MS (epoch
 * ms: the start of the click-path job + its `timeout-minutes` − a reserve for the steps after the paths). Playwright's
 * globalTimeout then stops the paths in time: the running path is «interrupted», every later one «did not run», all
 * of them are named in the JSON report and the --last-failed set, and the run is red. Without the variable (a local
 * run) there is no limit, as before. A deadline already passed gives 1 ms: nothing runs, red (fail closed).
 */
export function smokeGlobalTimeout(env: Record<string, string | undefined>, now: number): number {
  const raw = env.SMOKE_PATHS_DEADLINE_MS;
  if (raw === undefined || raw === "") return 0;
  const deadline = Number(raw);
  if (!Number.isSafeInteger(deadline) || deadline <= 0) return 1;
  return Math.max(1, deadline - now);
}
