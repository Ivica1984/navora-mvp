#!/usr/bin/env bash
# READ-COST-3 step 2, attribution probe P0 (b) (docs/engineering/READ-COST-3_PLANS_2026-12-24.md; `aia` AUT-446):
# ranks the statements INSIDE the functions that lead the staging snapshot S0, which `pg_stat_statements.track = top`
# on navora-staging folds into their callers. Runs only in the CI database (no staging change), in one superuser
# session with `pg_stat_statements.track = all` set for that session alone, at two volumes:
#   A  the CI seed plus a synthetic fixture team of 40 members in Testorganisation S, no orders (pilot-like);
#   B  the same plus about 1,000 live takes of confirmed shift orders in that organisation (the smoke residue shape
#      on staging, FIELD-57014c-C3), written through the real commands confirm_client_order and take_order.
# At each volume the same workload runs: the minute jobs (evaluate_all_signals, lapse_unacknowledged_takes), the cover
# sync, and the reads of the click path (client_orders, institution_plan, team_order_offers, my_signals, field_visits,
# field_since_last, team_visit_alerts) as their seed or fixture callers. Printed per volume: the top inner statements
# by total time, those touching order_takes, and the seq scans per table during the workload (pg_cron of the local
# stack runs beside it; its share is named as noise, not removed).
# Measures only: changes no function, policy or grant. Synthetic data only; fixture rows are removed on exit.
# Usage: ADMIN_URL=postgresql://supabase_admin:postgres@127.0.0.1:54322/postgres read-cost-3-attribution.sh
set -euo pipefail
ADMIN_URL="${ADMIN_URL:-postgresql://supabase_admin:postgres@127.0.0.1:54322/postgres}"
MEMBERS="${MEMBERS:-40}"
DAYS="${DAYS:-25}"
ORG=00000000-0000-4000-b000-000000000019      # seed: Testorganisation S
ACC=00000000-0000-4000-a3c3-000000000001      # fixture client account
CLIENT=00000000-0000-4000-a000-0000000009e8   # seed: kundebs, lead of Testheim Rhein
INST=00000000-0000-4000-a000-0000000004c1     # seed: Testheim Rhein
OPS=00000000-0000-4000-a000-0000000009e5      # seed: operations of Testorganisation S
RN=00000000-0000-4000-a000-000000000902       # seed: nurse
T1=00000000-0000-4000-a3c3-0000000000f1       # fixture team
mid() { printf '00000000-0000-4000-a3c3-1%011d' "$1"; }  # fixture member n
q() { psql "$ADMIN_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }
qa() { psql "$ADMIN_URL" -X -q -At -v ON_ERROR_STOP=1 "$@"; }
START=$(qa -c "select clock_timestamp()")
summary=""

cleanup() {
  q <<SQL || true
set session_replication_role = replica;
delete from public.visit_events where visit_id in (select id from public.care_visits where team_id = '$T1');
delete from public.visit_activities where visit_id in (select id from public.care_visits where team_id = '$T1');
delete from public.care_visits where team_id = '$T1';
delete from public.order_take_prices where team_id = '$T1';
delete from public.cover_events where visit_id in (select id from public.care_visits where team_id = '$T1');
delete from public.order_takes where order_id in (select id from public.partner_requests where client_account_id = '$ACC');
delete from public.order_declines where order_id in (select id from public.partner_requests where client_account_id = '$ACC');
delete from public.order_offers where order_id in (select id from public.partner_requests where client_account_id = '$ACC');
delete from public.order_exclusions where order_id in (select id from public.partner_requests where client_account_id = '$ACC');
delete from public.partner_requests where client_account_id = '$ACC';
delete from public.member_qualification_evidence where user_id::text like '00000000-0000-4000-a3c3-1%';
delete from public.team_memberships where team_id = '$T1';
delete from public.team_service_postcodes where team_id = '$T1';
delete from public.teams where id = '$T1';
delete from public.organization_memberships where user_id::text like '00000000-0000-4000-a3c3-1%';
delete from public.client_account_members where client_account_id = '$ACC';
delete from public.client_accounts where id = '$ACC';
delete from auth.users where id::text like '00000000-0000-4000-a3c3-1%';
delete from public.audit_events where occurred_at >= timestamptz '$START'
  and (organization_id = '$ORG' or actor_id = '$CLIENT' or actor_id::text like '00000000-0000-4000-a3c3-1%');
SQL
}
trap cleanup EXIT
cleanup

echo "== preconditions"
qa -c "show shared_preload_libraries"
q -c "create extension if not exists pg_stat_statements with schema extensions"
qa -c "select 'pg_stat_statements ' || extversion from pg_extension where extname = 'pg_stat_statements'"
qa -c "select 'server ' || current_setting('server_version') || ', track_functions ' || current_setting('track_functions')"

echo "== fixture: team T1 with $MEMBERS members (synthetic)"
q <<SQL
insert into public.client_accounts (id, organization_id, display_name, client_kind)
  values ('$ACC', '$ORG', 'Haushalt READ-COST-3 Probe (synthetisch)', 'household');
insert into public.client_account_members (client_account_id, user_id) values ('$ACC', '$CLIENT');
insert into public.teams (organization_id, id, name, region, status, max_distance_km)
  values ('$ORG', '$T1', 'READ-COST-3 Probe T1', 'Basel-Landschaft', 'active', 10);
insert into public.team_service_postcodes (team_id, postcode) values ('$T1', '4102');
insert into auth.users (id, aud, role, email)
  select ('00000000-0000-4000-a3c3-1' || lpad(n::text, 11, '0'))::uuid, 'authenticated', 'authenticated',
         'read-cost-3-' || n || '.fixture@navora.test' from generate_series(1, $MEMBERS) n;
insert into public.organization_memberships (organization_id, user_id, role)
  select '$ORG', ('00000000-0000-4000-a3c3-1' || lpad(n::text, 11, '0'))::uuid, 'nurse' from generate_series(1, $MEMBERS) n;
insert into public.team_memberships (team_id, user_id, qualification)
  select '$T1', ('00000000-0000-4000-a3c3-1' || lpad(n::text, 11, '0'))::uuid, 'care_assistant' from generate_series(1, $MEMBERS) n;
insert into public.member_qualification_evidence (organization_id, user_id, requirement, grade, state, synthetic, valid_until)
  select '$ORG', ('00000000-0000-4000-a3c3-1' || lpad(n::text, 11, '0'))::uuid, 'grade', 'fage_efz', 'verified', true, null
  from generate_series(1, $MEMBERS) n;
SQL

as_user() {  # $1 user id, $2 sql → runs it in its own transaction as that user (authenticated)
  printf "begin;\nset local request.jwt.claims to '{\"sub\":\"%s\",\"role\":\"authenticated\"}';\nset local role authenticated;\n%s\ncommit;\n" "$1" "$2"
}

workload() {  # one session: track = all for this session only, reset, run, flush
  local M1; M1=$(mid 1)
  {
    echo "set pg_stat_statements.track = 'all';"
    echo "select extensions.pg_stat_statements_reset();"
    for i in 1 2 3; do
      echo "select private.evaluate_all_signals();"
      echo "select private.lapse_unacknowledged_takes();"
    done
    echo "select private.sync_all_cover_events();"
    for i in 1 2 3; do
      as_user "$CLIENT" "select count(*) from public.client_orders();
select length(public.institution_plan('$INST', current_date, current_date + 13)::text);"
      as_user "$M1" "select count(*) from public.team_order_offers();
select count(*) from public.my_signals();
select count(*) from public.field_visits(current_date);
select count(*) from public.field_since_last(current_date);"
      as_user "$RN" "select count(*) from public.field_visits(current_date);
select count(*) from public.my_signals();"
      as_user "$OPS" "select count(*) from public.team_visit_alerts();
select count(*) from public.team_order_offers();"
    done
    echo "select pg_stat_force_next_flush();"
  } | psql "$ADMIN_URL" -X -q -At -v ON_ERROR_STOP=0 > /tmp/rc3-workload.out 2> /tmp/rc3-workload.err || true
  # A refused read (an error) aborts only its own transaction; it is counted and shown, never hidden.
  echo "workload errors: $(grep -c '^psql:.*ERROR' /tmp/rc3-workload.err || true)"
  grep '^psql:.*ERROR' /tmp/rc3-workload.err | sed -E 's/^psql:<stdin>:[0-9]+: //' | sort | uniq -c | head -10 || true
  sleep 2
}

report() {  # $1 volume label
  local label="$1" top
  echo "== volume $label: inner statements (toplevel = false) by total time"
  top=$(qa <<'SQL'
select format('%s ms | %s calls | %s blks | %s', round(total_exec_time)::bigint, calls, shared_blks_hit + shared_blks_read,
              left(regexp_replace(query, '\s+', ' ', 'g'), 150))
from extensions.pg_stat_statements
where dbid = (select oid from pg_database where datname = current_database()) and not toplevel
  and query not ilike '%pg_stat_statements%'
order by total_exec_time desc limit 25;
SQL
)
  echo "$top"
  echo "== volume $label: inner statements reading order_takes"
  qa <<'SQL'
select format('%s ms | %s calls | %s rows | %s', round(total_exec_time)::bigint, calls, rows,
              left(regexp_replace(query, '\s+', ' ', 'g'), 200))
from extensions.pg_stat_statements
where dbid = (select oid from pg_database where datname = current_database()) and not toplevel
  and query ilike '%order_takes%'
order by total_exec_time desc limit 15;
SQL
  echo "== volume $label: top-level calls of the workload"
  qa <<'SQL'
select format('%s ms | %s calls | %s', round(total_exec_time)::bigint, calls, left(regexp_replace(query, '\s+', ' ', 'g'), 120))
from extensions.pg_stat_statements
where dbid = (select oid from pg_database where datname = current_database()) and toplevel
  and (query ilike '%public.%(%' or query ilike '%private.%(%') and query not ilike '%pg_stat_statements%'
order by total_exec_time desc limit 15;
SQL
  summary="${summary}volume ${label} top inner statements:"$'\n'"$(echo "$top" | head -8)"$'\n'
}

seqscans() {  # $1 label: seq scans per table since the previous call (includes pg_cron of the local stack)
  echo "== $1: seq scans per table (cumulative counters, cron included)"
  qa -c "select format('%s seq_scan %s seq_tup_read %s', relname, seq_scan, seq_tup_read) from pg_stat_user_tables
         where schemaname = 'public' and relname in ('order_takes', 'partner_requests', 'care_visits', 'order_offers', 'cover_events', 'visit_events')
         order by relname"
}

seqscans "before volume A"
workload; report A
seqscans "after volume A"

echo "== volume B: $((MEMBERS * DAYS)) shift orders confirmed by the client and taken by the members (real commands)"
psql "$ADMIN_URL" -X -q -At -v ON_ERROR_STOP=1 > /tmp/rc3-confirm.txt <<SQL
begin;
set local request.jwt.claims to '{"sub":"$CLIENT","role":"authenticated"}';
set local role authenticated;
select coalesce(r ->> 'result', '?') || coalesce(' ' || (r -> 'problems')::text, '') from generate_series(1, $DAYS) d, generate_series(1, $MEMBERS) m,
  lateral public.confirm_client_order('$ACC', ((now() + make_interval(days => d + 1)) at time zone 'Europe/Zurich')::date,
    time '06:00' + make_interval(mins => 10 * m), time '10:00' + make_interval(mins => 10 * m), '4102', 'fage_efz', array['C1'], array['C1'], null, gen_random_uuid()) r;
commit;
SQL
sort /tmp/rc3-confirm.txt | uniq -c
qa -c "select format('orders of the fixture account: %s rows, %s distinct starts, %s per start at most', count(*),
              count(distinct starts_at), max(c)) from (select starts_at, count(*) over (partition by starts_at) c
              from public.partner_requests where client_account_id = '$ACC') x"
# The start depends on m, so the lateral call runs once per (d, m) (run 1: a call without m was materialised per d).
# Member n takes the n-th order of each Zurich day: one take per member and day, so no member overlaps herself.
qa > /tmp/rc3-map.txt <<SQL
select m, id from (
  select id, row_number() over (partition by (starts_at at time zone 'Europe/Zurich')::date order by starts_at, id) m
  from public.partner_requests where client_account_id = '$ACC') x where m <= $MEMBERS order by m, id;
SQL
echo "take map lines: $(wc -l < /tmp/rc3-map.txt)"
: > /tmp/rc3-take.sql
while read -r line; do
  n="${line%%|*}"; o="${line##*|}"
  as_user "$(mid "$n")" "select coalesce((r ->> 'reason') || coalesce(':' || (r ->> 'step'), ''), r ->> 'result') from public.take_order('$o', '$T1', '$(mid "$n")', gen_random_uuid()) r;" >> /tmp/rc3-take.sql
done < /tmp/rc3-map.txt
psql "$ADMIN_URL" -X -q -At -v ON_ERROR_STOP=0 -f /tmp/rc3-take.sql 2>&1 | grep -vE '^(BEGIN|COMMIT|SET)$' | sort | uniq -c
LIVE=$(qa -c "select count(*) from public.order_takes where organization_id = '$ORG' and released_at is null")
echo "live takes in Testorganisation S: $LIVE"

seqscans "before volume B"
workload; report B
seqscans "after volume B"

# Run 3 named the two leaders at volume B (client_orders' ORDER-CAP statement; take_visit_places inside field_visits
# reading about 960,000 blocks per call for 0 rows). auto_explain (preloaded) shows their nested plans, for this one
# session only, as notices: analyze and buffers, statements over 50 ms.
echo "== volume B: nested plans over 50 ms (auto_explain, this session only)"
{
  echo "set auto_explain.log_min_duration = 50; set auto_explain.log_nested_statements = on;"
  echo "set auto_explain.log_analyze = on; set auto_explain.log_buffers = on; set auto_explain.log_level = notice;"
  echo "set client_min_messages = notice;"
  as_user "$(mid 1)" "select count(*) from public.field_visits(current_date);"
  # Run 4: M1 stayed under 50 ms; the 960,000-block reader is the seed nurse (no take visit, 0 rows).
  as_user "$RN" "select count(*) from public.field_visits(current_date);"
  as_user "$CLIENT" "select count(*) from public.client_orders();"
} | psql "$ADMIN_URL" -X -q -At -v ON_ERROR_STOP=0 2>&1 | sed -E 's/^psql:<stdin>:[0-9]+: //' \
  | grep -vE '^(NOTICE:  )?(Query Text|Query Parameters)' | cut -c1-220 | head -220 || true

echo "== summary"
echo "live takes at volume B: $LIVE"
echo "$summary"
echo "::notice title=read-cost-3 attribution::$(printf 'live takes B: %s\n%s' "$LIVE" "$summary" | sed -e 's/%/%25/g' | awk '{printf "%s%%0A", $0}')"
