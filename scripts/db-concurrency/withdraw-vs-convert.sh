#!/usr/bin/env bash
# AG-2 withdrawal (migration 0263; contract docs/engineering/contract-drafts/AG-2.md): a client withdrawing her own care
# request (withdraw_care_request) crossing Operations converting the same intake row (convert_partner_request), in real,
# parallel database sessions (pgTAP runs in one transaction and cannot open a second session).
#
# Both commands lock the partner_requests row for update before they read its status, so they run one after the other.
# No timing guess: the first command runs inside an open transaction that commits only once it SEES the second command
# waiting on a lock (pg_stat_activity).
#   case 1: the conversion first. Expected: convert `ok`, the withdrawal `rejected` / `case_opened`, the row converted.
#   case 2: the withdrawal first. Expected: withdraw `ok`, the conversion `rejected`, the row withdrawn, no case.
# Never both `ok`. Commits its own synthetic rows in Testorganisation S (two care requests, one case) and removes them.
# Synthetic data only. Usage: DB_URL=... withdraw-vs-convert.sh
set -euo pipefail
DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
ORG=00000000-0000-4000-b000-000000000019
OPS=00000000-0000-4000-a000-0000000009e5     # seed: opsbs (operations)
CLIENT=00000000-0000-4000-a000-00000000a101  # seed: privatbs (household client)
ACCT=00000000-0000-4000-a000-00000000a121    # seed: household account of organisation S
TAG=wvc$$
q() { psql "$DB_URL" -X -At -v ON_ERROR_STOP=1 -c "$1"; }
psql_q() { psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }
as_user() { echo "set local request.jwt.claims to '{\"sub\":\"$1\",\"role\":\"authenticated\"}'; set local role authenticated;"; }
START=$(q "select clock_timestamp()")
tmp=$(mktemp -d)

cleanup() {
  psql_q <<SQL || true
set session_replication_role = replica;
do \$\$
declare reqs uuid[] := array(select r.partner_request_id from public.client_care_requests r
                              where r.client_account_id = '$ACCT' and r.requested_at >= timestamptz '$START');
        ids  uuid[];
        t record;
begin
  ids := array(select id from public.cases where source_partner_request_id = any (reqs));
  delete from public.team_decisions where case_id = any (ids);
  delete from public.match_candidates where matching_request_id in (select id from public.matching_requests where case_id = any (ids));
  delete from public.matching_requests where case_id = any (ids);
  for t in select c.table_name from information_schema.columns c join information_schema.tables x
             on x.table_schema = c.table_schema and x.table_name = c.table_name
           where c.table_schema = 'public' and c.column_name = 'case_id' and x.table_type = 'BASE TABLE'
             and c.table_name not in ('team_decisions', 'matching_requests', 'cases') loop
    execute format('delete from public.%I where case_id = any (\$1)', t.table_name) using ids;
  end loop;
  delete from public.change_log where entity_table = 'cases' and entity_id = any (ids::text[]);
  delete from public.client_care_requests where partner_request_id = any (reqs);
  update public.partner_requests set converted_case_id = null where id = any (reqs);
  delete from public.cases where id = any (ids);
  delete from public.partner_requests where id = any (reqs);
end \$\$;
delete from public.audit_events where occurred_at >= timestamptz '$START' and organization_id = '$ORG' and actor_id in ('$OPS', '$CLIENT');
SQL
}
trap 'cleanup; rm -rf "$tmp"' EXIT

send() { # wished start offset in days → request id
  psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 >/dev/null <<SQL
begin;
$(as_user "$CLIENT")
select public.request_care_at_home('$ACCT', 'self', true, '4051', 'mittel',
  (private.now() at time zone 'Europe/Zurich')::date + $1, gen_random_uuid());
commit;
SQL
  q "select r.partner_request_id from public.client_care_requests r join public.partner_requests p on p.id = r.partner_request_id
      where r.client_account_id = '$ACCT' and r.requested_at >= timestamptz '$START'
        and p.referrer_requested_start = (private.now() at time zone 'Europe/Zurich')::date + $1"
}
convert_sql() { echo "$(as_user "$OPS")
select public.convert_partner_request('$1', 'Synth', 'WVC', true,
  jsonb_build_object('residence_municipality', 'Basel', 'residence_canton', 'BS', 'insurer_name', 'Testkasse',
    'insurance_type', 'KVG', 'requested_start', (private.now() at time zone 'Europe/Zurich')::date + 1,
    'medical_order_status', 'requested'), gen_random_uuid()) ->> 'result';"; }
withdraw_sql() { echo "$(as_user "$CLIENT")
select coalesce(r ->> 'reason', r ->> 'result') from public.withdraw_care_request('$1', gen_random_uuid()) r;"; }
# Runs $1 (sql) in a transaction named $2 that commits only once session $3 is seen waiting on a lock.
hold_then_commit() {
  psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 <<SQL
begin;
set application_name = '$2';
$1
-- Back to the owner role: as authenticated, pg_stat_activity hides the other session's wait state.
reset role;
do \$\$
declare t0 timestamptz := clock_timestamp();
begin
  loop
    perform pg_stat_clear_snapshot();
    exit when exists (select 1 from pg_stat_activity where application_name = '$3' and wait_event_type = 'Lock');
    if clock_timestamp() - t0 > interval '30 seconds' then raise exception 'hold: session $3 was never seen waiting'; end if;
    perform pg_sleep(0.02);
  end loop;
end \$\$;
commit;
SQL
}
run_plain() { # sql, application name
  psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 <<SQL
begin;
set application_name = '$2';
$1
commit;
SQL
}
wait_for() { # sql that must become true; label
  local n=0
  until [ "$(q "$1")" = "t" ]; do
    n=$((n + 1)); if [ "$n" -gt 1500 ]; then echo "FAIL fixture: $2 was never seen"; return 1; fi
    sleep 0.02
  done
}
crossing() { # first sql, second sql, case label → writes $tmp/<label>.first and .second
  ( set +e; hold_then_commit "$1" "${TAG}_$3_first" "${TAG}_$3_second" > "$tmp/$3.first" 2>&1; echo $? > "$tmp/$3.first.rc" ) &
  wait_for "select exists (select 1 from pg_stat_activity where application_name = '${TAG}_$3_first' and state = 'active'
              and query like '%pg_stat_activity%')" "the first command holding its transaction open"
  ( set +e; run_plain "$2" "${TAG}_$3_second" > "$tmp/$3.second" 2>&1; echo $? > "$tmp/$3.second.rc" ) &
  wait
}

cleanup
fail=0
R1=$(send 31); R2=$(send 32)
[ -n "$R1" ] && [ -n "$R2" ] || { echo "fixture: the two care requests were not sent"; exit 1; }

# Case 1: the conversion first, the withdrawal waits on the row lock -------------------------------------------------------
crossing "$(convert_sql "$R1")" "$(withdraw_sql "$R1")" c1
a=$(cat "$tmp/c1.first"); b=$(cat "$tmp/c1.second")
s=$(q "select status || ' ' || (converted_case_id is not null) from public.partner_requests where id = '$R1'")
if [ "$(cat "$tmp/c1.first.rc")" = 0 ] && [ "$a" = ok ] && [ "$b" = case_opened ] && [ "$s" = "converted true" ]; then
  echo "ok case 1 (conversion first): the withdrawal waited and answered case_opened; the row is converted"
else
  echo "FAIL case 1: conversion «$a», withdrawal «$b», row «$s»"; fail=1
fi

# Case 2: the withdrawal first, the conversion waits on the row lock -------------------------------------------------------
crossing "$(withdraw_sql "$R2")" "$(convert_sql "$R2")" c2
a=$(cat "$tmp/c2.first"); b=$(cat "$tmp/c2.second")
s=$(q "select status || ' ' || (converted_case_id is not null) || ' ' || (select count(*) from public.cases where source_partner_request_id = '$R2')
         from public.partner_requests where id = '$R2'")
if [ "$(cat "$tmp/c2.first.rc")" = 0 ] && [ "$a" = ok ] && [ "$b" = rejected ] && [ "$s" = "withdrawn false 0" ]; then
  echo "ok case 2 (withdrawal first): the conversion waited and was rejected; the row is withdrawn, no case"
else
  echo "FAIL case 2: withdrawal «$a», conversion «$b», row «$s»"; fail=1
fi

exit $fail
