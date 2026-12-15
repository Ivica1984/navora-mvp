#!/usr/bin/env bash
# TAP-LOCK-ORDER (CGR-360, hazard H-01; `eng` review on #2655): RED PROBE, two commands that lock the same carer and the same
# row in opposite order, in two real, parallel database sessions. PostgreSQL then ends one of them («deadlock detected»).
#   An absence locks her person lock (`order_take_member:`) first, then the visit row, the take row or the order row.
#   A tap (depart_visit) locks the visit row first, then her person lock (in the triggers of care_visits).
#   «Ich kann nicht» (release_named_take) locks the order row first, then her person lock (through the visit of the take).
# Pairs, each with the absence reaching the row (a) 0.3 s and (b) 1.7 s after the other command began to wait, because
# the session whose 1 s deadlock timer fires first is the one that is ended (`cra`, gate of #2625):
#   take  a/b: tap on the visit of a take       · case a/b: tap on an ordinary planned case visit
#   named a/b: «Ich kann nicht» on a take a colleague named her for
#   lapse a/b: the minute job (private.lapse_unacknowledged_takes) on a take she has not acknowledged; it locks the order
#              row and the take row first, then her person lock
# Expected after the fix, every case: no deadlock; the absence is always recorded and she no longer holds the shift; the
# other command gets a normal answer, never an error. The values are those of the two commands one after the other.
# The gap is made by two fixture triggers that sleep only in a session that sets navora.probe_gap: before the first take is
# released inside the re-check, and after the re-check. At both points record_absence already holds her person lock, so
# the commands run unchanged and only the time of the re-check is a fixed length. The triggers are dropped at the end.
# Last pair «moved»: a colleague reschedules the visit she taps. It is green today and guards the fix: the order of every
# path is visit rows, then person locks (ADR-249, 0215). A tap that takes the person lock first turns it red.
# The clock of the tap pairs is pinned to 10:00 of the visit's day (seeded test clock), as in visit-step-absence.sh.
# Commits its own synthetic fixture rows (fixed ids, Testorganisation S) and removes them again. Synthetic data only.
# Usage: DB_URL=... tap-lock-order.sh
set -euo pipefail
DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
ORG=00000000-0000-4000-b000-000000000019
ACC=00000000-0000-4000-b0e4-0000000000ac
CLIENT=00000000-0000-4000-a000-0000000009e8   # seed: kundebs
T1=00000000-0000-4000-b0e4-000000000001
M1=00000000-0000-4000-a0e4-000000000001   # the carer
M2=00000000-0000-4000-a0e4-000000000002   # a colleague, who names her
C1=00000000-0000-4000-b0e4-0000000000c1
psql_q() { psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }
q() { psql "$DB_URL" -X -At -v ON_ERROR_STOP=1 -c "$1"; }
START=$(q "select clock_timestamp()")
tmp=$(mktemp -d)

cleanup() {
  psql_q <<SQL
set session_replication_role = replica;
set client_min_messages = warning;
drop trigger if exists zz_tap_lock_probe_gap on public.member_absences;
drop trigger if exists zz_tap_lock_probe_gap on public.order_takes;
drop function if exists private.tap_lock_probe_gap();
delete from public.visit_events where visit_id in (select id from public.care_visits where team_id = '$T1');
delete from public.visit_activities where visit_id in (select id from public.care_visits where team_id = '$T1');
delete from public.visit_plan_changes where team_id = '$T1';
delete from public.absence_releases where absence_id in (select id from public.member_absences where user_id in ('$M1', '$M2'));
delete from public.member_absences where user_id in ('$M1', '$M2');
delete from public.care_visits where team_id = '$T1';
delete from public.order_take_prices where team_id = '$T1';
delete from public.order_takes where order_id in (select id from public.partner_requests where client_account_id = '$ACC');
delete from public.order_declines where order_id in (select id from public.partner_requests where client_account_id = '$ACC');
delete from public.order_offers where order_id in (select id from public.partner_requests where client_account_id = '$ACC');
delete from public.order_exclusions where order_id in (select id from public.partner_requests where client_account_id = '$ACC');
delete from public.partner_requests where client_account_id = '$ACC';
delete from public.cases where assigned_team_id = '$T1';
delete from public.member_qualification_evidence where user_id in ('$M1', '$M2');
delete from public.team_memberships where team_id = '$T1';
delete from public.team_service_postcodes where team_id = '$T1';
delete from public.teams where id = '$T1';
delete from public.organization_memberships where user_id in ('$M1', '$M2');
delete from public.client_account_members where client_account_id = '$ACC';
delete from public.client_accounts where id = '$ACC';
delete from auth.users where id in ('$M1', '$M2');
delete from public.audit_events where occurred_at >= timestamptz '$START'
  and (organization_id = '$ORG' or actor_id in ('$CLIENT', '$M1', '$M2'));
SQL
}
trap 'cleanup; rm -rf "$tmp"' EXIT
cleanup

psql_q <<SQL
insert into public.client_accounts (id, organization_id, display_name, client_kind)
  values ('$ACC', '$ORG', 'Haushalt TAP-LOCK Race-Fixture (synthetisch)', 'household');
insert into public.client_account_members (client_account_id, user_id) values ('$ACC', '$CLIENT');
insert into public.teams (organization_id, id, name, region, status, max_distance_km) values
  ('$ORG', '$T1', 'TAP-LOCK Race T1', 'Basel-Landschaft', 'active', 10);
insert into public.team_service_postcodes (team_id, postcode) values ('$T1', '4102');
insert into auth.users (id, aud, role, email) values
  ('$M1', 'authenticated', 'authenticated', 'tap-lock-race-1.fixture@navora.test'),
  ('$M2', 'authenticated', 'authenticated', 'tap-lock-race-2.fixture@navora.test');
insert into public.organization_memberships (organization_id, user_id, role) values ('$ORG', '$M1', 'nurse'), ('$ORG', '$M2', 'nurse');
insert into public.team_memberships (team_id, user_id, qualification) values
  ('$T1', '$M1', 'care_assistant'), ('$T1', '$M2', 'care_assistant');
insert into public.member_qualification_evidence (organization_id, user_id, requirement, grade, state, synthetic, valid_until)
  values ('$ORG', '$M1', 'grade', 'fage_efz', 'verified', true, null);
insert into public.cases (organization_id, id, name, first_name, last_name, region, status, urgency, assigned_team_id,
                          needs_assessment_done_at, medical_order_status)
values ('$ORG', '$C1', 'Synth Sperrfolge', 'Synth', 'Sperrfolge', 'Basel', 'laufend', 'mittel', '$T1', now(), 'present');
SQL

psql_q <<'SQL'
create function private.tap_lock_probe_gap() returns trigger language plpgsql security definer set search_path = '' as $f$
begin
  perform pg_sleep(coalesce(nullif(current_setting('navora.probe_gap', true), ''), '0')::float);
  perform set_config('navora.probe_gap', '0', true);
  return null;
end $f$;
create trigger zz_tap_lock_probe_gap after insert on public.member_absences for each row execute function private.tap_lock_probe_gap();
create trigger zz_tap_lock_probe_gap before update on public.order_takes for each statement execute function private.tap_lock_probe_gap();
SQL

day() { q "select (((now() + interval '$1 days') at time zone 'Europe/Zurich')::date)"; }
session() {  # $1 user, $2 day or '' → the opening lines of a signed-in transaction, its clock pinned to 10:00 of the day
  echo "begin;"
  [ -z "$2" ] || echo "select set_config('navora.test_now', (((date '$2') + time '10:00') at time zone 'Europe/Zurich')::text, true) \\g /dev/null"
  echo "set local request.jwt.claims to '{\"sub\":\"$1\",\"role\":\"authenticated\"}';"
  echo "set local role authenticated;"
}
confirm() {  # $1 day → order id (14:00–18:00)
  { session "$CLIENT" ""; cat <<SQL
select public.confirm_client_order('$ACC', date '$1', time '14:00', time '18:00', '4102', 'fage_efz', array['C1'],
  array['C1'], null, gen_random_uuid()) ->> 'order_id';
commit;
SQL
  } | psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1
}
take() {  # $1 order, $2 who takes it for the carer → result
  { session "$2" ""; cat <<SQL
select coalesce((r ->> 'reason') || coalesce(':' || (r ->> 'step'), ''), r ->> 'result')
  from public.take_order('$1', '$T1', '$M1', gen_random_uuid()) r;
commit;
SQL
  } | psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1
}
tap() {  # $1 visit, $2 day → ok | rejected | the error
  { session "$M1" "$2"; cat <<SQL
select public.depart_visit('$1', gen_random_uuid());
commit;
SQL
  } | psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 2>&1 | grep -v '^$' || true
}
cannot() {  # $1 order → ok | reason | the error
  { session "$M1" ""; cat <<SQL
select coalesce(r ->> 'reason', r ->> 'result') from public.release_named_take('$1', gen_random_uuid()) r;
commit;
SQL
  } | psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 2>&1 | grep -v '^$' || true
}
lapse() {  # $1 order → number of takes the minute job let lapse | the error (clock pinned to the order's latest cover time)
  psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 <<SQL 2>&1 | grep -v '^$' || true
begin;
select set_config('navora.test_now', (private.order_latest_cover_at('$1') + interval '1 minute')::text, true) \g /dev/null
select private.lapse_unacknowledged_takes();
commit;
SQL
}
absent() {  # $1 day, $2 pinned day or '', $3 seconds between her person lock and the row → ok | the error
  { session "$M1" "$2"; cat <<SQL
select set_config('navora.probe_gap', '$3', true) \g /dev/null
select public.record_absence('$T1', null, date '$1', date '$1', time '13:00', time '19:00', gen_random_uuid()) ->> 'result';
commit;
SQL
  } | psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 2>&1 | grep -v '^$' || true
}
moved() {  # $1 visit, $2 day → result | the error (a colleague moves the visit to 16:00)
  { session "$M2" "$2"; cat <<SQL
select public.reschedule_visit('$1', date '$2', time '16:00', time '16:30', 'Probe', gen_random_uuid()) ->> 'result';
commit;
SQL
  } | psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 2>&1 | grep -v '^$' || true
}
short() { if grep -q 'deadlock detected' "$1"; then echo "DEADLOCK"; else tr '\n' ' ' < "$1" | sed 's/ *$//'; fi; }

fail=0
check() {  # $1 label, $2 got, $3 expected, $4 state, $5 expected state
  if [ "$2" = "$3" ] && [ "$4" = "$5" ]; then echo "ok - $1: $2; $4"; else
    echo "not ok - $1: got «$2», state «$4»; expected «$3», «$5»"; fail=1; fi
}
take_state() { q "select coalesce(k.release_reason, 'live') || ' / ' || v.status from public.order_takes k
                  left join public.care_visits v on v.order_take_id = k.id where k.order_id = '$1'"; }
case_state() { q "select case when responsible_user_id is null then 'free' else 'hers' end || ' / ' || status from public.care_visits where id = '$1'"; }

n=6
for gap in a:0.8 b:2.2; do  # the other command starts 0.5 s after the absence, so it waits 0.3 s or 1.7 s
  g=${gap%%:*}; s=${gap##*:}

  d=$(day $n); n=$((n + 1)); o=$(confirm "$d"); r=$(take "$o" "$M1")
  v=$(q "select v.id from public.care_visits v join public.order_takes k on k.id = v.order_take_id where k.order_id = '$o'")
  [ "$r" = ok ] && [ -n "$v" ] || { echo "not ok - fixture take $g: $r «$v»"; exit 1; }
  absent "$d" "$d" "$s" > "$tmp/a" & sleep 0.5; tap "$v" "$d" > "$tmp/b"; wait
  check "take $g (tap on a take's visit)" "absence $(short "$tmp/a"), tap $(short "$tmp/b")" "absence ok, tap rejected" \
        "$(take_state "$o")" "step_3 / cancelled"

  d=$(day $n); n=$((n + 1))
  v=$(q "insert into public.care_visits (organization_id, case_id, team_id, responsible_user_id, visit_date, time_start, services_provided,
           billable, status, planned_minutes_c) values ('$ORG', '$C1', '$T1', '$M1', date '$d', time '14:00', array['Grundpflege'],
           false, 'planned', 30) returning id" | head -1)
  absent "$d" "$d" "$s" > "$tmp/a" & sleep 0.5; tap "$v" "$d" > "$tmp/b"; wait
  # The values of «absence, then tap» one after the other, as today: a case visit without a person may be started by any
  # member of the team, also by the carer who is absent. Whether that is wanted is a question for `po` and `cra`.
  check "case $g (tap on a case visit)" "absence $(short "$tmp/a"), tap $(short "$tmp/b")" "absence ok, tap ok" \
        "$(case_state "$v")" "free / on_the_way"

  d=$(day $n); n=$((n + 1)); o=$(confirm "$d"); r=$(take "$o" "$M2")
  [ "$r" = ok ] || { echo "not ok - fixture named $g: $r"; exit 1; }
  absent "$d" "" "$s" > "$tmp/a" & sleep 0.5; cannot "$o" > "$tmp/b"; wait
  check "named $g («Ich kann nicht»)" "absence $(short "$tmp/a"), release $(short "$tmp/b")" \
        "absence ok, release no_live_take" "$(q "select release_reason from public.order_takes where order_id = '$o' order by taken_at limit 1")" "step_3"

  d=$(day $n); n=$((n + 1)); o=$(confirm "$d"); r=$(take "$o" "$M2")
  [ "$r" = ok ] || { echo "not ok - fixture lapse $g: $r"; exit 1; }
  absent "$d" "" "$s" > "$tmp/a" & sleep 0.5; lapse "$o" > "$tmp/b"; wait
  check "lapse $g (minute job)" "absence $(short "$tmp/a"), lapse $(short "$tmp/b")" "absence ok, lapse 0" \
        "$(q "select release_reason from public.order_takes where order_id = '$o' order by taken_at limit 1")" "step_3"
done

# «moved»: another session holds her person lock for 1.5 s, so both commands queue: the tap first, then the reschedule.
d=$(day $n)
v=$(q "insert into public.care_visits (organization_id, case_id, team_id, responsible_user_id, visit_date, time_start, time_end, services_provided,
         billable, status, planned_minutes_c) values ('$ORG', '$C1', '$T1', '$M1', date '$d', time '14:00', time '14:30', array['Grundpflege'],
         false, 'planned', 30) returning id" | head -1)
q "begin; select pg_advisory_xact_lock(hashtextextended('order_take_member:$M1', 0)); select pg_sleep(1.5); commit" > /dev/null &
sleep 0.4; tap "$v" "$d" > "$tmp/a" & sleep 0.9; moved "$v" "$d" > "$tmp/b"; wait
check "moved (tap, reschedule)" "tap $(short "$tmp/a"), reschedule $(short "$tmp/b")" "tap ok, reschedule rejected" "$(case_state "$v")" "hers / on_the_way"
exit $fail
