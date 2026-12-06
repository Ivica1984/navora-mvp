#!/usr/bin/env bash
# PROBE (do not merge) · TEAM-AUTOPLAN-1 night run at Swiss scale (founder request 2026-12-07 00:30, live session:
# «es wird viele Teams in der Schweiz geben»). Measures `call private.plan_night()` (migration 0212) on a synthetic
# platform of TEAMS teams, so the follow-up proposal to `po` rests on numbers instead of an assumption.
#
# Why a fixture: supabase/seed.sql holds no case with a structured care plan item (freq_period not null), so the night
# run plans nothing there; the 13–18 ms of `navora-plan2-daily` on navora-staging say nothing about many teams.
#
# Fixture (synthetic only, every id derived from md5 of a «r4scale» key, names «Synth …»):
#   ORGS = ceil(TEAMS / TEAMS_PER_ORG) organisations, agent `plan3_day_proposal` on, every team switched on;
#   per team MEMBERS registered nurses (no absence) and CASES active cases, every fourth case without a primary nurse
#   (so PLAN2 leaves its visits open and the PLAN3 week proposal has lines to write); per case one daily item (morning window),
#   every second case a second daily item (evening window). Items are inserted with triggers off, so night 1 is the
#   first night of a newly connected platform (PLAN2 writes the whole four-week window) and night 2 is a normal night.
#
# Output (stdout, one line per fact): total wall time per night, PLAN2 and proposal share, per-team duration_ms
# (p50, p95, max) from team_plan_night_runs, rows per status, and the top functions by self time
# (pg_stat_user_functions over funcid; needs track_functions = all, LEARNINGS 2026-11-25 ORDER-F1).
# Red condition (exit 1): a team without its `ok` night row after a night (the run did not reach it or failed it).
# The time budget itself is NOT asserted: «the proposal is ready in the morning» has no agreed clock time yet; the
# extrapolation in the report is labelled as an estimate.
#
# Usage: DB_URL=... TEAMS=50 scripts/db-load/plan-night-scale.sh      (removes its fixture again on exit)
set -euo pipefail
DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
TEAMS="${TEAMS:-50}"
TEAMS_PER_ORG="${TEAMS_PER_ORG:-10}"
MEMBERS="${MEMBERS:-10}"
CASES="${CASES:-40}"
psql_q() { psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }
psql_a() { psql "$DB_URL" -X -At -v ON_ERROR_STOP=1 "$@"; }

cleanup() {
  psql_q <<'SQL' || true
set session_replication_role = replica;
create temp table so as select id from public.organizations where name like 'Synth r4scale %';
create temp table st as select id from public.teams where organization_id in (select id from so);
create temp table sc as select id from public.cases where organization_id in (select id from so);
delete from public.day_plan_line_closures where organization_id in (select id from so);
delete from public.day_plan_lines where organization_id in (select id from so);
delete from public.ai_suggestions where organization_id in (select id from so);
delete from public.team_plan_night_runs where organization_id in (select id from so);
delete from public.visit_plan_changes where case_id in (select id from sc);
delete from public.care_visits where case_id in (select id from sc);
delete from public.care_plan_items where case_id in (select id from sc);
delete from public.cases where id in (select id from sc);
delete from public.team_day_proposal_settings where team_id in (select id from st);
delete from public.team_memberships where team_id in (select id from st);
delete from public.teams where id in (select id from st);
delete from public.ai_agent_settings where organization_id in (select id from so);
delete from public.organization_memberships where organization_id in (select id from so);
delete from public.audit_events where organization_id in (select id from so);
delete from public.region_legacy_values where organization_id in (select id from so);
delete from public.organizations where id in (select id from so);
delete from auth.users where email like 'r4scale-%@navora.test';
SQL
}
trap cleanup EXIT
cleanup

t0=$(date +%s.%N)
psql_q -v teams="$TEAMS" -v tpo="$TEAMS_PER_ORG" -v members="$MEMBERS" -v cases="$CASES" <<'SQL'
set session_replication_role = replica;
create temp table p as select :teams::int as teams, :tpo::int as tpo, :members::int as members, :cases::int as cases;
create temp table o as
  select g as o, md5('r4scale-org-' || g)::uuid as id from p, generate_series(1, ceil(p.teams::numeric / p.tpo)::int) g;
create temp table t as
  select g as t, md5('r4scale-team-' || g)::uuid as id, (select id from o where o.o = ((g - 1) / p.tpo) + 1) as org
  from p, generate_series(1, p.teams) g;
create temp table m as
  select t.t, k, md5('r4scale-member-' || t.t || '-' || k)::uuid as id, t.id as team, t.org
  from t, p, generate_series(1, p.members) k;
create temp table c as
  select t.t, k, md5('r4scale-case-' || t.t || '-' || k)::uuid as id, t.id as team, t.org,
         md5('r4scale-member-' || t.t || '-' || (1 + (k % (select members from p))))::uuid as primary_nurse
  from t, p, generate_series(1, p.cases) k;

insert into public.organizations (id, name) select id, 'Synth r4scale ' || o from o;
insert into auth.users (id, aud, role, email)
  select id, 'authenticated', 'authenticated', 'r4scale-' || t || '-' || k || '@navora.test' from m;
insert into public.organization_memberships (organization_id, user_id, role) select org, id, 'nurse' from m;
insert into public.teams (organization_id, id, name, region, status)
  select org, id, 'Synth r4scale Team ' || t, 'Basel', 'active' from t;
insert into public.team_memberships (team_id, user_id, qualification) select team, id, 'registered_nurse' from m;
insert into public.ai_agent_settings (organization_id, agent_key, state, stop_share, stop_min_proposals, stop_window_days,
                                      switched_on_by, switched_on_at, on_version, on_provider, on_region)
  select o.id, d.key, 'on', 50, 10, 30, (select m.id from m where m.org = o.id order by m.t, m.k limit 1),
         private.now() - interval '1 day', d.version, d.provider, d.region
  from o, public.ai_agent_definitions d where d.key = 'plan3_day_proposal';
insert into public.team_day_proposal_settings (organization_id, team_id, enabled, switched_on_at)
  select org, id, true, private.now() - interval '1 day' from t;
insert into public.cases (organization_id, id, name, first_name, last_name, region, status, urgency, assigned_team_id,
                          primary_nurse_id, needs_assessment_done_at, medical_order_status)
  select org, id, 'Synth r4scale ' || t || '-' || k, 'Synth', 'Fall' || k, 'Basel', 'laufend', 'mittel', team,
         case when k % 4 = 0 then null else primary_nurse end, now(), 'present' from c;
-- One daily morning item per case, a second daily evening item for every second case (windows spread over the day).
insert into public.care_plan_items (organization_id, case_id, team_id, service, category, planned_minutes, frequency,
                                    review_date, created_by, freq_times, freq_period, window_start, window_end)
  select org, id, team, 'Synth Leistung Morgen', 'C', 30, 'täglich', current_date + 90, primary_nurse, 1, 'day',
         make_time(7 + (k % 4), (k % 2) * 30, 0), make_time(8 + (k % 4), (k % 2) * 30, 0) from c
  union all
  select org, id, team, 'Synth Leistung Abend', 'B', 20, 'täglich', current_date + 90, primary_nurse, 1, 'day',
         make_time(17 + (k % 3), 0, 0), make_time(18 + (k % 3), 0, 0) from c where k % 2 = 0;
SQL
t1=$(date +%s.%N)
echo "fixture: teams=$TEAMS orgs=$(( (TEAMS + TEAMS_PER_ORG - 1) / TEAMS_PER_ORG )) members/team=$MEMBERS cases/team=$CASES items=$(psql_a -c "select count(*) from public.care_plan_items i join public.cases c on c.id = i.case_id join public.organizations o on o.id = c.organization_id where o.name like 'Synth r4scale %'") built in $(printf '%.1f' "$(echo "$t1 - $t0" | bc)") s"

fail=0
night() { # $1 label
  psql_q -c "select pg_stat_reset()" > /dev/null
  local a b
  a=$(date +%s.%N)
  psql_q -c "call private.plan_night()" 2> /dev/null
  b=$(date +%s.%N)
  echo "night $1: wall $(printf '%.1f' "$(echo "$b - $a" | bc)") s for $TEAMS teams ($(printf '%.0f' "$(echo "($b - $a) * 1000 / $TEAMS" | bc -l)") ms per team)"
  psql_a -F ' ' <<SQL
with r as (
  select r.* from public.team_plan_night_runs r join public.organizations o on o.id = r.organization_id
  where o.name like 'Synth r4scale %' and r.trigger = 'night'
    and r.created_at = (select max(x.created_at) from public.team_plan_night_runs x where x.team_id = r.team_id and x.trigger = 'night'))
select 'night $1: rows ' || count(*) || ', ok ' || count(*) filter (where status = 'ok')
       || ', failed ' || count(*) filter (where status = 'failed')
       || ', per-team ms p50 ' || percentile_disc(0.5) within group (order by duration_ms)
       || ' p95 ' || percentile_disc(0.95) within group (order by duration_ms) || ' max ' || max(duration_ms)
       || ', lines written ' || sum(lines_written) || ' kept ' || sum(lines_kept) || ' closed ' || sum(lines_closed)
       || ', not_found ' || sum(not_found) || ', cases planned ' || sum(cases_planned)
from r;
select 'night $1: visits in window ' || count(*) from public.care_visits v join public.cases c on c.id = v.case_id
  join public.organizations o on o.id = c.organization_id where o.name like 'Synth r4scale %';
select 'night $1: top self ms ' || string_agg(x, '; ' order by s desc) from (
  select f.schemaname || '.' || f.funcname || ' ' || round(f.self_time)::text || ' (' || f.calls || ' calls)' as x, f.self_time as s
  from pg_stat_user_functions f order by f.self_time desc limit 8) y;
SQL
  local missing
  missing=$(psql_a -c "select count(*) from public.teams t join public.organizations o on o.id = t.organization_id
    where o.name like 'Synth r4scale %' and not exists (select 1 from public.team_plan_night_runs r where r.team_id = t.id
      and r.trigger = 'night' and r.status = 'ok' and r.first_day = (private.at_zurich(private.now()))::date + 1)")
  if [ "$missing" = 0 ]; then echo "ok night $1: every team has its ok row for tomorrow"; else echo "FAIL night $1: $missing teams without an ok row"; fail=1; fi
}
night 1
night 2
exit $fail
