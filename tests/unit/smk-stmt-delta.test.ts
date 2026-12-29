import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// SMK-STMT-DELTA (brief docs/agents/briefs/SMK-STMT-DELTA.md, approved by `po` 2026-12-29 13:39 CET).
// RED PROBE, preparation only (WORKING MODE 7): the module `scripts/staging-smoke-stmt-delta.mjs` and the workflow
// steps do not exist yet. These cases fix the contract the build will implement after READ-COST-PAA fix #3078 merges.
// Snapshot figures are synthetic; key = userid:dbid:queryid:toplevel as pg_stat_statements keys its entries.

const MOD = "../../scripts/staging-smoke-stmt-delta.mjs";
const load = async () => import(/* @vite-ignore */ MOD);

type Row = {
  userid: number; dbid: number; queryid: string; toplevel: boolean; query: string;
  calls: number; total_exec_time: number; max_exec_time: number; rows: number;
  shared_blks_hit: number; shared_blks_read: number;
};
const row = (queryid: string, calls: number, total: number, extra: Partial<Row> = {}): Row => ({
  userid: 10, dbid: 5, queryid, toplevel: true, query: `select ${queryid} from t where a = $1`,
  calls, total_exec_time: total, max_exec_time: total / Math.max(calls, 1) * 2, rows: calls,
  shared_blks_hit: calls * 10, shared_blks_read: calls, ...extra,
});
const snap = (taken_at: string, rows: Row[], stats_reset = "2026-12-08T00:00:00Z") => ({ taken_at, stats_reset, readable: true, rows });
const BEFORE_AT = "2026-12-30T05:30:00Z";
const AFTER_AT = "2026-12-30T05:52:00Z";

describe("SMK-STMT-DELTA: two snapshots give the top list of the window", () => {
  it("delta per statement: calls, total, mean, rows, hits and reads of the window only", async () => {
    const m = await load();
    const d = m.stmtDelta(
      snap(BEFORE_AT, [row("q1", 100, 1000), row("q2", 10, 50)]),
      snap(AFTER_AT, [row("q1", 140, 9000), row("q2", 12, 60)]),
    );
    expect(d.state).toBe("ok");
    expect(d.top[0]).toMatchObject({ queryid: "q1", status: "delta", calls: 40, totalMs: 8000, meanMs: 200, rows: 40, hit: 400, read: 40 });
    expect(d.top[1]).toMatchObject({ queryid: "q2", calls: 2, totalMs: 10, meanMs: 5 });
  });

  it("ranked by window total time, at least 15 entries when there are 15", async () => {
    const m = await load();
    expect(m.TOP_N).toBeGreaterThanOrEqual(15);
    const ids = Array.from({ length: 20 }, (_, i) => `q${i}`);
    const d = m.stmtDelta(
      snap(BEFORE_AT, ids.map((q) => row(q, 1, 1))),
      snap(AFTER_AT, ids.map((q, i) => row(q, 2, 1 + i * 10))),
    );
    expect(d.top).toHaveLength(m.TOP_N);
    expect(d.top[0].queryid).toBe("q19");
    expect(d.top.map((t: { totalMs: number }) => t.totalMs)).toEqual([...d.top.map((t: { totalMs: number }) => t.totalMs)].sort((a, b) => b - a));
  });

  it("a statement without calls in the window is not listed", async () => {
    const m = await load();
    const d = m.stmtDelta(snap(BEFORE_AT, [row("q1", 5, 50)]), snap(AFTER_AT, [row("q1", 5, 50)]));
    expect(d.top).toEqual([]);
  });

  it("present only in the second snapshot → status new, its whole figures count for the window", async () => {
    const m = await load();
    const d = m.stmtDelta(snap(BEFORE_AT, []), snap(AFTER_AT, [row("qn", 3, 7500)]));
    expect(d.top[0]).toMatchObject({ queryid: "qn", status: "new", calls: 3, totalMs: 7500, meanMs: 2500 });
  });

  it("max is labelled «since entry», never as a window maximum (pg_stat_statements keeps no window max)", async () => {
    const m = await load();
    const d = m.stmtDelta(snap(BEFORE_AT, [row("q1", 1, 1, { max_exec_time: 7900 })]), snap(AFTER_AT, [row("q1", 2, 9, { max_exec_time: 7900 })]));
    expect(d.top[0].maxSinceEntryMs).toBe(7900);
    expect(d.top[0]).not.toHaveProperty("maxMs");
  });

  it("same queryid, different user or toplevel → separate entries", async () => {
    const m = await load();
    const d = m.stmtDelta(
      snap(BEFORE_AT, [row("q1", 1, 1), row("q1", 1, 1, { userid: 11 })]),
      snap(AFTER_AT, [row("q1", 2, 11), row("q1", 3, 31, { userid: 11 })]),
    );
    expect(d.top).toHaveLength(2);
  });
});

describe("SMK-STMT-DELTA: a reset is UNKNOWN, never a negative figure", () => {
  it("one entry reset or evicted between snapshots (calls or total fall) → unknown, not ranked, counted", async () => {
    const m = await load();
    const d = m.stmtDelta(snap(BEFORE_AT, [row("q1", 100, 9000), row("q2", 1, 1)]), snap(AFTER_AT, [row("q1", 4, 300), row("q2", 2, 5)]));
    expect(d.state).toBe("ok");
    expect(d.top.map((t: { queryid: string }) => t.queryid)).toEqual(["q2"]);
    expect(d.unknown).toBe(1);
    for (const t of d.top) for (const k of ["calls", "totalMs", "rows", "hit", "read"]) expect(t[k]).toBeGreaterThanOrEqual(0);
  });

  it("the whole view reset between snapshots (stats_reset changed) → state unknown-reset, no top list", async () => {
    const m = await load();
    const d = m.stmtDelta(snap(BEFORE_AT, [row("q1", 1, 1)]), snap(AFTER_AT, [row("q1", 2, 2)], "2026-12-30T05:40:00Z"));
    expect(d.state).toBe("unknown-reset");
    expect(d.top).toEqual([]);
  });

  it("second snapshot older than the first, or a time missing → state error (fail closed, log only)", async () => {
    const m = await load();
    expect(m.stmtDelta(snap(AFTER_AT, []), snap(BEFORE_AT, [])).state).toBe("error");
    expect(m.stmtDelta(snap("", []), snap(AFTER_AT, [])).state).toBe("error");
    expect(m.stmtDelta(null, snap(AFTER_AT, [])).state).toBe("error");
  });
});

describe("SMK-STMT-DELTA: the log", () => {
  it("names the window, track = top and that cancelled calls are not counted", async () => {
    const m = await load();
    const text = m.formatReport(m.stmtDelta(snap(BEFORE_AT, [row("q1", 1, 1)]), snap(AFTER_AT, [row("q1", 2, 9)])));
    expect(text).toContain("05:30");
    expect(text).toContain("05:52");
    expect(text).toMatch(/track = top/);
    expect(text).toMatch(/cancel/i);
  });

  it("statement text: first line only, shortened, string and number literals masked", async () => {
    const m = await load();
    const label = m.statementLabel("select * from private.x where name = 'Anna Muster' and id = 4711\n  and other = $2");
    expect(label).not.toContain("Anna");
    expect(label).not.toContain("4711");
    expect(label).not.toContain("other");
    expect(label.length).toBeLessThanOrEqual(100);
  });

  it("the smoke role cannot read the view → one line, the step stops, exit 0", async () => {
    const m = await load();
    const d = m.stmtDelta({ taken_at: BEFORE_AT, stats_reset: null, readable: false, rows: [] }, snap(AFTER_AT, []));
    expect(d.state).toBe("unreadable");
    const text = m.formatReport(d);
    expect(text.trim().split("\n")).toHaveLength(1);
    expect(text).toMatch(/pg_read_all_stats|grant/i);
  });

  it("a failed read is a ::notice::, never an ::error:: (log only, no verdict changed)", async () => {
    const m = await load();
    const text = m.formatReport(m.stmtDelta(null, null));
    expect(text).toMatch(/::notice/);
    expect(text).not.toMatch(/::error/);
  });
});

describe("SMK-STMT-DELTA: workflow shape (SELECT only, no reset, log only)", () => {
  const wf = readFileSync(".github/workflows/staging-smoke.yml", "utf8");
  const job = (name: string) => {
    const start = wf.indexOf(`\n  ${name}:`);
    const next = wf.slice(start + 1).search(/\n {2}[a-z][a-z0-9-]*:\n/);
    return wf.slice(start, next < 0 ? undefined : start + 1 + next);
  };

  it("host-ready takes the snapshot before the paths, host-after the one after them", () => {
    expect(job("host-ready")).toContain("staging-smoke-stmt-delta.mjs before");
    expect(job("host-after")).toContain("staging-smoke-stmt-delta.mjs after");
  });

  it("the database secret stays in the two host jobs only (the smoke job gets none)", () => {
    expect(job("smoke")).not.toContain("STAGING_DB_URL");
  });

  it("no pg_stat_statements_reset anywhere, the query is a read-only transaction", () => {
    expect(wf).not.toMatch(/pg_stat_statements_reset/);
    const src = existsSync("scripts/staging-smoke-stmt-delta.mjs") ? readFileSync("scripts/staging-smoke-stmt-delta.mjs", "utf8") : "";
    expect(src).not.toBe("");
    expect(src).not.toMatch(/pg_stat_statements_reset/);
    expect(wf).toMatch(/STMT_QUERY: \|\n\s+begin transaction read only;/);
  });
});
