#!/usr/bin/env bash
# READ-COST-PAA step 1 measurement (brief docs/agents/briefs/READ-COST-PAA.md, approved by po 2026-12-29 10:39; red probe
# #3066, run 52483778425 job 162364763796: 9,904-10,979 ms per call at 40 members x 84 released visits).
# Times public.propose_after_absence on the CI database for the probe's scaled case, with the PREVIOUS private.plan3_lines
# (frozen copy from pgTAP 257, installed inside a rolled-back transaction) and with the CURRENT one, in the same run, and
# checks that both bodies give the same rows for each released day (simulation organisation: the QUAL1-8 branch of
# QUAL1-10; pgTAP 257 covers the J3 branch). No concurrent load: the figure is the function's own cost.
# Verdict (scripts/db-measure/read-cost-paa-verdict.mjs, fix forward after the red merge commit bb533779, #3069): RED when
# the two bodies differ on any day, when a current call takes at least LIMIT_MS (8000 ms, the statement limit of
# `authenticated`), or when the slowest current call takes at least RATIO (0.6) x the fastest previous call of the same
# run; RED also when a figure is unreadable (fail closed). The brief's 4,000 ms target is reported on every run as met
# or not met on this runner; shared runners differ by more than 2 x, so it is not a red line on its own. Exit 1 on RED.
# Fixture (Testorganisation S, synthetic): team T with $MEMBERS care assistants (fage_efz evidence), one case with $SLOTS
# daily slots, primary M1, deputy M2; member $MEMBERS has an ended access (LEAVE1) and member $MEMBERS-1 a contract that
# ended today (ADM2). M1 records an absence for +1..+7 (record_absence), so her visits of those days are released. Every
# timed call runs in its own transaction that is rolled back, so each one is the first proposal for that absence.
# Runs only on the CI (or a local) database as a superuser; never on navora-staging. Fixture rows are removed on exit.
# Usage: ADMIN_URL=postgresql://supabase_admin:postgres@127.0.0.1:54322/postgres scripts/db-measure/read-cost-paa.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
ADMIN_URL="${ADMIN_URL:-postgresql://supabase_admin:postgres@127.0.0.1:54322/postgres}"
MEMBERS="${MEMBERS:-40}"
SLOTS="${SLOTS:-12}"
REPS="${REPS:-2}"
FROZEN_FROM=supabase/tests/database/257_read_cost_paa_member_facts_once.test.sql
ORG=00000000-0000-4000-b000-000000000019      # seed: Testorganisation S (simulation)
T1=00000000-0000-4000-a3c5-0000000000f1       # fixture team
CASE=00000000-0000-4000-a3c5-0000000000c1     # fixture case
SRC_CASE=00000000-0000-4000-a000-000000000208 # seed case copied for its required columns
mid() { printf '00000000-0000-4000-a3c5-1%011d' "$1"; }
q() { psql "$ADMIN_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }
qa() { psql "$ADMIN_URL" -X -q -At -v ON_ERROR_STOP=1 "$@"; }
START=$(qa -c "select clock_timestamp()")
M1=$(mid 1); M2=$(mid 2)
WORK=""

cleanup_db() {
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
delete from public.team_day_proposal_settings where team_id = '$T1';
delete from public.member_qualification_evidence where user_id::text like '00000000-0000-4000-a3c5-1%';
delete from public.member_access_events where user_id::text like '00000000-0000-4000-a3c5-1%';
delete from public.member_contract_events where user_id::text like '00000000-0000-4000-a3c5-1%';
delete from public.team_memberships where team_id = '$T1';
delete from public.team_service_postcodes where team_id = '$T1';
delete from public.teams where id = '$T1';
delete from public.organization_memberships where user_id::text like '00000000-0000-4000-a3c5-1%';
delete from auth.users where id::text like '00000000-0000-4000-a3c5-1%';
delete from public.audit_events where occurred_at >= timestamptz '$START'
  and (organization_id = '$ORG' or actor_id::text like '00000000-0000-4000-a3c5-1%');
SQL
}
trap 'cleanup_db; [ -n "$WORK" ] && rm -rf "$WORK"' EXIT
cleanup_db > /dev/null

# The frozen previous body, one source: pgTAP 257 holds it as private.plan3_lines_paa_before.
WORK="$(mktemp -d)"
awk '/^CREATE OR REPLACE FUNCTION private.plan3_lines_paa_before\(/,/^\$function\$;/' "$FROZEN_FROM" > "$WORK/before_named.sql"
grep -q 'plan3_lines_paa_before' "$WORK/before_named.sql" || { echo "frozen copy not found in $FROZEN_FROM"; exit 2; }
# TEAM-AUTOPLAN-2 (0251): the live plan3_lines returns one more column, decided_by_distance, which plan3_propose reads.
# The frozen body takes the live name with that column added (it never sets it, so it is null), after a drop of the live
# function in the same rolled-back transaction (a return type cannot change in place). Its cost is the frozen body's.
{ echo "drop function private.plan3_lines(uuid, date, boolean);"
  sed -e '1s/private\.plan3_lines_paa_before(/private.plan3_lines(/' \
      -e '2s/ assigned_before uuid)$/ assigned_before uuid, decided_by_distance boolean)/' "$WORK/before_named.sql"
} > "$WORK/before_as_live.sql"
grep -q 'assigned_before uuid, decided_by_distance boolean)$' "$WORK/before_as_live.sql" \
  || { echo "frozen copy: return line not found, cannot add decided_by_distance (named, never silent)"; exit 2; }

jwt() {  # $1 user → the lines that make the rest of the transaction run as that user (authenticated)
  printf "select set_config('request.jwt.claims', json_build_object('sub', '%s', 'role', 'authenticated')::text, true) is null;\nselect set_config('request.jwt.claim.sub', '%s', true) is null;\nset local role authenticated;\n" "$1" "$1"
}

echo "== fixture: team T with $MEMBERS members, one case with $SLOTS daily slots (synthetic, Testorganisation S)"
qa -c "select 'agent plan3_day_proposal in org S: ' || coalesce((select state from public.ai_agent_settings where organization_id = '$ORG' and agent_key = 'plan3_day_proposal'), 'missing') || '; simulation: ' || (select simulation from public.organizations where id = '$ORG')"
q > /dev/null <<SQL
insert into public.teams (organization_id, id, name, region, status, max_distance_km)
  values ('$ORG', '$T1', 'READ-COST-PAA Messung T', 'Basel-Landschaft', 'active', 10);
insert into public.team_service_postcodes (team_id, postcode) values ('$T1', '4102');
insert into auth.users (id, aud, role, email)
  select ('00000000-0000-4000-a3c5-1' || lpad(n::text, 11, '0'))::uuid, 'authenticated', 'authenticated',
         'read-cost-paa-measure-' || n || '.fixture@navora.test' from generate_series(1, $MEMBERS) n;
insert into public.organization_memberships (organization_id, user_id, role)
  select '$ORG', ('00000000-0000-4000-a3c5-1' || lpad(n::text, 11, '0'))::uuid, 'nurse' from generate_series(1, $MEMBERS) n;
insert into public.team_memberships (team_id, user_id, qualification)
  select '$T1', ('00000000-0000-4000-a3c5-1' || lpad(n::text, 11, '0'))::uuid, 'care_assistant' from generate_series(1, $MEMBERS) n;
insert into public.member_qualification_evidence (organization_id, user_id, requirement, grade, state, synthetic, valid_until)
  select '$ORG', ('00000000-0000-4000-a3c5-1' || lpad(n::text, 11, '0'))::uuid, 'grade', 'fage_efz', 'verified', true, null
  from generate_series(1, $MEMBERS) n;
insert into public.member_access_events (organization_id, user_id, kind, reason_code, actor_id)
  values ('$ORG', '$(mid "$MEMBERS")', 'ended', 'access_withdrawn', '$M1');
insert into public.member_contract_events (organization_id, user_id, start_date, end_date, actor_id)
  values ('$ORG', '$(mid $((MEMBERS - 1)))', (private.at_zurich(private.now()))::date - 100, (private.at_zurich(private.now()))::date, '$M1');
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

grp=$( { printf 'begin;\n'; jwt "$M1"; printf "select public.record_absence('%s', null, (private.at_zurich(private.now()))::date + 1, (private.at_zurich(private.now()))::date + 7, null, null, gen_random_uuid()) ->> 'absence_id';\ncommit;\n" "$T1"; } \
      | psql "$ADMIN_URL" -X -At -v ON_ERROR_STOP=1 | grep -E '^[0-9a-f-]{36}$' | head -1)
[ -n "$grp" ] || { echo "record_absence returned no absence id (named, never silent)"; exit 2; }
released=$(qa -c "select count(*) from public.absence_releases ar join public.member_absences a on a.id = ar.absence_id where a.absence_group = '$grp'")
open_pairs=$(qa -c "select count(*) * $MEMBERS from public.care_visits x where x.team_id = '$T1' and x.visit_date between (private.at_zurich(private.now()))::date + 1 and (private.at_zurich(private.now()))::date + 7 and x.responsible_user_id is null and x.status <> 'cancelled'")
echo "released visits: $released; open member x visit pairs over +1..+7: $open_pairs"
[ "$released" -gt 0 ] || { echo "the absence released nothing, so there is nothing to measure (named, never silent)"; exit 2; }

# TEAM-AUTOPLAN-2 (0251): the current function's seven columns of the frozen copy are compared; decided_by_distance is
# new and has no counterpart there.
echo "== equality: previous and current plan3_lines, each day +1..+7 (rolled back)"
diffs=$( { echo "begin;"; cat "$WORK/before_named.sql"; cat <<SQL
select coalesce(sum(n), 0) from (
  select (select count(*) from (
            (select * from private.plan3_lines_paa_before('$T1', (private.at_zurich(private.now()))::date + d, false)
             except all select visit_id, case_id, member_id, reason, known_visits, not_found_reason, assigned_before from private.plan3_lines('$T1', (private.at_zurich(private.now()))::date + d, false))
            union all
            (select visit_id, case_id, member_id, reason, known_visits, not_found_reason, assigned_before from private.plan3_lines('$T1', (private.at_zurich(private.now()))::date + d, false)
             except all select * from private.plan3_lines_paa_before('$T1', (private.at_zurich(private.now()))::date + d, false))) z) n
  from generate_series(1, 7) d) y;
SQL
echo "rollback;"; } | psql "$ADMIN_URL" -X -q -At -v ON_ERROR_STOP=1 | grep -E '^[0-9]+$' | tail -1)
echo "rows that differ between the two bodies over seven days: ${diffs:-?}"

measure() {  # $1 before|current, $2 repetition → one timed propose_after_absence in a rolled-back transaction
  local which="$1" rep="$2" ms res out="$WORK/m.out"
  {
    echo "begin;"
    [ "$which" = before ] && cat "$WORK/before_as_live.sql"
    jwt "$M1"
    echo "\\timing on"
    echo "select public.propose_after_absence('$grp', gen_random_uuid())::text;"
    echo "\\timing off"
    echo "reset role;"
    echo "select 'lines: ' || coalesce(string_agg(x, ', '), 'none') from (select coalesce(dl.not_found_reason, 'named') || '=' || count(*) x from public.day_plan_lines dl join public.ai_suggestions s on s.id = dl.suggestion_id where s.team_id = '$T1' group by coalesce(dl.not_found_reason, 'named') order by coalesce(dl.not_found_reason, 'named')) y;"
    echo "rollback;"
  } | psql "$ADMIN_URL" -X -q -At -v ON_ERROR_STOP=1 > "$out" 2>&1 || { echo "$which/$rep: the call failed:"; cat "$out"; exit 2; }
  res=$(grep -E '^\{' "$out" | head -1)
  ms=$(awk '/^\{/ {f=1; next} f && /^Time:/ {print int($2); exit}' "$out")
  echo "$which/$rep: propose_after_absence ${ms:-?} ms → ${res:-no result}; $(grep '^lines: ' "$out" | head -1)"
  [ -n "$ms" ] || { cat "$out"; exit 2; }
  printf '%s\n' "$ms" >> "$WORK/$which.ms"
}
for r in $(seq 1 "$REPS"); do measure before "$r"; measure current "$r"; done

echo "== summary ($MEMBERS members, $released released visits, $open_pairs open pairs)"
set +e
verdict=$(node scripts/db-measure/read-cost-paa-verdict.mjs "$WORK/before.ms" "$WORK/current.ms" "${diffs:-}")
rc=$?
set -e
echo "$verdict"
echo "::notice title=read-cost-paa measurement::$(printf '%s' "$verdict" | sed -e 's/%/%25/g')"
[ "$rc" = 0 ]
