#!/usr/bin/env bash
# SIG-RUN-HEALTH (brief docs/agents/briefs/SIG-RUN-HEALTH.md, A8, A9; migration 0206), in two real sessions.
# pgTAP runs inside one transaction and the SIG1 advisory lock is re-entrant there, so the lock-held skip of the scheduled
# run cannot be shown in pgTAP 211; this check uses two psql processes (as sig1-evaluation-lock.sh). (a)–(c) commit
# nothing; (d) commits on a synthetic organisation id that is no organisation (never evaluated by the job, read by no
# reader) and removes its rows again.
#
#   (a) While another session holds organisation B's SIG1 evaluation lock (as a page poll or an overrunning run does),
#       the scheduled evaluation private.evaluate_signals(B, true) (as private.evaluate_all_signals calls it) skips B: B's evaluated_at stays where it was and no
#       delay is recorded for B. Read at the pinned clock 121 s after B's last committed evaluation, B's administrator
#       (…903) sees «verzögert» live (late_live = true): the skipped run is reported by construction (A1, CGR-326).
#   (b) The same session then waits for the lock (the holder ends) and evaluates B: exactly one delay of 121 s is
#       recorded for B, and the line shows «heute verzögert» (late_live false, late_today true, count 1).
#   (c) Idempotency (A9): applying migration 0206 a second time changes no catalogue object (functions with their ACL
#       and settings, trigger, tables, constraints, comments, row security) and no row.
#   (d) The real commit path (#2203 finding 1): the recorder is a deferred constraint trigger and measures commit to
#       commit. Committed at 12:00:00; a run that starts at 12:01:00 and commits at 12:02:40 records nothing before its
#       commit and exactly one delay of 160 s at its commit; a rolled-back run afterwards records nothing.
# (a)/(b) run in one rolled-back transaction, so they set the recorder IMMEDIATE (each statement stands for a commit).
# Pinned clock in the evaluating session: 12:00 Zurich today (needs the seed's test-clock row).
# Usage: DB_URL=... sig-run-health.sh
set -euo pipefail
DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
MIGRATION="$ROOT/supabase/migrations/20261021000206_sig_run_health_gap_record.sql"
ORG_B=00000000-0000-4000-b000-000000000012
ADMIN_B=00000000-0000-4000-a000-000000000903
HOLD_SECONDS=6

hold_lock() {  # holds org B's SIG1 evaluation lock for HOLD_SECONDS
  psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 <<SQL
begin;
select pg_advisory_xact_lock(hashtext('navora.sig1'), hashtext('$ORG_B'));
select pg_sleep($HOLD_SECONDS);
commit;
SQL
}

wait_for_holder() {  # until another backend holds the lock (at most 10 s)
  for _ in $(seq 1 50); do
    held=$(psql "$DB_URL" -X -At -c "select count(*) from pg_locks where locktype = 'advisory' and granted and objsubid = 2
      and classid::text::bigint = (hashtext('navora.sig1')::bigint & 4294967295)
      and objid::text::bigint = (hashtext('$ORG_B')::bigint & 4294967295) and pid <> pg_backend_pid()")
    [ "$held" = "1" ] && return 0
    sleep 0.2
  done
  echo "not ok - the holder session never took the lock"; exit 1
}

echo "(a)/(b) scheduled run while another session holds organisation B's lock, then after it"
hold_lock > /dev/null &
holder=$!
wait_for_holder
out=$(psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 <<SQL
begin;
set constraints private.signal_evaluations_record_gap immediate;
create function pg_temp.at(p_offset_s int) returns text language sql as \$\$
  select (private.at_zurich((private.at_zurich(pg_catalog.now()))::date + time '12:00')
         + make_interval(secs => p_offset_s))::text \$\$;
create function pg_temp.line() returns text language plpgsql as \$\$
declare r text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', '$ADMIN_B', 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', '$ADMIN_B', true);
  execute 'set local role authenticated';
  select string_agg(d.late_live || '/' || d.late_today || '/' || d.delays_today, ',') into r
  from public.signal_run_delay() d where d.organization_id = '$ORG_B';
  execute 'reset role';
  return r;
end \$\$;
-- B's last committed evaluation: 12:00 (pinned); no delay row of B in this transaction.
select set_config('navora.test_now', pg_temp.at(0), true);
insert into private.signal_evaluations (organization_id, evaluated_at) values ('$ORG_B', private.now())
on conflict (organization_id) do update set evaluated_at = excluded.evaluated_at;
delete from private.signal_run_delays where organization_id = '$ORG_B';
-- The scheduled evaluation of B 61 s later (private.evaluate_signals(org, true), as private.evaluate_all_signals calls
-- it; the entry point itself is not called here, so this session holds no other organisation's rows while it waits).
select set_config('navora.test_now', pg_temp.at(61), true);
select 'skip_returned=' || private.evaluate_signals('$ORG_B', true);
select 'b_evaluated_at_unchanged=' || (select e.evaluated_at = pg_temp.at(0)::timestamptz from private.signal_evaluations e
                                       where e.organization_id = '$ORG_B');
select 'b_rows_after_skip=' || (select count(*) from private.signal_run_delays where organization_id = '$ORG_B');
select set_config('navora.test_now', pg_temp.at(121), true);
select 'b_line_live=' || pg_temp.line();
-- (b) queue behind the holder (still sleeping): at its commit the lock passes to this session, never to the
-- scheduler's non-waiting try-lock; then evaluate B as the next scheduled run would.
select pg_advisory_xact_lock(hashtext('navora.sig1'), hashtext('$ORG_B'));
select 'b_evaluated=' || private.evaluate_signals('$ORG_B', true);
select 'b_rows_after_return=' || (select string_agg(d.delay_count || '/' || d.longest_gap_s, ',') from private.signal_run_delays d
                                  where d.organization_id = '$ORG_B');
select 'b_line_after=' || pg_temp.line();
rollback;
SQL
)
wait "$holder"
echo "$out"
fail=0
echo "$out" | grep -qx 'skip_returned=0' && echo "$out" | grep -qx 'b_evaluated_at_unchanged=true' && echo "$out" | grep -qx 'b_rows_after_skip=0' \
  && echo "ok - (a) the scheduled run skipped B under the held lock: evaluated_at unchanged, nothing recorded" \
  || { echo "not ok - (a) expected skip_returned=0, b_evaluated_at_unchanged=true and b_rows_after_skip=0"; fail=1; }
echo "$out" | grep -qx 'b_line_live=true/false/0' \
  && echo "ok - (a) 121 s after B's last committed evaluation B's administrator sees «verzögert» live" \
  || { echo "not ok - (a) expected b_line_live=true/false/0"; fail=1; }
echo "$out" | grep -qx 'b_rows_after_return=1/121' && echo "$out" | grep -qx 'b_line_after=false/true/1' \
  && echo "ok - (b) the next evaluation of B records exactly one delay of 121 s; the line shows «heute verzögert»" \
  || { echo "not ok - (b) expected b_rows_after_return=1/121 and b_line_after=false/true/1"; fail=1; }

echo "(c) migration 0206 applied a second time changes nothing, while a scheduled evaluation is between its write and its commit"
# CI-DEADLOCK-0206 (`po` 2026-12-07 17:39, ci 47861418903 job 146776221397): in CI the minute cron navora-sig1-signals runs
# in the same database. Its transaction writes private.signal_evaluations (RowExclusiveLock) and, at commit, the deferred
# recorder reads private.signal_evaluation_commits (AccessShareLock). The re-apply takes AccessExclusiveLock on
# signal_run_delays and signal_evaluation_commits (alter table … enable row level security) before it reaches
# «drop trigger … on private.signal_evaluations» (line 151): opposite order, deadlock. The writer below is a stand-in for
# that cron transaction with the same lock sequence (write signal_evaluations, then commit through the deferred recorder),
# on a synthetic id that is no organisation (never evaluated by the job, read by no reader), so the interleaving is forced
# instead of left to the minute clock: the writer commits only once the re-apply is waiting for an AccessExclusiveLock on
# private.signal_evaluations.
ORG_W=d2060000-0000-4000-8000-000000000002
writer_session() {
  psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 <<SQL
delete from private.signal_evaluations where organization_id = '$ORG_W';
delete from private.signal_evaluation_commits where organization_id = '$ORG_W';
delete from private.signal_run_delays where organization_id = '$ORG_W';
begin;
insert into private.signal_evaluations (organization_id, evaluated_at) values ('$ORG_W', pg_catalog.now())
on conflict (organization_id) do update set evaluated_at = excluded.evaluated_at;
create function pg_temp.wait_for_exclusive_waiter() returns boolean language plpgsql as \$\$
begin
  for i in 1..200 loop  -- at most 10 s
    if exists (select 1 from pg_catalog.pg_locks l
               where l.relation = 'private.signal_evaluations'::regclass and l.mode = 'AccessExclusiveLock'
                 and not l.granted and l.pid <> pg_catalog.pg_backend_pid()) then
      return true;
    end if;
    perform pg_catalog.pg_sleep(0.05);
  end loop;
  return false;
end \$\$;
select 'w_saw_waiter=' || pg_temp.wait_for_exclusive_waiter();
commit;
select 'w_committed=' || exists (select 1 from private.signal_evaluation_commits where organization_id = '$ORG_W');
delete from private.signal_evaluations where organization_id = '$ORG_W';
delete from private.signal_evaluation_commits where organization_id = '$ORG_W';
delete from private.signal_run_delays where organization_id = '$ORG_W';
select 'w_left=' || ((select count(*) from private.signal_evaluations where organization_id = '$ORG_W')
                     + (select count(*) from private.signal_evaluation_commits where organization_id = '$ORG_W')
                     + (select count(*) from private.signal_run_delays where organization_id = '$ORG_W'));
SQL
}
wout_file=$(mktemp)
writer_session > "$wout_file" 2>&1 &
writer=$!
for _ in $(seq 1 50); do  # until the writer holds its row lock on signal_evaluations (at most 10 s)
  held=$(psql "$DB_URL" -X -At -c "select count(*) from pg_locks l join pg_stat_activity a on a.pid = l.pid
    where l.relation = 'private.signal_evaluations'::regclass and l.mode = 'RowExclusiveLock' and l.granted
      and a.query like '%wait_for_exclusive_waiter()%'")
  [ "$held" != "0" ] && break
  sleep 0.2
done
[ "$held" != "0" ] || { echo "not ok - (c) the writer session never wrote private.signal_evaluations"; exit 1; }
cstatus=0
out=$(psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 2>&1 <<SQL
begin;
-- The fix: before anything else (the fingerprint included), take every table lock the re-apply needs, in the order every
-- writer takes them (signal_evaluations, then at commit signal_evaluation_commits, then signal_run_delays) and in the
-- strongest mode the migration takes (alter table, drop trigger). The re-apply then waits, holding nothing, until a
-- running evaluation has committed; no evaluation can start writing until it rolls back. The migration itself and the
-- fingerprint are unchanged.
lock table private.signal_evaluations, private.signal_evaluation_commits, private.signal_run_delays
  in access exclusive mode;
create function pg_temp.fp() returns text language sql as \$\$
  select md5(concat_ws('|',
    (select string_agg(pg_get_functiondef(p.oid) || coalesce(p.proacl::text, '') || coalesce(obj_description(p.oid, 'pg_proc'), ''),
                       '#' order by p.oid::regprocedure::text)
     from pg_proc p where p.oid in ('private.record_signal_gap()'::regprocedure, 'private.signal_run_state(uuid)'::regprocedure,
                                    'private.signal_commit_clock()'::regprocedure,
                                    'public.signal_run_delay()'::regprocedure, 'public.my_signal_run_state()'::regprocedure)),
    (select string_agg(pg_get_triggerdef(t.oid) || t.tgenabled::text, '#' order by t.tgname)
     from pg_trigger t where t.tgrelid = 'private.signal_evaluations'::regclass and not t.tgisinternal),
    (select string_agg(a.attname || ':' || format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull, '#' order by a.attnum)
     from pg_attribute a where a.attrelid = 'private.signal_run_delays'::regclass and a.attnum > 0 and not a.attisdropped),
    (select string_agg(pg_get_constraintdef(c.oid), '#' order by c.conname)
     from pg_constraint c where c.conrelid = 'private.signal_run_delays'::regclass),
    (select c.relrowsecurity::text || coalesce(c.relacl::text, '') || coalesce(obj_description(c.oid, 'pg_class'), '')
     from pg_class c where c.oid = 'private.signal_run_delays'::regclass),
    (select count(*)::text from private.signal_run_delays),
    (select string_agg(a.attname || ':' || format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull, '#' order by a.attnum)
     from pg_attribute a where a.attrelid = 'private.signal_evaluation_commits'::regclass and a.attnum > 0 and not a.attisdropped),
    (select string_agg(pg_get_constraintdef(c.oid), '#' order by c.conname)
     from pg_constraint c where c.conrelid = 'private.signal_evaluation_commits'::regclass),
    (select c.relrowsecurity::text || coalesce(c.relacl::text, '') || coalesce(obj_description(c.oid, 'pg_class'), '')
     from pg_class c where c.oid = 'private.signal_evaluation_commits'::regclass),
    (select count(*)::text from private.signal_evaluation_commits))) \$\$;
select 'before=' || pg_temp.fp();
\i $MIGRATION
select 'after=' || pg_temp.fp();
rollback;
SQL
) || cstatus=$?
wait "$writer" || true
wout=$(cat "$wout_file"); rm -f "$wout_file"
echo "$out"
echo "$wout"
[ "$cstatus" = "0" ] \
  && echo "ok - (c) the re-apply ran to its end next to the writer (no deadlock, no error)" \
  || { echo "not ok - (c) the re-apply failed (psql exit $cstatus)"; fail=1; }
echo "$wout" | grep -qx 'w_saw_waiter=true' && echo "$wout" | grep -qx 'w_committed=true' \
  && echo "$wout" | grep -qx 'w_left=0' \
  && echo "ok - (c) the writer committed after the re-apply waited for signal_evaluations, its recorder ran, its rows are removed" \
  || { echo "not ok - (c) expected w_saw_waiter=true, w_committed=true and w_left=0 from the writer"; fail=1; }
before=$(echo "$out" | sed -n 's/^before=//p')
after=$(echo "$out" | sed -n 's/^after=//p')
if [ -n "$before" ] && [ "$before" = "$after" ]; then
  echo "ok - (c) a second apply of 0206 is a no-op (catalogue fingerprint $before unchanged)"
else
  echo "not ok - (c) the catalogue changed on a second apply ($before → $after)"; fail=1
fi

echo "(d) the recorder runs at commit and measures commit to commit (deferred, real commits)"
ORG_X=d2060000-0000-4000-8000-000000000001   # synthetic id, no organisation: the job and the readers never reach it
out=$(psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 <<SQL
create function pg_temp.at(p_offset_s int) returns text language sql as \$\$
  select (private.at_zurich((private.at_zurich(pg_catalog.now()))::date + time '12:00')
         + make_interval(secs => p_offset_s))::text \$\$;
create function pg_temp.rows_x() returns text language sql as \$\$
  select coalesce(string_agg(d.delay_count || '/' || d.longest_gap_s, ','), '') from private.signal_run_delays d
  where d.organization_id = '$ORG_X' \$\$;
delete from private.signal_evaluations where organization_id = '$ORG_X';
delete from private.signal_evaluation_commits where organization_id = '$ORG_X';
delete from private.signal_run_delays where organization_id = '$ORG_X';
select 'd_deferred=' || (select c.condeferrable and c.condeferred from pg_constraint c
                         where c.conname = 'signal_evaluations_record_gap'
                           and c.conrelid = 'private.signal_evaluations'::regclass);
-- First committed evaluation at 12:00:00.
begin;
select set_config('navora.test_now', pg_temp.at(0), true);
insert into private.signal_evaluations (organization_id, evaluated_at) values ('$ORG_X', private.now())
on conflict (organization_id) do update set evaluated_at = excluded.evaluated_at;
commit;
select 'd_first_commit=' || (select c.committed_at = pg_temp.at(0)::timestamptz from private.signal_evaluation_commits c
                             where c.organization_id = '$ORG_X');
-- The next run starts on time at 12:01:00 and commits at 12:02:40.
begin;
select set_config('navora.test_now', pg_temp.at(60), true);
insert into private.signal_evaluations (organization_id, evaluated_at) values ('$ORG_X', private.now())
on conflict (organization_id) do update set evaluated_at = excluded.evaluated_at;
select 'd_rows_before_commit=' || pg_temp.rows_x();
select set_config('navora.test_now', pg_temp.at(160), true);
commit;
select 'd_rows_after_commit=' || pg_temp.rows_x();
select 'd_span=' || (select d.last_from = pg_temp.at(0)::timestamptz and d.last_to = pg_temp.at(160)::timestamptz
                     from private.signal_run_delays d where d.organization_id = '$ORG_X');
select 'd_evaluated_at_is_start=' || (select e.evaluated_at = pg_temp.at(60)::timestamptz from private.signal_evaluations e
                                      where e.organization_id = '$ORG_X');
-- A run that is rolled back never reaches its commit: nothing recorded, the commit time stays.
begin;
select set_config('navora.test_now', pg_temp.at(600), true);
update private.signal_evaluations set evaluated_at = private.now() where organization_id = '$ORG_X';
rollback;
select 'd_after_rollback=' || pg_temp.rows_x() || '@' || (select c.committed_at = pg_temp.at(160)::timestamptz
                                                         from private.signal_evaluation_commits c where c.organization_id = '$ORG_X');
delete from private.signal_evaluations where organization_id = '$ORG_X';
delete from private.signal_evaluation_commits where organization_id = '$ORG_X';
delete from private.signal_run_delays where organization_id = '$ORG_X';
select 'd_left=' || ((select count(*) from private.signal_evaluations where organization_id = '$ORG_X')
                     + (select count(*) from private.signal_evaluation_commits where organization_id = '$ORG_X')
                     + (select count(*) from private.signal_run_delays where organization_id = '$ORG_X'));
SQL
)
echo "$out"
echo "$out" | grep -qx 'd_deferred=true' \
  && echo "ok - (d) the recorder is deferrable and initially deferred (it runs at commit)" \
  || { echo "not ok - (d) expected d_deferred=true"; fail=1; }
echo "$out" | grep -qx 'd_first_commit=true' && echo "$out" | grep -qx 'd_rows_before_commit=' \
  && echo "ok - (d) a first commit keeps its commit time; before the next commit nothing is recorded" \
  || { echo "not ok - (d) expected d_first_commit=true and an empty d_rows_before_commit"; fail=1; }
echo "$out" | grep -qx 'd_rows_after_commit=1/160' && echo "$out" | grep -qx 'd_span=true' \
  && echo "$out" | grep -qx 'd_evaluated_at_is_start=true' \
  && echo "ok - (d) a run that started 60 s after the previous commit but committed 160 s after it records one delay of 160 s" \
  || { echo "not ok - (d) expected d_rows_after_commit=1/160, d_span=true and d_evaluated_at_is_start=true"; fail=1; }
echo "$out" | grep -qx 'd_after_rollback=1/160@true' \
  && echo "ok - (d) a rolled-back run records nothing and leaves the commit time" \
  || { echo "not ok - (d) expected d_after_rollback=1/160@true"; fail=1; }
echo "$out" | grep -qx 'd_left=0' \
  && echo "ok - (d) the synthetic rows are removed again" \
  || { echo "not ok - (d) expected d_left=0"; fail=1; }
exit "$fail"
