import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * PROD1 (brief docs/agents/briefs/PROD.md; founder live 2026-12-09, issue #2368): the `prod` job of ci.yml applies the
 * repository's migrations to `yunelora-prod` (Zurich, Free, synthetic data only, FE-062/FE-063) only on a push to
 * recovery/main, only after the four required jobs and `staging` are green, through an environment secret that no
 * pull-request workflow can read. Never the seed, never a reset, never an account token. Reads the workflow file only.
 */
const CI = readFileSync(join(process.cwd(), ".github/workflows/ci.yml"), "utf8");
const PROD_REF = "kndqexpgvfxaghhzhfjt";
const STAGING_REF = "qpmdryxkktbqqkqpsnkj";

/** The text of a top-level job (up to the next top-level job or the end). */
function job(src: string, name: string): string {
  const start = src.search(new RegExp(`^ {2}${name}:\\s*$`, "m"));
  if (start < 0) return "";
  const rest = src.slice(start + 1);
  const next = rest.search(/^ {2}[a-z][\w-]*:\s*$/m);
  return next < 0 ? src.slice(start) : src.slice(start, start + 1 + next);
}

describe("PROD1: production migration job in ci.yml", () => {
  const prod = job(CI, "prod");

  it("exists and needs the four required jobs and staging (every migration runs on staging first)", () => {
    expect(prod).not.toBe("");
    const needs = prod.match(/^ {4}needs:\s*\[([^\]]*)\]/m)?.[1].split(",").map((s) => s.trim()).sort();
    expect(needs).toEqual(["app", "db", "e2e", "staging", "ui-screenshots"]);
  });

  it("runs only on a push to recovery/main, never for a pull request", () => {
    const cond = prod.match(/^ {4}if: (.*)$/m)?.[1] ?? "";
    expect(cond).toBe("github.event_name == 'push' && github.ref == 'refs/heads/recovery/main'");
    expect(prod).not.toMatch(/pull_request/);
    expect(prod).not.toMatch(/--dry-run/);
  });

  it("reads the connection string only through the `production` environment (branch rule recovery/main)", () => {
    expect(prod).toMatch(/^ {4}environment: production\s*$/m);
  });

  it("targets only yunelora-prod, never staging or the deleted old project", () => {
    expect(prod).toContain(`PROD_PROJECT_REF: ${PROD_REF}`);
    const refs = [...prod.matchAll(/\b[a-z]{20}\b/g)].map((m) => m[0]);
    expect(new Set(refs)).toEqual(new Set([PROD_REF]));
    expect(prod).not.toContain(STAGING_REF);
    expect(prod).not.toMatch(/STAGING_DB_URL/);
    expect(CI).not.toContain("jwmfxrmougneeceldhsa");
  });

  it("the staging job never reaches the production secret", () => {
    expect(job(CI, "staging")).not.toMatch(/PROD_DB_URL|kndqexpgvfxaghhzhfjt/);
  });

  it("writes exactly once, with no seed, no reset and no account token", () => {
    expect(prod.match(/supabase db push/g)).toHaveLength(1);
    expect(prod).not.toMatch(/--include-seed|db reset|seed\.sql|--include-all/);
    expect(prod).not.toMatch(/SUPABASE_ACCESS_TOKEN|supabase link/);
  });

  it("keeps the secret out of run lines: one env value, never echoed", () => {
    const secretLines = prod.split("\n").filter((l) => l.includes("secrets."));
    expect(secretLines.map((l) => l.trim())).toEqual(["PROD_DB_URL: ${{ secrets.PROD_DB_URL }}"]);
    expect(prod).not.toMatch(/echo[^\n]*\$\{?PROD_DB_URL/);
  });

  it("fails red, before any connection, when the secret is missing or names another project", () => {
    expect(prod).toMatch(/environment secret PROD_DB_URL \(environment production\) not set[^\n]*"\n\s+exit 1/);
    expect(prod).not.toMatch(/::warning title=prod secrets/);
    expect(prod).toMatch(/\*"postgres\.\$PROD_PROJECT_REF:"\*/);
    expect(prod).toMatch(/does not name the project yunelora-prod"; exit 1/);
    expect(prod.indexOf("does not name the project")).toBeLessThan(prod.indexOf("supabase db push"));
  });

  it("never two at once and never cancelled midway", () => {
    expect(prod).toMatch(/concurrency:\s*\n\s+group: prod-yunelora\s*\n\s+cancel-in-progress: false/);
  });
});
