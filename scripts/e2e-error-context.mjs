#!/usr/bin/env node
// E2E-ERRCTX (approved by `po` 2026-12-13 06:39, NEXT_CAPABILITY.md update 06:39; `eng` proposal on #2531):
// on a failed e2e test the `e2e` job log carries that test's page snapshot. Playwright writes one
// `error-context.md` per failed test into `test-results/<test dir>/` (test title, error, aria page snapshot, source
// excerpt). Until now it reached only the `playwright-report` artifact, which sessions behind the agent proxy cannot
// download (blob host blocked), so reds such as `hd3a-f3-month-target.spec.ts:116` (job 150901299296) stayed UNKNOWN.
//
// This script prints each file into the job log, after these safety steps (criteria: no secret, token or cookie
// printed; synthetic data only, which the local seed guarantees):
//   - the value of every textbox whose accessible name looks like a password, PIN, token, secret or key is replaced
//     (the aria snapshot carries `<input>` values verbatim, also for type=password);
//   - JWT-shaped strings, `Bearer …`, `sb-…-auth-token…` cookie values, `apikey`/`authorization`/`cookie` header
//     values and `password=`/`token=` query values are replaced;
//   - the literal values of environment variables whose names look secret (KEY, TOKEN, SECRET, PASSWORD, COOKIE),
//     8 characters or longer, are replaced wherever they appear;
//   - the output runs between `::stop-commands::<random>` markers, so page text cannot act as a workflow command;
//   - at most MAX_FILES files and MAX_LINES lines per file (a cut is named in the log).
// It never fails the job: it is a diagnostic step that runs only after a failure (`if: failure()`), and the
// Playwright step keeps the verdict. No job, test or step is removed by E2E-ERRCTX.
//
//   node scripts/e2e-error-context.mjs [test-results dir]   (default: test-results)

import { randomBytes } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

export const MAX_FILES = 20;
export const MAX_LINES = 400;
export const REDACTED = "[redacted]";

const SECRET_NAME = /pass(wort|word)?|kennwort|\bpin\b|token|secret|geheim|api[-_ ]?key|schl(ü|ue)ssel|cookie/i;
const SECRET_ENV_NAME = /KEY|TOKEN|SECRET|PASSWORD|PASSWD|COOKIE/i;
const MIN_ENV_SECRET = 8;

/** Collects `error-context.md` files below `dir`, sorted by path for a stable log. */
export function findErrorContexts(dir) {
  const out = [];
  const walk = (d) => {
    let entries;
    try {
      entries = readdirSync(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.isFile() && e.name === "error-context.md") out.push(p);
    }
  };
  walk(dir);
  return out.sort();
}

/** Literal values of secret-looking environment variables (names only decide; values are never printed). */
export function secretValuesFromEnv(env) {
  const values = [];
  for (const [name, value] of Object.entries(env ?? {})) {
    if (typeof value !== "string" || value.length < MIN_ENV_SECRET) continue;
    if (SECRET_ENV_NAME.test(name)) values.push(value);
  }
  // longest first, so a value that contains another is replaced whole
  return [...new Set(values)].sort((a, b) => b.length - a.length);
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Replaces secrets in one error-context text. Pure; `secrets` are literal values to remove. */
export function redactErrorContext(text, secrets = []) {
  let t = String(text);
  for (const s of secrets) {
    if (s && s.length >= MIN_ENV_SECRET) t = t.replace(new RegExp(escapeRegExp(s), "g"), REDACTED);
  }
  // aria snapshot: `- textbox "Passwort": value` (also `[ref=e5]`, `[active]` and other flags before the colon)
  t = t.replace(/^(\s*-\s*(?:textbox|searchbox|combobox|spinbutton)\s+"([^"]*)"[^:\n]*:)[ \t]*(\S.*)$/gim, (m, head, name) =>
    SECRET_NAME.test(name) ? `${head} ${REDACTED}` : m,
  );
  // JWT (three base64url parts, header starts with eyJ)
  t = t.replace(/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, REDACTED);
  // Supabase auth cookie values: sb-<ref>-auth-token[.<n>]=<value>
  t = t.replace(/(sb-[A-Za-z0-9-]+-auth-token(?:\.\d+)?)(\s*[=:]\s*)("?)[^\s";]+/g, `$1$2$3${REDACTED}`);
  // Authorization: Bearer <token>
  t = t.replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]{8,}/gi, `$1${REDACTED}`);
  // header lines: apikey / authorization / cookie / set-cookie
  t = t.replace(/(\b(?:apikey|authorization|set-cookie|cookie)\b["']?\s*[:=]\s*["']?)[^\n"']+/gi, `$1${REDACTED}`);
  // query or form values
  t = t.replace(/([?&](?:password|token|access_token|refresh_token|apikey|code)=)[^&\s"']+/gi, `$1${REDACTED}`);
  // «Test source» excerpt: secret-named constants and literals typed into a password field
  t = t.replace(/(\b(?:const|let|var)\s+\w*(?:PASSWORD|PASSWORT|SECRET|TOKEN|API_?KEY)\w*\s*(?::\s*\w+\s*)?=\s*)(["'`])[^"'`\n]*\2/gi, `$1$2${REDACTED}$2`);
  t = t.replace(/(getByLabel\(\s*(?:["'`][^"'`\n]*Passw[^"'`\n]*["'`]|\/[^/\n]*Passw[^/\n]*\/\w*)[^)\n]*\)\s*\.(?:fill|type|pressSequentially)\(\s*)(["'`])[^"'`\n]*\2/gi, `$1$2${REDACTED}$2`);
  return t;
}

/** Cuts a text to `max` lines; names the cut. */
export function capLines(text, max = MAX_LINES) {
  const lines = String(text).replace(/\r/g, "").split("\n");
  if (lines.length <= max) return lines.join("\n");
  return `${lines.slice(0, max).join("\n")}\n… ${lines.length - max} more lines cut (E2E-ERRCTX limit ${max}; full file in the playwright-report artifact)`;
}

/**
 * Builds the log text for the given files. `read(path)` returns the file text.
 * Returns { text, printed, total } where text already contains the stop-commands markers.
 */
export function buildLog(files, { root, read, secrets = [], token, maxFiles = MAX_FILES, maxLines = MAX_LINES }) {
  const out = [];
  const stop = token ?? randomBytes(16).toString("hex");
  if (files.length === 0) {
    out.push(`E2E-ERRCTX: no error-context.md below ${root}. Playwright wrote no page snapshot (the job may have failed before or outside a test).`);
    return { text: out.join("\n"), printed: 0, total: 0 };
  }
  const shown = files.slice(0, maxFiles);
  out.push(`E2E-ERRCTX: ${files.length} failed-test page snapshot(s) below ${root}; printing ${shown.length}. Secrets redacted.`);
  out.push(`::stop-commands::${stop}`);
  for (const f of shown) {
    const rel = relative(root, f).split(sep).join("/");
    let body;
    try {
      body = capLines(redactErrorContext(read(f), secrets), maxLines);
    } catch (e) {
      body = `(could not read: ${e && e.code ? e.code : "error"})`;
    }
    out.push(`===== error-context: ${rel} =====`);
    out.push(body);
    out.push(`===== end: ${rel} =====`);
  }
  if (files.length > shown.length) out.push(`… ${files.length - shown.length} more file(s) not printed (E2E-ERRCTX limit ${maxFiles}).`);
  out.push(`::${stop}::`);
  return { text: out.join("\n"), printed: shown.length, total: files.length };
}

function main(argv) {
  const root = argv[0] ?? "test-results";
  let isDir = false;
  try {
    isDir = statSync(root).isDirectory();
  } catch {
    isDir = false;
  }
  const files = isDir ? findErrorContexts(root) : [];
  const { text } = buildLog(files, {
    root,
    read: (p) => readFileSync(p, "utf8"),
    secrets: secretValuesFromEnv(process.env),
  });
  console.log(text);
  // diagnostic only: never changes the job verdict
  process.exitCode = 0;
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
