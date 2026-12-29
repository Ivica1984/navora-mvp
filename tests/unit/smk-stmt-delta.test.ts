import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

// SMK-STMT-DELTA (brief docs/agents/briefs/SMK-STMT-DELTA.md, approved by `po` 2026-12-29 13:39 CET).
// Written red first on probe #3080 (module and workflow steps missing on `recovery/main` `3b956814`); the build on
// `feature/smk-stmt-delta` implements `scripts/staging-smoke-stmt-delta.mjs` and the two workflow steps.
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

describe("SMK-STMT-DELTA: the build (snapshot, refusals, modes)", () => {
  it("parseSnapshot masks the statement text before anything is kept", async () => {
    const m = await load();
    const s = m.parseSnapshot(JSON.stringify({
      taken_at: BEFORE_AT, stats_reset: "x", readable: true,
      rows: [{ userid: 1, dbid: 2, queryid: 9, toplevel: true, query: "set app.x = 'Anna Muster'\nselect 1", calls: 1, total_exec_time: 1 }],
    }));
    expect(s.rows[0].query).not.toContain("Anna");
    expect(s.rows[0].queryid).toBe("9");
    expect(m.parseSnapshot("not json").error).toBeTruthy();
  });

  it("masks dollar-quoted bodies and comments, keeps $1 and identifiers with digits", async () => {
    const m = await load();
    expect(m.statementLabel("do $x$ begin perform 'Anna'; end $x$")).not.toContain("Anna");
    expect(m.statementLabel("/* Anna Muster */ select a from t1 where b = $1 -- Hans")).toBe("select a from t1 where b = $1");
  });

  it("takeSnapshot refuses before connecting: no URL, a foreign project, a write or a reset", async () => {
    const m = await load();
    const ok = { STAGING_PROJECT_REF: "qpmdryxkktbqqkqpsnkj", STAGING_DB_URL: "postgresql://postgres.qpmdryxkktbqqkqpsnkj:pw@host:5432/postgres" };
    expect(m.takeSnapshot({ ...ok, STAGING_DB_URL: "" }).error).toMatch(/not set/);
    expect(m.takeSnapshot({ ...ok, STAGING_DB_URL: "postgresql://postgres.aaaaaaaaaaaaaaaaaaaa:pw@h/p", STMT_QUERY: "begin transaction read only; select 1; commit;" }).error).toMatch(/navora-staging/);
    expect(m.takeSnapshot({ ...ok, STMT_QUERY: "select 1;" }).error).toMatch(/read-only/);
    expect(m.takeSnapshot({ ...ok, STMT_QUERY: "begin transaction read only; select pg_stat_statements_reset(); commit;" }).error).toMatch(/reset/);
  });

  it("before then after: the after mode logs the top list from the kept snapshot, never ::error::", async () => {
    const m = await load();
    const dir = mkdtempSync(join(tmpdir(), "stmt-"));
    const logs: string[] = [];
    const log = vi.spyOn(console, "log").mockImplementation((s: string) => { logs.push(String(s)); });
    const write = vi.spyOn(process.stdout, "write").mockImplementation((s: string | Uint8Array) => { logs.push(String(s)); return true; });
    try {
      await m.main(["before"], { STMT_SNAPSHOT_DIR: dir }, () => snap(BEFORE_AT, [row("q1", 1, 1)]));
      expect(JSON.parse(readFileSync(join(dir, "before.json"), "utf8")).taken_at).toBe(BEFORE_AT);
      await m.main(["after"], { STMT_SNAPSHOT_DIR: dir, PATHS_FROM: "05:31", PATHS_TO: "05:50" }, () => snap(AFTER_AT, [row("q1", 3, 41)]));
    } finally {
      log.mockRestore();
      write.mockRestore();
    }
    const text = logs.join("\n");
    expect(text).toMatch(/::notice title=statements in the smoke window/);
    expect(text).toMatch(/\n1 \| 40 \| 2 \| 20 \|/);
    expect(text).toContain("click paths 05:31 → 05:50");
    expect(text).not.toMatch(/::error/);
  });

  it("after without a first snapshot, or a snapshot read that throws → one notice, no throw", async () => {
    const m = await load();
    const dir = mkdtempSync(join(tmpdir(), "stmt-"));
    writeFileSync(join(dir, "other.json"), "{}");
    const logs: string[] = [];
    const log = vi.spyOn(console, "log").mockImplementation((s: string) => { logs.push(String(s)); });
    const write = vi.spyOn(process.stdout, "write").mockImplementation((s: string | Uint8Array) => { logs.push(String(s)); return true; });
    try {
      await m.main(["after"], { STMT_SNAPSHOT_DIR: dir }, () => snap(AFTER_AT, []));
      await m.main(["before"], { STMT_SNAPSHOT_DIR: dir }, () => { throw new Error("boom"); });
    } finally {
      log.mockRestore();
      write.mockRestore();
    }
    expect(logs.join("\n")).toMatch(/first snapshot missing/);
    expect(logs.join("\n")).toMatch(/script error/);
    expect(logs.join("\n")).not.toMatch(/::error/);
  });
});

describe("SMK-STMT-DELTA: workflow wiring of the build", () => {
  const wf = readFileSync(".github/workflows/staging-smoke.yml", "utf8");
  const job = (name: string) => {
    const start = wf.indexOf(`\n  ${name}:\n`);
    const rest = wf.slice(start + 1);
    const next = rest.slice(1).search(/\n  [a-z][a-z0-9-]*:\n/);
    return next < 0 ? rest : rest.slice(0, next + 1);
  };
  const stmtQuery = (j: string) => (j.match(/STMT_QUERY: \|\n([\s\S]*?commit;)\n/) ?? [])[1] ?? "";

  it("both host jobs run the same STMT_QUERY: SELECT only, own database, no write, no reset", () => {
    const q = stmtQuery(job("host-ready"));
    expect(q).not.toBe("");
    expect(stmtQuery(job("host-after"))).toBe(q);
    expect(q).not.toMatch(/\b(insert|update|delete|call|create|alter|grant|truncate)\b|_reset\s*\(/i);
    expect(q).toContain("current_database()");
  });

  it("the snapshot steps live in the step that already holds the secret; the artifact steps hold none", () => {
    const steps = (j: string) => j.split("\n      - ").slice(1);
    for (const name of ["host-ready", "host-after"]) {
      const art = steps(job(name)).filter((s) => /actions\/(upload|download)-artifact@v4/.test(s));
      expect(art).toHaveLength(1);
      for (const s of art) {
        expect(s).not.toMatch(/secrets\./);
        expect(s).toContain("continue-on-error: true");
      }
    }
    expect(job("host-ready").indexOf("stmt-delta.mjs before")).toBeGreaterThan(job("host-ready").indexOf("host-ready.mjs check"));
    expect(job("host-after").indexOf("stmt-delta.mjs after")).toBeLessThan(job("host-after").indexOf("host-ready.mjs window"));
  });
});

// SMK-STMT-DELTA-F1 (PLANNED, not approved; follow-up named by `po` 2026-12-29 18:39 CET, AUT-470 low).
// Red probe on `probe/smk-stmt-delta-f1-red` (do not merge): an E'…' string with a backslash-escaped quote ends the
// mask early, so text after the escape reaches the log. Synthetic names only. A rerun of `host-ready` uploads the
// same artifact name again; without `overwrite: true` that upload fails and `host-after` reads the first attempt.
describe("SMK-STMT-DELTA-F1: E'…' escapes and the rerun artifact (red probe)", () => {
  it("E'…' with a backslash-escaped quote is masked to its real end", async () => {
    const m = await load();
    const label = m.statementLabel("select a from t where note = E'Anna\\'s Muster' and b = $1");
    expect(label).not.toContain("Muster");
    expect(label).toBe("select a from t where note = ? and b = $1");
  });

  it("an escaped quote right after E' does not unmask the next literal", async () => {
    const m = await load();
    const label = m.statementLabel("select E'\\'', 'Hans Beispiel' from t");
    expect(label).not.toContain("Hans");
    expect(label).toBe("select ?, ? from t");
  });

  it("guard (green today): an escaped backslash before the closing quote still ends the literal there", async () => {
    const m = await load();
    expect(m.statementLabel("select a from t where p = E'x\\\\' or q = 'Hans'")).toBe("select a from t where p = ? or q = ?");
  });

  it("guard (green today): a plain '…' literal keeps backslashes as text (standard_conforming_strings on)", async () => {
    const m = await load();
    expect(m.statementLabel("select a from t where p = 'C:\\' or q = 'Hans'")).toBe("select a from t where p = ? or q = ?");
  });

  it("the snapshot artifact upload overwrites on a rerun of host-ready", () => {
    const wf = readFileSync(join(__dirname, "../../.github/workflows/staging-smoke.yml"), "utf8");
    const upload = wf.split("\n      - ").find((s) => s.includes("name: stmt-delta-before"));
    expect(upload, "upload step of stmt-delta-before").toBeDefined();
    expect(upload).toMatch(/\n\s+overwrite: true\b/);
  });
});
