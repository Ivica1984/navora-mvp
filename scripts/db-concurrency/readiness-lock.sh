#!/usr/bin/env bash
# READINESS-LOCK (ADR-285, CGR-409 gap 1; brief docs/agents/briefs/READINESS-LOCK.md): readiness writers and moves of the
# case's visits in two real, parallel database sessions, with scripts/db-concurrency/lib-hold.sh (no timing guess).
# Synthetic data only; commits its own fixture rows (fixed ids) and removes them again.
#   Case 4b: a reopened case, paused until day +2, ready, with a past open visit; a returning referral resumes it
#            (link_returning_referral, resume branch) and empties the insurer (uncommitted) when she moves the visit to
#            day +3. The resume takes the pause lock (exclusive), so the move waits and is refused (case_not_ready).
#            Before READINESS-LOCK the move read the old «ready» and was stored: that outcome fails the run.
# Invariant: no planned visit of the case on a day the case refuses; no deadlock. Usage: DB_URL=... readiness-lock.sh
set -euo pipefail
DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
ORG=b2850000-0000-4000-b000-000000000001
M=b2850000-0000-4000-a000-000000000001   # nurse, team member
I=b2850000-0000-4000-a000-000000000002   # admin (intake role)
T=b2850000-0000-4000-a000-000000000011
C=b2850000-0000-4000-c000-000000000001
R=b2850000-0000-4000-d000-000000000001   # the returning referral
V1=b2850000-0000-4000-e000-000000000001
HOLD_MEMBER=$M; HOLD_INTAKE=$I
q() { psql "$DB_URL" -X -At -v ON_ERROR_STOP=1 -c "$1"; }
psql_q() { psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }
START=$(q "select clock_timestamp()")
tmp=$(mktemp -d)
# shellcheck source=lib-hold.sh
. "$(dirname "$0")/lib-hold.sh"

clear_case() {
  psql_q <<SQL
set session_replication_role = replica;
delete from public.referral_links where organization_id = '$ORG';
delete from public.partner_requests where organization_id = '$ORG';
delete from public.visit_plan_changes where case_id = '$C';
delete from public.visit_status_notes where organization_id = '$ORG';
delete from public.care_visits where case_id = '$C';
delete from public.case_lifecycle_events where case_id = '$C';
delete from public.change_log where entity_id = '$C';
delete from public.case_tasks where case_id = '$C';
delete from public.cases where id = '$C';
SQL
}
cleanup() {
  clear_case
  psql_q <<SQL
set session_replication_role = replica;
delete from public.team_memberships where team_id = '$T';
delete from public.teams where id = '$T';
delete from public.organization_memberships where organization_id = '$ORG';
delete from public.organizations where id = '$ORG';
delete from auth.users where id in ('$M', '$I');
delete from public.audit_events where occurred_at >= timestamptz '$START' and (organization_id = '$ORG' or actor_id in ('$M', '$I'));
SQL
}
trap 'cleanup; rm -rf "$tmp"' EXIT
cleanup

psql_q <<SQL
insert into public.organizations (id, name) values ('$ORG', 'Synth Org READINESS-LOCK');
insert into auth.users (id, aud, role, email) values ('$M', 'authenticated', 'authenticated', 'readiness-lock.member@navora.test'),
                                                     ('$I', 'authenticated', 'authenticated', 'readiness-lock.intake@navora.test');
insert into public.organization_memberships (organization_id, user_id, role) values ('$ORG', '$M', 'nurse'), ('$ORG', '$I', 'admin');
insert into public.teams (organization_id, id, name, region, status) values ('$ORG', '$T', 'Synth Team READINESS-LOCK', 'Basel', 'active');
insert into public.team_memberships (team_id, user_id, qualification) values ('$T', '$M', 'registered_nurse');
SQL

day() { q "select (private.at_zurich(private.now()))::date + $1"; }
as_member() {  # one statement as the team member, committed → its value
  psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 <<SQL | grep -v '^$' | tail -1
begin;
set local request.jwt.claims to '{"sub":"$M","role":"authenticated"}';
set local role authenticated;
select $1;
commit;
SQL
}
# A ready case: closed, reopened, then paused until day +2; one past open visit; one open returning referral.
fixture() {
  clear_case
  psql_q <<SQL
insert into public.cases (organization_id, id, name, first_name, last_name, region, status, urgency, assigned_team_id,
                          needs_assessment_done_at, medical_order_status, intake_consent_confirmed_at, residence_municipality,
                          residence_canton, insurer_name, insurance_type, care_needs, requested_start)
values ('$ORG', '$C', 'Synth Rückkehr', 'Synth', 'Rückkehr', 'Basel', 'laufend', 'mittel', '$T', now(), 'present', now(), 'Basel', 'BS',
        'Synth Kasse', 'KVG', array['Grundpflege'], (private.at_zurich(private.now()))::date);
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, billable, status, planned_minutes_a)
values ('$ORG', '$V1', '$C', '$T', date '$(day -1)', '13:00', '13:30', false, 'planned', 0);
insert into public.partner_requests (organization_id, id, partner_name, partner_type, region, urgency, request_title, need_summary, requested_services, status)
values ('$ORG', '$R', 'Synth Spital', 'Spital', 'Basel', 'mittel', 'Synth Rückkehr', 'Synthetisch', array['Grundpflege'], 'open');
SQL
  local a b c
  a=$(as_member "public.close_case('$C', 'goal_reached', null, gen_random_uuid())")
  b=$(as_member "public.reopen_case('$C', 'Synthetisch wiedereröffnet', gen_random_uuid())")
  c=$(as_member "public.pause_case('$C', 'hospital_stay', null, date '$(day 2)', gen_random_uuid())")
  if [ "$a|$b|$c" != "ok|ok|ok" ]; then echo "not ok - fixture: close «$a», reopen «$b», pause «$c»"; exit 1; fi
}
move()   { echo "select coalesce(public.reschedule_visit('$V1', date '$(day 3)', '13:00', '13:30', 'Synthetischer Grund', gen_random_uuid()) ->> 'reason', 'stored')"; }
resume() { echo "select public.link_returning_referral('$R', '$C', 'Synthetische Rückkehr', 'Synth', 'Rückkehr', true, '{\"insurer_name\": \"\"}'::jsonb, gen_random_uuid()) ->> 'result'"; }

fail=0
refused_days() {
  q "select count(*) from public.care_visits v
     where v.case_id = '$C' and v.status = 'planned' and v.visit_date >= (private.at_zurich(private.now()))::date
       and (private.case_pause_on('$C', v.visit_date) ->> 'state') <> 'free'"
}
check() {  # $1 label, $2 got, $3 expected (pattern)
  local bad; bad=$(refused_days)
  if [[ "$2" == $3 ]] && [ "$bad" = "0" ]; then
    echo "ok - $1: $2; planned on a refused day: 0"
  else
    echo "not ok - $1: got «$2», planned on a refused day: $bad; expected «$3», 0"
    fail=1
  fi
}

fixture
check "case 4b (a returning referral resumes the case and empties an entry, then a move after the end)" \
      "$(hold_both "$(resume)" intake "$(move)" member rlk_c4b)" "ok | case_not_ready"
exit $fail
