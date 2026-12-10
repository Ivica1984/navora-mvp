#!/usr/bin/env bash
# SIG-RUN-ISOLATE (brief docs/agents/briefs/SIG-RUN-ISOLATE.md, B5; migration 0207), in two real sessions.
# pgTAP runs in one session and advisory locks are re-entrant there, so «another session cannot evaluate a failed
# organisation while the run continues» cannot be shown in pgTAP 212; this check uses two psql processes.
#
#   (a) Session 1 runs the scheduled entry point private.evaluate_all_signals() with a fault in organisation A's
#       evaluation and keeps its transaction open (the run «continues»). While it is open, session 2 (a page poll)
#       cannot take A's SIG1 evaluation lock: pg_try_advisory_xact_lock returns false and the holder is session 1.
#       Session 1 itself still holds A's lock after A's block failed.
#   (b) Non-vacuous: the PostgreSQL fact that makes the run-level lock necessary. A lock taken only INSIDE an exception
#       block that fails is released with the block (count 0), so before 0207 a failed organisation would be unlocked
#       mid-run.
# The fault: a trigger on private.signal_evaluations that raises only in a session that set navora.ci_fault_org to A
# (the scheduler and every other session never set it, so they are not affected). It is committed for the length of
# this script and dropped on exit. Session 1 rolls back, so it commits nothing; session 2 writes nothing.
# SIG-RUN-ISOLATE-FLAKE: the pg_cron job navora-sig1-signals (every minute) is paused BEFORE (a) and every in-flight run
# of it has ended, for (a) and (c) alike (resumed on exit). Cause (PLAUSIBLE) of the red db job 148268124337 (2026-12-09, (a) started
# 11:48:59.96, 0.04 s before a cron minute): a scheduler run took A's lock, so session 1 skipped A (as designed); the
# scheduler then waited on a row session 1 had written uncommitted (signal_scheduler_runs / signal evaluations of a later
# organisation) while still holding A's transaction lock until session 1 ended. Session 1's retries could therefore
# never take A (try-lock), and the probe after 29 s saw A held by neither session 1 nor free (holder_is_run=false,
# poll_gets_lock=false). A test-timing cycle of two sessions, not a defect of 0207: a scheduler run and a page poll write
# in their own short transactions and never hold rows for 20 s. With no scheduler run in flight, session 1 is the only
# SIG1 writer, so the fault fires in its first attempt; the bounded retry stays only as a backstop.
#   (c) SIG-RUN-ISOLATE-F1 F6 (CGR-330), at a real COMMIT: a scheduled run with a fault in organisation A AFTER A's
#       evaluation row is written (the B2 point: the deferred 0206 recorder event of A is queued by then) commits. Then
#       no signal_evaluations, signal_evaluation_commits or signal_run_delays row of A was written by the run (A's
#       committed-evaluation time is unchanged, no gap record for A by that run), B's commit row was (B advanced),
#       and private.signal_run_state(A) reads late_live = true under a test clock at which B, committed by the run, is on
#       time. pgTAP 212 and (a) roll back, so only this phase shows that the queued recorder event of A's failed
#       subtransaction is discarded at commit. The pg_cron job navora-sig1-signals stays paused from before (a) (and is
#       resumed on exit), so every write is attributable to the run; the run commits one evaluation of every other
#       organisation and one failure count of A, as the scheduler itself would. «Written by the run» = xmin at or above
#       the run's transaction id: its organisation blocks and the recorder's own handler are subtransactions with later
#       ids, and with the job paused no other session writes these tables (fresh CI database, no wraparound).
# Usage: DB_URL=... sig-run-isolate.sh
set -euo pipefail
DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
ORG_A=00000000-0000-4000-b000-000000000011
LOCK_A="classid::text::bigint = (hashtext('navora.sig1')::bigint & 4294967295)
  and objid::text::bigint = (hashtext('$ORG_A')::bigint & 4294967295) and objsubid = 2 and locktype = 'advisory' and granted"
HOLD_SECONDS=8

cleanup() {
  psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 -c "drop trigger if exists zz_ci_sri_fault on private.signal_evaluations" \
    -c "drop function if exists private.zz_ci_sri_fault()" \
    -c "drop trigger if exists zz_ci_sri_fault_after on private.signal_evaluations" \
    -c "drop function if exists private.zz_ci_sri_fault_after()" > /dev/null || true
  # (c) resumes the scheduler job it paused (no-op where there is no pg_cron, e.g. a local developer database).
  psql "$DB_URL" -X -q -c "do \$\$ begin if to_regclass('cron.job') is not null then
    perform cron.alter_job(j.jobid, active := true) from cron.job j where j.jobname = 'navora-sig1-signals'; end if; end \$\$" \
    > /dev/null || true
}
trap cleanup EXIT

psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 <<SQL
create or replace function private.zz_ci_sri_fault() returns trigger language plpgsql set search_path = '' as \$\$
begin
  if new.organization_id::text = current_setting('navora.ci_fault_org', true) then
    raise exception 'SIG-RUN-ISOLATE CI: injected fault in the evaluation of %', new.organization_id;
  end if;
  return new;
end \$\$;
revoke all on function private.zz_ci_sri_fault() from public, anon, authenticated, service_role;
drop trigger if exists zz_ci_sri_fault on private.signal_evaluations;
create trigger zz_ci_sri_fault before insert or update on private.signal_evaluations
  for each row execute function private.zz_ci_sri_fault();
SQL

# SIG-RUN-ISOLATE-FLAKE regression case: a scheduler-like run is in flight when (a) starts. It takes A's SIG1 lock as
# private.evaluate_all_signals does at run level, holds it 3 s and then runs the entry point itself and commits, as a
# pg_cron run that started just before (a) would (red db job 148268124337 started 0.04 s before a cron minute). It sets
# no fault, so it records no failure of A.
PGAPPNAME=sri-inflight psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 > /dev/null 2>&1 <<SQL &
begin;
select pg_advisory_xact_lock(hashtext('navora.sig1'), hashtext('$ORG_A'));
select pg_sleep(3);
select private.evaluate_all_signals();
commit;
SQL
inflight=$!
for _ in $(seq 1 50); do  # until the in-flight run holds A's lock (at most 10 s)
  [ "$(psql "$DB_URL" -X -At -c "select count(*) from pg_locks where $LOCK_A")" != "0" ] && break
  sleep 0.2
done

# SIG-RUN-ISOLATE-FLAKE: pause the scheduler job, give the pg_cron worker time to read the change, then wait until no run
# of it is in flight: no session runs private.evaluate_all_signals and no session other than this probe holds a SIG1
# evaluation lock (at most 90 s, fail closed). From here until exit no scheduler run can take A's lock under (a) or (c).
paused=$(psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 <<SQL
do \$\$ begin
  if to_regclass('cron.job') is not null then
    perform cron.alter_job(j.jobid, active := false) from cron.job j where j.jobname = 'navora-sig1-signals';
  end if;
end \$\$;
create function pg_temp.job_state() returns text language plpgsql as \$\$
declare r text;
begin
  if to_regclass('cron.job') is null then return 'no_cron'; end if;
  execute \$q\$select coalesce(string_agg(j.active::text, ','), 'no_job') from cron.job j where j.jobname = 'navora-sig1-signals'\$q\$ into r;
  return r;
end \$\$;
select pg_temp.job_state();
SQL
)
echo "scheduler job active: $paused"
case "$paused" in false|no_cron|no_job) ;; *) echo "not ok - the scheduler job could not be paused ($paused)"; exit 1 ;; esac
sleep 2
busy=unknown
for _ in $(seq 1 90); do
  busy=$(psql "$DB_URL" -X -At -c "select (select count(*) from pg_locks l where l.locktype = 'advisory' and l.granted and l.objsubid = 2
    and l.classid::text::bigint = (hashtext('navora.sig1')::bigint & 4294967295) and l.pid <> pg_backend_pid())
    + (select count(*) from pg_stat_activity a where a.pid <> pg_backend_pid() and a.state is distinct from 'idle'
       and a.query ilike '%evaluate_all_signals%')")
  [ "$busy" = "0" ] && break
  sleep 1
done
[ "$busy" = "0" ] || { echo "not ok - a SIG1 evaluation was still in flight after 90 s ($busy)"; exit 1; }
echo "ok - the scheduler job is paused and no scheduled run is in flight"

echo "(a) a run with a failed organisation A keeps A's lock while it continues"
out1=$(mktemp)
PGAPPNAME=sri-run psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 > "$out1" 2>&1 <<SQL &
begin;
set local navora.ci_fault_org = '$ORG_A';
create function pg_temp.run_until_fired() returns text language plpgsql as \$\$
declare before integer; after integer;
begin
  for i in 1 .. 20 loop
    select coalesce(sum(f.failure_count), 0) into before from private.signal_run_failures f
    where f.organization_id = '$ORG_A' and f.step = 'evaluate';
    perform private.evaluate_all_signals();
    select coalesce(sum(f.failure_count), 0) into after from private.signal_run_failures f
    where f.organization_id = '$ORG_A' and f.step = 'evaluate';
    if after = before + 1 then return 'fired=attempt ' || i; end if;
    perform pg_sleep(1);
  end loop;
  return 'fired=never';
end \$\$;
select pg_temp.run_until_fired();
select 'own_lock_after_failure=' || count(*) from pg_locks where pid = pg_backend_pid() and $LOCK_A;
select set_config('application_name', 'sri-fired', false);
select pg_sleep($HOLD_SECONDS);
rollback;
SQL
runner=$!

holder=""
for _ in $(seq 1 150); do  # until session 1 has fired (at most 30 s)
  holder=$(psql "$DB_URL" -X -At -c "select pid from pg_stat_activity where application_name = 'sri-fired' limit 1")
  [ -n "$holder" ] && break
  sleep 0.2
done
if [ -z "$holder" ]; then
  wait "$runner" || true
  wait "$inflight" || true
  cat "$out1"
  echo "not ok - session 1 never reported a fired fault"; exit 1
fi
probe=$(psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 <<SQL
begin;
select 'holder_is_run=' || exists (select 1 from pg_locks where pid = $holder and $LOCK_A);
select 'a_lock_holders=' || coalesce(string_agg(l.pid || ':' || coalesce(a.application_name, ''), ',' order by l.pid), 'none')
  from pg_locks l join pg_stat_activity a using (pid) where $LOCK_A;
select 'poll_gets_lock=' || pg_try_advisory_xact_lock(hashtext('navora.sig1'), hashtext('$ORG_A'));
rollback;
SQL
)
wait "$runner" || true
wait "$inflight" || true
echo "$probe"
cat "$out1"
fail=0
grep -q '^fired=attempt ' "$out1" && echo "ok - the fault fired in organisation A's block" || { echo "not ok - the fault never fired"; fail=1; }
grep -qx 'own_lock_after_failure=1' "$out1" && echo "ok - the run still holds A's lock after A failed" || { echo "not ok - the run lost A's lock"; fail=1; }
grep -qx 'holder_is_run=true' <<< "$probe" && echo "ok - the lock holder is the running scheduled run" || { echo "not ok - the run is not A's lock holder"; fail=1; }
grep -qx 'poll_gets_lock=false' <<< "$probe" && echo "ok - a page poll cannot evaluate A while the run continues" || { echo "not ok - a page poll took A's lock mid-run"; fail=1; }

echo "(b) a lock taken only inside a failing exception block is released with it (why 0207 locks at run level)"
inner=$(psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 <<SQL
begin;
do \$\$ begin
  begin
    perform pg_advisory_xact_lock(hashtext('navora.sig1.ci'), 1);
    raise exception 'fail the block';
  exception when others then null;
  end;
end \$\$;
select 'inner_only=' || count(*) from pg_locks where pid = pg_backend_pid() and locktype = 'advisory'
  and classid::text::bigint = (hashtext('navora.sig1.ci')::bigint & 4294967295) and objid::text::bigint = 1;
rollback;
SQL
)
grep -qx 'inner_only=0' <<< "$inner" && echo "ok - the inner-only lock is gone after the failed block" || { echo "not ok - $inner"; fail=1; }

echo "(c) SIG-RUN-ISOLATE-F1 F6: «never silent» at a real commit (CGR-330)"
ORG_B=00000000-0000-4000-b000-000000000012
psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 <<SQL
create or replace function private.zz_ci_sri_fault_after() returns trigger language plpgsql set search_path = '' as \$\$
begin
  if new.organization_id::text = current_setting('navora.ci_fault_after_org', true) then
    raise exception 'SIG-RUN-ISOLATE-F1 CI: injected fault after the evaluation row of % was written', new.organization_id;
  end if;
  return new;
end \$\$;
revoke all on function private.zz_ci_sri_fault_after() from public, anon, authenticated, service_role;
drop trigger if exists zz_ci_sri_fault_after on private.signal_evaluations;
create trigger zz_ci_sri_fault_after after insert or update on private.signal_evaluations
  for each row execute function private.zz_ci_sri_fault_after();
SQL
# One clean committed run first, as the paused scheduler would have done, so A and B both have a committed evaluation
# (on a fresh local database the scheduler never ran); then 1 s, so the faulted run's commit time of B is later.
psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 -c "select private.evaluate_all_signals()" > /dev/null
sleep 1
before=$(psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 -c "select coalesce((select committed_at::text from private.signal_evaluation_commits
  where organization_id = '$ORG_A'), 'none') || '|' || coalesce((select committed_at::text from private.signal_evaluation_commits
  where organization_id = '$ORG_B'), 'none')")
out3=$(PGAPPNAME=sri-commit psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 <<SQL
begin;
set local navora.ci_fault_after_org = '$ORG_A';
select 'tx=' || txid_current();
select 'failures_before=' || coalesce(sum(f.failure_count), 0) from private.signal_run_failures f
  where f.organization_id = '$ORG_A' and f.step = 'evaluate';
select 'ran=' || (private.evaluate_all_signals() is not null);
select 'failures_after=' || coalesce(sum(f.failure_count), 0) from private.signal_run_failures f
  where f.organization_id = '$ORG_A' and f.step = 'evaluate';
commit;
SQL
)
echo "$out3"
tx=$(sed -n 's/^tx=//p' <<< "$out3")
fb=$(sed -n 's/^failures_before=//p' <<< "$out3"); fa=$(sed -n 's/^failures_after=//p' <<< "$out3")
[ -n "$tx" ] && [ "$fa" = "$((fb + 1))" ] && echo "ok - the run committed with the fault fired once in organisation A (after its evaluation row was written)" \
  || { echo "not ok - the fault did not fire once in A (before $fb, after $fa)"; fail=1; }
after=$(psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 <<SQL
select 'recorder_deferred=' || exists (select 1 from pg_trigger t where t.tgrelid = 'private.signal_evaluations'::regclass
  and t.tgname = 'signal_evaluations_record_gap' and t.tgdeferrable and t.tginitdeferred);
select 'a_rows_by_run=' || ((select count(*) from private.signal_evaluations where organization_id = '$ORG_A' and xmin::text::bigint >= $tx)
  + (select count(*) from private.signal_evaluation_commits where organization_id = '$ORG_A' and xmin::text::bigint >= $tx)
  + (select count(*) from private.signal_run_delays where organization_id = '$ORG_A' and xmin::text::bigint >= $tx));
select 'a_commit=' || coalesce((select committed_at::text from private.signal_evaluation_commits where organization_id = '$ORG_A'), 'none');
select 'b_commit_by_run=' || exists (select 1 from private.signal_evaluation_commits where organization_id = '$ORG_B' and xmin::text::bigint >= $tx);
select 'b_commit=' || coalesce((select committed_at::text from private.signal_evaluation_commits where organization_id = '$ORG_B'), 'none');
SQL
)
echo "$after"
a_before=${before%%|*}; b_before=${before##*|}
a_after=$(sed -n 's/^a_commit=//p' <<< "$after"); b_after=$(sed -n 's/^b_commit=//p' <<< "$after")
grep -qx 'recorder_deferred=true' <<< "$after" && echo "ok - the 0206 recorder is a deferred trigger on the evaluation row (its event of A was queued)" \
  || { echo "not ok - the 0206 recorder is not deferred on signal_evaluations"; fail=1; }
grep -qx 'a_rows_by_run=0' <<< "$after" && [ "$a_after" = "$a_before" ] \
  && echo "ok - organisation A: no evaluation, commit or gap row of the run; its committed-evaluation time is unchanged" \
  || { echo "not ok - the failed run left a row of A or moved its commit time ($a_before -> $a_after)"; fail=1; }
grep -qx 'b_commit_by_run=true' <<< "$after" && [ "$b_after" != "$b_before" ] \
  && echo "ok - organisation B: the run committed B's evaluation (B's committed-evaluation time advanced)" \
  || { echo "not ok - B was not committed by the run ($b_before -> $b_after)"; fail=1; }
# Under a test clock past A's last commit + 2 x interval, while B (committed by the run) is still inside its limit.
late=$(psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 <<SQL
begin;
select set_config('navora.test_now', (select (a.committed_at + 2 * private.signal_evaluator_interval()
  + least(interval '1 second', (b.committed_at - a.committed_at) / 2))::text
  from private.signal_evaluation_commits a, private.signal_evaluation_commits b
  where a.organization_id = '$ORG_A' and b.organization_id = '$ORG_B'), true) is null;
select 'a_late=' || (select s.late_live from private.signal_run_state('$ORG_A') s);
select 'b_late=' || (select s.late_live from private.signal_run_state('$ORG_B') s);
rollback;
SQL
)
echo "$late"
grep -qx 'a_late=true' <<< "$late" && grep -qx 'b_late=false' <<< "$late" \
  && echo "ok - SIG-RUN-HEALTH reads A late_live = true (and B on time) under the test clock: never silent" \
  || { echo "not ok - late_live of A/B under the test clock: $late"; fail=1; }
exit $fail
