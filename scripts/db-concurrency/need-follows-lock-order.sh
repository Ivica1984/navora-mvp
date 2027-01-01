#!/usr/bin/env bash
# AG-2 AUT-484 (migration 0262; contract docs/engineering/contract-drafts/AG-2.md): a care need changed by Operations
# (update_case_intake, care_needs) crossing a team's acceptance of the same case (decide_matching_request), in real,
# parallel database sessions (pgTAP runs in one transaction and cannot open a second session).
#
# decide_matching_request locks the matching request, writes its team_decisions row, then writes the case row.
# update_case_intake takes the case row and, since 0262, writes the open request's copy. Written in that order it was a
# lock cycle: 40P01. Since 0262 update_case_intake locks the open request before the case row (the order of
# decide_matching_request and close_case).
# No timing guess: session G holds an uncommitted team_decisions row with the idempotency key of the acceptance, so the
# acceptance (A) holds the request lock and waits on G. Then the intake edit (B) starts. G rolls back only once it SEES B
# waiting on a lock (pg_stat_activity); A then goes on to the case row.
#   case 1:  the cycle above. Expected: both `ok`, no deadlock; the accepted request keeps the list the team accepted
#            (no mark), the case carries the new list.
#   case 1s: serial control on a second case: the intake edit first (the open request follows, with its mark), then
#            the acceptance.
# Commits its own synthetic rows in Testorganisation S (two referrals, their cases and requests) and removes them again.
# Synthetic data only. Usage: DB_URL=... need-follows-lock-order.sh
set -euo pipefail
DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
ORG=00000000-0000-4000-b000-000000000019
OPS=00000000-0000-4000-a000-0000000009e5     # seed: opsbs (operations)
NURSE=00000000-0000-4000-a000-0000000009e6   # seed: pflegebs (Testteam Basel)
TAG=nfl$$
q() { psql "$DB_URL" -X -At -v ON_ERROR_STOP=1 -c "$1"; }
psql_q() { psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }
as_user() { echo "set local request.jwt.claims to '{\"sub\":\"$1\",\"role\":\"authenticated\"}'; set local role authenticated;"; }
START=$(q "select clock_timestamp()")
tmp=$(mktemp -d)
TEAM=$(q "select id from public.teams where organization_id = '$ORG' and name = 'Testteam Basel'")
[ -n "$TEAM" ] || { echo "fixture: seed team «Testteam Basel» not found"; exit 1; }

cleanup() {
  psql_q <<SQL || true
set session_replication_role = replica;
do \$\$
declare ids uuid[] := array(select id from public.cases where organization_id = '$ORG' and last_name like 'SynthNFL%');
        t record;
begin
  delete from public.team_decisions where case_id = any (ids);
  delete from public.match_candidates where matching_request_id in (select id from public.matching_requests where case_id = any (ids));
  delete from public.matching_requests where case_id = any (ids);
  for t in select c.table_name from information_schema.columns c join information_schema.tables x
             on x.table_schema = c.table_schema and x.table_name = c.table_name
           where c.table_schema = 'public' and c.column_name = 'case_id' and x.table_type = 'BASE TABLE'
             and c.table_name not in ('team_decisions', 'matching_requests', 'cases') loop
    execute format('delete from public.%I where case_id = any (\$1)', t.table_name) using ids;
  end loop;
  delete from public.change_log where entity_table = 'cases' and entity_id = any (ids::text[]);
  delete from public.cases where id = any (ids);
  delete from public.partner_requests where organization_id = '$ORG' and request_title like 'Synth NFL %';
end \$\$;
delete from public.audit_events where occurred_at >= timestamptz '$START' and organization_id = '$ORG' and actor_id in ('$OPS', '$NURSE');
SQL
}
trap 'cleanup; rm -rf "$tmp"' EXIT
cleanup

# Fixture: a phone referral with one service, converted by Operations; the case is ready and its team search opens.
make_case() { # title, last name → case id
  psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 >/dev/null <<SQL
begin;
$(as_user "$OPS")
select public.record_partner_request('$ORG', 'Spital NFL', 'Spital', 'Basel-Stadt', null, 'mittel', null, '$1',
  'Synthetischer Bedarf', array['Grundpflege'], gen_random_uuid(), 'referrer_stated', null);
select public.convert_partner_request((select id from public.partner_requests where request_title = '$1'), 'Synth', '$2', true,
  jsonb_build_object('residence_municipality', 'Basel', 'residence_canton', 'BS', 'insurer_name', 'Testkasse',
    'insurance_type', 'KVG', 'requested_start', (private.now() at time zone 'Europe/Zurich')::date + 1,
    'medical_order_status', 'requested'), gen_random_uuid());
commit;
SQL
  q "select id from public.cases where organization_id = '$ORG' and last_name = '$2'"
}
C1=$(make_case 'Synth NFL Fall 1' 'SynthNFL1')
C2=$(make_case 'Synth NFL Fall 2' 'SynthNFL2')
Q1=$(q "select id from public.matching_requests where case_id = '$C1' and status = 'open'")
Q2=$(q "select id from public.matching_requests where case_id = '$C2' and status = 'open'")
[ -n "$Q1" ] && [ -n "$Q2" ] || { echo "fixture: no open team search for the two cases"; exit 1; }

accept() { # request id, idempotency key, application name
  psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 <<SQL
begin;
set application_name = '$3';
$(as_user "$NURSE")
select public.decide_matching_request('$1', '$TEAM', 'accept', null, '$2');
commit;
SQL
}
change_need() { # case id, application name
  psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 <<SQL
begin;
set application_name = '$2';
$(as_user "$OPS")
select public.update_case_intake('$1', '{"care_needs": ["Grundpflege", "Wundpflege"]}'::jsonb, gen_random_uuid(), 'Synthetischer Grund') ->> 'result';
commit;
SQL
}
wait_for() { # sql that must become true; label
  local n=0
  until [ "$(q "$1")" = "t" ]; do
    n=$((n + 1)); if [ "$n" -gt 1500 ]; then echo "FAIL fixture: $2 was never seen"; return 1; fi
    sleep 0.02
  done
}

fail=0
# Case 1 ---------------------------------------------------------------------------------------------------------------------
K=$(q "select gen_random_uuid()")
psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 > "$tmp/g" 2>&1 <<SQL &
begin;
insert into public.team_decisions (organization_id, matching_request_id, case_id, team_id, decision, reason_code, actor_id, idempotency_key)
values ('$ORG', '$Q2', '$C2', '$TEAM', 'decline', 'capacity', '$NURSE', '$K');
set application_name = '${TAG}_g_hold';
do \$\$
declare t0 timestamptz := clock_timestamp();
begin
  loop
    perform pg_stat_clear_snapshot();
    exit when exists (select 1 from pg_stat_activity where application_name = '${TAG}_b' and wait_event_type = 'Lock')
           or exists (select 1 from pg_stat_activity where application_name = '${TAG}_b' and state = 'idle in transaction');
    if clock_timestamp() - t0 > interval '30 seconds' then raise exception 'hold: session B was never seen'; end if;
    perform pg_sleep(0.02);
  end loop;
end \$\$;
rollback;
SQL
gpid=$!
wait_for "select exists (select 1 from pg_stat_activity where application_name = '${TAG}_g_hold')" "session G holding the key"
( set +e; accept "$Q1" "$K" "${TAG}_a" > "$tmp/a" 2>&1; echo $? > "$tmp/a.rc" ) &
wait_for "select exists (select 1 from pg_stat_activity where application_name = '${TAG}_a' and wait_event_type = 'Lock')" \
  "the acceptance waiting on G (request locked)"
( set +e; change_need "$C1" "${TAG}_b" > "$tmp/b" 2>&1; echo $? > "$tmp/b.rc" ) &
wait
if grep -q "hold: session B was never seen" "$tmp/g"; then echo "FAIL case 1: session G never saw the intake edit"; cat "$tmp/g"; fail=1; fi
ra=$(cat "$tmp/a.rc"); rb=$(cat "$tmp/b.rc")
if grep -q "deadlock detected" "$tmp/a" "$tmp/b"; then
  echo "FAIL case 1: 40P01 deadlock detected (acceptance rc=$ra, intake edit rc=$rb)"; grep -h -A2 "deadlock detected" "$tmp/a" "$tmp/b" | head -6; fail=1
elif [ "$ra" != 0 ] || [ "$rb" != 0 ] || ! grep -qx ok "$tmp/a" || ! grep -qx ok "$tmp/b"; then
  echo "FAIL case 1: acceptance rc=$ra, intake edit rc=$rb"; cat "$tmp/a" "$tmp/b"; fail=1
else
  state=$(q "select m.status || ' ' || array_to_string(m.required_services, '+') || ' ' || (m.required_services_changed_at is null)
                    || ' ' || array_to_string(c.care_needs, '+')
               from public.matching_requests m join public.cases c on c.id = m.case_id where m.id = '$Q1'")
  if [ "$state" = "accepted Grundpflege true Grundpflege+Wundpflege" ]; then
    echo "ok case 1 (cycle): acceptance and intake edit both succeed; the accepted request keeps its list, the case has the new one"
  else
    echo "FAIL case 1: state «$state», expected «accepted Grundpflege true Grundpflege+Wundpflege»"; fail=1
  fi
fi

# Case 1s, serial control ----------------------------------------------------------------------------------------------------
rb=$(change_need "$C2" "${TAG}_s1" 2>&1 || true)
s1=$(q "select m.status || ' ' || array_to_string(m.required_services, '+') || ' ' || m.required_services_source || ' '
               || (m.required_services_changed_at is not null) from public.matching_requests m where m.id = '$Q2'")
ra=$(accept "$Q2" "$(q "select gen_random_uuid()")" "${TAG}_s2" 2>&1 || true)
if [ "$rb" = ok ] && [ "$ra" = ok ] && [ "$s1" = "open Grundpflege+Wundpflege operations_entered true" ]; then
  echo "ok case 1s (serial control): the open request follows the changed need with its mark, then the team accepts"
else
  echo "FAIL case 1s: intake edit «$rb», state after it «$s1», acceptance «$ra»"; fail=1
fi

exit $fail
