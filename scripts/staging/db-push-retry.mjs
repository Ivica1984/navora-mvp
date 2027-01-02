#!/usr/bin/env node
// STG-DRYRUN-RETRY (CI repair outside the package order, approved by `po` 2026-12-14 06:39, contract in
// docs/agents/journal/2026-12-14-0639-po.md, gate none). On 2026-12-14 the Supabase pooler of `navora-staging` refused
// connections before any migration ran («failed to connect to postgres: … Connection terminated unexpectedly», «…
// (EAUTHQUERY) auth_query secret check timed out»). That held a green, cleared package for about four hours and turned
// two docs-only merge commits red. This wrapper runs `supabase db push` (dry run or real) and retries ONLY such a
// connection-establishment failure. Contract:
//   1. Retry only when the output matches a connection-establishment error AND no migration was started (no line
//      «Applying migration …»); never on any other output.
//   2. At most 3 attempts in total, fixed back-off; each attempt and its matched error go to the job log and the step
//      summary.
//   3. A migration or SQL error is never retried and still fails the job.
//   4. No job, step or check is removed; the `staging` job keeps its name.
//   5. It changes no verdict on a migration and does not replace a look at the staging project itself.
// Usage (in ci.yml):  node scripts/staging/db-push-retry.mjs supabase db push [--dry-run] --db-url "$STAGING_DB_URL"
// The command's output is passed through unchanged (the CLI prints host and user, never the password; GitHub masks the
// secret as well). Env STAGING_PUSH_BACKOFF_MS overrides the back-off (default 20000) for tests only.
import { spawn } from "node:child_process";
import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const MAX_ATTEMPTS = 3;
export const DEFAULT_BACKOFF_MS = 20_000;

/** Connection-establishment errors seen on navora-staging (job 151358430952 on 2026-12-14
   02:49 UTC: «Connection terminated unexpectedly»; `ci` run 49193362344 job `staging` 01:58 UTC: EAUTHQUERY). */
export const CONNECT_PATTERNS = [
  { id: "failed-to-connect", re: /^failed to connect to postgres:/m },
  { id: "auth-query-timeout", re: /\(EAUTHQUERY\) auth_query secret check timed out/ },
  { id: "connection-terminated", re: /Connection terminated unexpectedly/ },
];

/** A line the CLI prints just before it sends a migration file; after it nothing is retried. */
const MIGRATION_STARTED = /^Applying migration /m;

/**
 * Decides one attempt: `ok` (exit 0), `retry` (a connection-establishment error before any migration started) or
 * `fail` (everything else, including an unknown error, a migration or SQL error, or a connection loss after a
 * migration started). Fail closed: only a positive match on a known pattern AND the absence of a migration start
 * gives `retry`.
 */
export function classifyPushOutput(output, exitCode) {
  if (exitCode === 0) return { decision: "ok", matched: null };
  const text = String(output ?? "");
  if (MIGRATION_STARTED.test(text)) return { decision: "fail", matched: null, reason: "migration-started" };
  const hit = CONNECT_PATTERNS.find((p) => p.re.test(text));
  if (!hit) return { decision: "fail", matched: null, reason: "not-a-connection-error" };
  const line = text.split("\n").find((l) => hit.re.test(l)) ?? "";
  return { decision: "retry", matched: hit.id, line: line.trim().slice(0, 400) };
}

function runOnce(cmd, args) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { stdio: ["inherit", "pipe", "pipe"] });
    let out = "";
    child.stdout.on("data", (d) => {
      out += d;
      process.stdout.write(d);
    });
    child.stderr.on("data", (d) => {
      out += d;
      process.stderr.write(d);
    });
    child.on("error", (e) => resolve({ code: 127, out: `${out}\n${e.message}` }));
    child.on("close", (code) => resolve({ code: code ?? 1, out }));
  });
}

function summary(line) {
  const file = process.env.GITHUB_STEP_SUMMARY;
  if (!file) return;
  try {
    appendFileSync(file, `${line}\n`);
  } catch {
    // the summary is a convenience; the job log carries the same line
  }
}

export async function main(argv, { backoffMs = DEFAULT_BACKOFF_MS, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  const [cmd, ...args] = argv;
  if (!cmd) {
    console.error("usage: db-push-retry.mjs <command> [args…]");
    return 2;
  }
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const { code, out } = await runOnce(cmd, args);
    const verdict = classifyPushOutput(out, code);
    if (verdict.decision === "ok") {
      if (attempt > 1) {
        console.log(`::notice title=staging-retry::succeeded on attempt ${attempt} of ${MAX_ATTEMPTS}`);
        summary(`- staging-retry: attempt ${attempt} of ${MAX_ATTEMPTS} succeeded`);
      }
      return 0;
    }
    if (verdict.decision === "fail") {
      console.log(`::error title=staging-retry::attempt ${attempt} failed (exit ${code}, ${verdict.reason}); not retried`);
      summary(`- staging-retry: attempt ${attempt} failed (exit ${code}, ${verdict.reason}); not retried`);
      return code || 1;
    }
    const msg = `attempt ${attempt} of ${MAX_ATTEMPTS}: connection-establishment error (${verdict.matched}) before any migration: ${verdict.line}`;
    if (attempt === MAX_ATTEMPTS) {
      console.log(`::error title=staging-retry::${msg}; no attempt left`);
      summary(`- staging-retry: ${msg}; no attempt left`);
      return code || 1;
    }
    console.log(`::warning title=staging-retry::${msg}; retry in ${Math.round(backoffMs / 1000)} s`);
    summary(`- staging-retry: ${msg}; retry in ${Math.round(backoffMs / 1000)} s`);
    await sleep(backoffMs);
  }
  return 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const raw = process.env.STAGING_PUSH_BACKOFF_MS;
  const env = raw ? Number(raw) : NaN;
  const backoffMs = Number.isFinite(env) && env >= 0 ? env : DEFAULT_BACKOFF_MS;
  main(process.argv.slice(2), { backoffMs }).then((c) => process.exit(c));
}
