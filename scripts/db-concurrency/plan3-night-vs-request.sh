#!/usr/bin/env bash
# TEAM-AUTOPLAN-1 R3 (ADR-249 (6), migration 0211): the night mode of the one PLAN3 writer against a member's request for
# the same team and day, in real, parallel database sessions (pgTAP runs in one transaction and cannot open a second one).
# Both modes take the PLAN3-15 team row lock (`for update` on team_day_proposal_settings) after the AIG1 agent check and
# before reading the open visits, so they run one after the other and never leave two live undecided lines for one visit:
#   case 1: the night run holds the lock (3 s), the request queues; the request then closes the night lines (PLAN3-15).
#   case 2: the request holds the lock (3 s), the night run queues; it then keeps the request's lines (AUT-322).
#   case 3: two night runs at once; the second keeps everything (writes 0, closes 0).
# Expected in every case: both commands succeed, no `deadlock detected`, and per visit at most one live undecided line.
# The holding session adds only pg_sleep after the real command inside its own transaction; nothing is emulated.
# Uses the synthetic seed team Testteam H (…1a8, member teamg …9d7, tomorrow's visits …5d1–…5d5) and removes every row
# it wrote (ledger, lines, closures, audit) again; the team switch is restored. Synthetic data only.
# Usage: DB_URL=... plan3-night-vs-request.sh
set -euo pipefail
DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
TEAM=00000000-0000-4000-a000-0000000001a8
ORG=00000000-0000-4000-b000-000000000018
M=00000000-0000-4000-a000-0000000009d7
psql_q() { psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }
psql_a() { psql "$DB_URL" -X -At -v ON_ERROR_STOP=1 "$@"; }
START=$(psql_a -c "select clock_timestamp()")
D=$(psql_a -c "select visit_date from public.care_visits where id = '00000000-0000-4000-a000-0000000005d1'")
HAD_ROW=$(psql_a -c "select count(*) from public.team_day_proposal_settings where team_id = '$TEAM'")
WAS_ON=$(psql_a -c "select coalesce(bool_or(enabled), false) from public.team_day_proposal_settings where team_id = '$TEAM'")
tmp=$(mktemp -d)

cleanup() {
  psql_q <<SQL
set session_replication_role = replica;
create temp table gone as select s.id from public.ai_suggestions s
  where s.team_id = '$TEAM' and s.agent_key = 'plan3_day_proposal' and s.created_at >= timestamptz '$START';
delete from public.day_plan_line_closures where suggestion_id in (select id from gone);
delete from public.ai_confirmations where suggestion_id in (select id from gone);
delete from public.day_plan_lines where suggestion_id in (select id from gone);
delete from public.ai_suggestions where id in (select id from gone);
delete from public.audit_events where occurred_at >= timestamptz '$START' and organization_id = '$ORG'
  and table_name in ('ai_suggestions', 'day_plan_line_closures', 'team_day_proposal_settings');
SQL
  if [ "$HAD_ROW" = 0 ]; then
    psql_q -c "set session_replication_role = replica; delete from public.team_day_proposal_settings where team_id = '$TEAM';"
  else
    psql_q -c "set session_replication_role = replica; update public.team_day_proposal_settings set enabled = $WAS_ON where team_id = '$TEAM';"
  fi
}
trap 'cleanup; rm -rf "$tmp"' EXIT

as_member() { # sql
  psql "$DB_URL" -X -At -v ON_ERROR_STOP=1 <<SQL
begin;
select set_config('request.jwt.claims', json_build_object('sub', '$M', 'role', 'authenticated')::text, true) is null;
select set_config('request.jwt.claim.sub', '$M', true) is null;
set local role authenticated;
$1
commit;
SQL
}
as_member "select public.set_team_day_proposal('$TEAM', true, gen_random_uuid());" > /dev/null
on=$(psql_a -c "select enabled from public.team_day_proposal_settings where team_id = '$TEAM'")
[ "$on" = t ] || { echo "fixture: Testteam H switch is not on"; exit 1; }

night() { # hold seconds
  psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 -c "begin; select private.plan3_propose('$TEAM', '$D', false, 'night') ->> 'result'; select pg_sleep($1); commit;" | grep -v '^$' | head -1
}
request() { # hold seconds
  as_member "select public.propose_day_plan('$TEAM', '$D', false, gen_random_uuid()) ->> 'result'; select pg_sleep($1);" | grep -E '^(ok|nothing_open|refused|duplicate)$' | head -1
}
live_max() { # the most live undecided lines any one visit of that day has
  psql_a -c "select coalesce(max(n), 0) from (select dl.visit_id, count(*) n from public.day_plan_lines dl
    where dl.team_id = '$TEAM' and dl.plan_date = '$D'
      and not exists (select 1 from public.ai_confirmations c where c.suggestion_id = dl.suggestion_id)
      and not exists (select 1 from public.day_plan_line_closures x where x.suggestion_id = dl.suggestion_id)
    group by dl.visit_id) s"
}

fail=0
check() { # label, file a, file b
  local ra rb mx
  ra=$(cat "$2.rc"); rb=$(cat "$3.rc"); mx=$(live_max)
  if grep -q "deadlock detected" "$2" "$3"; then
    echo "FAIL $1: 40P01 deadlock detected (rc $ra/$rb)"; grep -h -A2 "deadlock detected" "$2" "$3" | head -6; fail=1
  elif [ "$ra" != 0 ] || [ "$rb" != 0 ] || ! grep -qx ok "$2" || ! grep -qx ok "$3"; then
    echo "FAIL $1: rc $ra/$rb, results «$(tr '\n' ' ' < "$2")» «$(tr '\n' ' ' < "$3")»"; fail=1
  elif [ "$mx" -gt 1 ]; then
    echo "FAIL $1: a visit has $mx live undecided lines"; fail=1
  else
    echo "ok $1: both succeed one after the other, at most one live line per visit ($mx)"
  fi
}

# Case 1: night holds the team lock, the request queues behind it and then closes the night lines.
( set +e; night 3 > "$tmp/a1" 2>&1; echo $? > "$tmp/a1.rc" ) &
sleep 1
( set +e; request 0 > "$tmp/b1" 2>&1; echo $? > "$tmp/b1.rc" ) &
wait
check "case 1 (night first, request queued)" "$tmp/a1" "$tmp/b1"

# Case 2: the request holds the team lock, the night run queues and then keeps the request's lines.
( set +e; request 3 > "$tmp/b2" 2>&1; echo $? > "$tmp/b2.rc" ) &
sleep 1
( set +e; night 0 > "$tmp/a2" 2>&1; echo $? > "$tmp/a2.rc" ) &
wait
check "case 2 (request first, night queued)" "$tmp/b2" "$tmp/a2"
kept=$(psql_a -c "select private.plan3_propose('$TEAM', '$D', false, 'night') - 'proposal_id'")
echo "after case 2, a further night run: $kept"
echo "$kept" | grep -q '"lines": 0' && echo "$kept" | grep -q '"closed": 0' \
  || { echo "FAIL case 2: the night run after the request was not a no-op (AUT-322)"; fail=1; }

# Case 3: two night runs at once.
( set +e; night 3 > "$tmp/a3" 2>&1; echo $? > "$tmp/a3.rc" ) &
sleep 1
( set +e; night 0 > "$tmp/c3" 2>&1; echo $? > "$tmp/c3.rc" ) &
wait
check "case 3 (two night runs)" "$tmp/a3" "$tmp/c3"

exit $fail
