-- TEAM-AUTOPLAN-2 W5 (migration 0252; founder FE-175; contract draft docs/engineering/contract-drafts/TEAM-AUTOPLAN-2.md;
-- `aia` AUT-345, AUT-352, AUT-353): PLAN3-7 counts only a member's fresh request as a team request. A closure records
-- what closed the line (request, run, absence_end); a run's closures and an absence end's closures are counted apart in
-- plan3_team_measures, never as a request; a closure recorded before 0252 (source null) stays counted as before.
-- All data synthetic (seed.sql Testorganisation H: teamg …9d7, registered nurse of Testteam H …1a8; tomorrow's open
-- visits …5d1 to …5d5). No AI service is called. Fixed rules only.
begin;
create extension if not exists pgtap with schema extensions;

select plan(19);

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;
create function pg_temp.teamg() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000009d7'::uuid $$;
create function pg_temp.team() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000001a8'::uuid $$;
create function pg_temp.vis(s text) returns uuid language sql immutable as $$ select ('00000000-0000-4000-a000-0000000005' || s)::uuid $$;
create function pg_temp.k(n int) returns uuid language sql immutable as $$
  select ('a2600000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create temp table d0 as select visit_date as d from public.care_visits where id = '00000000-0000-4000-a000-0000000005d1';
create function pg_temp.d() returns date language sql stable as $$ select d from d0 $$;
create function pg_temp.cmd(p_sql text) returns jsonb language plpgsql as $$
declare r jsonb;
begin
  perform pg_temp.act_as(pg_temp.teamg()::text);
  execute 'set local role authenticated';
  execute format('select to_jsonb(x) from (%s) s(x)', p_sql) into r;
  execute 'reset role';
  return r;
end $$;
create function pg_temp.measures() returns jsonb language plpgsql as $$
declare r jsonb;
begin
  perform pg_temp.act_as(pg_temp.teamg()::text);
  execute 'set local role authenticated';
  select to_jsonb(m) into r from public.plan3_team_measures((private.at_zurich(private.now()))::date) m
  where m.team_id = pg_temp.team();
  execute 'reset role';
  return jsonb_build_object('requests_closing', r -> 'requests_closing', 'lines_closed', r -> 'lines_closed',
                            'run_lines_closed', r -> 'run_lines_closed',
                            'absence_end_lines_closed', r -> 'absence_end_lines_closed');
end $$;
create function pg_temp.ask(key int) returns jsonb language sql as $$
  select pg_temp.cmd(format('select public.propose_day_plan(%L, %L, false, %L)', pg_temp.team(), pg_temp.d(), pg_temp.k(key))) $$;
create function pg_temp.bad_source() returns text language plpgsql as $$
begin
  insert into public.day_plan_line_closures (suggestion_id, organization_id, team_id, plan_date, closed_by_proposal_id,
                                             closure_source)
  select dl.suggestion_id, dl.organization_id, dl.team_id, dl.plan_date, gen_random_uuid(), 'member'
  from public.day_plan_lines dl where dl.team_id = pg_temp.team() limit 1;
  return 'none';
exception when others then
  return sqlstate;
end $$;
-- W5-F1 (migration 0254): a closure without a source is refused (fail closed), never counted as a request.
create function pg_temp.null_source() returns text language plpgsql as $$
begin
  insert into public.day_plan_line_closures (suggestion_id, organization_id, team_id, plan_date, closed_by_proposal_id)
  select pg_temp.open_line(0), '00000000-0000-4000-b000-000000000018', pg_temp.team(), pg_temp.d(), gen_random_uuid();
  return 'none';
exception when others then
  return sqlstate;
end $$;
create function pg_temp.by_source() returns jsonb language sql stable as $$
  select coalesce(jsonb_object_agg(coalesce(x.closure_source, 'null'), x.n), '{}')
  from (select z.closure_source, count(*)::int as n from public.day_plan_line_closures z where z.team_id = pg_temp.team()
        group by z.closure_source) x $$;
-- An undecided, unclosed line of the team (oldest first), for the direct fixture rows below.
create function pg_temp.open_line(n int) returns uuid language sql stable as $$
  select dl.suggestion_id from public.day_plan_lines dl
  where dl.team_id = pg_temp.team()
    and not exists (select 1 from public.ai_confirmations c where c.suggestion_id = dl.suggestion_id)
    and not exists (select 1 from public.day_plan_line_closures z where z.suggestion_id = dl.suggestion_id)
  order by dl.created_at, dl.suggestion_id offset n limit 1 $$;

-- Shape ---------------------------------------------------------------------------------------------------------------------
select is((select data_type || '/' || is_nullable from information_schema.columns
           where table_schema = 'public' and table_name = 'day_plan_line_closures' and column_name = 'closure_source'),
  'text/YES', 'W5: day_plan_line_closures.closure_source is a nullable text (null only before 0252)');
select ok((select pg_get_triggerdef(t.oid) like '%''closure_source''%' from pg_trigger t
           where t.tgrelid = 'public.day_plan_line_closures'::regclass and t.tgname = 'audit_day_plan_line_closures'),
  'W5: the closure''s audit row carries its source');
select is((select class from private.audit_value_classes where table_name = 'day_plan_line_closures' and key = 'closure_source'),
  'code', 'W5: the source is classified as a code value (no person, no free text)');
-- Every function that writes a closure names its source in the same statement (a new writer cannot silently count as a
-- request). Read from the live catalogue.
select is((select coalesce(string_agg(p.oid::regprocedure::text, ', ' order by 1), '')
           from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname in ('public', 'private')
             and p.prosrc ~* 'insert\s+into\s+public\.day_plan_line_closures'
             and exists (select 1 from regexp_matches(p.prosrc, 'insert\s+into\s+public\.day_plan_line_closures\s*\(([^)]*)\)', 'gi') m
                         where m[1] !~ 'closure_source')),
  '', 'W5: every function inserting into day_plan_line_closures writes closure_source');

-- A member's fresh request: its closures are 'request' -------------------------------------------------------------------
select is((select coalesce(r ->> 'result', r #>> '{}') from (select pg_temp.cmd(format(
             'select public.set_team_day_proposal(%L, true, %L)', pg_temp.team(), pg_temp.k(1))) as r) s), 'ok',
  'fixture: a member of Testteam H switches the day proposal on (PLAN3-10)');
select is(pg_temp.ask(2) ->> 'result', 'ok', 'fixture: a first request proposes the day');
select is(pg_temp.ask(3) ->> 'closed', '5', 'fixture: a second request closes the five lines of the first');
select is(pg_temp.by_source(), '{"request": 5}'::jsonb, 'W5: a member''s fresh request records its closures as request');
select is(pg_temp.bad_source(), '23514', 'W5: a source other than request, run or absence_end is refused (check)');

-- A run (mode night: night run, «Woche jetzt vorschlagen», proposal after an absence): its closures are 'run' ---------------
-- Visit …5d5 gets a responsible nurse by hand, so the run no longer proposes it and closes its undecided line.
update public.care_visits set responsible_user_id = pg_temp.teamg() where id = pg_temp.vis('d5');
create temp table run1 as select private.plan3_propose(pg_temp.team(), pg_temp.d(), false, 'night') as r;
select ok((select (r ->> 'closed')::int >= 1 from run1),
  'fixture: a night-mode run closes at least the line whose visit now has a nurse');
select is(pg_temp.by_source(), jsonb_build_object('request', 5, 'run', (select (r ->> 'closed')::int from run1)),
  'W5: a run records every closure it made as run, none as a request');

-- An absence end (change_absence R5; its own path is pgTAP 226) and a pre-0252 row, written directly as fixtures ----------
insert into public.day_plan_line_closures (suggestion_id, organization_id, team_id, plan_date, closed_by_proposal_id, closure_source)
select pg_temp.open_line(0), '00000000-0000-4000-b000-000000000018', pg_temp.team(), pg_temp.d(), gen_random_uuid(), 'absence_end';
-- W5-F1 (0254): from now on a closure without a source fails closed. The constraint is NOT VALID on purpose: the
-- closures recorded before 0252 keep their null. The pre-0252 row below can only be written with the guard lifted, so
-- it is lifted inside this test transaction (rolled back at the end) and put back exactly as the migration defined it.
create temp table guard as
  select c.conname::text as name, pg_get_constraintdef(c.oid) as def, c.convalidated as validated
  from pg_constraint c
  where c.conrelid = 'public.day_plan_line_closures'::regclass and c.conname = 'day_plan_line_closures_closure_source_required';
select is((select (def, validated)::text from guard), '("CHECK ((closure_source IS NOT NULL)) NOT VALID",f)',
  'W5-F1: closure_source is required for new closures (check constraint, NOT VALID: old rows are not re-checked)');
select is(pg_temp.null_source(), '23514', 'W5-F1: a closure written without a source is refused (check violation)');
alter table public.day_plan_line_closures drop constraint day_plan_line_closures_closure_source_required;
insert into public.day_plan_line_closures (suggestion_id, organization_id, team_id, plan_date, closed_by_proposal_id)
select pg_temp.open_line(0), '00000000-0000-4000-b000-000000000018', pg_temp.team(), pg_temp.d(), gen_random_uuid();
do $$ begin
  execute format('alter table public.day_plan_line_closures add constraint %I %s', (select name from guard), (select def from guard));
end $$;
select is(pg_temp.null_source(), '23514',
  'W5-F1: the guard goes back on over a closure without a source (the staging state: pre-0252 rows) and refuses again');
select is(pg_temp.by_source(), jsonb_build_object('request', 5, 'run', (select (r ->> 'closed')::int from run1),
                                                  'absence_end', 1, 'null', 1),
  'fixture: one absence-end closure and one closure without a source (as recorded before 0252)');

-- PLAN3-7 --------------------------------------------------------------------------------------------------------------------
select is(pg_temp.measures(),
  jsonb_build_object('requests_closing', 2, 'lines_closed', 6, 'run_lines_closed', (select (r ->> 'closed')::int from run1),
                     'absence_end_lines_closed', 1),
  'W5: only the request (5 lines) and the pre-0252 row (1 line, as before) count as requests; run and absence end apart');
select is((select count(*)::int from unnest(
             (select proargnames from pg_proc where oid = 'public.plan3_team_measures(date)'::regprocedure)) u(a)
           where a ~ '(user|actor|member|person|confirmer|_by)$'), 0,
  'W5: no output column of plan3_team_measures names a person (team level only)');
select is((select string_agg(a, ',' order by o) from unnest(
             (select proargnames from pg_proc where oid = 'public.plan3_team_measures(date)'::regprocedure)) with ordinality u(a, o)
           where o > 27),                                                     -- p_month, then 26 outputs of 0116
  'run_lines_closed,absence_end_lines_closed', 'W5: plan3_team_measures adds exactly the two counts after the 0116 columns');
select ok(not has_function_privilege('anon', 'public.plan3_team_measures(date)', 'execute')
          and has_function_privilege('authenticated', 'public.plan3_team_measures(date)', 'execute'),
  'W5: execute unchanged (authenticated, never anon)');

select * from finish();
rollback;
