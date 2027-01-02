#!/usr/bin/env bash
# PAUSE-MOVE-F2 (CGR-393; migration 0239; ADR-281; brief docs/agents/briefs/PAUSE-MOVE-F2.md, Technical design «Concurrency»):
# a reopened case, paused until day +2, and a move of its past open visit to day +3 (the day after the end), in two real,
# parallel database sessions. Synthetic data only; commits its own fixture rows (fixed ids) and removes them again.
#   Case 1, new end first: the pause gets the end day +5 (uncommitted) when she moves the visit to day +3. The move waits for
#           the lock of the pause (lock_case_pause) and is refused for the pause (case_paused).
#   Case 2, move first, then the new end: the move (case not ready) is refused; the new end waits for it and is stored.
#   Case 3, entries added first: intake fills the missing entry (uncommitted) when she moves. The readiness writes take no
#           lock of the pause, so the move reads the committed state, «not ready», and is refused (case_not_ready): the safe
#           side.
#   Case 4, the window of ADR-281, closed by READINESS-LOCK (ADR-285, CGR-409 gap 1): the case is ready; intake empties
#           an entry through public.update_case_intake (uncommitted) when she moves. The edit now takes the pause lock
#           (exclusive), so the move waits and is refused (case_not_ready). Before READINESS-LOCK the move read «ready» and
#           was stored, so the visit stood after the end on a case that is not ready: that outcome now fails the run.
#   Case 4r, the other order: the move comes first (stored, the case is ready), the edit waits for it and is stored; the
#           visit then stands on a day the case refuses. That is gap 2 of CGR-409 (OPEN, Clinical Owner), not checked here.
#   Cases 4 and 4r use scripts/db-concurrency/lib-hold.sh: no timing guess (the first session holds until it sees the second).
# Invariant after cases 1 to 3: no planned visit of the case on a day the case refuses (inside the pause, or after it while
# not ready); no deadlock. Usage: DB_URL=... pause-move-f2.sh
set -euo pipefail
DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
ORG=b2480000-0000-4000-b000-000000000001
M=b2480000-0000-4000-a000-000000000001
T=b2480000-0000-4000-a000-000000000011
C=b2480000-0000-4000-c000-000000000001
V1=b2480000-0000-4000-e000-000000000001
I=b2480000-0000-4000-a000-000000000002   # intake (admin) member, READINESS-LOCK
HOLD_MEMBER=$M; HOLD_INTAKE=$I
# shellcheck source=lib-hold.sh
. "$(dirname "$0")/lib-hold.sh"
psql_q() { psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }
q() { psql "$DB_URL" -X -At -v ON_ERROR_STOP=1 -c "$1"; }
START=$(q "select clock_timestamp()")
tmp=$(mktemp -d)

cleanup() {
  psql_q <<SQL
set session_replication_role = replica;
delete from public.visit_plan_changes where case_id = '$C';
delete from public.visit_status_notes where organization_id = '$ORG';
delete from public.care_visits where case_id = '$C';
delete from public.case_lifecycle_events where case_id = '$C';
delete from public.change_log where entity_id = '$C';
delete from public.case_tasks where case_id = '$C';
delete from public.cases where id = '$C';
delete from public.team_memberships where team_id = '$T';
delete from public.teams where id = '$T';
delete from public.organization_memberships where organization_id = '$ORG';
delete from public.region_legacy_values where organization_id = '$ORG';   -- written by the region triggers of the fixture
delete from public.regions where organization_id = '$ORG';
delete from public.organizations where id = '$ORG';
delete from auth.users where id in ('$M', '$I');
delete from public.audit_events where occurred_at >= timestamptz '$START' and (organization_id = '$ORG' or actor_id in ('$M', '$I'));
SQL
}
trap 'cleanup; rm -rf "$tmp"' EXIT
cleanup

psql_q <<SQL
insert into public.organizations (id, name) values ('$ORG', 'Synth Org PAUSE-MOVE-F2');
insert into auth.users (id, aud, role, email) values ('$M', 'authenticated', 'authenticated', 'pause-move-f2.fixture@navora.test');
insert into auth.users (id, aud, role, email) values ('$I', 'authenticated', 'authenticated', 'pause-move-f2.intake@navora.test');
insert into public.organization_memberships (organization_id, user_id, role) values ('$ORG', '$M', 'nurse');
insert into public.organization_memberships (organization_id, user_id, role) values ('$ORG', '$I', 'admin');
insert into public.teams (organization_id, id, name, region, status) values ('$ORG', '$T', 'Synth Team PAUSE-MOVE-F2', 'Basel', 'active');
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
# $1: the insurer of the case (NULL leaves one entry missing). Closed, reopened, then paused until day +2; one past open visit.
fixture() {
  psql_q <<SQL
set session_replication_role = replica;
delete from public.visit_plan_changes where case_id = '$C';
delete from public.visit_status_notes where organization_id = '$ORG';
delete from public.care_visits where case_id = '$C';
delete from public.case_lifecycle_events where case_id = '$C';
delete from public.change_log where entity_id = '$C';
delete from public.case_tasks where case_id = '$C';
delete from public.cases where id = '$C';
SQL
  psql_q <<SQL
insert into public.cases (organization_id, id, name, first_name, last_name, region, status, urgency, assigned_team_id,
                          needs_assessment_done_at, medical_order_status, intake_consent_confirmed_at, residence_municipality,
                          residence_canton, insurer_name, insurance_type, care_needs, requested_start)
values ('$ORG', '$C', 'Synth Pause', 'Synth', 'Pause', 'Basel', 'laufend', 'mittel', '$T', now(), 'present', now(), 'Basel', 'BS',
        $1, 'KVG', array['Grundpflege'], (private.at_zurich(private.now()))::date);
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, billable, status, planned_minutes_a)
values ('$ORG', '$V1', '$C', '$T', date '$(day -1)', '13:00', '13:30', false, 'planned', 0);
SQL
  local a b c
  a=$(as_member "public.close_case('$C', 'goal_reached', null, gen_random_uuid())")
  b=$(as_member "public.reopen_case('$C', 'Synthetisch wiedereröffnet', gen_random_uuid())")
  c=$(as_member "public.pause_case('$C', 'hospital_stay', null, date '$(day 2)', gen_random_uuid())")
  if [ "$a|$b|$c" != "ok|ok|ok" ]; then echo "not ok - fixture: close «$a», reopen «$b», pause «$c»"; exit 1; fi
}
run() {  # $1 statement, $2 seconds to hold the transaction, $3 «member» or «intake» → its value, or the error
  local who=""
  [ "$3" = member ] && who="set local request.jwt.claims to '{\"sub\":\"$M\",\"role\":\"authenticated\"}'; set local role authenticated;"
  psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 2>&1 <<SQL | grep -v '^$' | head -1 || true
begin;
$who
$1;
select pg_sleep($2);
commit;
SQL
}
# The intake write runs as the database owner: update_case_intake and apply_case_facts take no lock of the pause either
# (ADR-281); what matters here is only an uncommitted change of a readiness column while the move runs.
fill()   { echo "update public.cases set insurer_name = 'Synth Kasse' where id = '$C' returning 'filled'"; }
empty()  { echo "update public.cases set insurer_name = null where id = '$C' returning 'emptied'"; }
extend() { echo "select public.extend_pause('$C', date '$(day 5)', gen_random_uuid())"; }
move()   { echo "select coalesce(public.reschedule_visit('$V1', date '$(day 3)', '13:00', '13:30', 'Synthetischer Grund', gen_random_uuid()) ->> 'reason', 'stored')"; }

fail=0
refused_days() {  # planned visits of the case on a day the case refuses now (inside the pause, or after it while not ready)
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
both() {  # $1 first (held 2 s) as $2, $3 second as $4, 0.7 s later → «first | second»
  run "$1" 2 "$2" > "$tmp/a" & sleep 0.7; run "$3" 0 "$4" > "$tmp/b"; wait
  echo "$(cat "$tmp/a") | $(cat "$tmp/b")"
}

fixture null; check "case 1 (new end of the pause, then a move after the old end)" "$(both "$(extend)" member "$(move)" member)" "ok | case_paused"
fixture null; check "case 2 (move after the end, then a new end)" "$(both "$(move)" member "$(extend)" member)" "case_not_ready | ok"
fixture null; check "case 3 (intake adds the missing entry, then a move after the end)" "$(both "$(fill)" intake "$(move)" member)" "filled | case_not_ready"

# READINESS-LOCK: the edit through the RPC as the intake member, emptying the insurer.
edit() { echo "select public.update_case_intake('$C', '{\"insurer_name\": \"\"}'::jsonb, gen_random_uuid(), 'Synthetischer Grund') ->> 'result'"; }

fixture "'Synth Kasse'"
check "case 4 (intake empties an entry through update_case_intake, then a move after the end)" \
      "$(hold_both "$(edit)" intake "$(move)" member pmf2_c4)" "ok | case_not_ready"

fixture "'Synth Kasse'"
got=$(hold_both "$(move)" member "$(edit)" intake pmf2_c4r)
if [ "$got" = "stored | ok" ]; then
  echo "ok - case 4r (move first, then the edit): $got (the visit stands on day +3: gap 2 of CGR-409, OPEN)"
else
  echo "not ok - case 4r (move first, then the edit): got «$got», expected «stored | ok»"; fail=1
fi
exit $fail
