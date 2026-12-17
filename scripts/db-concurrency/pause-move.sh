#!/usr/bin/env bash
# PAUSE-MOVE (CGR-386, AUT-403; migration 0236; ADR-268; brief docs/agents/briefs/PAUSE-MOVE.md): a case is paused, or its
# pause gets a later end, while a colleague moves a visit of this case, in two real, parallel database sessions, both orders.
#   Case 1, pause first: the pause is uncommitted when she moves the visit into it. The move waits, then is refused.
#   Case 2, move first: the move is uncommitted when the case is paused. The pause waits, then suspends the moved visit.
#   Case 3, new end first: the same as case 1 with extend_pause.
#   Case 4, move first: the same as case 2 with extend_pause.
#   Case 5, two moves of one case at once: they do not wait for each other.
#   Case 6, resume first: a new end waits for the uncommitted «Fortsetzen», then is refused (wrong_state).
# Invariant after every case: no planned visit of a paused case lies inside the pause without being suspended; no deadlock.
# Without the lock shared by the three commands, cases 1 to 4 are red (checked locally, 2026-12-17).
# Commits its own synthetic fixture rows (fixed ids) and removes them again. Synthetic data only.
# Usage: DB_URL=... pause-move.sh
set -euo pipefail
DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
ORG=b2360000-0000-4000-b000-000000000001
M=b2360000-0000-4000-a000-000000000001
T=b2360000-0000-4000-a000-000000000011
C=b2360000-0000-4000-c000-000000000001
V1=b2360000-0000-4000-e000-000000000001
V2=b2360000-0000-4000-e000-000000000002
psql_q() { psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }
q() { psql "$DB_URL" -X -At -v ON_ERROR_STOP=1 -c "$1"; }
START=$(q "select clock_timestamp()")
tmp=$(mktemp -d)

clear_case() {
  psql_q <<SQL
set session_replication_role = replica;
delete from public.visit_plan_changes where case_id = '$C';
delete from public.care_visits where case_id = '$C';
delete from public.case_lifecycle_events where case_id = '$C';
update public.cases set lifecycle = 'active' where id = '$C';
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
insert into public.organizations (id, name) values ('$ORG', 'Synth Org PAUSE-MOVE');
insert into auth.users (id, aud, role, email) values ('$M', 'authenticated', 'authenticated', 'pause-move.fixture@navora.test');
insert into public.organization_memberships (organization_id, user_id, role) values ('$ORG', '$M', 'nurse');
insert into public.teams (organization_id, id, name, region, status) values ('$ORG', '$T', 'Synth Team PAUSE-MOVE', 'Basel', 'active');
insert into public.team_memberships (team_id, user_id, qualification) values ('$T', '$M', 'registered_nurse');
insert into public.cases (organization_id, id, name, first_name, last_name, region, status, urgency, assigned_team_id,
                          needs_assessment_done_at, medical_order_status)
values ('$ORG', '$C', 'Synth Pause', 'Synth', 'Pause', 'Basel', 'laufend', 'mittel', '$T', now(), 'present');
SQL

day() { q "select (private.at_zurich(private.now()))::date + $1"; }
fixture() {  # two planned visits of the case, in 10 and 11 days, nobody responsible
  clear_case
  psql_q -c "insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, billable, status, planned_minutes_a)
    values ('$ORG', '$V1', '$C', '$T', date '$(day 10)', '13:00', '13:30', false, 'planned', 0),
           ('$ORG', '$V2', '$C', '$T', date '$(day 11)', '13:00', '13:30', false, 'planned', 0)"
}
run() {  # $1 expression, $2 seconds to hold the transaction → its value, or the error
  psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 2>&1 <<SQL | grep -v '^$' || true
begin;
set local request.jwt.claims to '{"sub":"$M","role":"authenticated"}';
set local role authenticated;
select $1;
select pg_sleep($2);
commit;
SQL
}
pause()  { echo "public.pause_case('$C', 'hospital_stay', null, date '$(day "$1")', gen_random_uuid())"; }
extend() { echo "public.extend_pause('$C', date '$(day "$1")', gen_random_uuid())"; }
move()   { echo "(select concat_ws(':', r ->> 'result', r ->> 'reason') from public.reschedule_visit('$1', date '$(day "$2")', '13:00', '13:30', 'Synthetischer Grund', gen_random_uuid()) r)"; }

fail=0
check() {  # $1 label, $2 got, $3 expected
  local bad
  bad=$(q "select count(*) from public.care_visits v join public.cases c on c.id = v.case_id
           where c.id = '$C' and c.lifecycle = 'paused' and v.status = 'planned' and v.suspended_at is null
             and v.visit_date between (private.at_zurich(private.now()))::date and private.case_pause_end(c.id)")
  if [ "$2" = "$3" ] && [ "$bad" = "0" ]; then
    echo "ok - $1: $2; planned inside the pause: 0"
  else
    echo "not ok - $1: got «$2», planned inside the pause: $bad; expected «$3», 0"
    fail=1
  fi
}
both() {  # $1 first (held 2 s), $2 second, 0.7 s later → «first | second»
  run "$1" 2 > "$tmp/a" & sleep 0.7; run "$2" 0 > "$tmp/b"; wait
  echo "$(cat "$tmp/a") | $(cat "$tmp/b")"
}

fixture; check "case 1 (pause, then a move into it)" "$(both "$(pause 3)" "$(move $V1 2)")" "ok | rejected:case_paused"
fixture; check "case 2 (move, then the pause over it)" "$(both "$(move $V1 2)" "$(pause 3)")" "ok | ok"
[ "$(q "select suspended_at is not null from public.care_visits where id = '$V1'")" = "t" ] || { echo "not ok - case 2: the moved visit is not suspended"; fail=1; }
fixture; run "$(pause 3)" 0 > /dev/null
check "case 3 (new end, then a move into it)" "$(both "$(extend 6)" "$(move $V1 5)")" "ok | rejected:case_paused"
fixture; run "$(pause 3)" 0 > /dev/null
check "case 4 (move, then the new end over it)" "$(both "$(move $V1 5)" "$(extend 6)")" "ok | ok"
[ "$(q "select suspended_at is not null from public.care_visits where id = '$V1'")" = "t" ] || { echo "not ok - case 4: the moved visit is not suspended"; fail=1; }

fixture; t0=$(date +%s%N); run "$(move $V1 12)" 3 > "$tmp/a" & sleep 0.5; r=$(run "$(move $V2 13)" 0); took=$(( ($(date +%s%N) - t0) / 1000000 )); wait
check "case 5 (two moves at once)" "$(cat "$tmp/a") | $r" "ok | ok"
[ "$took" -lt 2800 ] || { echo "not ok - case 5: the second move waited for the first ($took ms)"; fail=1; }

fixture; run "$(pause 3)" 0 > /dev/null
check "case 6 (resume, then a new end)" "$(both "public.resume_case('$C', gen_random_uuid())" "$(extend 6)")" "ok | wrong_state"
exit $fail
