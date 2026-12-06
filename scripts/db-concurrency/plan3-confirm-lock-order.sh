#!/usr/bin/env bash
# PROBE (red first, do not merge as is): TEAM-AUTOPLAN-1 open finding (ii) of the R2-L1 run (#2261 comment 17:45,
# ADR-249 amendment 17:40): the PLAN3 confirm path takes the person lock BEFORE the visit row, the reverse of every hand
# path and of PLAN2 since 0210. Real, parallel database sessions (pgTAP runs in one transaction).
#
#   T1 confirm_suggestion(line V, 'corrected' → U) by L:  aig1_apply → plan3_confirm_overlaps(V, U)
#        → member_visit_overlap: order_take_member:U → plan3_busy:U:day → aig1_apply_visit_responsible: V row FOR UPDATE
#   T2 take_open_visit(V) by U («übernehmen»):             V row FOR UPDATE → order_take_member:U
#
# T0 only holds `order_take_member:U` for 4 s so that the interleaving is deterministic; T1 and T2 are the real product
# commands; nothing is emulated.
#   case 1: T1 queues on U first (holding no row), then T2 locks the V row and queues on U → T1 gets U, waits for the V row,
#           T2 waits for U: a cycle, 40P01 expected while the confirm path keeps its order.
#   case 1s: serial control (fresh line, both commands one after the other).
# Expected after a fix: no `deadlock detected`; one command assigns, the other is refused (first wins).
#
# Finding (iii) (#2261 review of R3, 21:20): a confirmation and a closure of the SAME line can both commit.
#   T1 confirm_suggestion(line S3, 'corrected' → U) by L: begin_command → plan3_line_closed(S3) = false → aig1_apply
#        → queues on order_take_member:U (held by T0)
#   T2 propose_day_plan(team, day) by L (a fresh request, PLAN3-15): team row FOR UPDATE → new line for V3 → closes
#        S3 (`not exists ai_confirmations` sees nothing yet) → commits
#   T0 releases → T1 assigns U and inserts its confirmation; it never re-reads the closure.
#   case 3: expected after a fix: S3 has a confirmation XOR a closure. Today (red): both.
# Commits its own synthetic fixture rows (fixed ids) and removes them again. Synthetic data only.
# Usage: DB_URL=... plan3-confirm-lock-order.sh
set -euo pipefail
DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
ORG=a2c00000-0000-4000-b000-000000000001
L=a2c00000-0000-4000-a000-000000000001
U=a2c00000-0000-4000-a000-000000000002
T=a2c00000-0000-4000-a000-000000000011
C=a2c00000-0000-4000-c000-000000000001
V1=a2c00000-0000-4000-e000-000000000001
V2=a2c00000-0000-4000-e000-000000000002
V3=a2c00000-0000-4000-e000-000000000003
psql_q() { psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }
psql_a() { psql "$DB_URL" -X -At -v ON_ERROR_STOP=1 "$@"; }
START=$(psql_a -c "select clock_timestamp()")
tmp=$(mktemp -d)

cleanup() {
  psql_q <<SQL
set session_replication_role = replica;
delete from public.ai_confirmations where organization_id = '$ORG';
delete from public.day_plan_line_closures where organization_id = '$ORG';
delete from public.day_plan_lines where organization_id = '$ORG';
delete from public.ai_suggestions where organization_id = '$ORG';
delete from public.ai_agent_stops where organization_id = '$ORG';
delete from public.ai_agent_settings where organization_id = '$ORG';
delete from public.team_day_proposal_settings where team_id = '$T';
delete from public.visit_plan_changes where case_id = '$C';
delete from public.care_visits where case_id = '$C';
delete from public.cases where id = '$C';
delete from public.team_memberships where team_id = '$T';
delete from public.teams where id = '$T';
delete from public.organization_memberships where organization_id = '$ORG';
delete from public.organizations where id = '$ORG';
delete from auth.users where id in ('$L', '$U');
delete from public.audit_events where occurred_at >= timestamptz '$START' and (organization_id = '$ORG' or actor_id in ('$L', '$U'));
SQL
}
trap 'cleanup; rm -rf "$tmp"' EXIT
cleanup 2>/dev/null || true

as() { # user, sql → one line
  psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 <<SQL
begin;
select set_config('request.jwt.claims', json_build_object('sub', '$1', 'role', 'authenticated')::text, true) is null;
select set_config('request.jwt.claim.sub', '$1', true) is null;
set local role authenticated;
$2;
commit;
SQL
}

# Fixture: one team (L, U registered nurses), one running case, one open visit tomorrow 08:00–09:00, day proposal on.
fixture() {
  psql_q <<SQL
insert into public.organizations (id, name) values ('$ORG', 'Synth Org PLAN3 Bestaetigung Sperre');
insert into auth.users (id, aud, role, email) values ('$L', 'authenticated', 'authenticated', 'p3-confirm-l.fixture@navora.test'),
  ('$U', 'authenticated', 'authenticated', 'p3-confirm-u.fixture@navora.test');
insert into public.organization_memberships (organization_id, user_id, role) values ('$ORG', '$L', 'nurse'), ('$ORG', '$U', 'nurse');
insert into public.teams (organization_id, id, name, region, status) values ('$ORG', '$T', 'Synth Team PLAN3 Sperre', 'Basel', 'active');
insert into public.team_memberships (team_id, user_id, qualification) values ('$T', '$L', 'registered_nurse'), ('$T', '$U', 'registered_nurse');
insert into public.cases (organization_id, id, name, first_name, last_name, region, status, urgency, assigned_team_id,
                          needs_assessment_done_at, medical_order_status)
values ('$ORG', '$C', 'Synth Bestaetigung', 'Synth', 'Bestaetigung', 'Basel', 'laufend', 'mittel', '$T', now(), 'present');
insert into public.ai_agent_settings (organization_id, agent_key, state, stop_share, stop_min_proposals, stop_window_days,
                                      switched_on_by, switched_on_at, on_version, on_provider, on_region)
select '$ORG', d.key, 'on', 50, 10, 30, '$L', private.now() - interval '1 day', d.version, d.provider, d.region
from public.ai_agent_definitions d where d.key = 'plan3_day_proposal';
SQL
}
# An open visit (id $1) and a fresh day proposal for tomorrow; prints the proposal result.
fresh_line() {
  psql_q -c "insert into public.care_visits (id, organization_id, case_id, team_id, visit_date, time_start, time_end, status,
               planned_minutes_a, planned_minutes_b, planned_minutes_c, services_provided)
             values ('$1', '$ORG', '$C', '$T', (private.at_zurich(private.now()))::date + 1, '$2', '$3', 'planned', 0, 0, 30, '{Synth Leistung C}')"
  as "$L" "select public.propose_day_plan('$T', (private.at_zurich(private.now()))::date + 1, false, gen_random_uuid()) ->> 'result'" | tail -1
}
fixture
[ "$(as "$L" "select public.set_team_day_proposal('$T', true, gen_random_uuid())" | tail -1)" = ok ] \
  || { echo "fixture: team switch not ok"; exit 1; }

gate() { psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 -c "begin; select pg_advisory_xact_lock(hashtextextended('order_take_member:$U', 0)); select pg_sleep($1); commit;"; }
sug() { psql_a -c "select s.id from public.ai_suggestions s where s.entity_id = '$1' and s.agent_key = 'plan3_day_proposal' order by s.seq desc limit 1"; }
confirm() { # suggestion
  as "$L" "select coalesce(public.confirm_suggestion('$1', 'corrected', to_jsonb('$U'::text), gen_random_uuid()) ->> 'result', 'null')" | tail -1
}
take() { as "$U" "select public.take_open_visit('$1', gen_random_uuid()) ->> 'result'" | tail -1; }

fail=0
check() { # label, t1 file, t2 file, visit
  local r1 r2 o1 o2
  r1=$(cat "$2.rc"); r2=$(cat "$3.rc"); o1=$(tail -1 "$2"); o2=$(tail -1 "$3")
  if grep -q "deadlock detected" "$2" "$3"; then
    echo "FAIL $1: 40P01 deadlock detected (confirm rc=$r1, take rc=$r2)"; grep -h -A2 "deadlock detected" "$2" "$3" | head -6; fail=1
  elif [ "$r1" != 0 ] || [ "$r2" != 0 ]; then
    echo "FAIL $1: confirm rc=$r1, take rc=$r2"; cat "$2" "$3"; fail=1
  elif [ "$o1" = ok ] && [ "$o2" = ok ]; then
    echo "FAIL $1: both report ok (confirm=$o1, take=$o2)"; fail=1
  else
    echo "ok $1: no deadlock (confirm=$o1, take=$o2, responsible=$(psql_a -c "select responsible_user_id from public.care_visits where id = '$4'"))"
  fi
}

# Case 1, race.
[ "$(fresh_line "$V1" 08:00 09:00)" = ok ] || { echo "fixture: day proposal not ok"; exit 1; }
S1=$(sug "$V1"); [ -n "$S1" ] || { echo "fixture: no day-plan line for V1"; exit 1; }
( gate 4 > "$tmp/t0" 2>&1 ) &
sleep 0.5
( set +e; confirm "$S1" > "$tmp/t1" 2>&1; echo $? > "$tmp/t1.rc" ) &
sleep 1.5
( set +e; take "$V1" > "$tmp/t2" 2>&1; echo $? > "$tmp/t2.rc" ) &
wait
check "case 1 (race: confirm queued on U, take holds the visit row)" "$tmp/t1" "$tmp/t2" "$V1"

# Case 1s, serial control (a second visit at 10:00, its own line).
[ "$(fresh_line "$V2" 10:00 11:00)" = ok ] || { echo "fixture: day proposal not ok"; exit 1; }
S2=$(sug "$V2"); [ -n "$S2" ] || { echo "fixture: no day-plan line for V2"; exit 1; }
( set +e; confirm "$S2" > "$tmp/s1" 2>&1; echo $? > "$tmp/s1.rc" )
( set +e; take "$V2" > "$tmp/s2" 2>&1; echo $? > "$tmp/s2.rc" )
check "case 1s (serial control)" "$tmp/s1" "$tmp/s2" "$V2"

# Case 3, finding (iii): confirm of line S3 waits after its closed check while a fresh request closes S3.
[ "$(fresh_line "$V3" 12:00 13:00)" = ok ] || { echo "fixture: day proposal not ok"; exit 1; }
S3=$(sug "$V3"); [ -n "$S3" ] || { echo "fixture: no day-plan line for V3"; exit 1; }
( gate 4 > "$tmp/t0c" 2>&1 ) &
sleep 0.5
( set +e; confirm "$S3" > "$tmp/c1" 2>&1; echo $? > "$tmp/c1.rc" ) &
sleep 1.5
( set +e; as "$L" "select public.propose_day_plan('$T', (private.at_zurich(private.now()))::date + 1, false, gen_random_uuid())::text" \
    > "$tmp/c2" 2>&1; echo $? > "$tmp/c2.rc" ) &
wait
nconf=$(psql_a -c "select count(*) from public.ai_confirmations where suggestion_id = '$S3'")
nclos=$(psql_a -c "select count(*) from public.day_plan_line_closures where suggestion_id = '$S3'")
resp=$(psql_a -c "select coalesce(responsible_user_id::text, 'null') from public.care_visits where id = '$V3'")
if grep -q "deadlock detected" "$tmp/c1" "$tmp/c2"; then
  echo "FAIL case 3: 40P01 deadlock detected"; grep -h -A2 "deadlock detected" "$tmp/c1" "$tmp/c2" | head -6; fail=1
elif [ "$(cat "$tmp/c1.rc")" != 0 ] || [ "$(cat "$tmp/c2.rc")" != 0 ]; then
  echo "FAIL case 3: confirm rc=$(cat "$tmp/c1.rc"), request rc=$(cat "$tmp/c2.rc")"; cat "$tmp/c1" "$tmp/c2"; fail=1
elif [ "$nconf" -gt 0 ] && [ "$nclos" -gt 0 ]; then
  echo "FAIL case 3 (finding iii): line S3 is confirmed AND closed (confirmations=$nconf, closures=$nclos, responsible=$resp;" \
       "confirm=$(tail -1 "$tmp/c1"), request=$(tail -1 "$tmp/c2"))"; fail=1
elif [ "$nconf" -eq 0 ] && [ "$nclos" -eq 0 ]; then
  echo "FAIL case 3: line S3 neither confirmed nor closed (confirm=$(tail -1 "$tmp/c1"), request=$(tail -1 "$tmp/c2"))"; fail=1
else
  echo "ok case 3: one outcome only (confirmations=$nconf, closures=$nclos, responsible=$resp, confirm=$(tail -1 "$tmp/c1"))"
fi

exit $fail
