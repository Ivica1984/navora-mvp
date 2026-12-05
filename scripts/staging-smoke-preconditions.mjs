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
//     grep_invert=<Playwright --grep-invert pattern built from this table only, or empty>

/**
 * Fixed table. `paths` are the exact title prefixes in tests/staging-smoke/founder-click-paths.spec.ts; these paths
 * must be the last tests of the serial file (tests/unit/stg-smk-pre-preconditions.test.ts proves it), so leaving them
 * out never leaves a later path unrun.
 */
export const PRECONDITIONS = Object.freeze([
  Object.freeze({
    id: "heim-acl-station-accounts",
    label: "HEIM-ACL station accounts (FE-148, FE-067)",
    paths: Object.freeze(["path 19", "path 20", "path 21"]),
    secrets: Object.freeze(["STAGING_SMOKE_PW_STATIONSLEITUNG", "STAGING_SMOKE_PW_STATIONSLEITUNG2", "STAGING_SMOKE_PW_MITARBEIT"]),
  }),
  // TEAM-1 (brief docs/agents/briefs/TEAM-1.md C1, C2): path 23 starts as Operations of Testorganisation S; the founder
  // sets that account's password himself as a repository secret (FE-086b (1)).
  Object.freeze({
    id: "team-1-operations-account",
    label: "TEAM-1 Operations account of Testorganisation S (FE-086b (1), TEAM-1 C1)",
    paths: Object.freeze(["path 23"]),
    secrets: Object.freeze(["STAGING_SMOKE_PW_OPSBS"]),
  }),
]);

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

/** Playwright --grep-invert pattern for the paths not to run, or "" when nothing is missing. */
export function grepInvert(missing) {
  const paths = missing.flatMap((m) => m.paths);
  if (!paths.length) return "";
  // A title is «path 19: …»; the colon keeps «path 1» from matching «path 19».
  return `(${paths.map((p) => `${escape(p)}:`).join("|")})`;
}

/** The GITHUB_OUTPUT lines (no value of any secret can reach them: only names from the table). */
export function outputLines(env, table = PRECONDITIONS) {
  const m = missingPreconditions(env, table);
  return [
    `missing=${m.flatMap((x) => x.missing).join(",")}`,
    `paths=${m.flatMap((x) => x.paths).join(",")}`,
    `grep_invert=${grepInvert(m)}`,
  ];
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const lines = outputLines(process.env);
  const m = missingPreconditions(process.env);
  for (const x of m) {
    // stderr: stdout is the GITHUB_OUTPUT file; the runner reads workflow commands from both streams.
    console.error(`::warning title=staging-smoke precondition::Vorbedingung fehlt: ${x.label}: missing secrets ${x.missing.join(", ")}; ${x.paths.join(", ")} will not run, and the verdict cannot be green`);
  }
  process.stdout.write(lines.join("\n") + "\n");
}
