#!/usr/bin/env bash
# TAP-LOCK-ORDER (CGR-360, hazard H-01; migration 0233, ADR-256; red first #2660): two people act on one shift at the same
# moment, in two real, parallel database sessions. Nothing may be lost to a deadlock.
#   Before 0233 an absence locked her person lock (`order_take_member:`) first, then the visit row, the take row or the order
#   row. A tap (depart_visit) locks the visit row first and then her person lock, «Ich kann nicht», an acknowledgement and
#   the minute job lock the order row first. PostgreSQL then ended one of the two.
# Pairs, each with the first command reaching the row (a) 0.3 s and (b) 1.7 s after the other began to wait, because the
# session whose 1 s deadlock timer fires first is the one that is ended (`cra`, gate of #2625). So without the fix every
# pair loses the other command in (a) and the first one in (b):
#   take     absence × tap on the visit of a take           · case    absence × tap on an ordinary planned case visit
#   named    absence × «Ich kann nicht»                     · lapse   absence × the minute job for unacknowledged takes
#   ack      absence × she acknowledges the take            · close   absence × a colleague closes the case
#   access   end of her access × her tap                    · remove  removal from the team × her tap
#   contract contract end × her tap                         · endnamed contract end × «Ich kann nicht»
#   rows     as close, with two of her visits whose stored order is neither their date nor their id order; a fix of
#            record_absence alone leaves it red
#   closes   two cases closed at once whose visits name the same two persons in opposite stored order
#   first …  the other order: the tap, «Ich kann nicht» or the acknowledgement holds its rows before the command begins
#   moved    a colleague reschedules the visit she taps. Guards the fix: the order of every path is rows, then persons
#            (ADR-249, 0215); a tap that takes the person lock first turns it red
# TAP-LOCK-ORDER-F1 (CGR-367; migration 0234): two rows of one person, stored with ids against their time, so a command that
# locks by id and one that locks by time each hold what the other needs next. In all but «lapse2» a third session holds the
# row with the lower id until both wait; the commands run unchanged.
#   lapse2   absence × the minute job with two of her takes due, both outcomes
#   downgrade … end of her access, her contract end or a closure of her case × her qualification is lowered
#   untimed  as downgrade access, with two visits of one day without a time of day: only the id is left to order them
#   list     absence × a colleague confirms a ticked list of older proposals for two visits that are hers by now
# Expected, every case: no deadlock; the absence, end, removal and closure are saved; the other command gets a normal
# answer. The values are those of the two commands one after the other. At the end, over all cases: no released take has a
# visit under way, and no live take lies inside a recorded absence unless its visit is under way.
# The gap is made by fixture triggers that sleep only in a session that sets their setting; the commands run unchanged. The
# triggers are dropped at the end. The clock of the tap pairs is pinned to 10:00 of the visit's day (seeded test clock), as
# in visit-step-absence.sh. Commits its own synthetic fixture rows (fixed ids, Testorganisation S) and removes them again;
# the admission switch of that organisation is restored. Synthetic data only.
# Usage: DB_URL=... tap-lock-order.sh
set -euo pipefail
DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
ORG=00000000-0000-4000-b000-000000000019
ACC=00000000-0000-4000-b0e4-0000000000ac
CLIENT=00000000-0000-4000-a000-0000000009e8   # seed: kundebs
T1=00000000-0000-4000-b0e4-000000000001
M1=00000000-0000-4000-a0e4-000000000001   # the carer
M2=00000000-0000-4000-a0e4-000000000002   # a colleague, who names her
ADM=00000000-0000-4000-a0e4-000000000009  # an administrator of the organisation
member() { echo "00000000-0000-4000-a0e4-00000000000$1"; }  # 3 to 6: access or membership ends, 7: second person of the closed cases, 8: contract ends, a to c: lowered
ALL="'$M1', '$M2', '$(member 3)', '$(member 4)', '$(member 5)', '$(member 6)', '$(member 7)', '$(member 8)', '$(member a)', '$(member b)', '$(member c)', '$ADM'"
AGENT=plan3_day_proposal
C1=00000000-0000-4000-b0e4-0000000000c1
psql_q() { psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }
q() { psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 -c "$1"; }
START=$(q "select clock_timestamp()")
SWITCH=$(q "select coalesce((select enabled::text from public.team_admission_settings where organization_id = '$ORG'), 'none')")
[ "$(q "select state from public.ai_agent_settings where organization_id = '$ORG' and agent_key = '$AGENT'")" = on ] \
  || { echo "not ok - fixture: the seed no longer switches on the day-proposal agent in Testorganisation S"; exit 1; }
tmp=$(mktemp -d)

cleanup() {
  psql_q <<SQL
set session_replication_role = replica;
set client_min_messages = warning;
drop trigger if exists zz_tap_lock_probe_gap on public.member_absences;
drop trigger if exists zz_tap_lock_probe_gap on public.order_takes;
drop trigger if exists zz_tap_lock_probe_gap on public.care_visits;
drop trigger if exists zz_tap_lock_probe_row_gap on public.visit_status_notes;
drop function if exists private.tap_lock_probe_gap();
delete from public.ai_confirmations where team_id = '$T1';
delete from public.ai_suggestions where team_id = '$T1';
delete from public.visit_status_notes where visit_id in (select id from public.care_visits where team_id = '$T1');
delete from public.visit_events where visit_id in (select id from public.care_visits where team_id = '$T1');
delete from public.visit_activities where visit_id in (select id from public.care_visits where team_id = '$T1');
delete from public.visit_plan_changes where team_id = '$T1';
delete from public.absence_releases where absence_id in (select id from public.member_absences where user_id in ($ALL));
delete from public.member_absences where user_id in ($ALL);
delete from public.care_visits where team_id = '$T1';
delete from public.order_take_prices where team_id = '$T1';
delete from public.order_takes where order_id in (select id from public.partner_requests where client_account_id = '$ACC');
delete from public.order_declines where order_id in (select id from public.partner_requests where client_account_id = '$ACC');
delete from public.order_offers where order_id in (select id from public.partner_requests where client_account_id = '$ACC');
delete from public.order_exclusions where order_id in (select id from public.partner_requests where client_account_id = '$ACC');
delete from public.partner_requests where client_account_id = '$ACC';
delete from public.case_lifecycle_events where case_id in (select id from public.cases where assigned_team_id = '$T1');
delete from public.member_contract_events where user_id in ($ALL);
delete from public.team_admission_settings where organization_id = '$ORG' and '$SWITCH' = 'none';
update public.team_admission_settings set enabled = ('$SWITCH' = 'true') where organization_id = '$ORG';
delete from public.member_access_events where user_id in ($ALL);
delete from public.change_log where actor_id in ($ALL);
delete from public.cases where assigned_team_id = '$T1';
delete from public.member_qualification_evidence where user_id in ($ALL);
delete from public.team_memberships where team_id = '$T1';
delete from public.team_service_postcodes where team_id = '$T1';
delete from public.teams where id = '$T1';
delete from public.organization_memberships where user_id in ($ALL);
delete from public.client_account_members where client_account_id = '$ACC';
delete from public.client_accounts where id = '$ACC';
delete from auth.users where id in ($ALL);
delete from public.audit_events where occurred_at >= timestamptz '$START'
  and (organization_id = '$ORG' or actor_id in ('$CLIENT', $ALL));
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
insert into auth.users (id, aud, role, email)
  select u, 'authenticated', 'authenticated', 'tap-lock-race-' || right(u::text, 1) || '.fixture@navora.test'
  from unnest(array['$(member 3)', '$(member 4)', '$(member 5)', '$(member 6)', '$(member 7)', '$(member 8)', '$ADM']::uuid[]) u;
insert into public.organization_memberships (organization_id, user_id, role)
  select '$ORG', u, 'nurse' from unnest(array['$(member 3)', '$(member 4)', '$(member 5)', '$(member 6)', '$(member 7)', '$(member 8)']::uuid[]) u;
insert into public.organization_memberships (organization_id, user_id, role) values ('$ORG', '$ADM', 'admin');
insert into public.team_admission_settings (organization_id, enabled, updated_by) values ('$ORG', true, '$ADM')
  on conflict (organization_id) do update set enabled = true;
insert into public.team_memberships (team_id, user_id, qualification)
  select '$T1', u, 'care_assistant' from unnest(array['$(member 3)', '$(member 4)', '$(member 5)', '$(member 6)', '$(member 7)', '$(member 8)']::uuid[]) u;
insert into public.member_qualification_evidence (organization_id, user_id, requirement, grade, state, synthetic, valid_until)
  select '$ORG', u, 'grade', 'fage_efz', 'verified', true, null
  from unnest(array['$(member 3)', '$(member 4)', '$(member 5)', '$(member 6)', '$(member 7)', '$(member 8)']::uuid[]) u;
insert into auth.users (id, aud, role, email)
  select u, 'authenticated', 'authenticated', 'tap-lock-race-' || right(u::text, 1) || '.fixture@navora.test'
  from unnest(array['$(member a)', '$(member b)', '$(member c)']::uuid[]) u;
insert into public.organization_memberships (organization_id, user_id, role)
  select '$ORG', u, 'nurse' from unnest(array['$(member a)', '$(member b)', '$(member c)']::uuid[]) u;
insert into public.team_memberships (team_id, user_id, qualification)
  select '$T1', u, 'registered_nurse' from unnest(array['$(member a)', '$(member b)', '$(member c)']::uuid[]) u;
insert into public.member_qualification_evidence (organization_id, user_id, requirement, grade, state, synthetic, valid_until)
  select '$ORG', u, 'grade', 'fage_efz', 'verified', true, null from unnest(array['$(member a)', '$(member b)', '$(member c)']::uuid[]) u;
insert into public.cases (organization_id, id, name, first_name, last_name, region, status, urgency, assigned_team_id,
                          needs_assessment_done_at, medical_order_status)
values ('$ORG', '$C1', 'Synth Sperrfolge', 'Synth', 'Sperrfolge', 'Basel', 'laufend', 'mittel', '$T1', now(), 'present');
SQL

psql_q <<'SQL'
create function private.tap_lock_probe_gap() returns trigger language plpgsql security definer set search_path = '' as $f$
declare
  gap text := tg_argv[0];  -- the setting that makes this trigger sleep, once
begin
  perform pg_sleep(coalesce(nullif(current_setting(gap, true), ''), '0')::float);
  perform set_config(gap, '0', true);
  return new;
end $f$;
create trigger zz_tap_lock_probe_gap after insert on public.member_absences for each row execute function private.tap_lock_probe_gap('navora.probe_gap');
create trigger zz_tap_lock_probe_gap before update on public.order_takes for each statement execute function private.tap_lock_probe_gap('navora.probe_gap');
-- close_case only: after the person lock of its first visit; and with the first visit row locked, before the second
-- (its notes are inserted before the visits change, and the foreign key check of each note locks that visit's row).
create trigger zz_tap_lock_probe_gap after update on public.care_visits for each row execute function private.tap_lock_probe_gap('navora.probe_close_gap');
create trigger zz_tap_lock_probe_row_gap after insert on public.visit_status_notes for each row execute function private.tap_lock_probe_gap('navora.probe_row_gap');
SQL

day() { q "select (((now() + interval '$1 days') at time zone 'Europe/Zurich')::date)"; }
session() {  # $1 user, $2 day or '' → the opening lines of a signed-in transaction, its clock pinned to 10:00 of the day
  echo "begin;"
  [ -z "$2" ] || echo "select set_config('navora.test_now', (((date '$2') + time '10:00') at time zone 'Europe/Zurich')::text, true) \\g /dev/null"
  echo "set local request.jwt.claims to '{\"sub\":\"$1\",\"role\":\"authenticated\"}';"
  echo "set local role authenticated;"
}
confirm() {  # $1 day, $2 start (14:00), $3 end (18:00) → order id
  { session "$CLIENT" ""; cat <<SQL
select public.confirm_client_order('$ACC', date '$1', time '${2:-14:00}', time '${3:-18:00}', '4102', 'fage_efz', array['C1'],
  array['C1'], null, gen_random_uuid()) ->> 'order_id';
commit;
SQL
  } | psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1
}
take() {  # $1 order, $2 who takes it for the carer, $3 the carer (M1) → result
  { session "$2" ""; cat <<SQL
select coalesce((r ->> 'reason') || coalesce(':' || (r ->> 'step'), ''), r ->> 'result')
  from public.take_order('$1', '$T1', '${3:-$M1}', gen_random_uuid()) r;
commit;
SQL
  } | psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1
}
tap() {  # $1 visit, $2 day, $3 the carer (M1), $4 seconds to hold the rows → ok | rejected | the error
  { session "${3:-$M1}" "$2"; cat <<SQL
select public.depart_visit('$1', gen_random_uuid());
select pg_sleep(${4:-0});
commit;
SQL
  } | psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 2>&1 | grep -v '^$' || true
}
cannot() {  # $1 order, $2 the carer (M1), $3 seconds to hold → ok | reason | the error
  { session "${2:-$M1}" ""; cat <<SQL
select coalesce(r ->> 'reason', r ->> 'result') from public.release_named_take('$1', gen_random_uuid()) r;
select pg_sleep(${3:-0});
commit;
SQL
  } | psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 2>&1 | grep -v '^$' || true
}
ack() {  # $1 order, $2 seconds to hold → ok | reason | the error
  { session "$M1" ""; cat <<SQL
select coalesce(r ->> 'reason', r ->> 'result') from public.acknowledge_take('$1', gen_random_uuid()) r;
select pg_sleep(${2:-0});
commit;
SQL
  } | psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 2>&1 | grep -v '^$' || true
}
ended() {  # $1 access|remove|contract, $2 the carer, $3 day (pins the clock, not for contract), $4 gap → result | the error (by the administrator)
  local pin="$3" call="public.end_member_access('$2', 'employment_ended', gen_random_uuid())"
  [ "$1" = access ] || call="public.remove_team_member('$T1', '$2', 'Probe Sperrfolge', gen_random_uuid())"
  if [ "$1" = contract ]; then  # the last day before the shift, confirming her live takes as the screen does
    pin=""; call="public.set_member_contract_end('$2', date '$3' - 1, gen_random_uuid(), '$(q "select coalesce(array_agg(id), '{}')
      from public.order_takes where member_id = '$2' and released_at is null and not private.take_visit_under_way(id)")'::uuid[])"; fi
  { session "$ADM" "$pin"; cat <<SQL
select set_config('navora.probe_gap', '$4', true) \g /dev/null
select $call ->> 'result';
commit;
SQL
  } | psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 2>&1 | grep -v '^$' || true
}
close_() {  # $1 case, $2 name of the gap setting, $3 gap → ok | the error (by the colleague)
  { session "$M2" ""; cat <<SQL
select set_config('$2', '$3', true) \g /dev/null
select public.close_case('$1', 'goal_reached', null, gen_random_uuid());
commit;
SQL
  } | psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 2>&1 | grep -v '^$' || true
}
new_case() { q "insert into public.cases (organization_id, name, first_name, last_name, region, status, urgency, assigned_team_id,
                  needs_assessment_done_at, medical_order_status)
                values ('$ORG', 'Synth Abschluss', 'Synth', 'Abschluss', 'Basel', 'laufend', 'mittel', '$T1', now(), 'present') returning id"; }
visit() {  # $1 case, $2 person, $3 day, $4 time, $5 id or '' → visit id
  q "insert into public.care_visits (id, organization_id, case_id, team_id, responsible_user_id, visit_date, time_start, services_provided,
       billable, status, planned_minutes_c) values (coalesce(nullif('${5:-}', '')::uuid, gen_random_uuid()), '$ORG', '$1', '$T1', '$2', date '$3', time '$4', array['Grundpflege'],
       false, 'planned', 30) returning id"; }
stored() { q "select string_agg(right(responsible_user_id::text, 1), ',' order by ctid) from public.care_visits where case_id = '$1'"; }
stored_case() {  # $1 day, $2 person, $3 time, $4 person, $5 time → a case with two visits, the first one stored first
  # close_case meets the rows in their physical order, and a table with free space may store a later row further ahead.
  # One statement for both rows: with a connection per row, each new one is sent to the next page with free space, and with
  # two such pages the rows landed in the wrong order 20 times out of 20 (db job 153196223276).
  local c i
  for i in $(seq 1 20); do
    c=$(new_case)
    psql_q -c "insert into public.care_visits (organization_id, case_id, team_id, responsible_user_id, visit_date, time_start, services_provided,
        billable, status, planned_minutes_c)
      select '$ORG', '$c', '$T1', x.who, date '$1', x.t, array['Grundpflege'], false, 'planned', 30
      from (values (1, '$2'::uuid, time '$3'), (2, '$4'::uuid, time '$5')) x (n, who, t) order by x.n"
    if [ "$(stored "$c")" = "${2: -1},${4: -1}" ]; then echo "$c"; return; fi
    q "delete from public.care_visits where case_id = '$c'" > /dev/null
  done
  echo "not ok - fixture: no case with the stored order $2, $4" >&2; return 1
}
no_end() { psql_q -c "set session_replication_role = replica; delete from public.member_contract_events where user_id in ('$(member 8)', '$(member b)')"; }
lapse() {  # $1 order, $2 gap after its first row → number of takes the minute job let lapse | the error (clock: the order's latest cover time)
  psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 <<SQL 2>&1 | grep -v '^$' || true
begin;
select set_config('navora.test_now', (private.order_latest_cover_at('$1') + interval '1 minute')::text, true) \g /dev/null
select set_config('navora.probe_gap', '${2:-0}', true) \g /dev/null
select private.lapse_unacknowledged_takes();
commit;
SQL
}
absent() {  # $1 day, $2 pinned day or '', $3 seconds between her person lock and the row, $4 from (13:00) → ok | the error
  { session "$M1" "$2"; cat <<SQL
select set_config('navora.probe_gap', '$3', true) \g /dev/null
select public.record_absence('$T1', null, date '$1', date '$1', time '${4:-13:00}', time '19:00', gen_random_uuid()) ->> 'result';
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
lowered() {  # $1 person → ok | the error (the administrator lowers her qualification)
  { session "$ADM" ""; cat <<SQL
select public.set_member_qualification('$T1', '$1', 'care_assistant', 'Probe Sperrfolge', gen_random_uuid());
commit;
SQL
  } | psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 2>&1 | grep -v '^$' || true
}
ticked() {  # $1, $2 suggestions → confirmed n, refused with … | the error (a colleague confirms the list)
  { session "$M2" ""; cat <<SQL
select 'confirmed ' || (r ->> 'confirmed') || ', refused ' || jsonb_array_length(r -> 'refused')
  from public.confirm_suggestions(array['$1', '$2']::uuid[], gen_random_uuid()) r;
commit;
SQL
  } | psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 2>&1 | grep -v '^$' || true
}
hold() { q "begin; select 1 from public.care_visits where id = '$1' for update; select pg_sleep(1.5); commit" > /dev/null; }
two_visits() {  # $1 case, $2 person, $3 day, $4 pair number, $5 and $6 times of the visit with the higher and the lower id ('' = no time)
  local hi lo i  # the higher id is stored first and, with times, is the earlier visit; 20 minutes are B tasks (nurse only)
  hi=$(printf '00000000-0000-4000-c0e4-0000000%03d02' "$4"); lo=$(printf '00000000-0000-4000-c0e4-0000000%03d01' "$4")
  # Without a time of day the rows are read in their stored order, and free space may reverse it: repeat until it fits.
  for i in $(seq 1 20); do
    psql_q -c "set session_replication_role = replica;
      insert into public.care_visits (id, organization_id, case_id, team_id, responsible_user_id, visit_date, time_start, services_provided,
        billable, status, planned_minutes_b, planned_minutes_c)
      select x.id, '$ORG', '$1', '$T1', '$2', date '$3', x.t, array['Grundpflege'], false, 'planned', 20, 30
      from (values (1, '$hi'::uuid, nullif('$5', '')::time), (2, '$lo'::uuid, nullif('$6', '')::time)) x (n, id, t) order by x.n"
    if [ "$(q "select (select ctid from public.care_visits where id = '$hi') < (select ctid from public.care_visits where id = '$lo')")" = t ]; then
      echo "$hi $lo"; return; fi
    q "delete from public.care_visits where id in ('$hi', '$lo')" > /dev/null
  done
  echo "not ok - fixture: two visits never stored with the higher id first" >&2; return 1
}
pair_state() { q "select string_agg(case when responsible_user_id is null then 'free' else 'hers' end || ' ' || status, ', ' order by id desc)
                  from public.care_visits where id in ('$1', '$2')"; }
short() { if grep -q 'deadlock detected' "$1"; then echo "DEADLOCK"; else tr '\n' ' ' < "$1" | sed 's/ *$//'; fi; }

fail=0
check() {  # $1 label, $2 got, $3 expected, $4 state, $5 expected state
  if [ "$2" = "$3" ] && [ "$4" = "$5" ]; then echo "ok - $1: $2; $4"; else
    echo "not ok - $1: got «$2», state «$4»; expected «$3», «$5»"; fail=1; fi
}
take_state() { q "select coalesce(k.release_reason, 'live') || ' / ' || coalesce(v.status, 'no visit') from public.order_takes k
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
           false, 'planned', 30) returning id")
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

  d=$(day $n); n=$((n + 1)); o=$(confirm "$d"); r=$(take "$o" "$M2")
  [ "$r" = ok ] || { echo "not ok - fixture ack $g: $r"; exit 1; }
  absent "$d" "" "$s" > "$tmp/a" & sleep 0.5; ack "$o" > "$tmp/b"; wait
  check "ack $g (she acknowledges)" "absence $(short "$tmp/a"), acknowledge $(short "$tmp/b")" "absence ok, acknowledge no_live_take" \
        "$(take_state "$o")" "step_3 / no visit"

  for kind in access remove contract; do
    case $kind$g in accessa) who=$(member 3);; accessb) who=$(member 4);; removea) who=$(member 5);; removeb) who=$(member 6);; *) who=$(member 8); no_end;; esac
    why=step_0; [ $kind = contract ] && why=step_3
    d=$(day $n); n=$((n + 1)); o=$(confirm "$d"); r=$(take "$o" "$who" "$who")
    v=$(q "select v.id from public.care_visits v join public.order_takes k on k.id = v.order_take_id where k.order_id = '$o'")
    [ "$r" = ok ] && [ -n "$v" ] || { echo "not ok - fixture $kind $g: $r «$v»"; exit 1; }
    ended $kind "$who" "$d" "$s" > "$tmp/a" & sleep 0.5; tap "$v" "$d" "$who" > "$tmp/b"; wait
    check "$kind $g (tap on a take's visit)" "$kind $(short "$tmp/a"), tap $(short "$tmp/b")" "$kind ok, tap rejected" \
          "$(take_state "$o")" "$why / cancelled"
  done

  no_end; d=$(day $n); n=$((n + 1)); o=$(confirm "$d"); r=$(take "$o" "$M2" "$(member 8)")
  [ "$r" = ok ] || { echo "not ok - fixture endnamed $g: $r"; exit 1; }
  ended contract "$(member 8)" "$d" "$s" > "$tmp/a" & sleep 0.5; cannot "$o" "$(member 8)" > "$tmp/b"; wait
  check "endnamed $g (contract end, «Ich kann nicht»)" "contract $(short "$tmp/a"), release $(short "$tmp/b")" \
        "contract ok, release no_live_take" "$(take_state "$o")" "step_3 / no visit"

  d=$(day $n); n=$((n + 1)); c=$(new_case); v=$(visit "$c" "$M1" "$d" 14:00)
  absent "$d" "" "$s" > "$tmp/a" & sleep 0.5; close_ "$c" navora.probe_close_gap 0 > "$tmp/b"; wait
  check "close $g (a colleague closes the case)" "absence $(short "$tmp/a"), close $(short "$tmp/b")" "absence ok, close ok" \
        "$(case_state "$v")" "free / cancelled"
done

# The other order: her tap holds the visit row and her person lock for a second when the command of the administrator begins.
# A shift she has started is never released: her access and her membership stay (the existing refusal), the contract end is
# saved and the shift under way is kept (CGR-244).
for kind in access remove contract; do
  who=$(member 8); no_end; d=$(day $n); n=$((n + 1)); o=$(confirm "$d"); r=$(take "$o" "$who" "$who")
  v=$(q "select v.id from public.care_visits v join public.order_takes k on k.id = v.order_take_id where k.order_id = '$o'")
  [ "$r" = ok ] && [ -n "$v" ] || { echo "not ok - fixture first $kind: $r «$v»"; exit 1; }
  tap "$v" "$d" "$who" 1.2 > "$tmp/b" & sleep 0.5; ended $kind "$who" "$d" 0 > "$tmp/a"; wait
  want=has_visit_in_progress; [ $kind = contract ] && want=ok
  check "first $kind (her tap is first)" "$kind $(short "$tmp/a"), tap $(short "$tmp/b")" "$kind $want, tap ok" \
        "$(take_state "$o")" "live / on_the_way"
  # The visit ends, so the next case starts without a visit in progress.
  psql_q -c "set session_replication_role = replica; update public.care_visits set status = 'completed' where id = '$v'"
done

d=$(day $n); n=$((n + 1)); o=$(confirm "$d"); r=$(take "$o" "$M2"); [ "$r" = ok ] || { echo "not ok - fixture first named: $r"; exit 1; }
cannot "$o" "$M1" 1.2 > "$tmp/b" & sleep 0.5; absent "$d" "" 0 > "$tmp/a"; wait
check "first named («Ich kann nicht» is first)" "absence $(short "$tmp/a"), release $(short "$tmp/b")" "absence ok, release ok" \
      "$(q "select release_reason from public.order_takes where order_id = '$o' order by taken_at limit 1")" "member_cannot"

d=$(day $n); n=$((n + 1)); o=$(confirm "$d"); r=$(take "$o" "$M2"); [ "$r" = ok ] || { echo "not ok - fixture first ack: $r"; exit 1; }
ack "$o" 1.2 > "$tmp/b" & sleep 0.5; absent "$d" "" 0 > "$tmp/a"; wait
check "first ack (she acknowledges first)" "absence $(short "$tmp/a"), acknowledge $(short "$tmp/b")" "absence ok, acknowledge ok" \
      "$(take_state "$o")" "step_3 / cancelled"

# «rows»: the case holds two of her visits, the later one (and higher id) stored first. close_case has locked the first row and not yet the second.
d=$(day $n); n=$((n + 1)); c=$(new_case); v=$(visit "$c" "$M1" "$d" 15:00 00000000-0000-4000-c0e4-000000000002)
visit "$c" "$M1" "$d" 14:00 00000000-0000-4000-c0e4-000000000001 > /dev/null
close_ "$c" navora.probe_row_gap 0.8 > "$tmp/b" & sleep 0.5; absent "$d" "" 0 > "$tmp/a"; wait
check "rows (close, absence over two visits)" "absence $(short "$tmp/a"), close $(short "$tmp/b")" "absence ok, close ok" \
      "$(case_state "$v")" "hers / cancelled"

# «closes»: two cases, the same two persons, stored in opposite order. Both commands have locked their first person.
d=$(day $n); n=$((n + 1)); M7=$(member 7)
c=$(stored_case "$d" "$M1" 08:00 "$M7" 08:00); c2=$(stored_case "$d" "$M7" 11:00 "$M1" 11:00)
echo "# closes: stored order $(stored "$c") and $(stored "$c2")"
close_ "$c" navora.probe_close_gap 0.8 > "$tmp/a" & sleep 0.3; close_ "$c2" navora.probe_close_gap 0.8 > "$tmp/b"; wait
check "closes (two cases at once)" "first $(short "$tmp/a"), second $(short "$tmp/b")" "first ok, second ok" \
      "$(q "select string_agg(distinct lifecycle, ',') from public.cases where id in ('$c', '$c2')")" "closed"

# «moved»: another session holds her person lock for 1.5 s, so both commands queue: the tap first, then the reschedule.
d=$(day $n)
v=$(q "insert into public.care_visits (organization_id, case_id, team_id, responsible_user_id, visit_date, time_start, time_end, services_provided,
         billable, status, planned_minutes_c) values ('$ORG', '$C1', '$T1', '$M1', date '$d', time '14:00', time '14:30', array['Grundpflege'],
         false, 'planned', 30) returning id")
q "begin; select pg_advisory_xact_lock(hashtextextended('order_take_member:$M1', 0)); select pg_sleep(1.5); commit" > /dev/null &
sleep 0.4; tap "$v" "$d" > "$tmp/a" & sleep 0.9; moved "$v" "$d" > "$tmp/b"; wait
check "moved (tap, reschedule)" "tap $(short "$tmp/a"), reschedule $(short "$tmp/b")" "tap ok, reschedule rejected" "$(case_state "$v")" "hers / on_the_way"

n=$((n + 1))
# «lapse2»: the minute job holds the order that starts first (the higher id) and wants the second; the absence, 0.5 s later,
# takes both. Gap 0.8: the absence would be ended, gap 2.2: the job.
for gap in a:0.8 b:2.2; do
  g=${gap%%:*}; s=${gap##*:}; o=""
  for i in $(seq 1 12); do
    d=$(day $n); n=$((n + 1)); o=$(confirm "$d" 11:00 13:00); o2=$(confirm "$d" 14:00 18:00)
    if [[ "$o" > "$o2" ]]; then break; fi; o=""
  done
  [ -n "$o" ] || { echo "not ok - fixture lapse2 $g: no pair of orders with ids against their start"; exit 1; }
  r="$(take "$o" "$M2") $(take "$o2" "$M2")"; [ "$r" = "ok ok" ] || { echo "not ok - fixture lapse2 $g: $r"; exit 1; }
  lapse "$o2" "$s" > "$tmp/b" & sleep 0.5; absent "$d" "" 0 10:00 > "$tmp/a"; wait
  check "lapse2 $g (minute job, two takes due)" "absence $(short "$tmp/a"), lapse $(short "$tmp/b")" "absence ok, lapse 2" \
        "$(q "select string_agg(release_reason, ',') from public.order_takes where order_id in ('$o', '$o2') and member_id = '$M1'")" \
        "not_acknowledged,not_acknowledged"
done

# «downgrade» and «untimed»: the first command waits for the held row, then the administrator lowers her qualification.
pair=0
for kind in access contract close untimed; do
  case $kind in access) who=$(member a);; untimed) who=$(member c);; *) who=$(member b);; esac
  no_end; t1=08:00; t2=10:00; [ $kind = untimed ] && { t1=""; t2=""; }
  psql_q -c "set session_replication_role = replica; update public.team_memberships set qualification = 'registered_nurse' where user_id = '$who'"
  d=$(day $n); n=$((n + 1)); pair=$((pair + 1)); c=$(new_case); read -r hi lo <<< "$(two_visits "$c" "$who" "$d" $pair "$t1" "$t2")"
  hold "$lo" & sleep 0.3
  case $kind in
    close) close_ "$c" navora.probe_close_gap 0 > "$tmp/a" & ;;
    untimed) ended access "$who" "" 0 > "$tmp/a" & ;;
    *) ended $kind "$who" "$([ $kind = contract ] && echo "$d")" 0 > "$tmp/a" & ;;
  esac
  sleep 0.4; lowered "$who" > "$tmp/b"; wait
  want="free planned, free planned"; [ $kind = close ] && want="hers cancelled, hers cancelled"
  check "downgrade $kind (her qualification is lowered)" "$kind $(short "$tmp/a"), downgrade $(short "$tmp/b")" "$kind ok, downgrade ok" \
        "$(pair_state "$hi" "$lo"); $(q "select qualification from public.team_memberships where user_id = '$who'")" "$want; care_assistant"
done

# «list»: two proposals for visits that she has taken over since; the list locks both visits before it looks at them.
d=$(day $n); n=$((n + 1)); pair=$((pair + 1)); c=$(new_case); read -r hi lo <<< "$(two_visits "$c" "$M1" "$d" $pair 14:00 16:00)"
psql_q -c "set session_replication_role = replica;
  insert into public.ai_suggestions (id, proposal_id, organization_id, team_id, case_id, agent_key, agent_version, field, entity_type,
                                     entity_id, input_refs, proposed_value)
  select v.id, gen_random_uuid(), v.organization_id, v.team_id, v.case_id, d.key, d.version, f.field, 'care_visits', v.id, jsonb_build_array(jsonb_build_object('table', 'care_visits', 'id', v.id)),
         to_jsonb('$M2'::text)
  from public.care_visits v, public.ai_agent_definitions d join public.ai_agent_fields f on f.agent_key = d.key and f.class = 'schedule'
  where v.id in ('$hi', '$lo') and d.key = '$AGENT'"
hold "$lo" & sleep 0.3; absent "$d" "" 0 > "$tmp/a" & sleep 0.4; ticked "$hi" "$lo" > "$tmp/b"; wait
check "list (a ticked list of proposals)" "absence $(short "$tmp/a"), list $(short "$tmp/b")" "absence ok, list confirmed 0, refused 2" \
      "$(pair_state "$hi" "$lo")" "free planned, free planned"

bad=$(q "select count(*) from public.order_takes k join public.care_visits v on v.order_take_id = k.id
         where k.team_id = '$T1' and k.released_at is not null and v.status in ('on_the_way', 'started', 'paused')")
inside=$(q "select count(*) from public.order_takes k join public.partner_requests o on o.id = k.order_id
            join public.member_absences a on a.user_id = k.member_id and a.withdrawn_at is null
             and a.starts_at < o.ends_at and a.ends_at > o.starts_at
            where k.team_id = '$T1' and k.released_at is null and not private.take_visit_under_way(k.id)")
check "over all cases" "released takes with a visit under way $bad, live takes inside an absence $inside" \
      "released takes with a visit under way 0, live takes inside an absence 0" "-" "-"
exit $fail
