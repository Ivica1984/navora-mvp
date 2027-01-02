import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { classifyPushOutput, main, MAX_ATTEMPTS } from "../../scripts/staging/db-push-retry.mjs";

/**
 * STG-DRYRUN-RETRY (po 2026-12-14 06:39, contract in docs/agents/journal/2026-12-14-0639-po.md): `supabase db push`
 * against navora-staging is retried only on a connection-establishment error before any migration started, at most
 * 3 attempts, each logged; a migration or SQL error is never retried and still fails. Fixtures are the real outputs
 * from the job logs of 2026-12-14 (host and user only; the CLI never prints the password).
 */
const HOST = "host=aws-0-eu-central-2.pooler.supabase.com user=postgres.qpmdryxkktbqqkqpsnkj database=postgres";
const TERMINATED = `Connecting to remote database...\nfailed to connect to postgres: failed to connect to \`${HOST}\`: Connection terminated unexpectedly\nTry rerunning the command with --debug to troubleshoot the error.\n`;
const AUTHQUERY = `Connecting to remote database...\nfailed to connect to postgres: failed to connect to \`${HOST}\`: server error (FATAL: (EAUTHQUERY) auth_query secret check timed out (SQLSTATE XX000))\nTry rerunning the command with --debug to troubleshoot the error.\n`;
const APPLIED = `Connecting to remote database...\nDo you want to push these migrations to the remote database?\n • 20261021000228_x.sql\n\n [Y/n] \nApplying migration 20261021000228_x.sql...\nFinished supabase db push.\n`;
const MIGRATION_ERROR = `Connecting to remote database...\nDo you want to push these migrations to the remote database?\n • 20261021000229_x.sql\n\n [Y/n] \nApplying migration 20261021000229_x.sql...\nERROR: column "foo" does not exist (SQLSTATE 42703)\nAt statement 3: select foo from bar\n`;
const LOST_DURING_MIGRATION = `Connecting to remote database...\nApplying migration 20261021000229_x.sql...\nfailed to connect to postgres: Connection terminated unexpectedly\n`;

describe("STG-DRYRUN-RETRY: classifyPushOutput", () => {
  it("exit 0 is ok", () => {
    expect(classifyPushOutput(APPLIED, 0).decision).toBe("ok");
  });

  it("retries the two connection errors seen on 2026-12-14", () => {
    expect(classifyPushOutput(TERMINATED, 1)).toMatchObject({ decision: "retry", matched: "failed-to-connect" });
    expect(classifyPushOutput(AUTHQUERY, 1)).toMatchObject({ decision: "retry", matched: "failed-to-connect" });
    expect(classifyPushOutput("server error (FATAL: (EAUTHQUERY) auth_query secret check timed out", 1)).toMatchObject({
      decision: "retry",
      matched: "auth-query-timeout",
    });
  });

  it("never retries a migration or SQL error", () => {
    expect(classifyPushOutput(MIGRATION_ERROR, 1)).toMatchObject({ decision: "fail", reason: "migration-started" });
  });

  it("never retries once a migration started, even on a connection loss", () => {
    expect(classifyPushOutput(LOST_DURING_MIGRATION, 1)).toMatchObject({ decision: "fail", reason: "migration-started" });
  });

  it("fails closed on unknown output and on empty output", () => {
    expect(classifyPushOutput("Error: something else", 1).decision).toBe("fail");
    expect(classifyPushOutput("", 1).decision).toBe("fail");
    expect(classifyPushOutput(undefined, 2).decision).toBe("fail");
    // «failed to connect» only counts at the start of a line (the CLI's own connect error), not inside SQL text
    expect(classifyPushOutput("ERROR: raise 'x failed to connect to postgres: y'", 1).decision).toBe("fail");
  });
});

describe("STG-DRYRUN-RETRY: main runs the command at most 3 times", () => {
  let dir: string;
  let summary: string;
  const prevSummary = process.env.GITHUB_STEP_SUMMARY;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "stg-retry-"));
    summary = join(dir, "summary.md");
    writeFileSync(summary, "");
    process.env.GITHUB_STEP_SUMMARY = summary;
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
    if (prevSummary === undefined) delete process.env.GITHUB_STEP_SUMMARY;
    else process.env.GITHUB_STEP_SUMMARY = prevSummary;
  });

  /** A fake CLI: prints outputs[n] for attempt n (last one repeats) and exits with codes[n]; counts its calls. */
  function fake(outputs: string[], codes: number[]): string[] {
    const counter = join(dir, "count");
    writeFileSync(counter, "0");
    writeFileSync(join(dir, "outputs.json"), JSON.stringify({ outputs, codes }));
    const script = `
      const fs=require("fs");const c=${JSON.stringify(counter)};
      const n=Number(fs.readFileSync(c,"utf8"));fs.writeFileSync(c,String(n+1));
      const {outputs,codes}=JSON.parse(fs.readFileSync(${JSON.stringify(join(dir, "outputs.json"))},"utf8"));
      const i=Math.min(n,outputs.length-1);process.stdout.write(outputs[i]);process.exit(codes[Math.min(n,codes.length-1)]);`;
    return [process.execPath, "-e", script];
  }
  const calls = () => Number(readFileSync(join(dir, "count"), "utf8"));
  const noSleep = { backoffMs: 0, sleep: async () => {} };

  it("green on the second attempt after one connection error, logged", async () => {
    expect(await main(fake([TERMINATED, APPLIED], [1, 0]), noSleep)).toBe(0);
    expect(calls()).toBe(2);
    const s = readFileSync(summary, "utf8");
    expect(s).toContain("attempt 1 of 3: connection-establishment error (failed-to-connect)");
    expect(s).toContain("attempt 2 of 3 succeeded");
  });

  it("stops after 3 connection errors and fails", async () => {
    expect(MAX_ATTEMPTS).toBe(3);
    expect(await main(fake([AUTHQUERY], [1]), noSleep)).not.toBe(0);
    expect(calls()).toBe(3);
    expect(readFileSync(summary, "utf8")).toContain("attempt 3 of 3");
  });

  it("a migration error exits non-zero with no second attempt", async () => {
    expect(await main(fake([MIGRATION_ERROR, APPLIED], [1, 0]), noSleep)).not.toBe(0);
    expect(calls()).toBe(1);
    expect(readFileSync(summary, "utf8")).toContain("migration-started); not retried");
  });

  it("a first-time success runs once and writes no retry line", async () => {
    expect(await main(fake([APPLIED], [0]), noSleep)).toBe(0);
    expect(calls()).toBe(1);
    expect(readFileSync(summary, "utf8")).toBe("");
  });

  it("waits the back-off between attempts", async () => {
    const waits: number[] = [];
    await main(fake([TERMINATED], [1]), { backoffMs: 20_000, sleep: async (ms: number) => void waits.push(ms) });
    expect(waits).toEqual([20_000, 20_000]);
  });
});

describe("STG-DRYRUN-RETRY: ci.yml uses the wrapper for both pushes, no step removed", () => {
  const ci = readFileSync(join(process.cwd(), ".github/workflows/ci.yml"), "utf8");
  it("dry run and real push go through the wrapper", () => {
    expect(ci).toContain('node scripts/staging/db-push-retry.mjs supabase db push --dry-run --db-url "$STAGING_DB_URL"');
    expect(ci).toContain('node scripts/staging/db-push-retry.mjs supabase db push --db-url "$STAGING_DB_URL"');
    expect(ci.match(/supabase db push/g)).toHaveLength(2);
    expect(ci).toContain("name: staging (migrations → navora-staging)");
  });
});
