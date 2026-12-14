import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  JOB_NAMES,
  parseQueryOutput,
  pollReady,
  runQuery,
  stagingUrl,
  windowMinutes,
} from "../../scripts/staging-smoke-host-ready.mjs";

// SMK-HOST-READY (brief docs/agents/briefs/SMK-HOST-READY.md). Package tests next to the unchanged red probe cases of
// #2610 (smk-host-ready-rule.test.ts, smk-host-ready-verdict.test.ts): polling and its limit, fail closed on every
// unreadable input, the log-only window count, the project check, and the workflow wiring of both secret-holding jobs.

const JOBS = [11, 12];
type Row = { jobid: number; status: string; start_time: string; end_time: string | null };
const at = (hhmm: string, s = "00.500") => `2026-12-14T${hhmm}:${s}Z`;
const run = (jobid: number, hhmm: string, secs = 2, status = "succeeded"): Row => {
  const start = new Date(at(hhmm));
  return { jobid, status, start_time: start.toISOString(), end_time: new Date(start.getTime() + secs * 1000).toISOString() };
};
const clean = (mins: string[]) => mins.flatMap((m) => JOBS.map((j) => run(j, m)));

/** A fake clock: each sleep advances it; the query sees the clock's minute. */
function clock(startIso: string) {
  let t = Date.parse(startIso);
  return { now: () => t, sleep: async (ms: number) => void (t += ms), iso: () => new Date(t).toISOString() };
}

describe("SMK-HOST-READY polling", () => {
  it("ready at the first poll → no waiting, the clean minutes are named", async () => {
    const c = clock("2026-12-14T20:10:20Z");
    const r = await pollReady({ query: async () => ({ now: c.iso(), jobs: JOBS, rows: clean(["20:07", "20:08", "20:09"]) }), nowMs: c.now, sleep: c.sleep });
    expect(r.ready).toBe(true);
    expect(r.polls).toBe(1);
    expect(r.waitedSeconds).toBe(0);
    expect(r.clean).toEqual(["20:07", "20:08", "20:09"]);
  });

  it("a stall that ends → ready after waiting; the bad minutes seen while waiting are named", async () => {
    const c = clock("2026-12-14T20:10:20Z");
    // 20:08 bad; from 20:12:20 on, 20:09–20:11 are clean
    const rows = [...clean(["20:07", "20:09", "20:10", "20:11", "20:12"]), run(11, "20:08"), run(12, "20:08", 2, "failed")];
    const r = await pollReady({ query: async () => ({ now: c.iso(), jobs: JOBS, rows }), nowMs: c.now, sleep: c.sleep });
    expect(r.ready).toBe(true);
    expect(r.bad).toEqual(["20:08"]);
    expect(r.waitedSeconds).toBe(120);
    expect(r.clean).toEqual(["20:09", "20:10", "20:11"]);
  });

  it("never ready within 15 minutes → not ready, at most 15 min of waiting, every poll every 30 s", async () => {
    const c = clock("2026-12-14T20:10:20Z");
    let polls = 0;
    const r = await pollReady({
      query: async () => {
        polls += 1;
        return { now: c.iso(), jobs: JOBS, rows: [run(11, "20:09")] }; // job 12 never runs
      },
      nowMs: c.now,
      sleep: c.sleep,
    });
    expect(r.ready).toBe(false);
    expect(r.waitedSeconds).toBeLessThanOrEqual(15 * 60);
    expect(r.waitedSeconds).toBeGreaterThanOrEqual(14 * 60);
    expect(polls).toBe(r.polls);
    expect(r.polls).toBe(31); // at 0 s, every 30 s, last at 15:00
  });

  it("fail closed: a query that errors or throws on every poll is never ready", async () => {
    for (const query of [async () => ({ error: "psql exit 2" }), async () => { throw new Error("boom"); }]) {
      const c = clock("2026-12-14T20:10:20Z");
      const r = await pollReady({ query, nowMs: c.now, sleep: c.sleep });
      expect(r.ready).toBe(false);
    }
  });

  it("the query asks from 6 minutes back (3 clean minutes plus margin), as an ISO time", async () => {
    const c = clock("2026-12-14T20:10:20Z");
    const seen: string[] = [];
    await pollReady({ query: async (since: string) => (seen.push(since), { now: c.iso(), jobs: JOBS, rows: clean(["20:07", "20:08", "20:09"]) }), nowMs: c.now, sleep: c.sleep });
    expect(seen).toEqual(["2026-12-14T20:04:20.000Z"]);
  });
});

describe("SMK-HOST-READY query output and project check (fail closed)", () => {
  const line = (jobs: unknown, rows: unknown = []) => JSON.stringify({ now: "2026-12-14T20:10:20.000Z", jobs, rows });
  it("both job names present once → their ids, in rule order", () => {
    const p = parseQueryOutput(line([{ jobid: 12, jobname: JOB_NAMES[1] }, { jobid: 11, jobname: JOB_NAMES[0] }]));
    expect(p.jobs).toEqual([11, 12]);
  });
  it("a missing or doubled job name, or garbage → no jobs (never ready)", () => {
    expect(parseQueryOutput(line([{ jobid: 11, jobname: JOB_NAMES[0] }])).jobs).toEqual([]);
    expect(parseQueryOutput(line([{ jobid: 11, jobname: JOB_NAMES[0] }, { jobid: 13, jobname: JOB_NAMES[0] }, { jobid: 12, jobname: JOB_NAMES[1] }])).jobs).toEqual([]);
    expect(parseQueryOutput("ERROR something").jobs).toEqual([]);
    expect(parseQueryOutput("").jobs).toEqual([]);
  });
  it("only a navora-staging URL is accepted (same check as the ci staging job); prod or another project is refused", () => {
    const ref = "qpmdryxkktbqqkqpsnkj";
    expect(stagingUrl(`postgresql://postgres.${ref}:x@aws-0-eu-central-1.pooler.supabase.com:5432/postgres`, ref)).toBe(true);
    expect(stagingUrl(`postgresql://postgres:x@db.${ref}.supabase.co:5432/postgres`, ref)).toBe(true);
    expect(stagingUrl("postgresql://postgres.abcdefghijklmnopqrst:x@aws-0-eu-central-1.pooler.supabase.com:5432/postgres", ref)).toBe(false);
    expect(stagingUrl(`postgresql://postgres.${ref}:x@host/postgres`, "")).toBe(false);
  });
  it("runQuery refuses before connecting: no URL, a foreign project, a query that is not a read-only transaction", () => {
    const ref = "qpmdryxkktbqqkqpsnkj";
    const url = `postgresql://postgres.${ref}:x@127.0.0.1:1/postgres`;
    const ro = "begin transaction read only; select 1; commit;";
    expect(runQuery("2026-12-14T20:04:20.000Z", { HOST_QUERY: ro, STAGING_PROJECT_REF: ref }).error).toMatch(/not set/);
    expect(runQuery("2026-12-14T20:04:20.000Z", { STAGING_DB_URL: url, HOST_QUERY: ro, STAGING_PROJECT_REF: "abcdefghijklmnopqrst" }).error).toMatch(/navora-staging/);
    expect(runQuery("2026-12-14T20:04:20.000Z", { STAGING_DB_URL: url, HOST_QUERY: "select 1", STAGING_PROJECT_REF: ref }).error).toMatch(/read-only/);
    expect(runQuery("yesterday", { STAGING_DB_URL: url, HOST_QUERY: ro, STAGING_PROJECT_REF: ref }).error).toMatch(/since/);
  });
});

describe("SMK-HOST-READY log-only window count", () => {
  it("names the bad minutes between from and to; the minute cut by `from` counts, the running minute at `to` does not", () => {
    const rows = [...clean(["20:20", "20:22", "20:23"]), run(11, "20:21"), run(12, "20:21", 45)];
    const w = windowMinutes({ rows, jobs: JOBS, from: "2026-12-14T20:20:40Z", to: "2026-12-14T20:24:10Z" });
    expect(w).toEqual({ ok: true, minutes: 4, bad: ["20:21"] });
  });
  it("unreadable (error or missing times) → ok=false, never a count of zero bad minutes", () => {
    expect(windowMinutes({ rows: clean(["20:20"]), jobs: JOBS, from: "", to: "2026-12-14T20:24:10Z" }).ok).toBe(false);
    expect(windowMinutes({ rows: clean(["20:20"]), jobs: JOBS, from: "2026-12-14T20:20:00Z", to: "2026-12-14T20:21:10Z", error: "x" }).ok).toBe(false);
    expect(windowMinutes({ rows: clean(["20:20"]), jobs: [], from: "2026-12-14T20:20:00Z", to: "2026-12-14T20:21:10Z" }).ok).toBe(false);
  });
});

// Text slice of one top-level job (2-space indent), as in smk-host-ready-verdict.test.ts.
function job(wf: string, name: string): string {
  const start = wf.indexOf(`\n  ${name}:\n`);
  if (start < 0) return "";
  const rest = wf.slice(start + 1);
  const next = rest.slice(1).search(/\n  [a-z][a-z0-9-]*:\n/);
  return next < 0 ? rest : rest.slice(0, next + 1);
}
const query = (j: string) => {
  const m = j.match(/HOST_QUERY: \|\n([\s\S]*?)\n\s+run: /);
  return m ? m[1].replace(/^ {12}/gm, "") : "";
};

describe("SMK-HOST-READY workflow wiring (permission tests)", () => {
  const wf = readFileSync(".github/workflows/staging-smoke.yml", "utf8");
  const host = job(wf, "host-ready");
  const after = job(wf, "host-after");
  const smoke = job(wf, "smoke");
  const notify = job(wf, "notify");

  it("only host-ready and host-after hold the database secret; both guard on recovery/main first and write nothing", () => {
    expect((wf.match(/secrets\.STAGING_DB_URL/g) ?? []).length).toBe(2);
    for (const j of [host, after]) {
      expect(j).toContain("secrets.STAGING_DB_URL");
      expect(j.indexOf("git merge-base --is-ancestor")).toBeGreaterThan(0);
      expect(j.indexOf("git merge-base --is-ancestor")).toBeLessThan(j.indexOf("secrets.STAGING_DB_URL"));
      expect(j).not.toMatch(/: write/);
      expect(j).not.toMatch(/npm (ci|install)|npx |setup-node|actions\/cache/); // no third-party code next to the secret
      expect(j).not.toMatch(/secrets\.STAGING_SMOKE_PW/);
    }
  });
  it("both jobs run the same query: read-only transaction, cron run facts only, no job text or messages", () => {
    const q = query(host);
    expect(q).not.toBe("");
    expect(query(after)).toBe(q);
    expect(q).toMatch(/^begin transaction read only;/);
    expect(q.trim().endsWith("commit;")).toBe(true);
    expect(q).not.toMatch(/return_message|\bcommand\b|\binsert\b|\bupdate\b|\bdelete\b|\bcall\b/i);
    for (const n of JOB_NAMES) expect(q).toContain(`'${n}'`);
  });
  it("the click paths run only on ready=yes, and the verdict gets the host input", () => {
    const paths = smoke.slice(smoke.indexOf("- name: Click paths on navora-staging"), smoke.indexOf("\n      - ", smoke.indexOf("- name: Click paths on navora-staging") + 1));
    expect(paths).toContain("if: needs.host-ready.outputs.ready == 'yes'");
    expect(smoke).toContain("HOST_READY: ${{ needs.host-ready.outputs.ready }}");
    expect(smoke.indexOf("id: t0")).toBeLessThan(smoke.indexOf("id: paths"));
    expect(smoke.indexOf("id: t1")).toBeGreaterThan(smoke.indexOf("--last-failed"));
    expect(smoke.indexOf("id: t1")).toBeLessThan(smoke.indexOf("- name: Staging smoke verdict"));
  });
  it("host-after is log only: it needs the smoke, changes no verdict and is not an ancestor of notify or full", () => {
    expect(after).toContain("needs: [host-ready, smoke]");
    expect(after).toContain("staging-smoke-host-ready.mjs window");
    expect(notify).toContain("needs: [scope, smoke]");
    expect(job(wf, "full")).toContain("needs: [smoke]");
  });
  it("notify names host-not-ready as its own class (no regression, no R6 window)", () => {
    expect(notify).toContain('if [ "$VERDICT" = "host-not-ready" ]; then');
    expect(notify).toMatch(/Host nicht bereit .*no R6 window/);
  });
  it("new job names do not start with «staging smoke (» (the scope and daily scripts read that name as the click-path job)", () => {
    expect(host).toMatch(/name: host readiness/);
    expect(after).toMatch(/name: host minutes/);
  });
});
