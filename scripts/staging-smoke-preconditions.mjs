#!/usr/bin/env node
// STG-SMK-PRE (PO 2026-12-02 22:39, `eng` option (b) of the HEIM-ACL staging report #2116 7359593039): a click path
// that needs accounts the founder makes by hand on staging (FE-067) cannot run before their passwords exist as
// repository secrets. Until then every `staging-smoke` ended red at path 19, so «red» could no longer tell «a
// precondition is missing» from «a proven path broke». This module names such preconditions in one fixed table.
//
// It never skips silently (FE-071 (4)): when a precondition is missing, the workflow runs every other path, and the
// verdict (scripts/staging-smoke-verdict.mjs) is the own non-green state «Vorbedingung fehlt», naming the paths not run
// and the missing secret NAMES (never a value). The job stays red; only its class differs from a regression.
//
//   node scripts/staging-smoke-preconditions.mjs   → env (the secrets) → GITHUB_OUTPUT lines
//     missing=<comma-separated secret names or empty>
//     paths=<comma-separated path labels not run or empty>
//     outside=<comma-separated path labels outside their Zurich day window now, or empty> (TEAM-1-F1)
//     grep_invert=<Playwright --grep-invert pattern built from these tables only, or empty>
//
// TEAM-1-F1 (PO 2026-12-05 02:39, #2219): a path that can run only in a part of the Zurich day (path 23 plans today's
// visits and sets their times back, so it needs 02:20 … about 22:00 at its own start) is left out by name when the
// click paths start outside its window, and the verdict is the own non-green state «ausserhalb Zeitfenster»: never
// green, never a silent skip, not reported as a regression. The window is read once, right before the click paths
// start; the path's own guard (PATH23_WINDOW_REFUSAL) stays and still refuses red if a run takes longer than the margin.

/**
 * Fixed table. `paths` are the exact title prefixes in tests/staging-smoke/founder-click-paths.spec.ts; these paths
 * are left out by `--grep-invert`, which removes them from the run without failing them, so every other path still runs
 * (tests/unit/stg-smk-pre-preconditions.test.ts proves it). The station paths 19–21 stay the last tests; since SMK-ORDER
 * (`po` 2026-12-15 17:39) the care paths 23–26 run before the home month path 18.
 */
export const PRECONDITIONS = Object.freeze([
  Object.freeze({
    id: "heim-acl-station-accounts",
    label: "HEIM-ACL station accounts (FE-148, FE-067)",
    paths: Object.freeze(["path 19", "path 20", "path 21"]),
    secrets: Object.freeze(["STAGING_SMOKE_PW_STATIONSLEITUNG", "STAGING_SMOKE_PW_STATIONSLEITUNG2", "STAGING_SMOKE_PW_MITARBEIT"]),
  }),
  // TEAM-1 (brief docs/agents/briefs/TEAM-1.md C1, C2, C5): path 23 starts as Operations of Testorganisation S, and the
  // care assistant of Testteam Basel signs one visit (C5); the founder sets both passwords himself as repository secrets
  // (FE-086b (1)). TEAM-2 A4: path 24 needs the same two accounts (Operations opens its case, the care assistant records
  // her absence), so it is one more path of the same precondition. TEAM-AUTOPLAN-1 R7: path 25 needs the Operations
  // account (it opens its own case); it joins the same precondition, whose secrets are set on staging. TEAM-AUTOPLAN-3
  // R7: path 26 needs both accounts as path 24 (Operations opens its case, the care assistant records her absence).
  Object.freeze({
    id: "team-1-operations-account",
    label: "TEAM-1 Operations and care-assistant accounts of Testorganisation S (FE-086b (1), TEAM-1 C1, C5; TEAM-2 A4; TEAM-AUTOPLAN-1 R7; TEAM-AUTOPLAN-3 R7)",
    paths: Object.freeze(["path 23", "path 24", "path 25", "path 26"]),
    secrets: Object.freeze(["STAGING_SMOKE_PW_OPSBS", "STAGING_SMOKE_PW_ASSISTBS"]),
  }),
  // AG-1 S6 (contract docs/engineering/contract-drafts/AG-1.md §2 S6, §7 AG-Q6): path 28 signs in as one synthetic
  // client per kind, created by `staging-accounts` from the founder's secret (scripts/staging/accounts-create-ag1.sql).
  Object.freeze({
    id: "ag-1-client-kind-accounts",
    label: "AG-1 client accounts per kind of Testorganisation S (FE-175 (b), AG-1 S6, AG-Q6)",
    paths: Object.freeze(["path 28"]),
    secrets: Object.freeze(["STAGING_SMOKE_PW_AG1"]),
  }),
  // AG-2 S6 (contract docs/engineering/contract-drafts/AG-2.md §3 S6): path 29 sends the household's own care request
  // (household account, AG-1 secret) and opens its case as Operations of org S (TEAM-1 secret). It needs both; a secret
  // may stand in more than one entry, so the output lines name each secret and each path once.
  Object.freeze({
    id: "ag-2-care-request-send",
    label: "AG-2 household client and Operations accounts of Testorganisation S (FE-175 (b), AG-2 S6)",
    paths: Object.freeze(["path 29"]),
    secrets: Object.freeze(["STAGING_SMOKE_PW_AG1", "STAGING_SMOKE_PW_OPSBS"]),
  }),
]);

/**
 * TEAM-1-F1: fixed table of day windows, in minutes of the Zurich day, read at the start of the click paths. The paths
 * of the TEAM-1-F1 class (23–26) run after path 17 and before path 18 (SMK-ORDER; before it they were the last tests).
 * The bounds were set for the old order and stay: the care paths now start 8.6 to 10.6 minutes earlier (nine smokes of
 * 14 and 15 December; 18, 22 and 19–21 no longer run before them), so each margin below only grew. Leaving a path out
 * by `--grep-invert` removes it from the run without failing it, so the serial group goes on with the next path (as a
 * manual selection of one middle path already does, STG-SMK-SELECT; STG-SMK-P3-WINDOW). No later path needs path 3 to have run in the
 * same smoke: its only lasting write, the team's synthetic price, is set only when none exists and stays on staging.
 * path 23: `durchgangSlots` (tests/e2e/support/durchgang-time.ts) needs ≥ 02:20 (earliest correction 120 min back stays
 * on the day) and ≤ about 22:00 at the path's own start (care visit ends by 23:40). Paths 1–22 take about 30 minutes
 * on staging (run 47448644422: 23:58:19 → 00:28:07 UTC+1), so the start must be ≤ 21:10 (50 min margin).
 */
export const TIME_WINDOWS = Object.freeze([
  // STG-SMK-P3-WINDOW (PO 2026-12-10 00:39): path 3 needs its own start between 00:30 and 23:20 Zurich
  // (smokePath3SlotSearch: the shift and its corrected times stay on one day). Smokes 48422786448 and 48422885749
  // started their click paths at 00:16 and 00:20 and ended red only on that guard. Before path 3 run exactly the sign-in
  // check, path 1 and path 2, none with an own timeout, so path 3 starts at most 3 × 180 s (config timeout) after the
  // click paths (measured on staging: 2.1–2.5 min, runs above).
  // SMK-P3-WINDOW (PO 2026-12-16 on #2623): the window ends 21:10, before 23:10. Path 2 orders the night 22:00–07:00 of
  // the next day, so the night ordered yesterday covers this evening from 22:00 (staging-smoke 49900599036, path 3 at
  // 22:10; confirmed in the staging orders). Path 3 takes 10 minutes from 20 minutes after its own start, so it must
  // start by 21:30. From 21:10 it starts by 21:19 at the latest and still has two slots before 22:00, so one slot of an
  // earlier smoke may be in the way. No lower bound changes: last night ends 07:00 and the search then moves past it.
  Object.freeze({
    id: "path-3-day-window",
    label: "path 3 day window 00:30–21:10 Zurich at the start of the click paths (STG-SMK-P3-WINDOW, SMK-P3-WINDOW, TEAM-1-F1 class)",
    paths: Object.freeze(["path 3"]),
    fromMinute: 30,
    toMinute: 21 * 60 + 10,
  }),
  Object.freeze({
    id: "team-1-path-23-day-window",
    label: "TEAM-1 path 23 day window 02:20–21:10 Zurich at the start of the click paths (TEAM-1-F1)",
    paths: Object.freeze(["path 23"]),
    fromMinute: 2 * 60 + 20,
    toMinute: 21 * 60 + 10,
  }),
  // TEAM-2 A4: path 24 runs its needs-assessment visit today with the same `durchgangSlots` (≤ about 22:00 at its own
  // start) and starts after path 23. Paths 1–22 took 27 min on staging (run 47609359235, 05:55:51 → 06:22:49 UTC+1);
  // path 23's own duration on staging is not yet measured (UNKNOWN; estimate ≤ 10 min from its 15 server actions), so
  // path 24 starts at most about 40 minutes after the click paths; its window ends 20 minutes before path 23's.
  Object.freeze({
    id: "team-2-path-24-day-window",
    label: "TEAM-2 path 24 day window 02:20–20:50 Zurich at the start of the click paths (TEAM-1-F1 class)",
    paths: Object.freeze(["path 24"]),
    fromMinute: 2 * 60 + 20,
    toMinute: 20 * 60 + 50,
  }),
  // TEAM-AUTOPLAN-1 R7: path 25 runs its needs-assessment visit today with the same `durchgangSlots` and starts after
  // path 24 (path 24's own duration on staging is not yet measured; estimate ≤ 10 min as path 23's), so its window ends
  // 20 minutes before path 24's.
  Object.freeze({
    id: "team-autoplan-1-path-25-day-window",
    label: "TEAM-AUTOPLAN-1 path 25 day window 02:20–20:30 Zurich at the start of the click paths (TEAM-1-F1 class)",
    paths: Object.freeze(["path 25"]),
    fromMinute: 2 * 60 + 20,
    toMinute: 20 * 60 + 30,
  }),
  // TEAM-AUTOPLAN-3 R7: path 26 runs its needs-assessment visit today with the same `durchgangSlots` and starts after
  // path 25 (estimate ≤ 10 min per path, not yet measured on staging), so its window ends 20 minutes before path 25's.
  Object.freeze({
    id: "team-autoplan-3-path-26-day-window",
    label: "TEAM-AUTOPLAN-3 path 26 day window 02:20–20:10 Zurich at the start of the click paths (TEAM-1-F1 class)",
    paths: Object.freeze(["path 26"]),
    fromMinute: 2 * 60 + 20,
    toMinute: 20 * 60 + 10,
  }),
]);

const ZURICH = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Zurich", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** Minute of the Zurich day (0–1439) of an instant. */
export function zurichMinute(nowMs) {
  const parts = Object.fromEntries(ZURICH.formatToParts(new Date(nowMs)).map((p) => [p.type, p.value]));
  return Number(parts.hour) * 60 + Number(parts.minute);
}

const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** Windows the instant lies outside of (inclusive bounds): { id, label, paths, now, window } (no secret involved). */
export function outsideWindows(nowMs, table = TIME_WINDOWS) {
  if (!Number.isFinite(nowMs)) throw new Error("staging-smoke-preconditions: no valid time");
  const m = zurichMinute(nowMs);
  return table
    .filter((w) => m < w.fromMinute || m > w.toMinute)
    .map((w) => ({ id: w.id, label: w.label, paths: [...w.paths], now: hhmm(m), window: `${hhmm(w.fromMinute)}–${hhmm(w.toMinute)}` }));
}

const present = (env, name) => typeof env[name] === "string" && env[name].trim() !== "";

/** Preconditions with at least one missing secret: { id, label, paths, missing } (names only). */
export function missingPreconditions(env, table = PRECONDITIONS) {
  const out = [];
  for (const p of table) {
    const missing = p.secrets.filter((s) => !present(env, s));
    if (missing.length) out.push({ id: p.id, label: p.label, paths: [...p.paths], missing });
  }
  return out;
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Playwright --grep-invert pattern for the paths not to run, or "" when nothing is missing or outside its window. */
export function grepInvert(missing, outside = []) {
  const paths = [...new Set([...missing, ...outside].flatMap((m) => m.paths))];
  if (!paths.length) return "";
  // A title is «path 19: …»; the colon keeps «path 1» from matching «path 19».
  return `(${paths.map((p) => `${escape(p)}:`).join("|")})`;
}

/** The GITHUB_OUTPUT lines (no value of any secret can reach them: only names from the table). */
export function outputLines(env, nowMs, table = PRECONDITIONS, windows = TIME_WINDOWS) {
  const m = missingPreconditions(env, table);
  const o = outsideWindows(nowMs, windows);
  return [
    `missing=${[...new Set(m.flatMap((x) => x.missing))].join(",")}`,
    `paths=${[...new Set(m.flatMap((x) => x.paths))].join(",")}`,
    `outside=${o.flatMap((x) => x.paths).join(",")}`,
    `grep_invert=${grepInvert(m, o)}`,
  ];
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const now = Date.now();
  const lines = outputLines(process.env, now);
  const m = missingPreconditions(process.env);
  for (const x of m) {
    // stderr: stdout is the GITHUB_OUTPUT file; the runner reads workflow commands from both streams.
    console.error(`::warning title=staging-smoke precondition::Vorbedingung fehlt: ${x.label}: missing secrets ${x.missing.join(", ")}; ${x.paths.join(", ")} will not run, and the verdict cannot be green`);
  }
  for (const x of outsideWindows(now)) {
    console.error(`::warning title=staging-smoke day window::ausserhalb Zeitfenster: ${x.label}: start ${x.now} Zurich outside ${x.window}; ${x.paths.join(", ")} will not run, and the verdict cannot be green`);
  }
  process.stdout.write(lines.join("\n") + "\n");
}
