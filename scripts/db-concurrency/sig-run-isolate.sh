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
# Session 1 retries the run (at most 20 times, 1 s apart) while the scheduler happens to hold A's lock, because then A is
# skipped (as designed) and the fault cannot fire.
# Usage: DB_URL=... sig-run-isolate.sh
set -euo pipefail
DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
ORG_A=00000000-0000-4000-b000-000000000011
LOCK_A="classid::text::bigint = (hashtext('navora.sig1')::bigint & 4294967295)
  and objid::text::bigint = (hashtext('$ORG_A')::bigint & 4294967295) and objsubid = 2 and locktype = 'advisory' and granted"
HOLD_SECONDS=8

cleanup() {
  psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 -c "drop trigger if exists zz_ci_sri_fault on private.signal_evaluations" \
    -c "drop function if exists private.zz_ci_sri_fault()" > /dev/null || true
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
  cat "$out1"
  echo "not ok - session 1 never reported a fired fault"; exit 1
fi
probe=$(psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 <<SQL
begin;
select 'holder_is_run=' || exists (select 1 from pg_locks where pid = $holder and $LOCK_A);
select 'poll_gets_lock=' || pg_try_advisory_xact_lock(hashtext('navora.sig1'), hashtext('$ORG_A'));
rollback;
SQL
)
wait "$runner" || true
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
exit $fail
