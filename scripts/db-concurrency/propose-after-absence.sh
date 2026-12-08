#!/usr/bin/env bash
# TEAM-AUTOPLAN-3 R7 (brief docs/agents/briefs/TEAM-AUTOPLAN-3.md; migrations 0219-0221) in real, parallel database
# sessions (pgTAP runs in one transaction and cannot open a second one). Each case runs in both orders: the first session
# holds its transaction 3 s after the real command (pg_sleep only, nothing emulated), the second queues behind it.
#   case 1: R3 (public.propose_after_absence) vs. the night phase of the same team (private.plan_night_propose, trigger
#           night): both succeed, no `deadlock detected`, at most one live undecided line per visit.
#   case 2: record_absence vs. a case-trigger PLAN2 (cases_regenerate_plan, 0025) on the same case: the released visit
#           never ends with the deputy (R2), no `deadlock detected`.
#   case 3: change_absence (withdrawal, R5) vs. R3 on the same visits: no `deadlock detected`; afterwards the visit is
#           the nurse's again and has no live undecided line.
# Fixture: an own team in Testorganisation H (agent plan3_day_proposal on in the seed) with teamg …9d7 (primary) and
# bezugg …9d8 (deputy), registered nurses; an own case copied from seed case …208 with one daily 06:00 slot. The days
# used (+4..+7) have no seed visit of …9d7 in Testteam H. Every row the script wrote is removed again at the end
# (triggers off: append-only tables). Synthetic data only.
# Usage: DB_URL=... propose-after-absence.sh
set -euo pipefail
DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
ORG=00000000-0000-4000-b000-000000000018
TEAM=00000000-0000-4000-8226-000000000001
CASE=00000000-0000-4000-8226-000000000002
NURSE=00000000-0000-4000-a000-0000000009d7
DEPUTY=00000000-0000-4000-a000-0000000009d8
psql_q() { psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }
psql_a() { psql "$DB_URL" -X -At -v ON_ERROR_STOP=1 "$@"; }
START=$(psql_a -c "select clock_timestamp()")
tmp=$(mktemp -d)

cleanup() {
  psql_q <<SQL || true
set session_replication_role = replica;
create temp table sug as select s.id from public.ai_suggestions s where s.team_id = '$TEAM';
delete from public.day_plan_line_closures where suggestion_id in (select id from sug);
delete from public.ai_confirmations where suggestion_id in (select id from sug);
delete from public.day_plan_lines where suggestion_id in (select id from sug);
delete from public.ai_suggestions where id in (select id from sug);
delete from public.team_plan_night_runs where team_id = '$TEAM';
create temp table grp as select distinct absence_group from public.member_absences
  where user_id = '$NURSE' and created_at >= timestamptz '$START';
delete from public.absence_releases where absence_id in (select id from public.member_absences where absence_group in (select absence_group from grp));
delete from public.member_absences where absence_group in (select absence_group from grp);
delete from public.visit_plan_changes where case_id = '$CASE';
delete from public.care_visits where case_id = '$CASE';
delete from public.care_plan_items where case_id = '$CASE';
delete from public.case_tasks where case_id = '$CASE';
delete from public.cases where id = '$CASE';
delete from public.team_day_proposal_settings where team_id = '$TEAM';
delete from public.team_memberships where team_id = '$TEAM';
delete from public.teams where id = '$TEAM';
delete from public.audit_events where occurred_at >= timestamptz '$START' and organization_id = '$ORG';
SQL
}
trap 'cleanup; rm -rf "$tmp"' EXIT

psql_q > /dev/null <<SQL
insert into public.teams (organization_id, id, name, region, status, max_distance_km)
values ('$ORG', '$TEAM', 'Testteam Abwesenheit', 'Basel-Stadt', 'active', 10) on conflict (id) do nothing;
insert into public.team_memberships (team_id, user_id, qualification)
values ('$TEAM', '$NURSE', 'registered_nurse'), ('$TEAM', '$DEPUTY', 'registered_nurse') on conflict do nothing;
insert into public.cases
select (jsonb_populate_record(k, jsonb_build_object('id', '$CASE', 'organization_id', '$ORG', 'assigned_team_id', '$TEAM',
  'first_name', 'Testfall', 'last_name', 'Abwesenheit', 'auto_planning', true, 'medical_order_status', 'present',
  'primary_nurse_id', '$NURSE', 'deputy_nurse_id', '$DEPUTY', 'proposed_primary_nurse_id', null, 'previous_case_id', null,
  'source_partner_request_id', null))).*
from public.cases k where k.id = '00000000-0000-4000-a000-000000000208'
on conflict (id) do nothing;
insert into public.care_plan_items (organization_id, case_id, team_id, service, category, planned_minutes, frequency, review_date,
                                    created_by, freq_times, freq_period, freq_weekdays, window_start, window_end)
values ('$ORG', '$CASE', '$TEAM', 'Körperpflege', 'A', 30, 'täglich', (private.at_zurich(private.now()))::date + 30, '$NURSE',
        1, 'day', null, '06:00', '07:00');
select private.generate_case_plan('$CASE', private.plan_system_actor());
insert into public.team_day_proposal_settings (organization_id, team_id, enabled, switched_on_at)
values ('$ORG', '$TEAM', true, private.now()) on conflict do nothing;
SQL

day() { psql_a -c "select (private.at_zurich(private.now()))::date + $1"; }
who() { # day offset → responsible of the case's generated visit that day (empty = open)
  psql_a -c "select coalesce(responsible_user_id::text, 'open') from public.care_visits
             where case_id = '$CASE' and plan_generated and plan_slot_date = (private.at_zurich(private.now()))::date + $1"
}
[ "$(who 4)" = "$NURSE" ] || { echo "fixture: the series did not reach day +4 with the primary nurse ($(who 4))"; exit 1; }

as_member() { # uid, sql (one transaction)
  psql "$DB_URL" -X -At -v ON_ERROR_STOP=1 <<SQL
begin;
select set_config('request.jwt.claims', json_build_object('sub', '$1', 'role', 'authenticated')::text, true) is null;
select set_config('request.jwt.claim.sub', '$1', true) is null;
set local role authenticated;
$2
commit;
SQL
}
absence() { # day offset → absence group id (recorded by herself, one whole day)
  as_member "$NURSE" "select public.record_absence('$TEAM', null, '$(day "$1")', '$(day "$1")', null, null, gen_random_uuid()) ->> 'absence_id';" \
    | grep -E '^[0-9a-f-]{36}$' | head -1
}
absence_hold() { # day offset, hold seconds → result (the absence's transaction stays open)
  as_member "$NURSE" "select public.record_absence('$TEAM', null, '$(day "$1")', '$(day "$1")', null, null, gen_random_uuid()) ->> 'result'; select pg_sleep($2);" \
    | grep -E '^(ok|overlaps|rejected|in_past)$' | head -1
}
r3() { # group, hold seconds → proposal state
  as_member "$NURSE" "select public.propose_after_absence('$1', gen_random_uuid()) ->> 'proposal'; select pg_sleep($2);" \
    | grep -E '^(ok|team_off|agent_off|agent_stopped|failed|nothing_open)$' | head -1
}
night() { # hold seconds
  psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 -c "begin; select private.plan_night_propose(gen_random_uuid(), '$TEAM', 'night', clock_timestamp(), 0, 0, null) ->> 'result'; select pg_sleep($1); commit;" | grep -v '^$' | head -1
}
withdraw() { # group, hold seconds → result
  local id
  id=$(psql_a -c "select id from public.member_absences where absence_group = '$1' and team_id = '$TEAM'")
  as_member "$NURSE" "select public.change_absence('$id', true, null, null, gen_random_uuid()) ->> 'result'; select pg_sleep($2);" \
    | grep -E '^(ok|rejected|already_ended|duplicate)$' | head -1
}
trigger_plan2() { # hold seconds: a watched case column fires cases_regenerate_plan (0025) inside this transaction
  psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 -c "begin; update public.cases set medical_order_valid_until = coalesce(medical_order_valid_until, current_date) + 1 where id = '$CASE'; select 'plan2'; select pg_sleep($1); commit;" | grep -v '^$' | head -1
}
live_max() {
  psql_a -c "select coalesce(max(n), 0) from (select dl.visit_id, count(*) n from public.day_plan_lines dl
    where dl.team_id = '$TEAM'
      and not exists (select 1 from public.ai_confirmations c where c.suggestion_id = dl.suggestion_id)
      and not exists (select 1 from public.day_plan_line_closures x where x.suggestion_id = dl.suggestion_id)
    group by dl.visit_id, dl.plan_date) s"
}
live_of_day() { # day offset → live undecided lines of the case's visit that day
  psql_a -c "select count(*) from public.day_plan_lines dl join public.care_visits v on v.id = dl.visit_id
    where v.case_id = '$CASE' and v.plan_generated and v.plan_slot_date = (private.at_zurich(private.now()))::date + $1
      and not exists (select 1 from public.ai_confirmations c where c.suggestion_id = dl.suggestion_id)
      and not exists (select 1 from public.day_plan_line_closures x where x.suggestion_id = dl.suggestion_id)"
}
deadlock() { grep -q "deadlock detected" "$@"; }
pair() { # name, first command, second command (shell functions with arguments, as strings)
  ( set +e; eval "$2" > "$tmp/$1.a" 2>&1; echo $? > "$tmp/$1.a.rc" ) &
  sleep 1
  ( set +e; eval "$3" > "$tmp/$1.b" 2>&1; echo $? > "$tmp/$1.b.rc" ) &
  wait
}
fail=0

# Case 1: R3 vs. the night phase, both orders (absence on day +5).
G5=$(absence 5)
[ -n "$G5" ] && [ "$(who 5)" = open ] || { echo "fixture: the absence on day +5 did not release the visit ($(who 5))"; exit 1; }
pair c1a "r3 $G5 3" "night 0"
pair c1b "night 3" "r3 $G5 0"
mx=$(live_max)
if deadlock "$tmp"/c1a.* "$tmp"/c1b.*; then echo "FAIL case 1: 40P01"; fail=1
elif [ "$(cat "$tmp/c1a.a")" = ok ] && [ "$(cat "$tmp/c1a.b")" = ok ] && [ "$(cat "$tmp/c1b.a")" = ok ] && [ "$(cat "$tmp/c1b.b")" = ok ] \
     && [ "$mx" -le 1 ] && [ "$(live_of_day 5)" = 1 ] && [ "$(who 5)" = open ]; then
  echo "ok case 1 (R3 vs. night, both orders): all four runs ok, at most one live line per visit ($mx), the released visit has one line and no person"
else
  echo "FAIL case 1: «$(cat "$tmp/c1a.a")» «$(cat "$tmp/c1a.b")» «$(cat "$tmp/c1b.a")» «$(cat "$tmp/c1b.b")», live max $mx, day +5 lines $(live_of_day 5), person $(who 5)"; fail=1
fi

# Case 2: record_absence vs. a case-trigger PLAN2, both orders (days +6 and +7).
pair c2a "trigger_plan2 3" "absence 6"
pair c2b "absence_hold 7 3" "trigger_plan2 0"
G7=$(psql_a -c "select absence_group from public.member_absences where user_id = '$NURSE' and team_id = '$TEAM'
                 and starts_at = private.at_zurich(('$(day 7)'::date + time '00:00')) and withdrawn_at is null")
if deadlock "$tmp"/c2a.* "$tmp"/c2b.*; then echo "FAIL case 2: 40P01"; fail=1
elif [ "$(who 6)" = open ] && [ "$(who 7)" = open ] && [ -n "$G7" ]; then
  echo "ok case 2 (record_absence vs. case-trigger PLAN2, both orders): the released visits of days +6 and +7 stay open, never the deputy"
else
  echo "FAIL case 2: day +6 $(who 6), day +7 $(who 7) (deputy is $DEPUTY), «$(tr '\n' ' ' < "$tmp/c2a.a")» «$(tr '\n' ' ' < "$tmp/c2a.b")» «$(tr '\n' ' ' < "$tmp/c2b.b")»"; fail=1
fi

# Case 3: change_absence (withdrawal) vs. R3 on the same visits, both orders (day +5 from case 1, then day +4).
pair c3a "r3 $G5 3" "withdraw $G5 0"
G4=$(absence 4)
r3 "$G4" 0 > /dev/null
pair c3b "withdraw $G4 3" "r3 $G4 0"
if deadlock "$tmp"/c3a.* "$tmp"/c3b.*; then echo "FAIL case 3: 40P01"; fail=1
elif [ "$(cat "$tmp/c3a.b")" = ok ] && [ "$(cat "$tmp/c3b.a")" = ok ] && [ "$(who 5)" = "$NURSE" ] && [ "$(who 4)" = "$NURSE" ] \
     && [ "$(live_of_day 5)" = 0 ] && [ "$(live_of_day 4)" = 0 ]; then
  echo "ok case 3 (withdrawal vs. R3, both orders): the visits of days +4 and +5 are hers again, no live line is left for them"
else
  echo "FAIL case 3: «$(cat "$tmp/c3a.a")» «$(cat "$tmp/c3a.b")» «$(cat "$tmp/c3b.a")» «$(cat "$tmp/c3b.b")», day +5 $(who 5) lines $(live_of_day 5), day +4 $(who 4) lines $(live_of_day 4)"; fail=1
fi

exit $fail
