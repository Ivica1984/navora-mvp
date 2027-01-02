#!/usr/bin/env bash
# TEAM-AUTOPLAN-1 R2-L1 (ADR-249 amendment, eng review 7458840433 on #2261, probe #2263): lock order of PLAN2 against a
# hand path, in real, parallel database sessions (pgTAP runs in one transaction and cannot open a second session).
#
# Up to 0209, private.generate_case_plan wrote the case's generated visits one by one in date order, and the first write
# took the person lock `order_take_member:<M>` (trigger guard_take_window; since 0209 also member_visit_overlap). The
# hand paths (reschedule_visit, take_open_visit) lock the visit row first and then `order_take_member:<M>`. So:
#   T1 PLAN2 (care plan item saved, trigger):  case row → visit day+1 row → order_take_member:M → … → visit day+5 row
#   T2 reschedule_visit(visit day+5) by M:     visit day+5 row → order_take_member:M
# was a lock cycle: 40P01, the care plan save aborted (reproduced locally on 0208 and 0209; CI run 47660331484 on 0209).
# Since 0210 PLAN2 locks case row → all future generated visit rows → person locks (sorted) → day locks, up front.
# T0 only holds `order_take_member:M` for 4 s so that the interleaving is deterministic; T1 and T2 are the real product
# commands; nothing is emulated.
#   case 1:  T1 queues on M first (holding the case row and, before 0210, the day+1 visit), then T2 locks the day+5 visit.
#   case 2:  T2 first (holds the day+5 visit, queues on M), then T1 (must queue on the day+5 row holding no person lock).
#   case 1s: serial control.
# Expected: both commands succeed in every case, no `deadlock detected`.
# Commits its own synthetic fixture rows (fixed ids) and removes them again. Synthetic data only.
# Usage: DB_URL=... plan2-member-lock-order.sh
set -euo pipefail
DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
ORG=a2990000-0000-4000-b000-000000000001
M=a2990000-0000-4000-a000-000000000001
T=a2990000-0000-4000-a000-000000000011
C=a2990000-0000-4000-c000-000000000001
I=a2990000-0000-4000-d000-000000000001
psql_q() { psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }
psql_a() { psql "$DB_URL" -X -At -v ON_ERROR_STOP=1 "$@"; }
START=$(psql_a -c "select clock_timestamp()")
tmp=$(mktemp -d)

cleanup() {
  psql_q <<SQL
set session_replication_role = replica;
delete from public.visit_plan_changes where case_id = '$C';
delete from public.care_visits where case_id = '$C';
delete from public.care_plan_items where case_id = '$C';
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

# Fixture: one team, one registered nurse M (primary nurse), one running case with a daily 08:00–09:00 item, so PLAN2
# generates 28 visits, each with M responsible.
psql_q <<SQL
insert into public.organizations (id, name) values ('$ORG', 'Synth Org R2 Sperrreihenfolge');
insert into auth.users (id, aud, role, email) values ('$M', 'authenticated', 'authenticated', 'r2-lock-order-m.fixture@navora.test');
insert into public.organization_memberships (organization_id, user_id, role) values ('$ORG', '$M', 'nurse');
insert into public.teams (organization_id, id, name, region, status) values ('$ORG', '$T', 'Synth Team R2 Sperre', 'Basel', 'active');
insert into public.team_memberships (team_id, user_id, qualification) values ('$T', '$M', 'registered_nurse');
insert into public.cases (organization_id, id, name, first_name, last_name, region, status, urgency, assigned_team_id,
                          primary_nurse_id, deputy_nurse_id, needs_assessment_done_at, medical_order_status)
values ('$ORG', '$C', 'Synth Sperre', 'Synth', 'Sperre', 'Basel', 'laufend', 'mittel', '$T', '$M', null, now(), 'present');
insert into public.care_plan_items (id, organization_id, case_id, team_id, service, category, planned_minutes, frequency,
                                    review_date, created_by, freq_times, freq_period, window_start, window_end)
values ('$I', '$ORG', '$C', '$T', 'Synth Leistung C', 'C', 30, 'täglich', current_date + 90, '$M', 1, 'day', '08:00', '09:00');
SQL
n=$(psql_a -c "select count(*) from public.care_visits where case_id = '$C' and responsible_user_id = '$M'")
[ "$n" -gt 5 ] || { echo "fixture: PLAN2 generated $n visits with M (expected > 5)"; exit 1; }
V5=$(psql_a -c "select id from public.care_visits where case_id = '$C' and visit_date = (private.at_zurich(private.now()))::date + 5")
D5=$(psql_a -c "select visit_date from public.care_visits where id = '$V5'")

gate() { psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 -c "begin; select pg_advisory_xact_lock(hashtextextended('order_take_member:$M', 0)); select pg_sleep($1); commit;"; }
plan2() { psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 -c "begin; update public.care_plan_items set window_end = '$1' where id = '$I'; commit;"; }
resched() {
  psql "$DB_URL" -X -At -v ON_ERROR_STOP=1 <<SQL
begin;
select set_config('request.jwt.claims', json_build_object('sub', '$M', 'role', 'authenticated')::text, true) is null;
select set_config('request.jwt.claim.sub', '$M', true) is null;
set local role authenticated;
select public.reschedule_visit('$V5', '$D5', '$1', '$2', 'Synth Umplanung Sperrprobe', gen_random_uuid()) ->> 'result';
commit;
SQL
}

fail=0
check() { # label, t1 file, t2 file
  local r1 r2
  r1=$(cat "$2.rc"); r2=$(cat "$3.rc")
  if grep -q "deadlock detected" "$2" "$3"; then
    echo "FAIL $1: 40P01 deadlock detected (PLAN2 rc=$r1, reschedule rc=$r2)"; grep -h -A2 "deadlock detected" "$2" "$3" | head -6; fail=1
  elif [ "$r1" != 0 ] || [ "$r2" != 0 ] || ! grep -qx ok "$3"; then
    echo "FAIL $1: PLAN2 rc=$r1, reschedule rc=$r2"; cat "$2" "$3"; fail=1
  else
    echo "ok $1: the care plan save and the reschedule both succeed"
  fi
}

# Case 1, race: T0 gate, T1 PLAN2 queues first (case row + day+1 visit held), T2 locks the day+5 visit and queues.
( gate 4 > "$tmp/t0" 2>&1 ) &
sleep 0.5
( set +e; plan2 '09:30' > "$tmp/t1" 2>&1; echo $? > "$tmp/t1.rc" ) &
sleep 1.5
( set +e; resched '08:00' '09:00' > "$tmp/t2" 2>&1; echo $? > "$tmp/t2.rc" ) &
wait
check "case 1 (race)" "$tmp/t1" "$tmp/t2"

# Case 2, reverse race: T2 locks the day+5 visit and queues on M; then T1 PLAN2 queues on that visit row.
( gate 4 > "$tmp/t0b" 2>&1 ) &
sleep 0.5
( set +e; resched '08:10' '09:00' > "$tmp/u2" 2>&1; echo $? > "$tmp/u2.rc" ) &
sleep 1.5
( set +e; plan2 '09:40' > "$tmp/u1" 2>&1; echo $? > "$tmp/u1.rc" ) &
wait
check "case 2 (reverse race)" "$tmp/u1" "$tmp/u2"

# Case 1s, serial control: the same two commands one after the other.
( set +e; plan2 '09:45' > "$tmp/s1" 2>&1; echo $? > "$tmp/s1.rc" )
( set +e; resched '08:05' '09:00' > "$tmp/s2" 2>&1; echo $? > "$tmp/s2.rc" )
check "case 1s (serial control)" "$tmp/s1" "$tmp/s2"

exit $fail
