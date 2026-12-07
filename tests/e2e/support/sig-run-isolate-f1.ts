import { psql, ORG_A } from "./sig-run-health";

// SIG-RUN-ISOLATE-F1 (brief docs/agents/briefs/SIG-RUN-ISOLATE-F1.md, F2; migration 0208): database fixtures for the e2e
// spec and the `ui-screenshots` capture. Local Supabase only (port 54322, the guard of ./sig-run-health). Synthetic seed
// accounts and visits only; nothing personal is written.
//   • The fault: a trigger on private.signal_evaluations that raises after organisation A's evaluation row is written,
//     in every session (page polls and the scheduler), so A's evaluation fails while it is installed and its last
//     evaluation stays where it was. Since 0207 the scheduler confines the failure to A (counted in
//     private.signal_run_failures); since 0208 the page read still returns A's open signals, marked not_current.
//   • One open P1 signal of A delivered to the nurse (…902), with an exception key that is no current P1 exception, so
//     the first evaluation of A after the fault is removed ends it by itself (as pgTAP 212 B2). A signal records its end
//     once (append-only guard), so every use opens a new one (key «f1e2e:<id>»).
//   • A's last evaluation start is moved 1 minute back with the recorder fired at once (gap ≈ 0, nothing recorded), so
//     the next page read evaluates A (the 15 s poll throttle) and meets the fault. Called AFTER installFault: from then on
//     the scheduler cannot move it forward again (its evaluation of A fails); this one update passes the fault through
//     the transaction-local setting navora.e2e_f1_pass.
// Each use installs the fault for seconds only and removes it in `finally`; `restore` then evaluates A once, committed,
// so A's commit time is fresh again (no gap over 2 × the interval is recorded, no «verzögert» for later specs).
//   • SIG-RUN-ISOLATE-F1-FLAKE (`po` 2026-12-07 20:39): the scheduler (pg_cron `navora-sig1-signals`, every minute) keeps
//     A's SIG1 lock at run level after A's evaluation failed, until its whole run ends (SIG-RUN-ISOLATE B5). A page read
//     in that window skips A (evaluate_signals: pg_try_advisory_xact_lock) and returns A's rows as current, so the
//     partial line the spec waits for is not there (`ci` 47897030367 on 3ac02c11: the /field case started at the minute
//     boundary). So `installFault` first pauses the scheduler job and waits until no scheduler run is in flight and no
//     other session holds A's SIG1 lock; `restore` resumes the job. The pattern of scripts/db-concurrency/sig-run-isolate.sh.
//     The page read alone then meets the fault, every time. Nothing in the product or the assertions changes.
const NURSE_ID = "00000000-0000-4000-a000-000000000902";
const FAULT_FN = "private.zz_e2e_f1_fault";
const FAULT_TRIGGER = "zz_e2e_f1_fault";

const SCHEDULER_JOB = "navora-sig1-signals";
let schedulerPaused = false;

/** Sets the scheduler job active or not (a no-op where pg_cron or the job does not exist). */
function setSchedulerActive(active: boolean): void {
  psql(`do $d$ begin
          if to_regclass('cron.job') is not null then
            perform cron.alter_job(j.jobid, active := ${active}) from cron.job j where j.jobname = '${SCHEDULER_JOB}';
          end if;
        end $d$;`);
}

/**
 * Pauses the scheduler job, then waits (at most 20 s) until no scheduler run is in flight and no other session holds
 * organisation A's SIG1 lock (key of private.evaluate_signals: hashtext('navora.sig1'), hashtext(org)). Throws when
 * that does not happen in time: the check then fails with this message, it is never skipped.
 */
export function pauseScheduler(): void {
  setSchedulerActive(false);
  schedulerPaused = true;
  psql(`do $d$
        declare
          busy text;
          deadline timestamptz := clock_timestamp() + interval '20 seconds';
        begin
          loop
            perform pg_stat_clear_snapshot();
            busy := null;
            if exists (select 1 from pg_locks l
                       where l.locktype = 'advisory' and l.granted and l.objsubid = 2 and l.pid <> pg_backend_pid()
                         and l.classid::text::bigint = (hashtext('navora.sig1')::bigint & 4294967295)
                         and l.objid::text::bigint = (hashtext('${ORG_A}')::bigint & 4294967295)) then
              busy := 'a session holds the SIG1 lock of organisation A';
            elsif exists (select 1 from pg_stat_activity a
                          where a.pid <> pg_backend_pid() and a.state <> 'idle'
                            and a.query like '%private.evaluate_all_signals()%') then
              busy := 'a scheduler run is in flight';
            elsif to_regclass('cron.job_run_details') is not null then
              execute $q$select case when exists (
                         select 1 from cron.job_run_details r join cron.job j on j.jobid = r.jobid
                         where j.jobname = '${SCHEDULER_JOB}' and r.status in ('starting', 'running')
                           and coalesce(r.start_time, now()) > now() - interval '2 minutes')
                       then 'a scheduler run is starting or running' end$q$ into busy;
            end if;
            exit when busy is null;
            if clock_timestamp() > deadline then
              raise exception 'SIG-RUN-ISOLATE-F1 e2e: scheduler paused, but after 20 s %', busy;
            end if;
            perform pg_sleep(0.2);
          end loop;
        end $d$;`);
}

/** Resumes the scheduler job if this fixture paused it. */
export function resumeScheduler(): void {
  if (!schedulerPaused) return;
  setSchedulerActive(true);
  schedulerPaused = false;
}

export function installFault(): void {
  // F1-FLAKE: no scheduler run may hold A's lock during the page read (see the header). On any error here the job is
  // resumed before the error is passed on (callers call restore only once the fault is installed).
  try {
    pauseScheduler();
    installFaultTrigger();
  } catch (e) {
    resumeScheduler();
    throw e;
  }
}

function installFaultTrigger(): void {
  psql(`create or replace function ${FAULT_FN}() returns trigger language plpgsql set search_path = '' as $f$
        begin
          if new.organization_id = '${ORG_A}' and coalesce(current_setting('navora.e2e_f1_pass', true), '') <> 'on' then
            raise exception 'SIG-RUN-ISOLATE-F1 e2e: injected fault after the evaluation row of org A was written';
          end if;
          return new;
        end $f$;
        revoke all on function ${FAULT_FN}() from public, anon, authenticated, service_role;
        drop trigger if exists ${FAULT_TRIGGER} on private.signal_evaluations;
        create trigger ${FAULT_TRIGGER} after insert or update on private.signal_evaluations
          for each row execute function ${FAULT_FN}();`);
}

/**
 * One new open P1 signal of organisation A for the nurse, on a past visit of Testteam Nord. A past visit, so no spec
 * that expects no no-show card of today (signals.spec.ts) can meet it.
 */
export function openFixtureSignal(): void {
  psql(`with v as (select x.id, x.team_id from public.care_visits x
                   where x.organization_id = '${ORG_A}' and x.team_id = '00000000-0000-4000-a000-000000000101'
                     and x.visit_date < (private.at_zurich(private.now()))::date
                   order by x.visit_date desc, x.id limit 1),
             s as (insert into public.safety_signals (organization_id, id, team_id, visit_id, signal_kind, exception_key,
                                                      p1_at, created_at)
                   select '${ORG_A}', n.id, v.team_id, v.id, 'no_show', 'f1e2e:' || n.id, private.now(), private.now()
                   from v, (select gen_random_uuid() as id) n
                   returning id, visit_id)
        insert into public.signal_deliveries (organization_id, signal_id, visit_id, recipient_id, reason, signal_kind)
        select '${ORG_A}', s.id, s.visit_id, '${NURSE_ID}', 'responsible', 'no_show' from s;`);
}

/** A's last evaluation start 1 minute back, the recorder fired at once (so the move itself records no gap). */
export function letNextReadEvaluate(): void {
  psql(`begin;
        set local navora.e2e_f1_pass = 'on';
        set constraints all immediate;
        update private.signal_evaluations set evaluated_at = private.now() - interval '1 minute'
          where organization_id = '${ORG_A}';
        commit;`);
}

/**
 * Removes the fault, then one committed evaluation of A (it ends the fixture signal; A's commit time is fresh again),
 * then resumes the scheduler job (also when the evaluation throws).
 */
export function restore(): void {
  try {
    psql(`drop trigger if exists ${FAULT_TRIGGER} on private.signal_evaluations;
          drop function if exists ${FAULT_FN}();`);
    // Waits for the organisation's SIG1 lock (a scheduler run in flight), so this evaluation never skips.
    psql(`begin;
          select pg_advisory_xact_lock(hashtext('navora.sig1'), hashtext('${ORG_A}'));
          select private.evaluate_signals('${ORG_A}', true);
          commit;`);
  } finally {
    resumeScheduler();
  }
}

/** Whether a fixture signal is still open (false once an evaluation of A has ended them). */
export function fixtureSignalOpen(): boolean {
  return psql(`select exists (select 1 from public.safety_signals where organization_id = '${ORG_A}'
                 and exception_key like 'f1e2e:%' and ended_at is null);`) === "t";
}
