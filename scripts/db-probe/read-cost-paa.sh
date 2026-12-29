#!/usr/bin/env bash
# READ-COST-PAA probe (PO 2026-12-29 08:39, PLANNED, not approved; probe PR allowed, do not merge): how long does
# public.propose_after_absence take on the CI database at smoke-like volumes, and which inner statements carry it?
# Staging evidence (eng, Render logs): seven `command.failed op=propose_after_absence code=57014` lines since 24.12.;
# window run 52462184038 path 26 failed after 9.3 s. Own cost versus a short load peak: UNKNOWN. This probe measures
# the own cost only (no concurrent load), so a green result does NOT exclude a load peak; a red result names a cost.
# Runs only in the CI database, in superuser sessions with `pg_stat_statements.track = all` set per session. Nothing on
# navora-staging changes. Synthetic data only; every fixture row is removed on exit.
# Fixture (Testorganisation S, agent plan3_day_proposal on in the seed): own team T with $MEMBERS synthetic care
# assistants (fage_efz evidence), its team switch on, one case copied from seed case …208 with $SLOTS daily slots,
# primary M1, deputy M2. Each measurement: M1 records an absence for days +1..+7 (real command record_absence), then
# M1 calls propose_after_absence (as authenticated, timed), then the absence is withdrawn (change_absence) so the next
# measurement starts from the same visits. Volumes:
#   A  no orders;
#   B  + $MEMBERS x $DAYS live takes (confirm_client_order, take_order) whose windows meet the visit slots;
#   C  + $EXTRA further confirmed, untaken orders in the same windows (the unbounded smoke order residue, FIELD-57014c-C3).
# Verdict line: RED when one call takes at least RED_MS (default 4000 ms = half of the 8 s statement limit of the
# authenticated role in Supabase's default role settings). RED_MS is this probe's own measuring line, not an acceptance
# rule and not a product threshold. Exit 1 on RED (the probe is meant to show red before any change).
# Usage: ADMIN_URL=postgresql://supabase_admin:postgres@127.0.0.1:54322/postgres read-cost-paa.sh
set -euo pipefail
ADMIN_URL="${ADMIN_URL:-postgresql://supabase_admin:postgres@127.0.0.1:54322/postgres}"
MEMBERS="${MEMBERS:-12}"
SLOTS="${SLOTS:-6}"
DAYS="${DAYS:-25}"
EXTRA="${EXTRA:-1000}"
RED_MS="${RED_MS:-4000}"
ORG=00000000-0000-4000-b000-000000000019      # seed: Testorganisation S
ACC=00000000-0000-4000-a3c4-000000000001      # fixture client account
CLIENT=00000000-0000-4000-a000-0000000009e8   # seed: kundebs
T1=00000000-0000-4000-a3c4-0000000000f1       # fixture team
CASE=00000000-0000-4000-a3c4-0000000000c1     # fixture case
SRC_CASE=00000000-0000-4000-a000-000000000208 # seed case copied for its required columns
mid() { printf '00000000-0000-4000-a3c4-1%011d' "$1"; }
q() { psql "$ADMIN_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }
qa() { psql "$ADMIN_URL" -X -q -At -v ON_ERROR_STOP=1 "$@"; }
START=$(qa -c "select clock_timestamp()")
M1=$(mid 1); M2=$(mid 2)
summary=""
worst=0

cleanup() {
  q <<SQL || true
set session_replication_role = replica;
create temp table sug as select s.id from public.ai_suggestions s where s.team_id = '$T1';
delete from public.day_plan_line_closures where suggestion_id in (select id from sug);
delete from public.ai_confirmations where suggestion_id in (select id from sug);
delete from public.day_plan_lines where suggestion_id in (select id from sug);
delete from public.ai_suggestions where id in (select id from sug);
delete from public.team_plan_night_runs where team_id = '$T1';
delete from public.absence_releases where absence_id in (select id from public.member_absences where team_id = '$T1');
delete from public.member_absences where team_id = '$T1';
delete from public.visit_events where visit_id in (select id from public.care_visits where team_id = '$T1');
delete from public.visit_activities where visit_id in (select id from public.care_visits where team_id = '$T1');
delete from public.cover_events where visit_id in (select id from public.care_visits where team_id = '$T1');
delete from public.visit_plan_changes where case_id = '$CASE';
delete from public.care_visits where team_id = '$T1';
delete from public.care_plan_items where case_id = '$CASE';
delete from public.case_tasks where case_id = '$CASE';
delete from public.cases where id = '$CASE';
delete from public.order_take_prices where team_id = '$T1';
delete from public.order_takes where order_id in (select id from public.partner_requests where client_account_id = '$ACC');
delete from public.order_declines where order_id in (select id from public.partner_requests where client_account_id = '$ACC');
delete from public.order_offers where order_id in (select id from public.partner_requests where client_account_id = '$ACC');
delete from public.order_exclusions where order_id in (select id from public.partner_requests where client_account_id = '$ACC');
delete from public.partner_requests where client_account_id = '$ACC';
delete from public.team_day_proposal_settings where team_id = '$T1';
delete from public.member_qualification_evidence where user_id::text like '00000000-0000-4000-a3c4-1%';
delete from public.team_memberships where team_id = '$T1';
delete from public.team_service_postcodes where team_id = '$T1';
delete from public.teams where id = '$T1';
delete from public.organization_memberships where user_id::text like '00000000-0000-4000-a3c4-1%';
delete from public.client_account_members where client_account_id = '$ACC';
delete from public.client_accounts where id = '$ACC';
delete from auth.users where id::text like '00000000-0000-4000-a3c4-1%';
delete from public.audit_events where occurred_at >= timestamptz '$START'
  and (organization_id = '$ORG' or actor_id = '$CLIENT' or actor_id::text like '00000000-0000-4000-a3c4-1%');
SQL
}
trap cleanup EXIT
cleanup

as_user() {  # $1 user id, $2 sql → one transaction as that user (authenticated)
  printf "begin;\nselect set_config('request.jwt.claims', json_build_object('sub', '%s', 'role', 'authenticated')::text, true) is null;\nselect set_config('request.jwt.claim.sub', '%s', true) is null;\nset local role authenticated;\n%s\ncommit;\n" "$1" "$1" "$2"
}

echo "== preconditions"
q -c "create extension if not exists pg_stat_statements with schema extensions"
qa -c "select 'server ' || current_setting('server_version') || ', authenticated role settings: ' || coalesce((select string_agg(c, ', ') from pg_db_role_setting s join pg_roles r on r.oid = s.setrole, unnest(s.setconfig) c where r.rolname = 'authenticated'), 'none')"
qa -c "select 'agent plan3_day_proposal in org S: ' || coalesce((select state from public.ai_agent_settings where organization_id = '$ORG' and agent_key = 'plan3_day_proposal'), 'missing')"

echo "== fixture: team T with $MEMBERS members, one case with $SLOTS daily slots (synthetic)"
q > /dev/null <<SQL
insert into public.client_accounts (id, organization_id, display_name, client_kind)
  values ('$ACC', '$ORG', 'Haushalt READ-COST-PAA Probe (synthetisch)', 'household');
insert into public.client_account_members (client_account_id, user_id) values ('$ACC', '$CLIENT');
insert into public.teams (organization_id, id, name, region, status, max_distance_km)
  values ('$ORG', '$T1', 'READ-COST-PAA Probe T', 'Basel-Landschaft', 'active', 10);
insert into public.team_service_postcodes (team_id, postcode) values ('$T1', '4102');
insert into auth.users (id, aud, role, email)
  select ('00000000-0000-4000-a3c4-1' || lpad(n::text, 11, '0'))::uuid, 'authenticated', 'authenticated',
         'read-cost-paa-' || n || '.fixture@navora.test' from generate_series(1, $MEMBERS) n;
insert into public.organization_memberships (organization_id, user_id, role)
  select '$ORG', ('00000000-0000-4000-a3c4-1' || lpad(n::text, 11, '0'))::uuid, 'nurse' from generate_series(1, $MEMBERS) n;
insert into public.team_memberships (team_id, user_id, qualification)
  select '$T1', ('00000000-0000-4000-a3c4-1' || lpad(n::text, 11, '0'))::uuid, 'care_assistant' from generate_series(1, $MEMBERS) n;
insert into public.member_qualification_evidence (organization_id, user_id, requirement, grade, state, synthetic, valid_until)
  select '$ORG', ('00000000-0000-4000-a3c4-1' || lpad(n::text, 11, '0'))::uuid, 'grade', 'fage_efz', 'verified', true, null
  from generate_series(1, $MEMBERS) n;
insert into public.cases
select (jsonb_populate_record(k, jsonb_build_object('id', '$CASE', 'organization_id', '$ORG', 'assigned_team_id', '$T1',
  'first_name', 'Testfall', 'last_name', 'READ-COST-PAA', 'auto_planning', true, 'medical_order_status', 'present',
  'primary_nurse_id', '$M1', 'deputy_nurse_id', '$M2', 'proposed_primary_nurse_id', null, 'previous_case_id', null,
  'source_partner_request_id', null))).*
from public.cases k where k.id = '$SRC_CASE';
insert into public.care_plan_items (organization_id, case_id, team_id, service, category, planned_minutes, frequency, review_date,
                                    created_by, freq_times, freq_period, freq_weekdays, window_start, window_end)
select '$ORG', '$CASE', '$T1', 'Körperpflege', 'C', 30, 'täglich', (private.at_zurich(private.now()))::date + 30, '$M1',
       1, 'day', null, time '06:00' + make_interval(mins => 60 * (s - 1)), time '06:30' + make_interval(mins => 60 * (s - 1))
from generate_series(1, $SLOTS) s;
select private.generate_case_plan('$CASE', private.plan_system_actor());
insert into public.team_day_proposal_settings (organization_id, team_id, enabled, switched_on_at)
values ('$ORG', '$T1', true, private.now());
SQL
qa -c "select format('fixture visits +1..+7: %s (M1 responsible: %s, open: %s, other: %s)', count(*), count(*) filter (where responsible_user_id = '$M1'),
              count(*) filter (where responsible_user_id is null), count(*) filter (where responsible_user_id <> '$M1'))
       from public.care_visits where case_id = '$CASE' and visit_date between (private.at_zurich(private.now()))::date + 1 and (private.at_zurich(private.now()))::date + 7"

n_m1=$(qa -c "select count(*) from public.care_visits where case_id = '$CASE' and responsible_user_id = '$M1'
               and visit_date between (private.at_zurich(private.now()))::date + 1 and (private.at_zurich(private.now()))::date + 7")
[ "$n_m1" -gt 0 ] || { echo "fixture: M1 holds no visit in +1..+7, so an absence releases nothing (named, never silent)"; exit 2; }

measure() {  # $1 label, $2 repetition → one absence, one timed propose_after_absence, one withdrawal
  local label="$1" rep="$2" grp ms res
  grp=$(as_user "$M1" "select public.record_absence('$T1', null, (private.at_zurich(private.now()))::date + 1, (private.at_zurich(private.now()))::date + 7, null, null, gen_random_uuid()) ->> 'absence_id';" \
        | psql "$ADMIN_URL" -X -At -v ON_ERROR_STOP=1 | grep -E '^[0-9a-f-]{36}$' | head -1)
  [ -n "$grp" ] || { echo "volume $label: record_absence returned no absence id"; exit 2; }
  qa -c "select format('volume $label/$rep: released %s visit(s)', count(*)) from public.absence_releases ar join public.member_absences a on a.id = ar.absence_id where a.absence_group = '$grp'"
  {
    echo "set pg_stat_statements.track = 'all';"
    echo "select extensions.pg_stat_statements_reset();"
    echo "\\timing on"
    as_user "$M1" "select public.propose_after_absence('$grp', gen_random_uuid())::text;"
    echo "\\timing off"
    echo "select pg_stat_force_next_flush();"
  } | psql "$ADMIN_URL" -X -q -At -v ON_ERROR_STOP=1 > /tmp/rc-paa.out 2>&1
  res=$(grep -E '^\{' /tmp/rc-paa.out | head -1)
  # \timing prints one line per statement; the propose call is the one whose output line is the jsonb.
  ms=$(awk '/^\{/ {f=1; next} f && /^Time:/ {print int($2); exit}' /tmp/rc-paa.out)
  echo "volume $label/$rep: propose_after_absence ${ms} ms → $res"
  [ "${ms:-0}" -gt "$worst" ] && worst="${ms:-0}"
  summary="${summary}volume ${label}/${rep}: ${ms} ms ${res}"$'\n'
  if [ "$rep" = 1 ]; then
    echo "== volume $label: inner statements (toplevel = false) by total time"
    qa <<'SQL'
select format('%s ms | %s calls | %s blks | %s', round(total_exec_time)::bigint, calls, shared_blks_hit + shared_blks_read,
              left(regexp_replace(query, '\s+', ' ', 'g'), 160))
from extensions.pg_stat_statements
where dbid = (select oid from pg_database where datname = current_database()) and not toplevel
  and query not ilike '%pg_stat_statements%'
order by total_exec_time desc limit 20;
SQL
    qa -c "select format('lines of this run by outcome: %s', coalesce(string_agg(x, ', '), 'none')) from (
             select coalesce(dl.not_found_reason, 'named') || '=' || count(*) x from public.day_plan_lines dl
             join public.member_absences a on a.absence_group = '$grp'
             where dl.team_id = '$T1' and dl.created_at >= a.created_at
             group by coalesce(dl.not_found_reason, 'named') order by coalesce(dl.not_found_reason, 'named')) y"
  fi
  qa -c "select id from public.member_absences where absence_group = '$grp' and team_id = '$T1'" | while read -r aid; do
    as_user "$M1" "select public.change_absence('$aid', true, null, null, gen_random_uuid()) ->> 'result';" \
      | psql "$ADMIN_URL" -X -At -v ON_ERROR_STOP=1 | grep -E '^(ok|rejected|already_ended|duplicate)$' | sed "s/^/volume $label\/$rep withdrawal: /"
  done
}

measure A 1; measure A 2

echo "== volume B: $((MEMBERS * DAYS)) shift orders in the slot windows, confirmed and taken (real commands)"
psql "$ADMIN_URL" -X -q -At -v ON_ERROR_STOP=1 > /tmp/rc-paa-confirm.txt <<SQL
begin;
select set_config('request.jwt.claims', json_build_object('sub', '$CLIENT', 'role', 'authenticated')::text, true) is null;
set local role authenticated;
select coalesce(r ->> 'result', '?') || coalesce(' ' || (r -> 'problems')::text, '') from generate_series(1, $DAYS) d, generate_series(1, $MEMBERS) m,
  lateral public.confirm_client_order('$ACC', ((now() + make_interval(days => d)) at time zone 'Europe/Zurich')::date,
    time '05:00' + make_interval(mins => m), time '05:00' + make_interval(mins => m + 60 * $SLOTS + 60), '4102', 'fage_efz', array['C1'], array['C1'], null, gen_random_uuid()) r;
commit;
SQL
sort /tmp/rc-paa-confirm.txt | uniq -c
qa > /tmp/rc-paa-map.txt <<SQL
select m, id from (
  select id, row_number() over (partition by (starts_at at time zone 'Europe/Zurich')::date order by starts_at, id) m
  from public.partner_requests where client_account_id = '$ACC') x where m <= $MEMBERS order by m, id;
SQL
: > /tmp/rc-paa-take.sql
while read -r line; do
  n="${line%%|*}"; o="${line##*|}"
  as_user "$(mid "$n")" "select coalesce((r ->> 'reason') || coalesce(':' || (r ->> 'step'), ''), r ->> 'result') from public.take_order('$o', '$T1', '$(mid "$n")', gen_random_uuid()) r;" >> /tmp/rc-paa-take.sql
done < /tmp/rc-paa-map.txt
psql "$ADMIN_URL" -X -q -At -v ON_ERROR_STOP=0 -f /tmp/rc-paa-take.sql 2>&1 | grep -vE '^(BEGIN|COMMIT|SET|t|f)$' | sort | uniq -c
qa -c "select format('live takes of team T: %s; orders in the database: %s', (select count(*) from public.order_takes t join public.partner_requests q on q.id = t.order_id where q.client_account_id = '$ACC' and t.released_at is null), (select count(*) from public.partner_requests))"
measure B 1; measure B 2

echo "== volume C: + $EXTRA confirmed, untaken orders in the same windows"
psql "$ADMIN_URL" -X -q -At -v ON_ERROR_STOP=1 > /tmp/rc-paa-confirm2.txt <<SQL
begin;
select set_config('request.jwt.claims', json_build_object('sub', '$CLIENT', 'role', 'authenticated')::text, true) is null;
set local role authenticated;
select coalesce(r ->> 'result', '?') from generate_series(1, $EXTRA) i,
  lateral public.confirm_client_order('$ACC', ((now() + make_interval(days => 1 + (i % 7))) at time zone 'Europe/Zurich')::date,
    time '05:00' + make_interval(mins => i % 300), time '09:00' + make_interval(mins => i % 300), '4102', 'fage_efz', array['C1'], array['C1'], null, gen_random_uuid()) r;
commit;
SQL
sort /tmp/rc-paa-confirm2.txt | uniq -c
qa -c "select format('orders in the database: %s', count(*)) from public.partner_requests"
measure C 1; measure C 2

echo "== volume C: nested plans over 100 ms (auto_explain, this session only)"
grp=$(as_user "$M1" "select public.record_absence('$T1', null, (private.at_zurich(private.now()))::date + 1, (private.at_zurich(private.now()))::date + 7, null, null, gen_random_uuid()) ->> 'absence_id';" \
      | psql "$ADMIN_URL" -X -At -v ON_ERROR_STOP=1 | grep -E '^[0-9a-f-]{36}$' | head -1)
{
  echo "load 'auto_explain';"
  echo "set auto_explain.log_min_duration = 100; set auto_explain.log_nested_statements = on;"
  echo "set auto_explain.log_analyze = on; set auto_explain.log_buffers = on; set auto_explain.log_level = notice;"
  echo "set client_min_messages = notice;"
  as_user "$M1" "select public.propose_after_absence('$grp', gen_random_uuid()) ->> 'proposal';"
} | psql "$ADMIN_URL" -X -q -At -v ON_ERROR_STOP=0 2>&1 | sed -E 's/^psql:<stdin>:[0-9]+: //' \
  | grep -vE '^(NOTICE:  )?(Query Parameters)' | cut -c1-220 | head -200 || true

echo "== summary"
printf '%s' "$summary"
verdict="not red: slowest call ${worst} ms < ${RED_MS} ms"
[ "$worst" -ge "$RED_MS" ] && verdict="RED: slowest call ${worst} ms >= ${RED_MS} ms"
echo "$verdict"
echo "::notice title=read-cost-paa::$(printf '%s\n%s' "$verdict" "$summary" | sed -e 's/%/%25/g' | awk '{printf "%s%%0A", $0}')"
[ "$worst" -lt "$RED_MS" ]
