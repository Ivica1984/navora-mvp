-- TEAM-AUTOPLAN-1 R6 week strip reader (brief docs/agents/briefs/TEAM-AUTOPLAN-1.md R6; migration 0214
-- `public.team_week_plan`). Synthetic data only (seed.sql Testorganisation H: teamg …9d7, bezugg …9d8, …9d9 members of
-- Testteam H …1a8; Testteam Basel …1b9 member pflegebs …9e6; pflege …902 of Testorganisation A; kundebs …9e8 a client
-- account member only). No AI service is called. Every read runs as role authenticated, so the grant is checked too.
begin;
create extension if not exists pgtap with schema extensions;

select plan(20);

create function pg_temp.team() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000001a8'::uuid $$;
create function pg_temp.today() returns date language sql stable as $$ select (private.at_zurich(private.now()))::date $$;
-- A statement as a signed-in person (role authenticated); its jsonb result, or the SQLSTATE.
create function pg_temp.as_user(uid text, q text) returns jsonb language plpgsql as $$
declare r jsonb; st text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', uid, true);
  execute 'set local role authenticated';
  begin
    execute q into r;
  exception when others then
    get stacked diagnostics st = returned_sqlstate;
  end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);
  return coalesce(r, jsonb_build_object('sqlstate', st));
end $$;
-- The week as a person reads it: [[day offset, open, not found, decided], …].
create function pg_temp.week(uid text) returns jsonb language sql as $$
  select pg_temp.as_user(uid, format(
    'select coalesce(jsonb_agg(jsonb_build_array(w.plan_date - %L::date, w.open_lines, w.not_found, w.decided) order by w.plan_date), ''[]'')
     from public.team_week_plan(%L) w', pg_temp.today(), pg_temp.team())) $$;
-- The same counts from public.day_plan, one call per day (the reading the strip must match).
create function pg_temp.week_by_day_plan(uid text) returns jsonb language sql as $$
  select jsonb_agg(pg_temp.as_user(uid, format(
    'select jsonb_build_array(%s,
       count(*) filter (where d.decision = ''open'' and d.not_found_reason is null),
       count(*) filter (where d.decision = ''open'' and d.not_found_reason is not null),
       count(*) filter (where d.decision <> ''open''))
     from public.day_plan(%L, %L) d', g, pg_temp.team(), pg_temp.today() + g)) order by g)
  from generate_series(1, 7) g $$;

-- Fixture: Testteam H switched on (direct row; the member command is tested in 109), then a member runs the week (R5).
insert into public.team_day_proposal_settings (organization_id, team_id, enabled, switched_on_at)
select t.organization_id, t.id, true, private.now() from public.teams t where t.id = pg_temp.team()
  and not exists (select 1 from public.team_day_proposal_settings s where s.team_id = t.id);
update public.team_day_proposal_settings set enabled = true where team_id = pg_temp.team();

-- 1. Catalogue ----------------------------------------------------------------------------------------------------------
select is(has_function_privilege('anon', 'public.team_week_plan(uuid)', 'execute'), false, 'R6: anon cannot call team_week_plan');
select is(has_function_privilege('service_role', 'public.team_week_plan(uuid)', 'execute'), false,
          'R6: service_role has no grant (read for team members only)');
select is(has_function_privilege('authenticated', 'public.team_week_plan(uuid)', 'execute'), true,
          'R6: a signed-in person may call it (the function checks the team)');
select is((select (p.prosecdef, p.proconfig = array['search_path=""'], p.provolatile)::text from pg_proc p
           where p.oid = 'public.team_week_plan(uuid)'::regprocedure),
          '(t,t,s)', 'R6: SECURITY DEFINER, empty search_path, STABLE (read only)');

-- 2. Before any proposal: 7 days from tomorrow, all zero ----------------------------------------------------------------
select is(pg_temp.week('00000000-0000-4000-a000-0000000009d7'),
          '[[1,0,0,0],[2,0,0,0],[3,0,0,0],[4,0,0,0],[5,0,0,0],[6,0,0,0],[7,0,0,0]]'::jsonb,
          'R6: a member reads seven days (+1..+7), all zero before any proposal');

-- 3. After the member's week run (R5): counts match day_plan day by day -------------------------------------------------
select is(pg_temp.as_user('00000000-0000-4000-a000-0000000009d7',
            format('select public.propose_week(%L, gen_random_uuid())', pg_temp.team())) ->> 'result', 'ok',
          'R6 fixture: the member runs the week (R5)');
select ok((select sum((e ->> 1)::int) from jsonb_array_elements(pg_temp.week('00000000-0000-4000-a000-0000000009d7')) e) > 0,
          'R6: after the run the week shows at least one open line');
select is(pg_temp.week('00000000-0000-4000-a000-0000000009d7'), pg_temp.week_by_day_plan('00000000-0000-4000-a000-0000000009d7'),
          'R6: per day the same open / not found / decided counts as public.day_plan');
select is(pg_temp.week('00000000-0000-4000-a000-0000000009d9'), pg_temp.week('00000000-0000-4000-a000-0000000009d7'),
          'R6: every active member of the team reads the same week');

-- 4. A decision moves one line from open to decided ------------------------------------------------------------------------
create temp table one as
select dl.suggestion_id as sug, dl.plan_date - pg_temp.today() as g
from public.day_plan_lines dl join public.ai_suggestions s on s.id = dl.suggestion_id
where dl.team_id = pg_temp.team() and not s.not_found
order by dl.plan_date, dl.visit_id limit 1;
create temp table before_decision as select pg_temp.week('00000000-0000-4000-a000-0000000009d7') as w;
select is(pg_temp.as_user('00000000-0000-4000-a000-0000000009d7',
            format('select public.confirm_suggestion(%L, ''rejected'', null, gen_random_uuid())', (select sug from one))) ->> 'sqlstate',
          null, 'R6 fixture: the member rejects one line');
select is((select (w -> (g - 1) ->> 1)::int - 1 from before_decision, one),
          (pg_temp.week('00000000-0000-4000-a000-0000000009d7') -> ((select g from one) - 1) ->> 1)::int,
          'R6: that day has one open line fewer');
select is((select (w -> (g - 1) ->> 3)::int + 1 from before_decision, one),
          (pg_temp.week('00000000-0000-4000-a000-0000000009d7') -> ((select g from one) - 1) ->> 3)::int,
          'R6: and one decided line more');
select is(pg_temp.week('00000000-0000-4000-a000-0000000009d7'), pg_temp.week_by_day_plan('00000000-0000-4000-a000-0000000009d7'),
          'R6: still the same counts as public.day_plan after the decision');

-- 5. Outsiders read nothing ------------------------------------------------------------------------------------------------
select is(pg_temp.week('00000000-0000-4000-a000-0000000009e6'), '[]'::jsonb,
          'R6 / PLAN3-8: a member of another team (Basel) reads no row of Testteam H');
select is(pg_temp.week('00000000-0000-4000-a000-000000000902'), '[]'::jsonb,
          'R6 / PLAN3-8: a person of another organisation reads no row');
select is(pg_temp.week('00000000-0000-4000-a000-0000000009e8'), '[]'::jsonb, 'R6: a client account member reads no row');
select is((select count(*)::int from public.team_week_plan(pg_temp.team())), 0, 'R6: without a sign-in, no row');
insert into public.member_access_events (organization_id, user_id, kind, reason_code, actor_id)
values ('00000000-0000-4000-b000-000000000018', '00000000-0000-4000-a000-0000000009d8', 'ended', 'employment_ended',
        '00000000-0000-4000-a000-0000000009d7');
select is(pg_temp.week('00000000-0000-4000-a000-0000000009d8'), '[]'::jsonb,
          'LEAVE1-3: a team member whose access ended reads no row');

-- 6. Read only: the reader wrote nothing ---------------------------------------------------------------------------------
select is((select count(*)::int from public.audit_events a where a.command = 'team_week_plan'), 0,
          'R6: the reader writes no audit row');
select is((select count(*)::int from public.care_visits v
           where v.id in (select dl.visit_id from public.day_plan_lines dl where dl.team_id = pg_temp.team())
             and v.responsible_user_id is distinct from (
               select dl.assigned_before from public.day_plan_lines dl where dl.visit_id = v.id order by dl.created_at limit 1)), 0,
          'R6: no visit changed its responsible person (a rejection applies nothing)');

select * from finish();
rollback;
