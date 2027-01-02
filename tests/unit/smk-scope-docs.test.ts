import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as scope from "../../scripts/staging-smoke-scope.mjs";

// SMK-SCOPE-DOCS (brief docs/agents/briefs/SMK-SCOPE-DOCS.md, approved by `po` 2026-12-26 09:39 with P1 to P4): a
// docs-only merge in the morning window starts no second click-path run on app code that was already clicked in that
// window; the run carries the earlier run's verdict (red stays red) and never claims full=yes. Any doubt clicks.
//
// Today's case (P3, 2026-12-26): cf648ab9 clicked 07:20–08:02 (run 51904305553, red), the docs merge db985252 clicked
// again 08:06–08:53 (run 51905377141, red), the docs merge 8f694d65 clicked a third time from 10:20 (run 51923178096).
// cf648ab9..8f694d65 changes only docs.

const MAIN = "refs/heads/recovery/main";
const at = (hhmm: string, day = "2026-12-26") => Date.parse(`${day}T${hhmm}:00+01:00`);
const iso = (hhmm: string, day = "2026-12-26") => new Date(at(hhmm, day)).toISOString();
const P = "cf648ab9".padEnd(40, "0");
const HEAD = "db985252".padEnd(40, "0");
const OTHER = "aaaaaaaa".padEnd(40, "0");
const code = ["src/app/field/page.tsx"]; // the STG-SMOKE-1 base (last green, 24.12.) sees code changes
const docs = ["docs/agents/journal/2026-12-26-0730-eng.md"];

type Step = { name: string; conclusion: string | null; started_at?: string | null };
type Job = { name: string; conclusion: string | null; steps?: Step[] };

function clickJobs(conclusion: "success" | "failure", startedHHMM: string, opts: { full?: boolean; step?: string | null; day?: string } = {}): Job[] {
  const jobs: Job[] = [
    { name: "staging smoke scope (docs-only merges skip)", conclusion: "success" },
    { name: "host readiness (pg_cron on navora-staging)", conclusion: "success" },
    {
      name: "staging smoke (founder click paths 1 and 2)",
      conclusion,
      steps: [
        { name: "May the click paths start now (06:00 to 13:00 Zurich after a merge; by hand always)", conclusion: "success", started_at: iso(startedHHMM, opts.day) },
        { name: "Click paths on navora-staging", conclusion: opts.step === undefined ? conclusion : opts.step, started_at: iso(startedHHMM, opts.day) },
      ],
    },
    { name: "staging smoke full evidence (every path ran green)", conclusion: opts.full ? "success" : "skipped" },
  ];
  return jobs;
}

const run = (id: number, sha = P, conclusion: string | null = "failure", extra: Record<string, unknown> = {}) => ({
  id,
  head_sha: sha,
  head_branch: "recovery/main",
  event: "push",
  status: "completed",
  conclusion,
  ...extra,
});

function input(over: Partial<Parameters<typeof scope.pickCovered>[0]> & { jobs?: Record<number, Job[] | null> } = {}) {
  const jobs = over.jobs ?? { 51904305553: clickJobs("failure", "07:20") };
  return {
    runs: [run(51904305553)],
    jobsOf: (id: number) => (id in jobs ? jobs[id] : null),
    isAncestor: (a: string, d: string) => a === P && d === HEAD,
    diffFiles: (from: string, to: string) => (to === HEAD && (from === P || from === `${HEAD}^1`) ? docs : null),
    sha: HEAD,
    nowMs: at("08:05"),
    ...over,
  };
}

describe("SMK-SCOPE-DOCS: red first, today's case", () => {
  it("a docs-only push after a completed red click run in the same window on the same app code is covered, not clicked again", () => {
    // Before the fix: pickCovered and decideWithCover do not exist, decideAt alone says run=true.
    expect(typeof scope.pickCovered).toBe("function");
    const cover = scope.pickCovered(input());
    expect(cover).toMatchObject({ covered: 51904305553, sha: P, verdict: "red" });
    const d = scope.decideWithCover("push", MAIN, code, at("08:05"), cover);
    expect(d).toMatchObject({ run: false, hours: "open", covered: 51904305553, coveredVerdict: "red" });
    expect(scope.outputLines(d)).toBe(`run=false\nhours=open\ncovered=51904305553\ncovered_sha=${P}\ncovered_verdict=red\n`);
  });
});

describe("SMK-SCOPE-DOCS: positive", () => {
  it("a green earlier run with full evidence green is carried as green", () => {
    const cover = scope.pickCovered(input({ runs: [run(1, P, "success")], jobs: { 1: clickJobs("success", "07:20", { full: true }) } }));
    expect(cover).toMatchObject({ covered: 1, verdict: "green" });
    expect(scope.decideWithCover("push", MAIN, code, at("08:05"), cover)).toMatchObject({ run: false, covered: 1, coveredVerdict: "green" });
  });
  it("runs without started paths in between (a docs skip, host not ready) are passed over", () => {
    const skipped: Job[] = [{ name: "staging smoke (founder click paths 1 and 2)", conclusion: "skipped" }];
    const notReady = clickJobs("failure", "07:50", { step: "skipped" });
    const mid = "bbbbbbbb".padEnd(40, "0");
    const cover = scope.pickCovered(
      input({
        runs: [run(3, mid, "success"), run(2, mid, "failure"), run(1)],
        jobs: { 3: skipped, 2: notReady, 1: clickJobs("failure", "07:20") },
        isAncestor: (a, d) => d === HEAD && (a === P || a === mid),
      }),
    );
    expect(cover).toMatchObject({ covered: 1, verdict: "red" });
  });
});

describe("SMK-SCOPE-DOCS: negative, each still clicks", () => {
  const clicks = (cover: ReturnType<typeof scope.pickCovered>) => {
    expect(cover.covered).toBeNull();
    expect(scope.decideWithCover("push", MAIN, code, at("08:05"), cover)).toMatchObject({ run: true, hours: "open" });
    expect(scope.outputLines(scope.decideWithCover("push", MAIN, code, at("08:05"), cover))).toBe("run=true\nhours=open\n");
  };
  it("a non-docs file in this push", () => {
    clicks(scope.pickCovered(input({ diffFiles: (from) => (from === `${HEAD}^1` ? ["docs/x.md", "src/lib/a.ts"] : docs) })));
  });
  it("a non-docs file between the clicked commit and this commit", () => {
    clicks(scope.pickCovered(input({ diffFiles: (from) => (from === P ? ["docs/x.md", "supabase/migrations/1.sql"] : docs) })));
  });
  it("the earlier click-path job skipped or cancelled, or its run cancelled", () => {
    clicks(scope.pickCovered(input({ jobs: { 51904305553: [{ name: "staging smoke (founder click paths 1 and 2)", conclusion: "skipped" }] } })));
    clicks(scope.pickCovered(input({ jobs: { 51904305553: clickJobs("failure", "07:20", { step: "cancelled" }) } })));
    clicks(scope.pickCovered(input({ jobs: { 51904305553: [{ ...clickJobs("failure", "07:20")[2], conclusion: "cancelled" }] } })));
    clicks(scope.pickCovered(input({ runs: [run(51904305553, P, "cancelled")] })));
  });
  it("a green click-path job without full evidence (full=no) is no clear verdict", () => {
    clicks(scope.pickCovered(input({ runs: [run(1, P, "success")], jobs: { 1: clickJobs("success", "07:20", { full: false }) } })));
  });
  it("the earlier paths started on another day or outside the window, or now is outside it", () => {
    clicks(scope.pickCovered(input({ jobs: { 51904305553: clickJobs("failure", "07:20", { day: "2026-12-25" }) } })));
    clicks(scope.pickCovered(input({ jobs: { 51904305553: clickJobs("failure", "05:50") } })));
    const late = scope.pickCovered(input({ nowMs: at("13:00") }));
    expect(late.covered).toBeNull();
    // outside the hours the SMK-MORNING rule stays as it was: no click, hours=closed, not covered
    expect(scope.decideWithCover("push", MAIN, code, at("13:00"), late)).toMatchObject({ run: false, hours: "closed" });
  });
  it("jobs or diff unreadable, runs unreadable, not an ancestor", () => {
    clicks(scope.pickCovered(input({ jobs: { 51904305553: null } })));
    clicks(scope.pickCovered(input({ diffFiles: () => null })));
    clicks(scope.pickCovered(input({ diffFiles: () => { throw new Error("git"); } })));
    clicks(scope.pickCovered(input({ runs: null as never })));
    clicks(scope.pickCovered(input({ isAncestor: () => { throw new Error("git"); } })));
    clicks(scope.pickCovered(input({ runs: [run(51904305553, OTHER)] })));
  });
  it("a newer clicked run in the window on other code stops the search (no older run is used)", () => {
    const mid = "bbbbbbbb".padEnd(40, "0");
    clicks(
      scope.pickCovered(
        input({
          runs: [run(2, mid), run(1)],
          jobs: { 2: clickJobs("failure", "07:50"), 1: clickJobs("failure", "07:20") },
          isAncestor: (a, d) => d === HEAD && (a === P || a === mid),
          diffFiles: (from) => (from === mid ? ["src/app/team/page.tsx"] : docs),
        }),
      ),
    );
  });
  it("a manual start is never covered (staging-smoke/** push, workflow_dispatch)", () => {
    const cover = scope.pickCovered(input());
    expect(scope.decideWithCover("push", "refs/heads/staging-smoke/daily-2026-12-26", code, at("08:05"), cover)).toMatchObject({ run: true });
    expect(scope.decideWithCover("workflow_dispatch", MAIN, [], at("08:05"), cover)).toMatchObject({ run: true });
  });
  it("the existing docs-only skip against the last green smoke stays as it was", () => {
    expect(scope.decideWithCover("push", MAIN, docs, at("08:05"), scope.pickCovered(input()))).toMatchObject({ run: false, hours: "open" });
    expect(scope.decideWithCover("push", MAIN, docs, at("08:05"), null).covered).toBeUndefined();
  });
});

describe("SMK-SCOPE-DOCS: the carried verdict (rule 2, P2)", () => {
  it("red is red in its own words, exit 1, never «not started», never full=yes", () => {
    const m = scope.coveredMessage({ run: "51904305553", sha: P, verdict: "red" });
    expect(m.ok).toBe(false);
    expect(m.text).toContain("Carried verdict: red");
    expect(m.text).toContain("run 51904305553");
    expect(m.text).not.toMatch(/not started|full=yes/);
  });
  it("green only for a green covered run, and it names that run as the evidence", () => {
    const m = scope.coveredMessage({ run: "1", sha: P, verdict: "green" });
    expect(m.ok).toBe(true);
    expect(m.text).toContain("belongs to run 1, not to this commit");
    expect(m.text).not.toContain("full=yes");
  });
  it("anything unreadable is red, never green", () => {
    for (const v of [undefined, "", "green-selected", "full"]) expect(scope.coveredMessage({ run: "1", sha: P, verdict: v }).ok).toBe(false);
    expect(scope.coveredMessage({ run: "", sha: P, verdict: "green" }).ok).toBe(false);
    expect(scope.coveredMessage({ run: "1; rm", sha: P, verdict: "green" }).ok).toBe(false);
  });
});

// Text slice of one top-level job of the workflow (2-space indent), as in the other wiring tests.
function jobText(wf: string, name: string): string {
  const start = wf.indexOf(`\n  ${name}:\n`);
  if (start < 0) return "";
  const rest = wf.slice(start + 1);
  const next = rest.slice(1).search(/\n  [a-z][a-z0-9-]*:\n/);
  return next < 0 ? rest : rest.slice(0, next + 1);
}

describe("SMK-SCOPE-DOCS: workflow wiring", () => {
  const wf = readFileSync(".github/workflows/staging-smoke.yml", "utf8");
  const sc = jobText(wf, "scope");
  const cov = jobText(wf, "covered");
  it("the scope gives covered, covered_sha and covered_verdict", () => {
    expect(sc).toContain("covered: ${{ steps.scope.outputs.covered }}");
    expect(sc).toContain("covered_sha: ${{ steps.scope.outputs.covered_sha }}");
    expect(sc).toContain("covered_verdict: ${{ steps.scope.outputs.covered_verdict }}");
  });
  it("the covered job runs only for a covered push, repeats the verdict, holds no secret, writes nothing, is no click-path job", () => {
    expect(cov).toContain("needs: [scope]");
    expect(cov).toContain("if: needs.scope.outputs.covered != ''");
    expect(cov).toContain("run: node scripts/staging-smoke-scope.mjs covered");
    expect(cov).toContain("COVERED_VERDICT: ${{ needs.scope.outputs.covered_verdict }}");
    expect(cov).not.toMatch(/secrets\./);
    expect(cov).not.toMatch(/write/);
    expect(cov).not.toContain("continue-on-error");
    const name = /name: (.*)\n/.exec(cov)?.[1] ?? "";
    expect(name).toBe("click paths already ran this window on the same code");
    expect(name.startsWith("staging smoke")).toBe(false);
  });
  it("the click-path, host and full evidence jobs are as they were", () => {
    expect(jobText(wf, "smoke")).toContain("if: needs.scope.outputs.run == 'true'");
    expect(jobText(wf, "host-ready")).toContain("if: needs.scope.outputs.run == 'true'");
    expect(jobText(wf, "full")).toContain("if: needs.smoke.outputs.full == 'yes'");
    expect(jobText(wf, "outside-hours")).toContain("if: needs.scope.outputs.hours == 'closed'");
  });
});
