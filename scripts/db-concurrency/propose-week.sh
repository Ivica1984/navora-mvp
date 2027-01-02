#!/usr/bin/env bash
# TEAM-AUTOPLAN-1 R5 (migration 0213): «Woche jetzt vorschlagen» (public.propose_week) in real, parallel database
# sessions (pgTAP runs in one transaction and cannot open a second one).
#   case 1: two members of the same team press at once. The first holds its transaction (3 s); the second waits on the
#           per-team advisory lock and then meets the repeat limit: exactly one `ok` and one `too_soon`, one member row.
#   case 2: a member's week run holds the PLAN3-15 team lock (3 s), a colleague's day request (propose_day_plan) for
#           tomorrow queues: both succeed, at most one live undecided line per visit.
#   case 3: the night phase of the same team (private.plan_night_propose, trigger night) holds the team lock (3 s), a
#           member's week run queues: both succeed; the member run keeps the night lines (AUT-322: writes 0, closes 0).
# Expected in every case: no `deadlock detected`. The holding session adds only pg_sleep after the real command inside
# its own transaction; nothing is emulated. Uses the synthetic seed team Testteam H (…1a8, members teamg …9d7 and
# …9d9) and removes every row it wrote (ledger, lines, closures, state rows, audit) again; the team switch is restored.
# Synthetic data only.
# Usage: DB_URL=... propose-week.sh
set -euo pipefail
DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
TEAM=00000000-0000-4000-a000-0000000001a8
ORG=00000000-0000-4000-b000-000000000018
M1=00000000-0000-4000-a000-0000000009d7
M2=00000000-0000-4000-a000-0000000009d9
psql_q() { psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }
psql_a() { psql "$DB_URL" -X -At -v ON_ERROR_STOP=1 "$@"; }
START=$(psql_a -c "select clock_timestamp()")
TOMORROW=$(psql_a -c "select (private.at_zurich(private.now()))::date + 1")
HAD_ROW=$(psql_a -c "select count(*) from public.team_day_proposal_settings where team_id = '$TEAM'")
WAS_ON=$(psql_a -c "select coalesce(bool_or(enabled), false) from public.team_day_proposal_settings where team_id = '$TEAM'")
tmp=$(mktemp -d)

reset_rows() { # every ledger, line, closure, state and audit row this script wrote (triggers off: append-only tables)
  psql_q <<SQL
set session_replication_role = replica;
create temp table gone as select s.id from public.ai_suggestions s
  where s.team_id = '$TEAM' and s.agent_key = 'plan3_day_proposal' and s.created_at >= timestamptz '$START';
delete from public.day_plan_line_closures where suggestion_id in (select id from gone);
delete from public.ai_confirmations where suggestion_id in (select id from gone);
delete from public.day_plan_lines where suggestion_id in (select id from gone);
delete from public.ai_suggestions where id in (select id from gone);
delete from public.team_plan_night_runs where team_id = '$TEAM' and created_at >= timestamptz '$START';
delete from public.audit_events where occurred_at >= timestamptz '$START' and organization_id = '$ORG'
  and table_name in ('ai_suggestions', 'day_plan_line_closures', 'team_day_proposal_settings', 'team_plan_night_runs');
SQL
}
cleanup() {
  reset_rows
  if [ "$HAD_ROW" = 0 ]; then
    psql_q -c "set session_replication_role = replica; delete from public.team_day_proposal_settings where team_id = '$TEAM';"
  else
    psql_q -c "set session_replication_role = replica; update public.team_day_proposal_settings set enabled = $WAS_ON where team_id = '$TEAM';"
  fi
}
trap 'cleanup; rm -rf "$tmp"' EXIT

as_member() { # uid, sql
  psql "$DB_URL" -X -At -v ON_ERROR_STOP=1 <<SQL
begin;
select set_config('request.jwt.claims', json_build_object('sub', '$1', 'role', 'authenticated')::text, true) is null;
select set_config('request.jwt.claim.sub', '$1', true) is null;
set local role authenticated;
$2
commit;
SQL
}
as_member "$M1" "select public.set_team_day_proposal('$TEAM', true, gen_random_uuid());" > /dev/null
on=$(psql_a -c "select enabled from public.team_day_proposal_settings where team_id = '$TEAM'")
[ "$on" = t ] || { echo "fixture: Testteam H switch is not on"; exit 1; }

week() { # uid, hold seconds → the result word
  as_member "$1" "select public.propose_week('$TEAM', gen_random_uuid()) ->> 'result'; select pg_sleep($2);" \
    | grep -E '^(ok|too_soon|duplicate|team_off|agent_off|agent_stopped|failed)$' | head -1
}
week_counts() { # uid → lines/closed of the run
  as_member "$1" "select concat_ws(' ', r ->> 'result', 'lines=' || (r ->> 'lines'), 'closed=' || (r ->> 'closed')) from public.propose_week('$TEAM', gen_random_uuid()) r;" \
    | grep -E '^(ok|too_soon|failed)' | head -1
}
request() { # uid, hold seconds
  as_member "$1" "select public.propose_day_plan('$TEAM', '$TOMORROW', false, gen_random_uuid()) ->> 'result'; select pg_sleep($2);" \
    | grep -E '^(ok|nothing_open|refused|duplicate)$' | head -1
}
night() { # hold seconds
  psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1 -c "begin; select private.plan_night_propose(gen_random_uuid(), '$TEAM', 'night', clock_timestamp(), 0, 0, null) ->> 'result'; select pg_sleep($1); commit;" | grep -v '^$' | head -1
}
live_max() {
  psql_a -c "select coalesce(max(n), 0) from (select dl.visit_id, count(*) n from public.day_plan_lines dl
    where dl.team_id = '$TEAM' and dl.plan_date = '$TOMORROW'
      and not exists (select 1 from public.ai_confirmations c where c.suggestion_id = dl.suggestion_id)
      and not exists (select 1 from public.day_plan_line_closures x where x.suggestion_id = dl.suggestion_id)
    group by dl.visit_id) s"
}
deadlock() { grep -q "deadlock detected" "$@"; }

fail=0

# Case 1: two members at once.
( set +e; week "$M1" 3 > "$tmp/a1" 2>&1; echo $? > "$tmp/a1.rc" ) &
sleep 1
( set +e; week "$M2" 0 > "$tmp/b1" 2>&1; echo $? > "$tmp/b1.rc" ) &
wait
rows=$(psql_a -c "select count(*) from public.team_plan_night_runs where team_id = '$TEAM' and trigger = 'member' and created_at >= timestamptz '$START'")
if deadlock "$tmp/a1" "$tmp/b1"; then echo "FAIL case 1: 40P01"; fail=1
elif [ "$(cat "$tmp/a1")" = ok ] && [ "$(cat "$tmp/b1")" = too_soon ] && [ "$rows" = 1 ]; then
  echo "ok case 1 (two members at once): first ok, second too_soon after the first committed, 1 member row"
else
  echo "FAIL case 1: results «$(tr '\n' ' ' < "$tmp/a1")» «$(tr '\n' ' ' < "$tmp/b1")», member rows $rows"; fail=1
fi
reset_rows

# Case 2: a week run holds the team lock, a colleague's day request queues.
( set +e; week "$M1" 3 > "$tmp/a2" 2>&1; echo $? > "$tmp/a2.rc" ) &
sleep 1
( set +e; request "$M2" 0 > "$tmp/b2" 2>&1; echo $? > "$tmp/b2.rc" ) &
wait
mx=$(live_max)
if deadlock "$tmp/a2" "$tmp/b2"; then echo "FAIL case 2: 40P01"; fail=1
elif [ "$(cat "$tmp/a2")" = ok ] && grep -qxE 'ok|nothing_open' "$tmp/b2" && [ "$mx" -le 1 ]; then
  echo "ok case 2 (week run first, day request queued): both succeed, at most one live line per visit ($mx)"
else
  echo "FAIL case 2: results «$(tr '\n' ' ' < "$tmp/a2")» «$(tr '\n' ' ' < "$tmp/b2")», live max $mx"; fail=1
fi
reset_rows

# Case 3: the team's night phase holds the team lock, a member's week run queues and keeps every night line.
( set +e; night 3 > "$tmp/a3" 2>&1; echo $? > "$tmp/a3.rc" ) &
sleep 1
( set +e; week_counts "$M1" > "$tmp/b3" 2>&1; echo $? > "$tmp/b3.rc" ) &
wait
if deadlock "$tmp/a3" "$tmp/b3"; then echo "FAIL case 3: 40P01"; fail=1
elif [ "$(cat "$tmp/a3")" = ok ] && [ "$(cat "$tmp/b3")" = "ok lines=0 closed=0" ]; then
  echo "ok case 3 (night first, week run queued): both succeed, the week run keeps every night line (AUT-322)"
else
  echo "FAIL case 3: results «$(tr '\n' ' ' < "$tmp/a3")» «$(tr '\n' ' ' < "$tmp/b3")»"; fail=1
fi

exit $fail
