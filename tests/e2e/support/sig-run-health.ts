import { execFileSync, spawn, type ChildProcessWithoutNullStreams } from "node:child_process";

// SIG-RUN-HEALTH (brief docs/agents/briefs/SIG-RUN-HEALTH.md, A3, A6, A9; migration 0206): database fixtures that bring
// organisation A of the synthetic seed into each evaluator state through the real chain, for tests/e2e and the
// `ui-screenshots` capture. Local Supabase only (port 54322); no personal data is written, only system times.
//   • «Status unbekannt»: EXECUTE on both readers revoked from `authenticated` (42501, the S-1 pattern), restored after.
//   • «verzögert» (live): a second session holds the organisation's SIG1 advisory lock, so every evaluation of it (cron
//     and page poll) skips exactly as when a run cannot take the lock (CGR-325); the last commit and start are moved
//     10 minutes back (> 2 × the 60-s interval). Nothing is faked in the readers.
//   • «heute verzögert»: the lock is released and an evaluation commits; the deferred trigger
//     private.record_signal_gap writes today's row itself (commit-to-commit gap of ≈ 10 minutes).
//   • «läuft nicht»: the scheduler's last run of the organisation moved 10 minutes back (CR-077, > 5 minutes); the next
//     cron minute restores it, so callers check the state before they use it.
export const ORG_A = "00000000-0000-4000-b000-000000000011";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;
const LOCK_APP = "navora-sig-run-health-lock";

export function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("SIG-RUN-HEALTH fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

// Exactly the grants of migration 0206 (revoke from public, anon; grant execute to authenticated).
export const breakReaders = () => psql(`revoke execute on function public.signal_run_delay() from authenticated;
                                        revoke execute on function public.my_signal_run_state() from authenticated;`);
export const restoreReaders = () => psql(`grant execute on function public.signal_run_delay() to authenticated;
                                          grant execute on function public.my_signal_run_state() to authenticated;`);

/** Today's delay row of organisation A (Zurich day of the database clock), removed. */
export const clearTodayDelay = () =>
  psql(`delete from private.signal_run_delays where organization_id = '${ORG_A}'
          and day_zurich = (private.at_zurich(private.now()))::date;`);

/** The number of delays recorded for organisation A today (0 when none). */
export const todayDelayCount = () =>
  Number(psql(`select coalesce(max(delay_count), 0) from private.signal_run_delays where organization_id = '${ORG_A}'
                 and day_zurich = (private.at_zurich(private.now()))::date;`));

/** One evaluation of organisation A, committed (0 when another session holds its lock: the SIG1 skip). */
export const evaluateNow = () => Number(psql(`select private.evaluate_signals('${ORG_A}', true);`));

/**
 * The last start and the last commit of organisation A's evaluation moved 10 minutes back. The recorder is made
 * immediate for this one transaction, so the move itself is not recorded as a commit of an evaluation: the update of
 * `evaluated_at` fires it at once (gap ≈ 0, nothing recorded), then the commit row is moved.
 */
export const backdateEvaluation = () =>
  psql(`begin;
        set constraints all immediate;
        update private.signal_evaluations set evaluated_at = private.now() - interval '10 minutes'
          where organization_id = '${ORG_A}';
        update private.signal_evaluation_commits set committed_at = private.now() - interval '10 minutes'
          where organization_id = '${ORG_A}';
        commit;`);

/** The scheduler's last run of organisation A as stored now (ISO text; '' when it has none). */
export const schedulerRunAt = () =>
  psql(`select coalesce(max(ran_at)::text, '') from private.signal_scheduler_runs where organization_id = '${ORG_A}';`);

/** CR-077: the scheduler's last run of organisation A moved 10 minutes back («läuft nicht» until the next cron minute). */
export const backdateSchedulerRun = () =>
  psql(`update private.signal_scheduler_runs set ran_at = now() - interval '10 minutes' where organization_id = '${ORG_A}';`);

/**
 * Undo `backdateSchedulerRun`: the run time taken before it (`schedulerRunAt`) comes back unless cron has written a
 * newer one since. Without it a test started within the same minute would still read «läuft nicht».
 */
export const restoreSchedulerRun = (before: string) => {
  if (!before) return;
  psql(`update private.signal_scheduler_runs set ran_at = greatest(ran_at, '${before}'::timestamptz)
          where organization_id = '${ORG_A}';`);
};

export type HeldLock = { release: () => Promise<void> };

/**
 * A second database session that holds organisation A's SIG1 advisory lock (the key of private.evaluate_signals:
 * hashtext('navora.sig1'), hashtext(org)) until `release`. Resolves once the lock is held.
 */
export function holdEvaluationLock(): Promise<HeldLock> {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("SIG-RUN-HEALTH fixture: only the local Supabase database (port 54322)");
  const child: ChildProcessWithoutNullStreams = spawn("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"], {
    env: { ...process.env, PGAPPNAME: LOCK_APP },
  });
  let out = "";
  let err = "";
  child.stdout.on("data", (d: Buffer) => { out += d.toString(); });
  child.stderr.on("data", (d: Buffer) => { err += d.toString(); });
  const exited = new Promise<void>((resolve) => child.on("exit", () => resolve()));
  child.stdin.write(`select 'locked' from (select pg_advisory_lock(hashtext('navora.sig1'), hashtext('${ORG_A}'))) x;\n`);

  const release = async () => {
    if (child.exitCode === null) {
      child.stdin.write("select pg_advisory_unlock_all();\n\\q\n");
      child.stdin.end();
      await Promise.race([exited, new Promise((r) => setTimeout(r, 5_000))]);
    }
    if (child.exitCode === null) child.kill("SIGKILL");
    // Never leave the lock behind (a killed client's backend may linger): end any session of this fixture.
    psql(`select pg_terminate_backend(pid) from pg_stat_activity where application_name = '${LOCK_APP}';`);
  };

  return new Promise<HeldLock>((resolve, reject) => {
    const started = Date.now();
    const poll = setInterval(() => {
      if (out.includes("locked")) {
        clearInterval(poll);
        resolve({ release });
      } else if (child.exitCode !== null || Date.now() - started > 15_000) {
        clearInterval(poll);
        void release().finally(() => reject(new Error(`SIG-RUN-HEALTH fixture: lock not taken (${err.trim() || "timeout"})`)));
      }
    }, 100);
  });
}

/** Wait (≤ 20 s) until the recorder has written today's row after the lock was released; evaluates once per second. */
export async function untilDelayRecorded(): Promise<number> {
  for (let i = 0; i < 20; i++) {
    evaluateNow();
    const n = todayDelayCount();
    if (n > 0) return n;
    await new Promise((r) => setTimeout(r, 1_000));
  }
  return todayDelayCount();
}
