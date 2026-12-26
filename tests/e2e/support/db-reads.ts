import { execFileSync } from "node:child_process";

// FIELD-57014 R0 (brief docs/agents/briefs/FIELD-57014.md): database reads per page render, measured in CI on the
// local Supabase stack with the synthetic seed, never against navora-staging.
//
// Source: `pg_stat_statements` (loaded by the Supabase Postgres image). Every PostgREST request runs exactly one
// top-level statement built around a `pgrst_source AS (...)` CTE (RPC call, table read or write), so the growth
// of `calls` of those statements between two snapshots is the number of PostgREST requests the app server sent in
// between (one worker, serial specs: nothing else talks to PostgREST meanwhile, apart from the app's own polls, which
// are part of what a person's browser causes and are counted on purpose). `total_exec_time` is the database time.
//
// Read-only: one SELECT on the statistics view per snapshot. Reading other roles' statement texts needs a role with
// pg_read_all_stats, so the local superuser `supabase_admin` is used (as the CI clock pin does); the URL guard keeps
// it to the local stack on port 54322. Only function and table names and numbers leave the database, no row data.

const ADMIN_URL = process.env.E2E_ADMIN_DB_URL ?? "postgresql://supabase_admin:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function psql(sql: string): string {
  if (!LOCAL_DB.test(ADMIN_URL)) throw new Error("FIELD-57014 R0: only the local Supabase database (port 54322)");
  return execFileSync("psql", [ADMIN_URL, "-X", "-q", "-At", "-F", "|", "-v", "ON_ERROR_STOP=1", "-c", sql], {
    encoding: "utf8",
  }).trim();
}

/** Per operation (RPC function or table name): PostgREST requests and database milliseconds, cumulative. */
export type DbReads = Map<string, { calls: number; ms: number }>;

let viewName: string | undefined;

function statementsView(): string {
  if (viewName) return viewName;
  const schema = psql(
    "select n.nspname from pg_extension e join pg_namespace n on n.oid = e.extnamespace where e.extname = 'pg_stat_statements'"
  );
  if (!/^[a-z_][a-z0-9_]*$/.test(schema)) {
    throw new Error("FIELD-57014 R0: pg_stat_statements is not installed in the local database; no measurement possible");
  }
  viewName = `${schema}.pg_stat_statements`;
  return viewName;
}

export function snapshotDbReads(): DbReads {
  const rows = psql(`
    select coalesce(substring(s.query from '"public"\\."([A-Za-z0-9_]+)"'), '(other)') as op,
           sum(s.calls)::bigint, round(sum(s.total_exec_time)::numeric, 1)
    from ${statementsView()} s
    where s.query like '%pgrst_source AS%'
      and s.userid <> (select oid from pg_roles where rolname = current_user)
      and s.dbid = (select oid from pg_database where datname = current_database())
    group by 1`);
  const out: DbReads = new Map();
  for (const line of rows.split("\n").filter(Boolean)) {
    const [op, calls, ms] = line.split("|");
    out.set(op, { calls: Number(calls), ms: Number(ms) });
  }
  return out;
}

export type DbReadsDelta = { requests: number; dbMs: number; top: { op: string; calls: number; ms: number }[] };

/** Requests and database time between two snapshots; `top` lists the five operations with the most database time. */
export function diffDbReads(before: DbReads, after: DbReads): DbReadsDelta {
  const rows: { op: string; calls: number; ms: number }[] = [];
  for (const [op, a] of after) {
    const b = before.get(op) ?? { calls: 0, ms: 0 };
    const calls = a.calls - b.calls;
    if (calls > 0) rows.push({ op, calls, ms: Math.round((a.ms - b.ms) * 10) / 10 });
  }
  rows.sort((x, y) => y.ms - x.ms);
  return {
    requests: rows.reduce((n, r) => n + r.calls, 0),
    dbMs: Math.round(rows.reduce((n, r) => n + r.ms, 0) * 10) / 10,
    top: rows.slice(0, 5),
  };
}
