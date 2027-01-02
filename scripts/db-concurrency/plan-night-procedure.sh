#!/usr/bin/env bash
# TEAM-AUTOPLAN-1 R4 (ADR-249 (6), migration 0212): the night procedure `private.plan_night()` checked top-level, in
# real database sessions. pgTAP runs inside one transaction and cannot test a procedure that commits (R7: «the
# procedure check outside pgTAP»). Cases:
#   1  in a transaction block the procedure refuses its first COMMIT (2D000) and leaves nothing behind;
#   2  a fault in Testteam H's proposal (temporary trigger, this script only) gives H a `failed`/`proposal` row with no
#      line of the run, while Testteam Basel (later in team_id order) still gets its `ok` row;
#   3  a clean run: H `ok`, 7 days, lines only on days +1..+7 (Zurich), one state row per team;
#   4  a second run without change writes 0 and closes 0 (AUT-322);
#   5  Basel switched off: `team_off`, no line; Basel's organisation agent stopped: `agent_stopped`, no ledger row;
#   6  the state recorder fails for Basel (temporary trigger): H's committed row and lines stay, the run ends normally;
#   7  PLAN2 inside the procedure, one commit per case: an own synthetic team with two running cases (daily item); case
#      K2's visit insert faults (temporary trigger), K1's regenerated visits are committed, the team row says
#      `failed`/`plan2` with 1 planned and 1 failed case, and no proposal was run (AUT-332).
# Synthetic seed only (Testteam H …1a8, org …b018; Testteam Basel …1b9, org …b019). Every row the script wrote (ledger,
# lines, closures, state rows, audit) is removed again; switches and the agent state are restored; the temporary
# triggers are dropped even on failure.
# Usage: DB_URL=... plan-night-procedure.sh
set -euo pipefail
DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
H=00000000-0000-4000-a000-0000000001a8
B=00000000-0000-4000-a000-0000000001b9
ORG_B=00000000-0000-4000-b000-000000000019
ORG_P=a2180000-0000-4000-b000-000000000001
MP=a2180000-0000-4000-a000-000000000001
TP=a2180000-0000-4000-a000-000000000011
K1=a2180000-0000-4000-c000-000000000001
K2=a2180000-0000-4000-c000-000000000002
psql_q() { psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }
psql_a() { psql "$DB_URL" -X -At -v ON_ERROR_STOP=1 "$@"; }
START=$(psql_a -c "select clock_timestamp()")
TODAY=$(psql_a -c "select (private.at_zurich(private.now()))::date")
SNAP=$(psql_a -c "select coalesce(json_agg(json_build_object('t', team_id, 'e', enabled)), '[]') from public.team_day_proposal_settings where team_id in ('$H', '$B')")
AGENT_B=$(psql_a -c "select state from public.ai_agent_settings where organization_id = '$ORG_B' and agent_key = 'plan3_day_proposal'")
STOP_B=$(psql_a -c "select coalesce(quote_literal(last_stop_id::text) || '::uuid', 'null') from public.ai_agent_settings where organization_id = '$ORG_B' and agent_key = 'plan3_day_proposal'")
tmp=$(mktemp -d)

cleanup() {
  psql_q <<SQL || true
drop trigger if exists zz_r4_fault on public.ai_suggestions;
drop trigger if exists zz_r4_fault_state on public.team_plan_night_runs;
drop trigger if exists zz_r4_fault_plan2 on public.care_visits;
drop function if exists public.zz_r4_fault();
set session_replication_role = replica;
delete from public.team_plan_night_runs where team_id = '$TP';
delete from public.visit_plan_changes where case_id in ('$K1', '$K2');
delete from public.care_visits where case_id in ('$K1', '$K2');
delete from public.care_plan_items where case_id in ('$K1', '$K2');
delete from public.cases where id in ('$K1', '$K2');
delete from public.team_memberships where team_id = '$TP';
delete from public.teams where id = '$TP';
delete from public.organization_memberships where organization_id = '$ORG_P';
delete from public.audit_events where organization_id = '$ORG_P' or actor_id = '$MP';
delete from public.region_legacy_values where organization_id = '$ORG_P';
delete from public.organizations where id = '$ORG_P';
delete from auth.users where id = '$MP';
create temp table gone as select s.id from public.ai_suggestions s
  where s.team_id in ('$H', '$B') and s.agent_key = 'plan3_day_proposal' and s.created_at >= timestamptz '$START';
delete from public.day_plan_line_closures where suggestion_id in (select id from gone);
delete from public.ai_confirmations where suggestion_id in (select id from gone);
delete from public.day_plan_lines where suggestion_id in (select id from gone);
delete from public.ai_suggestions where id in (select id from gone);
delete from public.team_plan_night_runs where created_at >= timestamptz '$START';
delete from public.audit_events where occurred_at >= timestamptz '$START' and organization_id in ('00000000-0000-4000-b000-000000000018', '$ORG_B')
  and table_name in ('ai_suggestions', 'day_plan_line_closures', 'team_day_proposal_settings', 'team_plan_night_runs');
delete from public.team_day_proposal_settings where team_id in ('$H', '$B')
  and team_id not in (select (j ->> 't')::uuid from json_array_elements('$SNAP'::json) j);
update public.team_day_proposal_settings s set enabled = (j ->> 'e')::boolean
  from json_array_elements('$SNAP'::json) j where s.team_id = (j ->> 't')::uuid;
update public.ai_agent_settings set state = '$AGENT_B', last_stop_id = $STOP_B where organization_id = '$ORG_B' and agent_key = 'plan3_day_proposal';
SQL
}
trap 'cleanup; rm -rf "$tmp"' EXIT

# Fixture: both switches on (direct write, as the member command needs a JWT; the cleanup restores the snapshot).
psql_q <<SQL
set session_replication_role = replica;
insert into public.team_day_proposal_settings (organization_id, team_id, enabled, switched_on_at)
select t.organization_id, t.id, true, private.now() from public.teams t where t.id in ('$H', '$B')
  and not exists (select 1 from public.team_day_proposal_settings s where s.team_id = t.id);
update public.team_day_proposal_settings set enabled = true where team_id in ('$H', '$B');
SQL

fail=0
ok()   { echo "ok $1"; }
bad()  { echo "FAIL $1"; fail=1; }
since() { echo "created_at >= timestamptz '$1'"; }
row() { # team, since → status|failed_step|days|lines_written|lines_kept|lines_closed (newest night row)
  psql_a -c "select status || '|' || coalesce(failed_step, '-') || '|' || days || '|' || lines_written || '|' || lines_kept || '|' || lines_closed
             from public.team_plan_night_runs where team_id = '$1' and trigger = 'night' and $(since "$2")
             order by created_at desc limit 1"
}
lines_since() { # team, since → number of ledger rows written since
  psql_a -c "select count(*) from public.ai_suggestions where team_id = '$1' and agent_key = 'plan3_day_proposal' and $(since "$2")"
}
mark() { psql_a -c "select clock_timestamp()"; }

# Case 1: inside a transaction block.
T=$(mark)
set +e
psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 -c "begin; call private.plan_night(); commit;" > "$tmp/c1" 2>&1
rc=$?
set -e
n=$(psql_a -c "select count(*) from public.team_plan_night_runs where $(since "$T")")
if [ "$rc" != 0 ] && grep -q "invalid transaction termination" "$tmp/c1" && [ "$n" = 0 ]; then
  ok "case 1: in a transaction block the first COMMIT is refused (2D000), no state row"
else
  bad "case 1: rc=$rc rows=$n «$(tr '\n' ' ' < "$tmp/c1")»"
fi

# Case 2: Testteam H's proposal fails; Basel (later in team_id order) is still run and recorded.
psql_q <<SQL
create function public.zz_r4_fault() returns trigger language plpgsql as \$f\$
begin raise exception 'R4 test fault' using errcode = 'P0001'; end \$f\$;
create trigger zz_r4_fault before insert on public.ai_suggestions for each row
  when (new.team_id = '$H') execute function public.zz_r4_fault();
SQL
T=$(mark)
psql_q -c "call private.plan_night()" 2> "$tmp/c2" || bad "case 2: the procedure itself failed: $(cat "$tmp/c2")"
psql_q -c "drop trigger zz_r4_fault on public.ai_suggestions"
rh=$(row "$H" "$T"); rb=$(row "$B" "$T"); lh=$(lines_since "$H" "$T")
sq=$(psql_a -c "select failed_sqlstate from public.team_plan_night_runs where team_id = '$H' and $(since "$T")")
if [ "$rh" = "failed|proposal|0|0|0|0" ] && [ "$sq" = P0001 ] && [ "$lh" = 0 ] && [ "${rb%%|*}" = ok ]; then
  ok "case 2: H failed/proposal (P0001), no H line kept; Basel still ok ($rb)"
else
  bad "case 2: H «$rh» sqlstate «$sq» lines $lh; Basel «$rb»"
fi

# Case 3: a clean run.
T=$(mark)
psql_q -c "call private.plan_night()"
rh=$(row "$H" "$T"); lh=$(lines_since "$H" "$T")
out=$(psql_a -c "select count(*) from public.day_plan_lines where team_id = '$H' and $(since "$T")
                   and (plan_date < date '$TODAY' + 1 or plan_date > date '$TODAY' + 7)")
per=$(psql_a -c "select count(*) from public.team_plan_night_runs where $(since "$T") group by team_id having count(*) > 1" | wc -l)
IFS='|' read -r s3 f3 d3 w3 k3 c3 <<< "$rh"
if [ "$s3" = ok ] && [ "$d3" = 7 ] && [ "$w3" -ge 1 ] && [ "$w3" = "$lh" ] && [ "$out" = 0 ] && [ "$per" = 0 ]; then
  ok "case 3: H ok, 7 days, $w3 lines, all on days +1..+7, one state row per team"
else
  bad "case 3: H «$rh», ledger $lh, lines outside +1..+7: $out, teams with >1 row: $per"
fi

# Case 4: a second run without change (AUT-322).
T=$(mark)
psql_q -c "call private.plan_night()"
rh=$(row "$H" "$T"); lh=$(lines_since "$H" "$T")
IFS='|' read -r s4 f4 d4 w4 k4 c4 <<< "$rh"
if [ "$s4" = ok ] && [ "$w4" = 0 ] && [ "$c4" = 0 ] && [ "$k4" = "$w3" ] && [ "$lh" = 0 ]; then
  ok "case 4: second run writes 0, closes 0, keeps $k4"
else
  bad "case 4: H «$rh», ledger $lh (expected kept $w3)"
fi

# Case 5: Basel switched off, then its organisation's agent stopped.
psql_q -c "set session_replication_role = replica; update public.team_day_proposal_settings set enabled = false where team_id = '$B'"
T=$(mark)
psql_q -c "call private.plan_night()"
rb=$(row "$B" "$T"); lb=$(lines_since "$B" "$T")
[ "$rb" = "team_off|-|0|0|0|0" ] && [ "$lb" = 0 ] && ok "case 5a: Basel switched off → team_off, no line" \
  || bad "case 5a: Basel «$rb», ledger $lb"
psql_q -c "set session_replication_role = replica; update public.team_day_proposal_settings set enabled = true where team_id = '$B';
           update public.ai_agent_settings set state = 'stopped', last_stop_id = coalesce(last_stop_id, gen_random_uuid()) where organization_id = '$ORG_B' and agent_key = 'plan3_day_proposal'"
T=$(mark)
psql_q -c "call private.plan_night()"
rb=$(row "$B" "$T"); lb=$(lines_since "$B" "$T")
[ "$rb" = "agent_stopped|-|0|0|0|0" ] && [ "$lb" = 0 ] && ok "case 5b: agent stopped → agent_stopped, no ledger row" \
  || bad "case 5b: Basel «$rb», ledger $lb"
psql_q -c "set session_replication_role = replica; update public.ai_agent_settings set state = '$AGENT_B', last_stop_id = $STOP_B where organization_id = '$ORG_B' and agent_key = 'plan3_day_proposal'"

# Case 6: the recorder fails for Basel; H (earlier, committed) is untouched and the run ends normally.
psql_q <<SQL
create trigger zz_r4_fault_state before insert on public.team_plan_night_runs for each row
  when (new.team_id = '$B') execute function public.zz_r4_fault();
SQL
psql_q -c "set session_replication_role = replica; update public.team_day_proposal_settings set enabled = false where team_id = '$H'"
T=$(mark)
set +e
psql_q -c "call private.plan_night()" 2> "$tmp/c6"
rc=$?
set -e
psql_q -c "drop trigger zz_r4_fault_state on public.team_plan_night_runs"
rh=$(row "$H" "$T"); nb=$(psql_a -c "select count(*) from public.team_plan_night_runs where team_id = '$B' and $(since "$T")")
live=$(psql_a -c "select count(*) from public.day_plan_lines dl where dl.team_id = '$H' and dl.created_at >= timestamptz '$START'
                    and not exists (select 1 from public.day_plan_line_closures x where x.suggestion_id = dl.suggestion_id)")
if [ "$rc" = 0 ] && [ "${rh%%|*}" = team_off ] && [ "$nb" = 0 ] && [ "$live" = "$w3" ] && grep -q "state row of team" "$tmp/c6"; then
  ok "case 6: Basel's recorder fault logged, H recorded (team_off), H's $live earlier lines untouched, run ended normally"
else
  bad "case 6: rc=$rc H «$rh» Basel rows $nb live H lines $live (expected $w3) «$(tr '\n' ' ' < "$tmp/c6")»"
fi

# Case 7: PLAN2 inside the procedure, one commit per case (ADR-249 amendment 17:40, AUT-332).
psql_q <<SQL
insert into public.organizations (id, name) values ('$ORG_P', 'Synth Org R4 Nachtlauf');
insert into auth.users (id, aud, role, email) values ('$MP', 'authenticated', 'authenticated', 'r4-night-mp.fixture@navora.test');
insert into public.organization_memberships (organization_id, user_id, role) values ('$ORG_P', '$MP', 'nurse');
insert into public.teams (organization_id, id, name, region, status) values ('$ORG_P', '$TP', 'Synth Team R4 Nachtlauf', 'Basel', 'active');
insert into public.team_memberships (team_id, user_id, qualification) values ('$TP', '$MP', 'registered_nurse');
insert into public.cases (organization_id, id, name, first_name, last_name, region, status, urgency, assigned_team_id,
                          primary_nurse_id, deputy_nurse_id, needs_assessment_done_at, medical_order_status)
values ('$ORG_P', '$K1', 'Synth Nacht 1', 'Synth', 'Nacht1', 'Basel', 'laufend', 'mittel', '$TP', '$MP', null, now(), 'present'),
       ('$ORG_P', '$K2', 'Synth Nacht 2', 'Synth', 'Nacht2', 'Basel', 'laufend', 'mittel', '$TP', '$MP', null, now(), 'present');
insert into public.care_plan_items (organization_id, case_id, team_id, service, category, planned_minutes, frequency,
                                    review_date, created_by, freq_times, freq_period, window_start, window_end)
values ('$ORG_P', '$K1', '$TP', 'Synth Leistung C', 'C', 30, 'täglich', current_date + 90, '$MP', 1, 'day', '08:00', '09:00'),
       ('$ORG_P', '$K2', '$TP', 'Synth Leistung C', 'C', 30, 'täglich', current_date + 90, '$MP', 1, 'day', '14:00', '15:00');
SQL
n1=$(psql_a -c "select count(*) from public.care_visits where case_id = '$K1'")
[ "$n1" -gt 5 ] || { echo "FAIL case 7 fixture: PLAN2 generated $n1 visits for K1"; exit 1; }
# Both cases lose their generated visits (as if never generated), so the night PLAN2 must write them again.
psql_q -c "set session_replication_role = replica; delete from public.visit_plan_changes where case_id in ('$K1', '$K2');
           delete from public.care_visits where case_id in ('$K1', '$K2')"
psql_q <<SQL
create trigger zz_r4_fault_plan2 before insert on public.care_visits for each row
  when (new.case_id = '$K2') execute function public.zz_r4_fault();
SQL
T=$(mark)
set +e
psql_q -c "call private.plan_night()" 2> "$tmp/c7"
rc=$?
set -e
psql_q -c "drop trigger zz_r4_fault_plan2 on public.care_visits"
r7=$(psql_a -c "select status || '|' || coalesce(failed_step, '-') || '|' || coalesce(failed_sqlstate, '-') || '|' || cases_planned || '|' || cases_failed || '|' || days
                from public.team_plan_night_runs where team_id = '$TP' and $(since "$T")")
v1=$(psql_a -c "select count(*) from public.care_visits where case_id = '$K1'")
v2=$(psql_a -c "select count(*) from public.care_visits where case_id = '$K2'")
if [ "$rc" = 0 ] && [ "$r7" = "failed|plan2|P0001|1|1|0" ] && [ "$v1" = "$n1" ] && [ "$v2" = 0 ]; then
  ok "case 7: PLAN2 commits per case: K1 regenerated ($v1 visits), K2 rolled back alone, team row failed/plan2, no proposal"
else
  bad "case 7: rc=$rc row «$r7» K1 $v1 (expected $n1) K2 $v2 «$(grep -v '^WARNING' "$tmp/c7" | tr '\n' ' ')»"
fi

exit $fail
