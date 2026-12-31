-- TEAM-AUTOPLAN-1 R4 (brief docs/agents/briefs/TEAM-AUTOPLAN-1.md R4; ADR-249 (6); migration 0212): the night run.
-- Synthetic data only (seed.sql Testorganisation H: teamg …9d7, member of Testteam H …1a8; Testteam Basel …1b9 member
-- …9e6; pflege …902 of Testorganisation A). No AI service is called. pgTAP runs in one transaction, so the procedure
-- private.plan_night (it commits) is checked here by catalogue only; its behaviour is checked top-level by
-- scripts/db-concurrency/plan-night-procedure.sh (CI step concurrency-plan-night). Here: the PLAN3 phase of one team
-- (private.plan_night_propose) with its state row, the reader and its permission, the table's guards, the cron job.
begin;
create extension if not exists pgtap with schema extensions;

select plan(35);

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('request.jwt.claims', '', true);
  select set_config('request.jwt.claim.sub', '', true);
$$;
create function pg_temp.team() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000001a8'::uuid $$;
create function pg_temp.basel() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000001b9'::uuid $$;
create function pg_temp.today() returns date language sql stable as $$ select (private.at_zurich(private.now()))::date $$;
-- The reader as a signed-in person (role authenticated, so the grant is checked too): rows, or the SQLSTATE.
create function pg_temp.read_as(uid text, p_team uuid) returns text language plpgsql as $$
declare n int; st text;
begin
  perform pg_temp.act_as(uid);
  execute 'set local role authenticated';
  begin
    select count(*)::int into n from public.team_plan_night_state(p_team);
  exception when others then
    get stacked diagnostics st = returned_sqlstate;
  end;
  execute 'reset role';
  perform pg_temp.as_owner();
  return coalesce(st, n::text);
end $$;
create function pg_temp.run(p_team uuid, p_planned int default 0, p_failed int default 0, p_state text default null)
returns jsonb language sql as $$
  select private.plan_night_propose(gen_random_uuid(), p_team, 'night', clock_timestamp(), p_planned, p_failed, p_state) $$;
create function pg_temp.newest(p_team uuid) returns public.team_plan_night_runs language sql as $$
  select r from public.team_plan_night_runs r where r.team_id = p_team order by r.finished_at desc, r.id desc limit 1 $$;
create function pg_temp.sug() returns int language sql as $$
  select count(*)::int from public.ai_suggestions where team_id = pg_temp.team() and agent_key = 'plan3_day_proposal' $$;

-- Fixture: Testteam H and Basel switch on (direct row; the member command is tested in 109).
insert into public.team_day_proposal_settings (organization_id, team_id, enabled, switched_on_at)
select t.organization_id, t.id, true, private.now() from public.teams t where t.id in (pg_temp.team(), pg_temp.basel())
  and not exists (select 1 from public.team_day_proposal_settings s where s.team_id = t.id);
update public.team_day_proposal_settings set enabled = true where team_id in (pg_temp.team(), pg_temp.basel());

-- 1. PLAN2 failed for a case: no proposal (fail closed, AUT-332), one failed/plan2 row --------------------------------
select is(pg_temp.run(pg_temp.team(), 3, 1, '23505') ->> 'result', 'failed', 'R4: PLAN2 fault of a case → result failed');
select is((select (r.status, r.failed_step, r.failed_sqlstate, r.days, r.cases_planned, r.cases_failed)::text
           from pg_temp.newest(pg_temp.team()) r), '(failed,plan2,23505,0,3,1)',
          'R4 / AUT-332: the state row names step plan2 and the SQLSTATE, 0 days');
select is(pg_temp.sug(), 0, 'R4 / AUT-332: no ledger row when PLAN2 failed');

-- 2. The clean run: 7 days, lines only on days +1..+7 ---------------------------------------------------------------------
select is(pg_temp.run(pg_temp.team()) ->> 'result', 'ok', 'R4: clean run → ok');
select is((select (r.status, r.days, r.first_day = pg_temp.today() + 1, r.lines_written = pg_temp.sug(), r.lines_written > 0,
                   r.lines_kept, r.lines_closed)::text from pg_temp.newest(pg_temp.team()) r),
          '(ok,7,t,t,t,0,0)', 'R4: 7 days from tomorrow, the row counts every ledger row written');
select is((select count(*)::int from public.day_plan_lines where team_id = pg_temp.team()
           and (plan_date < pg_temp.today() + 1 or plan_date > pg_temp.today() + 7)), 0,
          'R4: lines only on days +1..+7 (Zurich)');
select is((select count(*)::int from public.day_plan_lines where team_id = pg_temp.team() and include_assigned), 0,
          'R4: the night run proposes for open visits only (include_assigned false)');
select is((select count(*)::int from public.audit_events a where a.table_name = 'ai_suggestions'
           and a.entity_id in (select id from public.ai_suggestions where team_id = pg_temp.team())
           and a.command is distinct from 'plan_night'), 0,
          'R4: every ledger audit row of the run names the command plan_night');
select is((select count(*)::int from public.audit_events a where a.table_name = 'team_plan_night_runs'
           and a.entity_id = (pg_temp.newest(pg_temp.team())).id and a.actor_id is null and a.command = 'plan_night'), 1,
          'R4: the state row is audited, system actor (no person)');

-- 3. Second run without change (AUT-322) ----------------------------------------------------------------------------------
select is((select (x ->> 'lines', x ->> 'closed')::text from pg_temp.run(pg_temp.team()) x), '(0,0)',
          'R4 / AUT-322: a second run without change writes 0 and closes 0');
select is((select r.lines_kept from pg_temp.newest(pg_temp.team()) r),
          (select count(*)::int from public.day_plan_lines where team_id = pg_temp.team()),
          'R4 / AUT-322: the second run keeps every line');

-- 4. Refusals: one row each, no ledger row -----------------------------------------------------------------------------
update public.team_day_proposal_settings set enabled = false where team_id = pg_temp.basel();
select is(pg_temp.run(pg_temp.basel()) ->> 'result', 'team_off', 'R4: team switched off → team_off');
select is((select (r.status, r.failed_step, r.days, r.lines_written)::text from pg_temp.newest(pg_temp.basel()) r),
          '(team_off,,0,0)', 'R4: team_off row, 0 days, 0 lines');
update public.team_day_proposal_settings set enabled = true where team_id = pg_temp.basel();
update public.ai_agent_settings set state = 'stopped', last_stop_id = coalesce(last_stop_id, gen_random_uuid())
  where organization_id = (select organization_id from public.teams where id = pg_temp.basel()) and agent_key = 'plan3_day_proposal';
select is(pg_temp.run(pg_temp.basel()) ->> 'result', 'agent_stopped', 'R4: agent stopped (AIG1 kill switch) → agent_stopped');
select is((select count(*)::int from public.ai_suggestions where team_id = pg_temp.basel()), 0,
          'R4: agent stopped → no ledger row');
select is((select count(*)::int from public.team_day_proposal_settings s join public.teams t on t.id = s.team_id
           where s.team_id = pg_temp.team() and s.enabled), 1, 'R4: the other team''s switch is untouched');

-- 5. A fault inside the week rolls back the whole week of this run ---------------------------------------------------
create function pg_temp.fault() returns trigger language plpgsql as $$
begin
  if new.plan_date = pg_temp.today() + 2 then raise exception 'R4 test fault' using errcode = 'P0001'; end if;
  return new;
end $$;
-- Changed input on days +1 and +2 (the seed has open visits on these two days): their lines are closed, so the night
-- run writes day +1 again and then fails on day +2.
create temp table before_fault as select count(*)::int n from public.day_plan_lines where team_id = pg_temp.team();
create trigger zz_r4_fault before insert on public.day_plan_lines for each row execute function pg_temp.fault();
insert into public.day_plan_line_closures (suggestion_id, organization_id, team_id, plan_date, closed_by_proposal_id,
                                           closure_source)   -- W5-F1 (0254): every closure names its source
select dl.suggestion_id, dl.organization_id, dl.team_id, dl.plan_date, gen_random_uuid(), 'request' from public.day_plan_lines dl
where dl.team_id = pg_temp.team() and dl.plan_date in (pg_temp.today() + 1, pg_temp.today() + 2);
select is(pg_temp.run(pg_temp.team()) ->> 'result', 'failed', 'R4: a fault on day +2 → failed');
select is((select (r.failed_step, r.failed_sqlstate, r.days, r.lines_written)::text from pg_temp.newest(pg_temp.team()) r),
          '(proposal,P0001,0,0)', 'R4: failed/proposal with the SQLSTATE only, counts 0');
select is((select count(*)::int from public.day_plan_lines where team_id = pg_temp.team()), (select n from before_fault),
          'R4: the day +1 lines of the failed run were rolled back with the week (no partial week)');
drop trigger zz_r4_fault on public.day_plan_lines;

-- 6. The reader ---------------------------------------------------------------------------------------------------------
select is(pg_temp.read_as('00000000-0000-4000-a000-0000000009d7', pg_temp.team()), '1',
          'R4: a member of the team reads the newest night row (one row per trigger)');
select is((select r.status from public.team_plan_night_state(pg_temp.team()) r), null,
          'R4: without a signed-in member the reader returns nothing');
select is(pg_temp.read_as('00000000-0000-4000-a000-0000000009e6', pg_temp.team()), '0',
          'R4: a member of another team (Basel) reads nothing of Testteam H');
select is(pg_temp.read_as('00000000-0000-4000-a000-000000000902', pg_temp.team()), '0',
          'R4: a person of another organisation reads nothing');
insert into public.member_access_events (organization_id, user_id, kind, reason_code, actor_id)
values ('00000000-0000-4000-b000-000000000018', '00000000-0000-4000-a000-0000000009d8', 'ended', 'employment_ended',
        '00000000-0000-4000-a000-0000000009d7');
select is(pg_temp.read_as('00000000-0000-4000-a000-0000000009d8', pg_temp.team()), '0',
          'LEAVE1-3: a team member whose access ended reads nothing');
select is(has_function_privilege('anon', 'public.team_plan_night_state(uuid)', 'execute'), false, 'R4: anon cannot call the reader');

-- 7. Table and procedure catalogue --------------------------------------------------------------------------------------
select ok((select relrowsecurity from pg_class where oid = 'public.team_plan_night_runs'::regclass), 'R4: RLS on');
select is((select count(*)::int from information_schema.role_table_grants
           where table_schema = 'public' and table_name = 'team_plan_night_runs'
             and grantee in ('anon', 'authenticated', 'service_role', 'PUBLIC')), 0, 'R4: no table grant to any app role');
select is((select count(*)::int from pg_policy where polrelid = 'public.team_plan_night_runs'::regclass
           and polname = 'leave1_access_open' and not polpermissive), 1, 'R4: LEAVE1 restrictive policy');
select is((select count(*)::int from pg_trigger where tgrelid = 'public.team_plan_night_runs'::regclass and not tgisinternal
           and tgname in ('audit_team_plan_night_runs', 'team_plan_night_runs_append_only', 'team_plan_night_runs_no_truncate')),
          3, 'R4: audit, append-only and no-truncate triggers');
select throws_ok($$update public.team_plan_night_runs set days = days$$, '42501', null, 'R4: the state table is append-only');
select is((select (p.prokind, p.prosecdef, p.proconfig is null)::text from pg_proc p
           where p.oid = 'private.plan_night()'::regprocedure), '(p,f,t)',
          'R4: plan_night is a procedure, SECURITY INVOKER, no SET (required for COMMIT)');
select is((select count(*)::int from unnest(array['anon', 'authenticated', 'service_role']) r
           where has_function_privilege(r, 'private.plan_night()'::regprocedure, 'execute')), 0,
          'R4: no app role may call plan_night');
select ok((select p.proacl is not null and not exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0)
           from pg_proc p where p.oid = 'private.plan_night()'::regprocedure), 'R4: no execute for PUBLIC on plan_night');
select ok(strpos(pg_get_functiondef('private.plan_night()'::regprocedure), 'commit;') > 0
          and strpos(pg_get_functiondef('private.plan_night()'::regprocedure), 'private.plan_night_propose(run, t, ''night''') > 0
          and strpos(pg_get_functiondef('private.plan_night()'::regprocedure), 'private.generate_case_plan(c, private.plan_system_actor())') > 0,
          'R4: plan_night runs PLAN2 per case and the team''s PLAN3 phase, with commits');
create function pg_temp.cron_ok() returns boolean language plpgsql as $$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then return true; end if;
  return exists (select 1 from cron.job where jobname = 'navora-plan-night' and command = 'call private.plan_night()'
                   and schedule = '15 1 * * *')
     and not exists (select 1 from cron.job where jobname = 'navora-plan2-daily');
end $$;
select ok(pg_temp.cron_ok(), 'R4: where pg_cron exists, navora-plan-night calls plan_night at 01:15 UTC and navora-plan2-daily is gone');

select * from finish();
rollback;
