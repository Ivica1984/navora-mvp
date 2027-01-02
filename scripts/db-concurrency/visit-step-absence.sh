#!/usr/bin/env bash
# VISIT-STEP-RECHECK (migration 0230, #2623, brief docs/agents/briefs/VISIT-STEP-RECHECK.md): a tap on the visit of a
# take (planned -> on_the_way) racing an overlapping absence of the same carer, in two real, parallel database sessions.
# Since 0230 a status step no longer re-checks her takes. It must still take her person lock (`order_take_member:`,
# CGR-255): otherwise the absence reads the visit as planned while the tap is uncommitted and releases its take.
#   Case 1, tap first: the tap is uncommitted when the absence is recorded. The absence waits, then sees the visit under
#           way: the take stays live, the visit stays on_the_way (CGR-244).
#   Case 2, absence first: the absence is uncommitted when she taps. The tap waits and is refused; the take is released
#           (step_3) and its visit cancelled.
#   Case 3, completion first: an owner-path step planned -> completed is uncommitted when the absence is recorded. Only
#           private.recheck_takes_trigger takes the lock on this step (guard_take_window returns early for completed), so
#           this case is red when the skip drops the lock.
#   Cases 1s, 2s, 3s: the same commands one after the other; the race must end in the same values.
# Invariant after every case (CGR-244): no take released as step_3 whose visit is under way or completed; no deadlock.
# Not covered, the same before and after 0230: an absence that is between its person lock and the visit row at the moment
# of the tap (the row and the person lock are then taken in opposite order; PostgreSQL ends one of the two with 40P01).
# The clock of each session is pinned to 10:00 of the order's day (private.now(), seeded test clock), so the tap is on
# the visit's day (VIS1) and before the start of the order (14:00) at any hour of the run.
# Commits its own synthetic fixture rows (fixed ids, Testorganisation S) and removes them again. Synthetic data only.
# Usage: DB_URL=... visit-step-absence.sh
set -euo pipefail
DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
ORG=00000000-0000-4000-b000-000000000019
ACC=00000000-0000-4000-b0e2-0000000000ac
CLIENT=00000000-0000-4000-a000-0000000009e8   # seed: kundebs
T1=00000000-0000-4000-b0e2-000000000001
M1=00000000-0000-4000-a0e2-000000000001
psql_q() { psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }
q() { psql "$DB_URL" -X -At -v ON_ERROR_STOP=1 -c "$1"; }
START=$(q "select clock_timestamp()")
tmp=$(mktemp -d)

cleanup() {
  psql_q <<SQL
set session_replication_role = replica;
delete from public.visit_events where visit_id in (select id from public.care_visits where team_id = '$T1');
delete from public.visit_activities where visit_id in (select id from public.care_visits where team_id = '$T1');
delete from public.visit_plan_changes where team_id = '$T1';
delete from public.absence_releases where absence_id in (select id from public.member_absences where user_id = '$M1');
delete from public.member_absences where user_id = '$M1';
delete from public.care_visits where team_id = '$T1';
delete from public.order_takes where order_id in (select id from public.partner_requests where client_account_id = '$ACC');
delete from public.order_declines where order_id in (select id from public.partner_requests where client_account_id = '$ACC');
delete from public.order_offers where order_id in (select id from public.partner_requests where client_account_id = '$ACC');
delete from public.order_exclusions where order_id in (select id from public.partner_requests where client_account_id = '$ACC');
delete from public.partner_requests where client_account_id = '$ACC';
delete from public.cases where assigned_team_id = '$T1';
delete from public.member_qualification_evidence where user_id = '$M1';
delete from public.team_memberships where team_id = '$T1';
delete from public.team_service_postcodes where team_id = '$T1';
delete from public.teams where id = '$T1';
delete from public.organization_memberships where user_id = '$M1';
delete from public.client_account_members where client_account_id = '$ACC';
delete from public.client_accounts where id = '$ACC';
delete from auth.users where id = '$M1';
delete from public.audit_events where occurred_at >= timestamptz '$START'
  and (organization_id = '$ORG' or actor_id in ('$CLIENT', '$M1'));
SQL
}
trap 'cleanup; rm -rf "$tmp"' EXIT
cleanup

psql_q <<SQL
insert into public.client_accounts (id, organization_id, display_name, client_kind)
  values ('$ACC', '$ORG', 'Haushalt VISIT-STEP Race-Fixture (synthetisch)', 'household');
insert into public.client_account_members (client_account_id, user_id) values ('$ACC', '$CLIENT');
insert into public.teams (organization_id, id, name, region, status, max_distance_km) values
  ('$ORG', '$T1', 'VISIT-STEP Race T1', 'Basel-Landschaft', 'active', 10);
insert into public.team_service_postcodes (team_id, postcode) values ('$T1', '4102');
insert into auth.users (id, aud, role, email) values
  ('$M1', 'authenticated', 'authenticated', 'visit-step-race-1.fixture@navora.test');
insert into public.organization_memberships (organization_id, user_id, role) values ('$ORG', '$M1', 'nurse');
insert into public.team_memberships (team_id, user_id, qualification) values ('$T1', '$M1', 'care_assistant');
insert into public.member_qualification_evidence (organization_id, user_id, requirement, grade, state, synthetic, valid_until)
  values ('$ORG', '$M1', 'grade', 'fage_efz', 'verified', true, null);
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
take() {  # $1 order → result
  { session "$M1" ""; cat <<SQL
select coalesce((r ->> 'reason') || coalesce(':' || (r ->> 'step'), ''), r ->> 'result')
  from public.take_order('$1', '$T1', '$M1', gen_random_uuid()) r;
commit;
SQL
  } | psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1
}
tap() {  # $1 visit, $2 day, $3 seconds to hold → ok | rejected
  { session "$M1" "$2"; cat <<SQL
select public.depart_visit('$1', gen_random_uuid());
select pg_sleep($3);
commit;
SQL
  } | psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 2>&1 | grep -v '^$' || true
}
complete() {  # $1 visit, $2 day, $3 seconds to hold → completed (table owner; no command makes this step)
  psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 <<SQL 2>&1 | grep -v '^$' || true
begin;
select set_config('navora.test_now', (((date '$2') + time '10:00') at time zone 'Europe/Zurich')::text, true) \g /dev/null
update public.care_visits set status = 'completed' where id = '$1' and status = 'planned' returning status;
select pg_sleep($3);
commit;
SQL
}
absent() {  # $1 day, $2 seconds to hold → ok
  { session "$M1" "$1"; cat <<SQL
select public.record_absence('$T1', null, date '$1', date '$1', time '13:00', time '19:00', gen_random_uuid()) ->> 'result';
select pg_sleep($2);
commit;
SQL
  } | psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 2>&1 | grep -v '^$' || true
}

fail=0
check() {  # $1 label, $2 order, $3 got results, $4 expected results, $5 expected «take / visit»
  local state bad
  state=$(q "select coalesce(k.release_reason, 'live') || ' / ' || v.status || coalesce(' ' || v.system_end_reason, '')
             from public.order_takes k join public.care_visits v on v.order_take_id = k.id where k.order_id = '$2'")
  bad=$(q "select count(*) from public.order_takes k join public.care_visits v on v.order_take_id = k.id
           where k.member_id = '$M1' and k.released_at is not null and v.status not in ('planned', 'cancelled')")
  if [ "$3" = "$4" ] && [ "$state" = "$5" ] && [ "$bad" = "0" ]; then
    echo "ok - $1: $3; take / visit: $state"
  else
    echo "not ok - $1: got «$3», take / visit «$state», $bad released takes with the visit under way or completed; expected «$4», «$5», 0"
    fail=1
  fi
}

declare -A D O V
n=6
for c in 1 1s 2 2s 3 3s; do
  D[$c]=$(day $n); O[$c]=$(confirm "${D[$c]}"); r=$(take "${O[$c]}")
  V[$c]=$(q "select v.id from public.care_visits v join public.order_takes k on k.id = v.order_take_id where k.order_id = '${O[$c]}'")
  [ "$r" = "ok" ] && [ -n "${V[$c]}" ] || { echo "not ok - fixture of case $c: take $r, visit «${V[$c]}»"; exit 1; }
  n=$((n + 1))
done

LIVE="live / on_the_way"; GONE="step_3 / cancelled take_released_absence"; DONE="live / completed"
# Case 1: tap first (held 2 s), the absence 0.7 s later.
tap "${V[1]}" "${D[1]}" 2 > "$tmp/a" & sleep 0.7; absent "${D[1]}" 0 > "$tmp/b"; wait
check "case 1 (tap first, race)" "${O[1]}" "tap $(cat "$tmp/a"), absence $(cat "$tmp/b")" "tap ok, absence ok" "$LIVE"
a=$(tap "${V[1s]}" "${D[1s]}" 0); b=$(absent "${D[1s]}" 0)
check "case 1s (tap, then absence, serial)" "${O[1s]}" "tap $a, absence $b" "tap ok, absence ok" "$LIVE"

# Case 2: absence first (held 2 s), the tap 0.7 s later.
absent "${D[2]}" 2 > "$tmp/a" & sleep 0.7; tap "${V[2]}" "${D[2]}" 0 > "$tmp/b"; wait
check "case 2 (absence first, race)" "${O[2]}" "absence $(cat "$tmp/a"), tap $(cat "$tmp/b")" "absence ok, tap rejected" "$GONE"
a=$(absent "${D[2s]}" 0); b=$(tap "${V[2s]}" "${D[2s]}" 0)
check "case 2s (absence, then tap, serial)" "${O[2s]}" "absence $a, tap $b" "absence ok, tap rejected" "$GONE"

# Case 3: completion first (held 2 s), the absence 0.7 s later.
complete "${V[3]}" "${D[3]}" 2 > "$tmp/a" & sleep 0.7; absent "${D[3]}" 0 > "$tmp/b"; wait
check "case 3 (completion first, race)" "${O[3]}" "step $(cat "$tmp/a"), absence $(cat "$tmp/b")" "step completed, absence ok" "$DONE"
a=$(complete "${V[3s]}" "${D[3s]}" 0); b=$(absent "${D[3s]}" 0)
check "case 3s (completion, then absence, serial)" "${O[3s]}" "step $a, absence $b" "step completed, absence ok" "$DONE"
exit $fail
