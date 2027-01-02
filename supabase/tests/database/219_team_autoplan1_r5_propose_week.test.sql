-- TEAM-AUTOPLAN-1 R5 «Woche jetzt vorschlagen» (brief docs/agents/briefs/TEAM-AUTOPLAN-1.md R5; migration 0213).
-- Synthetic data only (seed.sql Testorganisation H: teamg …9d7, bezugg …9d8, …9d9 members of Testteam H …1a8;
-- Testteam Basel …1b9 member pflegebs …9e6; pflege …902 of Testorganisation A; kundebs …9e8 a client account member
-- only). No AI service is called. Every call runs as role authenticated, so the grant is checked too.
begin;
create extension if not exists pgtap with schema extensions;

select plan(30);

create function pg_temp.team() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000001a8'::uuid $$;
create function pg_temp.basel() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000001b9'::uuid $$;
create function pg_temp.today() returns date language sql stable as $$ select (private.at_zurich(private.now()))::date $$;
-- propose_week as a signed-in person: the jsonb result, or the SQLSTATE.
create function pg_temp.week_as(uid text, p_team uuid, p_key uuid default gen_random_uuid()) returns jsonb
language plpgsql as $$
declare r jsonb; st text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', uid, true);
  execute 'set local role authenticated';
  begin
    r := public.propose_week(p_team, p_key);
  exception when others then
    get stacked diagnostics st = returned_sqlstate;
  end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);
  return coalesce(r, jsonb_build_object('sqlstate', st));
end $$;
create function pg_temp.rows(p_team uuid) returns int language sql as $$
  select count(*)::int from public.team_plan_night_runs where team_id = p_team and trigger = 'member' $$;
create function pg_temp.newest(p_team uuid) returns public.team_plan_night_runs language sql as $$
  select r from public.team_plan_night_runs r where r.team_id = p_team order by r.finished_at desc, r.id desc limit 1 $$;
create function pg_temp.sug(p_team uuid) returns int language sql as $$
  select count(*)::int from public.ai_suggestions where team_id = p_team and agent_key = 'plan3_day_proposal' $$;

-- Fixture: Testteam H and Basel switch on (direct row; the member command is tested in 109).
insert into public.team_day_proposal_settings (organization_id, team_id, enabled, switched_on_at)
select t.organization_id, t.id, true, private.now() from public.teams t where t.id in (pg_temp.team(), pg_temp.basel())
  and not exists (select 1 from public.team_day_proposal_settings s where s.team_id = t.id);
update public.team_day_proposal_settings set enabled = true where team_id in (pg_temp.team(), pg_temp.basel());

-- 1. Catalogue ----------------------------------------------------------------------------------------------------------
select is(has_function_privilege('anon', 'public.propose_week(uuid, uuid)', 'execute'), false, 'R5: anon cannot call propose_week');
select is(has_function_privilege('authenticated', 'public.propose_week(uuid, uuid)', 'execute'), true,
          'R5: a signed-in person may call it (the function checks the team)');
select is((select (p.prosecdef, p.proconfig = array['search_path=""'])::text from pg_proc p
           where p.oid = 'public.propose_week(uuid, uuid)'::regprocedure),
          '(t,t)', 'R5: SECURITY DEFINER with an empty search_path');
select is((select r from public.propose_week(pg_temp.team(), gen_random_uuid()) r) ->> 'result', 'rejected',
          'R5: without a sign-in → rejected, nothing written');

-- 2. Refusals by the outer checks: no state row, no ledger row ----------------------------------------------------------
select is(pg_temp.week_as('00000000-0000-4000-a000-0000000009e6', pg_temp.team()) ->> 'sqlstate', '42501',
          'R5 / PLAN3-8: a member of another team (Basel) cannot run Testteam H''s week');
select is(pg_temp.week_as('00000000-0000-4000-a000-000000000902', pg_temp.team()) ->> 'sqlstate', '42501',
          'R5 / PLAN3-8: a person of another organisation cannot run it');
select is(pg_temp.week_as('00000000-0000-4000-a000-0000000009e8', pg_temp.basel()) ->> 'sqlstate', '42501',
          'R5: a client account member cannot run a team''s week');
select is(pg_temp.week_as('00000000-0000-4000-a000-0000000009d7', null) ->> 'sqlstate', '22023', 'R5: team is required');
select is(pg_temp.week_as('00000000-0000-4000-a000-0000000009d7', pg_temp.team(), null) ->> 'sqlstate', '22023',
          'R5: the idempotency key is required');
select is(pg_temp.rows(pg_temp.team()) + pg_temp.rows(pg_temp.basel()) + pg_temp.sug(pg_temp.team()), 0,
          'R5: refused callers leave no state row and no ledger row');

-- 3. Agent stopped (AIG1 kill switch): a member row, no ledger row; it does not count for the repeat limit -----------
update public.ai_agent_settings set state = 'stopped', last_stop_id = coalesce(last_stop_id, gen_random_uuid())
  where organization_id = '00000000-0000-4000-b000-000000000018' and agent_key = 'plan3_day_proposal';
select is(pg_temp.week_as('00000000-0000-4000-a000-0000000009d7', pg_temp.team()) ->> 'result', 'agent_stopped',
          'R5: agent stopped → agent_stopped');
select is((select (r.trigger, r.status, r.days, r.lines_written)::text from pg_temp.newest(pg_temp.team()) r),
          '(member,agent_stopped,0,0)', 'R5: one member row agent_stopped, 0 days');
select is(pg_temp.sug(pg_temp.team()), 0, 'R5: agent stopped → no ledger row');
update public.ai_agent_settings set state = 'on'
  where organization_id = '00000000-0000-4000-b000-000000000018' and agent_key = 'plan3_day_proposal';

-- 4. The member's run: whole week, her id as actor ---------------------------------------------------------------------
create temp table k1 as select gen_random_uuid() as k;
select is(pg_temp.week_as('00000000-0000-4000-a000-0000000009d7', pg_temp.team(), (select k from k1)) ->> 'result', 'ok',
          'R5: an active member runs the week now → ok (a refused run before does not block)');
select is((select (r.trigger, r.status, r.days, r.first_day = pg_temp.today() + 1, r.lines_written = pg_temp.sug(pg_temp.team()),
                   r.lines_written > 0, r.cases_planned, r.cases_failed)::text from pg_temp.newest(pg_temp.team()) r),
          '(member,ok,7,t,t,t,0,0)', 'R5: one member row, 7 days from tomorrow, no PLAN2 counts');
select is((select count(*)::int from public.day_plan_lines where team_id = pg_temp.team()
           and (plan_date < pg_temp.today() + 1 or plan_date > pg_temp.today() + 7 or include_assigned)), 0,
          'R5: lines only on days +1..+7 and for open visits (mode night)');
select is((select count(*)::int from public.audit_events a where a.table_name = 'ai_suggestions'
           and a.entity_id in (select id from public.ai_suggestions where team_id = pg_temp.team())
           and (a.actor_id is distinct from '00000000-0000-4000-a000-0000000009d7'::uuid or a.command is distinct from 'propose_week')), 0,
          'R5 / ADR-249 (6): every ledger audit row names her as actor and the command propose_week');
select is((select count(*)::int from public.audit_events a where a.table_name = 'team_plan_night_runs'
           and a.entity_id = (pg_temp.newest(pg_temp.team())).id
           and a.actor_id = '00000000-0000-4000-a000-0000000009d7' and a.command = 'propose_week'
           and a.idempotency_key = (select k from k1)), 1, 'R5: the state row is audited with her id and her key');
select is(current_setting('navora.command', true), '', 'R5: the command context is cleared after the call');

-- 5. Idempotency and the repeat limit ------------------------------------------------------------------------------------
create temp table before_repeat as select pg_temp.rows(pg_temp.team()) as r, pg_temp.sug(pg_temp.team()) as s;
select is(pg_temp.week_as('00000000-0000-4000-a000-0000000009d7', pg_temp.team(), (select k from k1)) ->> 'result', 'duplicate',
          'R5: the same key again → duplicate');
select is(pg_temp.week_as('00000000-0000-4000-a000-0000000009d7', pg_temp.team()) ->> 'result', 'too_soon',
          'R5: a new key within 60 seconds → too_soon');
select is(pg_temp.week_as('00000000-0000-4000-a000-0000000009d9', pg_temp.team()) ->> 'result', 'too_soon',
          'R5: the limit is per team (a colleague within 60 seconds → too_soon)');
select is((select (pg_temp.rows(pg_temp.team()) = r and pg_temp.sug(pg_temp.team()) = s)::text from before_repeat), 'true',
          'R5: duplicate and too_soon write no state row and no ledger row');

-- 6. The reader shows the member row; a member whose access ended runs nothing (LEAVE1-3) --------------------------------
select is((select count(*)::int from public.team_plan_night_runs r where r.team_id = pg_temp.team() and r.trigger = 'night'), 0,
          'R5: the fixture has no night row (the reader returns the member row only)');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-a000-0000000009d7', true);
select is((select (s.trigger, s.status, s.days)::text from public.team_plan_night_state(pg_temp.team()) s), '(member,ok,7)',
          'R5: the team''s reader shows the newest member row');
select set_config('request.jwt.claim.sub', '', true);
insert into public.member_access_events (organization_id, user_id, kind, reason_code, actor_id)
values ('00000000-0000-4000-b000-000000000018', '00000000-0000-4000-a000-0000000009d8', 'ended', 'employment_ended',
        '00000000-0000-4000-a000-0000000009d7');
select is(pg_temp.week_as('00000000-0000-4000-a000-0000000009d8', pg_temp.team()) ->> 'sqlstate', '42501',
          'LEAVE1-3: a team member whose access ended cannot run the week');

-- 7. Team switched off: a member row team_off, nothing proposed; the other team is untouched ---------------------------
update public.team_day_proposal_settings set enabled = false where team_id = pg_temp.basel();
select is(pg_temp.week_as('00000000-0000-4000-a000-0000000009e6', pg_temp.basel()) ->> 'result', 'team_off',
          'R5: team switched off → team_off');
select is((select (r.trigger, r.status, r.days)::text from pg_temp.newest(pg_temp.basel()) r), '(member,team_off,0)',
          'R5: one member row team_off, 0 days');
select is(pg_temp.sug(pg_temp.basel()), 0, 'R5: team switched off → no ledger row');
select is((select count(*)::int from public.care_visits v
           where v.team_id = pg_temp.team() and v.responsible_user_id is not null
             and v.id in (select dl.visit_id from public.day_plan_lines dl where dl.team_id = pg_temp.team())), 0,
          'R5: no proposed line is applied without a confirmation (care_visits not written)');

select * from finish();
rollback;
