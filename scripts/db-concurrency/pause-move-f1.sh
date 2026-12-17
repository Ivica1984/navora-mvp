#!/usr/bin/env bash
# PAUSE-MOVE-F1 (CGR-391; migration 0237; ADR-269; brief docs/agents/briefs/PAUSE-MOVE-F1.md): a case is closed while a
# colleague moves a past open visit of it, or plans a new one, in two real, parallel database sessions, both orders.
#   Case 1, move first: the move to today is uncommitted when the case is closed.
#   Case 2, close first: the closing is uncommitted when she moves the visit to today.
#   Case 3, plan first · case 4, close first: the same with a new visit. Controls: the lock on the case row decides them.
#   Case 5, pause first, then the closing · case 6, closing first, then the pause: one waits for the other, no deadlock.
# Invariant after every case: a closed case has no planned visit from today on; no deadlock.
# The refusal inside reschedule_visit alone leaves cases 1 and 2 red (checked locally, 2026-12-17): the closing must take the
# lock of PAUSE-MOVE. Red first: #2771.
# Commits its own synthetic fixture rows (fixed ids) and removes them again. Synthetic data only.
# Usage: DB_URL=... pause-move-f1.sh
set -euo pipefail
DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
ORG=b2460000-0000-4000-b000-000000000001
M=b2460000-0000-4000-a000-000000000001
T=b2460000-0000-4000-a000-000000000011
C=b2460000-0000-4000-c000-000000000001
V1=b2460000-0000-4000-e000-000000000001
V2=b2460000-0000-4000-e000-000000000002
psql_q() { psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }
q() { psql "$DB_URL" -X -At -v ON_ERROR_STOP=1 -c "$1"; }
START=$(q "select clock_timestamp()")
tmp=$(mktemp -d)

clear_case() {
  psql_q <<SQL
set session_replication_role = replica;
delete from public.visit_plan_changes where case_id = '$C';
delete from public.visit_status_notes where organization_id = '$ORG';
delete from public.care_visits where case_id = '$C';
delete from public.case_lifecycle_events where case_id = '$C';
update public.cases set lifecycle = 'active', status = 'laufend' where id = '$C';
SQL
}
cleanup() {
  clear_case
  psql_q <<SQL
set session_replication_role = replica;
delete from public.cases where id = '$C';
delete from public.team_memberships where team_id = '$T';
delete from public.teams where id = '$T';
delete from public.organization_memberships where organization_id = '$ORG';
delete from public.organizations where id = '$ORG';
delete from auth.users where id = '$M';
delete from public.audit_events where occurred_at >= timestamptz '$START' and (organization_id = '$ORG' or actor_id = '$M');
SQL
}
trap 'cleanup; rm -rf "$tmp"' EXIT
cleanup

psql_q <<SQL
insert into public.organizations (id, name) values ('$ORG', 'Synth Org PAUSE-MOVE-F1');
insert into auth.users (id, aud, role, email) values ('$M', 'authenticated', 'authenticated', 'pause-move-f1.fixture@navora.test');
insert into public.organization_memberships (organization_id, user_id, role) values ('$ORG', '$M', 'nurse');
insert into public.teams (organization_id, id, name, region, status) values ('$ORG', '$T', 'Synth Team PAUSE-MOVE-F1', 'Basel', 'active');
insert into public.team_memberships (team_id, user_id, qualification) values ('$T', '$M', 'registered_nurse');
insert into public.cases (organization_id, id, name, first_name, last_name, region, status, urgency, assigned_team_id,
                          needs_assessment_done_at, medical_order_status)
values ('$ORG', '$C', 'Synth Abschluss', 'Synth', 'Abschluss', 'Basel', 'laufend', 'mittel', '$T', now(), 'present');
SQL

day() { q "select (private.at_zurich(private.now()))::date + $1"; }
fixture() {  # one past open visit and one in ten days, nobody responsible
  clear_case
  psql_q -c "insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, billable, status, planned_minutes_a)
    values ('$ORG', '$V1', '$C', '$T', date '$(day -1)', '13:00', '13:30', false, 'planned', 0),
           ('$ORG', '$V2', '$C', '$T', date '$(day 10)', '13:00', '13:30', false, 'planned', 0)"
}
run() {  # $1 expression, $2 seconds to hold the transaction → its value, or the error
  psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 2>&1 <<SQL | grep -v '^$' | head -1 || true
begin;
set local request.jwt.claims to '{"sub":"$M","role":"authenticated"}';
set local role authenticated;
select $1;
select pg_sleep($2);
commit;
SQL
}
close() { echo "public.close_case('$C', 'died', null, gen_random_uuid())"; }
pause() { echo "public.pause_case('$C', 'hospital_stay', null, date '$(day 12)', gen_random_uuid())"; }
move()  { echo "public.reschedule_visit('$V1', date '$(day 0)', '13:00', '13:30', 'Synthetischer Grund', gen_random_uuid()) ->> 'result'"; }
plan()  { echo "public.plan_visit('$C', date '$(day 1)', '09:00', '09:30', 30, 0, 0, false, null, gen_random_uuid()) ->> 'result'"; }

fail=0
check() {  # $1 label, $2 got, $3 expected (pattern)
  local bad
  bad=$(q "select count(*) from public.care_visits v join public.cases c on c.id = v.case_id
           where c.id = '$C' and c.lifecycle = 'closed' and v.status = 'planned' and v.visit_date >= (private.at_zurich(private.now()))::date")
  if [[ "$2" == $3 ]] && [ "$bad" = "0" ]; then
    echo "ok - $1: $2; planned from today on a closed case: 0"
  else
    echo "not ok - $1: got «$2», planned from today on a closed case: $bad; expected «$3», 0"
    fail=1
  fi
}
both() {  # $1 first (held 2 s), $2 second, 0.7 s later → «first | second»
  run "$1" 2 > "$tmp/a" & sleep 0.7; run "$2" 0 > "$tmp/b"; wait
  echo "$(cat "$tmp/a") | $(cat "$tmp/b")"
}

fixture; check "case 1 (move to today, then the closing)" "$(both "$(move)" "$(close)")" "ok | ok"
fixture; check "case 2 (closing, then a move to today)" "$(both "$(close)" "$(move)")" "ok | rejected"
fixture; check "case 3 (new visit, then the closing)" "$(both "$(plan)" "$(close)")" "ok | ok"
fixture; check "case 4 (closing, then a new visit)" "$(both "$(close)" "$(plan)")" "ok | *the case is closed*"
fixture; check "case 5 (pause, then the closing)" "$(both "$(pause)" "$(close)")" "ok | ok"
fixture; check "case 6 (closing, then the pause)" "$(both "$(close)" "$(pause)")" "ok | wrong_state"
exit $fail
