#!/usr/bin/env bash
# CONTRACT-END-COVER (migration 0232, #2626, brief docs/agents/briefs/CONTRACT-END-COVER.md): the administrator records a
# contract end while the same carer takes a shift after that day, in two real, parallel database sessions, both orders.
#   Case 1, take first: the take is uncommitted when the end is recorded. The command waits for her person lock
#           (`order_take_member:`, CGR-255), then lists the new shift and saves nothing.
#   Case 2, end first: the end is uncommitted when she takes. The take waits, then is refused (step 3).
#   Case 3, confirmed list against a further take: the list she confirmed is stale, so it comes back and nothing is saved.
#   Cases 1s, 2s: the same commands one after the other; the race must end in the same values.
# Invariant after every case: no live take outside the recorded contract; no deadlock.
# Commits its own synthetic fixture rows (fixed ids, Testorganisation S) and removes them again; the admission switch of
# the organisation is put back as it was. Synthetic data only.
# Usage: DB_URL=... contract-end-take.sh
set -euo pipefail
DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
ORG=00000000-0000-4000-b000-000000000019
ACC=00000000-0000-4000-b0e3-0000000000ac
CLIENT=00000000-0000-4000-a000-0000000009e8   # seed: kundebs
T1=00000000-0000-4000-b0e3-000000000001
M1=00000000-0000-4000-a0e3-000000000001   # the carer
M9=00000000-0000-4000-a0e3-000000000009   # the administrator
psql_q() { psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }
q() { psql "$DB_URL" -X -At -v ON_ERROR_STOP=1 -c "$1"; }
SWITCH=$(q "select coalesce((select enabled::text from public.team_admission_settings where organization_id = '$ORG'), 'none')")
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
delete from public.member_contract_events where user_id = '$M1';
delete from public.change_log where actor_id = '$M9';
delete from public.organization_memberships where user_id in ('$M1', '$M9');
delete from public.client_account_members where client_account_id = '$ACC';
delete from public.client_accounts where id = '$ACC';
delete from public.team_admission_settings where organization_id = '$ORG' and '$SWITCH' = 'none';
update public.team_admission_settings set enabled = ('$SWITCH' = 'true') where organization_id = '$ORG';
delete from auth.users where id in ('$M1', '$M9');
delete from public.audit_events where occurred_at >= timestamptz '$START'
  and (organization_id = '$ORG' or actor_id in ('$CLIENT', '$M1', '$M9'));
SQL
}
trap 'cleanup; rm -rf "$tmp"' EXIT
cleanup

psql_q <<SQL
insert into public.client_accounts (id, organization_id, display_name, client_kind)
  values ('$ACC', '$ORG', 'Haushalt CONTRACT-END Race-Fixture (synthetisch)', 'household');
insert into public.client_account_members (client_account_id, user_id) values ('$ACC', '$CLIENT');
insert into public.teams (organization_id, id, name, region, status, max_distance_km) values
  ('$ORG', '$T1', 'CONTRACT-END Race T1', 'Basel-Landschaft', 'active', 10);
insert into public.team_service_postcodes (team_id, postcode) values ('$T1', '4102');
insert into auth.users (id, aud, role, email) values
  ('$M1', 'authenticated', 'authenticated', 'contract-end-race-1.fixture@navora.test'),
  ('$M9', 'authenticated', 'authenticated', 'contract-end-race-9.fixture@navora.test');
insert into public.organization_memberships (organization_id, user_id, role) values ('$ORG', '$M1', 'nurse'), ('$ORG', '$M9', 'admin');
insert into public.team_admission_settings (organization_id, enabled, updated_by) values ('$ORG', true, '$M9')
  on conflict (organization_id) do update set enabled = true;
insert into public.team_memberships (team_id, user_id, qualification) values ('$T1', '$M1', 'care_assistant');
insert into public.member_qualification_evidence (organization_id, user_id, requirement, grade, state, synthetic, valid_until)
  values ('$ORG', '$M1', 'grade', 'fage_efz', 'verified', true, null);
SQL


day() { q "select (((now() + interval '$1 days') at time zone 'Europe/Zurich')::date)"; }
session() {  # $1 user → the opening lines of a signed-in transaction
  echo "begin;"
  echo "set local request.jwt.claims to '{\"sub\":\"$1\",\"role\":\"authenticated\"}';"
  echo "set local role authenticated;"
}
confirm() {  # $1 day → order id (14:00–18:00)
  { session "$CLIENT"; cat <<SQL
select public.confirm_client_order('$ACC', date '$1', time '14:00', time '18:00', '4102', 'fage_efz', array['C1'],
  array['C1'], null, gen_random_uuid()) ->> 'order_id';
commit;
SQL
  } | psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1
}
take() {  # $1 order, $2 seconds to hold → ok | reason:step
  { session "$M1"; cat <<SQL
select coalesce((r ->> 'reason') || coalesce(':' || (r ->> 'step'), ''), r ->> 'result')
  from public.take_order('$1', '$T1', '$M1', gen_random_uuid()) r;
select pg_sleep($2);
commit;
SQL
  } | psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 2>&1 | grep -v '^$' || true
}
ended() {  # $1 last day or null, $2 seconds to hold, $3 confirmed takes → result:number of listed shifts
  { session "$M9"; cat <<SQL
select (r ->> 'result') || ':' || coalesce(jsonb_array_length(r -> 'shifts'), 0)
  from public.set_member_contract_end('$M1', $1, gen_random_uuid(), '${3:-{\}}'::uuid[]) r;
select pg_sleep($2);
commit;
SQL
  } | psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 2>&1 | grep -v '^$' || true
}
takes() { q "select coalesce(array_agg(id), '{}')::text from public.order_takes where member_id = '$M1' and released_at is null"; }
reset_() { psql_q -c "set session_replication_role = replica; delete from public.member_contract_events where user_id = '$M1'"; }

fail=0
check() {  # $1 label, $2 got, $3 expected, $4 expected live takes
  local live bad
  live=$(q "select count(*) from public.order_takes where member_id = '$M1' and released_at is null")
  bad=$(q "select count(*) from public.order_takes k join public.partner_requests o on o.id = k.order_id
           where k.member_id = '$M1' and k.released_at is null
             and not private.order_in_contract(o.organization_id, k.member_id, o.starts_at, o.pause_ends_at)")
  if [ "$2" = "$3" ] && [ "$live" = "$4" ] && [ "$bad" = "0" ]; then
    echo "ok - $1: $2; live takes: $live, outside the contract: 0"
  else
    echo "not ok - $1: got «$2», live takes $live, outside the contract $bad; expected «$3», $4, 0"
    fail=1
  fi
}

END="date '$(day 5)'"
declare -A O
n=6
for c in 1 1s 2 2s 3a 3b; do O[$c]=$(confirm "$(day $n)"); n=$((n + 1)); done

# Case 1: the take first (held 2 s), the contract end 0.7 s later.
take "${O[1]}" 2 > "$tmp/a" & sleep 0.7; ended "$END" 0 > "$tmp/b"; wait
check "case 1 (take first, race)" "take $(cat "$tmp/a"), end $(cat "$tmp/b")" "take ok, end confirm_shifts:1" 1
a=$(take "${O[1s]}" 0); b=$(ended "$END" 0)
check "case 1s (take, then end, serial)" "take $a, end $b" "take ok, end confirm_shifts:2" 2
r=$(ended "$END" 0 "$(takes)")
check "confirmed list" "end $r" "end ok:0" 0
reset_

# Case 2: the contract end first (held 2 s), the take 0.7 s later.
ended "$END" 2 > "$tmp/a" & sleep 0.7; take "${O[2]}" 0 > "$tmp/b"; wait
check "case 2 (end first, race)" "end $(cat "$tmp/a"), take $(cat "$tmp/b")" "end ok:0, take member_not_eligible:3" 0
b=$(take "${O[2s]}" 0)
check "case 2s (end, then take, serial)" "take $b" "take member_not_eligible:3" 0
reset_

# Case 3: she confirmed a list of one shift while a second take is uncommitted.
a=$(take "${O[3a]}" 0); list=$(takes)
take "${O[3b]}" 2 > "$tmp/a" & sleep 0.7; ended "$END" 0 "$list" > "$tmp/b"; wait
check "case 3 (stale list, race)" "takes $a $(cat "$tmp/a"), end $(cat "$tmp/b")" "takes ok ok, end confirm_shifts:2" 2
exit $fail
