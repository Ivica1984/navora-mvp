-- TEAM-AUTOPLAN-1 R8 (AUT-333 (ii)+(iii), AUT-333-SLICE option (A), `po` 2026-12-07 14:39; migration 0215).
-- (ii) the confirm path locks the visit row before any person lock, as every hand path and PLAN2 (no 40P01 with
-- take_open_visit or PLAN2); (iii) the confirm path and the PLAN3 writer (request and night mode) share the team's writer
-- row, so a confirmed line is never also closed or re-proposed and a closed line is never confirmed.
-- The races themselves need parallel sessions: scripts/db-concurrency/plan3-confirm-lock-order.sh (CI `db`). This file
-- proves the lock order in the catalogue (red before 0215), the sequential behaviour, and every kept guard.
-- Synthetic data only (seed.sql Testorganisation H …018: teamg …9d7 and …9d9 members of Testteam H …1a8; pflegebs …9e6
-- member of Testteam Basel only). No AI service is called. Every command runs as role authenticated.
begin;
create extension if not exists pgtap with schema extensions;

select plan(24);

create function pg_temp.team() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000001a8'::uuid $$;
create function pg_temp.d() returns date language sql stable as $$ select (private.at_zurich(private.now()))::date + 1 $$;
-- A command as a signed-in person: the jsonb result, or the SQLSTATE.
create function pg_temp.as_user(uid text, p_sql text) returns jsonb language plpgsql as $$
declare r jsonb; st text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', uid, true);
  execute 'set local role authenticated';
  begin
    execute format('select to_jsonb(x) from (%s) s(x)', p_sql) into r;
  exception when others then
    get stacked diagnostics st = returned_sqlstate;
  end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);
  return coalesce(r, jsonb_build_object('sqlstate', st));
end $$;
-- Position of a text in a function body; 0 when the function or the text is missing (so a row fails, never aborts).
create function pg_temp.pos(p text, needle text) returns int language sql stable as $$
  select coalesce((select strpos(p2.prosrc, needle) from pg_proc p2 where p2.oid = to_regprocedure(p)), 0) $$;

-- Fixture: Testteam H switched on, one request with include_assigned for day D (lines that the night run re-writes).
insert into public.team_day_proposal_settings (organization_id, team_id, enabled, switched_on_at)
select t.organization_id, t.id, true, private.now() from public.teams t where t.id = pg_temp.team()
  and not exists (select 1 from public.team_day_proposal_settings s where s.team_id = t.id);
update public.team_day_proposal_settings set enabled = true where team_id = pg_temp.team();
update public.ai_agent_settings set state = 'on'
  where organization_id = '00000000-0000-4000-b000-000000000018' and agent_key = 'plan3_day_proposal';

-- 1. Catalogue: the lock helper and the lock order (red before 0215) --------------------------------------------------
select has_function('private', 'plan3_confirm_lock', array['uuid[]', 'boolean'],
                    'R8: private.plan3_confirm_lock(uuid[], boolean) exists (one source of the confirm lock order)');
select is((select (p.prosecdef, p.proconfig = array['search_path=""'])::text from pg_proc p
           where p.oid = to_regprocedure('private.plan3_confirm_lock(uuid[], boolean)')),
          '(t,t)', 'R8: the helper is SECURITY DEFINER with an empty search_path');
select is((select bool_or(has_function_privilege(r, p.oid, 'execute')) from pg_proc p,
                  unnest(array['anon', 'authenticated', 'service_role']) r
           where p.oid = to_regprocedure('private.plan3_confirm_lock(uuid[], boolean)')),
          false, 'R8: no app role may call the helper');
select ok(pg_temp.pos('private.plan3_confirm_lock(uuid[], boolean)', 'team_day_proposal_settings') between 1
            and pg_temp.pos('private.plan3_confirm_lock(uuid[], boolean)', 'public.care_visits'),
          'R8 (iii)/(ii): the helper locks the team''s writer row before the visit rows');
select ok(pg_temp.pos('private.plan3_confirm_lock(uuid[], boolean)', 'for update') between 1
            and pg_temp.pos('private.plan3_confirm_lock(uuid[], boolean)', 'pg_advisory_xact_lock'),
          'R8 (ii): the helper locks the visit rows before any person lock');
select ok(pg_temp.pos('public.confirm_suggestion(uuid, text, jsonb, uuid)', 'private.plan3_confirm_lock(') between 1
            and pg_temp.pos('public.confirm_suggestion(uuid, text, jsonb, uuid)', 'private.plan3_line_closed(s.id)'),
          'R8 (iii): confirm_suggestion takes the confirm lock before it reads whether the line is closed');
select ok(pg_temp.pos('public.confirm_suggestion(uuid, text, jsonb, uuid)', 'private.is_team_member(s.team_id)') between 1
            and pg_temp.pos('public.confirm_suggestion(uuid, text, jsonb, uuid)', 'private.plan3_confirm_lock('),
          'R8: confirm_suggestion locks nothing for a person who is not a member (member check first)');
select ok(pg_temp.pos('public.confirm_suggestions(uuid[], uuid)', '(ADR-120)') between 1
            and pg_temp.pos('public.confirm_suggestions(uuid[], uuid)', 'private.plan3_confirm_lock(')
          and pg_temp.pos('public.confirm_suggestions(uuid[], uuid)', 'private.plan3_confirm_lock(')
            < pg_temp.pos('public.confirm_suggestions(uuid[], uuid)', 'private.plan3_line_closed(s.id)'),
          'R8 (ii)/(iii): confirm_suggestions locks after every eligibility check and before the closed check and any write');
select ok(pg_temp.pos('private.aig1_apply(public.ai_suggestions, jsonb, uuid)', 'for update') between 1
            and pg_temp.pos('private.aig1_apply(public.ai_suggestions, jsonb, uuid)', 'private.plan3_confirm_overlaps('),
          'R8 (ii): aig1_apply locks the visit row before the overlap check takes the person lock');

-- 2. Kept guards of the confirm path ---------------------------------------------------------------------------------
select is((select string_agg((p.prosecdef, p.proconfig = array['search_path=""'])::text, ',' order by p.proname)
           from pg_proc p where p.oid in ('public.confirm_suggestion(uuid, text, jsonb, uuid)'::regprocedure,
                                          'public.confirm_suggestions(uuid[], uuid)'::regprocedure,
                                          'private.aig1_apply(public.ai_suggestions, jsonb, uuid)'::regprocedure)),
          '(t,t),(t,t),(t,t)', 'R8 kept: aig1_apply, confirm_suggestion(s) stay SECURITY DEFINER with an empty search_path');
select is((has_function_privilege('anon', 'public.confirm_suggestion(uuid, text, jsonb, uuid)', 'execute'),
           has_function_privilege('authenticated', 'public.confirm_suggestion(uuid, text, jsonb, uuid)', 'execute'),
           has_function_privilege('anon', 'public.confirm_suggestions(uuid[], uuid)', 'execute'),
           has_function_privilege('authenticated', 'public.confirm_suggestions(uuid[], uuid)', 'execute'),
           has_function_privilege('authenticated', 'private.aig1_apply(public.ai_suggestions, jsonb, uuid)', 'execute'))::text,
          '(f,t,f,t,f)', 'R8 kept: grants unchanged (anon none, authenticated the two commands, aig1_apply no app role)');

select is(pg_temp.as_user('00000000-0000-4000-a000-0000000009d7',
            format('select public.propose_day_plan(%L, %L, true, gen_random_uuid())', pg_temp.team(), pg_temp.d())) ->> 'result',
          'ok', 'fixture: a request with include_assigned writes the lines of day D');
create temp table ln as
  select s.id, s.entity_id as visit_id, s.seq, row_number() over (order by s.seq) as n
  from public.ai_suggestions s join public.day_plan_lines dl on dl.suggestion_id = s.id
  where dl.team_id = pg_temp.team() and dl.plan_date = pg_temp.d() and not s.not_found and dl.assigned_before is null
    and not exists (select 1 from public.day_plan_line_closures x where x.suggestion_id = s.id);
select ok((select count(*) from ln) >= 3, 'fixture: at least three undecided lines with a member and an unassigned visit');

select is(pg_temp.as_user('00000000-0000-4000-a000-0000000009e6',
            format('select public.confirm_suggestion(%L, ''confirmed'', null, gen_random_uuid())', (select id from ln where n = 1))) ->> 'result',
          'rejected', 'R8 kept: a member of another team cannot confirm the line (PLAN3-8)');
insert into public.member_access_events (organization_id, user_id, kind, reason_code, actor_id)
values ('00000000-0000-4000-b000-000000000018', '00000000-0000-4000-a000-0000000009d9', 'ended', 'access_withdrawn',
        '00000000-0000-4000-a000-0000000009d7');
select is(pg_temp.as_user('00000000-0000-4000-a000-0000000009d9',
            format('select public.confirm_suggestion(%L, ''confirmed'', null, gen_random_uuid())', (select id from ln where n = 1))) ->> 'sqlstate',
          '42501', 'R8 kept: a member whose access ended cannot confirm (LEAVE1-3, refused before any lock)');

-- 3. (iii) sequential: a confirmed line survives the night run; a closed line is never confirmed --------------------
select is(pg_temp.as_user('00000000-0000-4000-a000-0000000009d7',
            format('select public.confirm_suggestion(%L, ''confirmed'', null, gen_random_uuid())', (select id from ln where n = 1))) ->> 'result',
          'ok', 'R8: the team confirms line 1');
select ok(exists (select 1 from public.audit_events a where a.table_name = 'ai_confirmations'
                  and a.actor_id = '00000000-0000-4000-a000-0000000009d7'),
          'R8 kept: the confirmation is audited');
select is((private.plan3_propose(pg_temp.team(), pg_temp.d(), false, 'night')) ->> 'result', 'ok',
          'R8: the night run of day D runs after the confirmation');
select is((select count(*)::int from public.day_plan_line_closures where suggestion_id = (select id from ln where n = 1)),
          0, 'R8 (iii): the night run never closes the confirmed line');
select is((select count(*)::int from public.day_plan_lines dl join public.ai_suggestions s on s.id = dl.suggestion_id
           where dl.visit_id = (select visit_id from ln where n = 1) and s.seq > (select seq from ln where n = 1)),
          0, 'R8 (iii): the night run writes no new line for the confirmed line''s visit');
select ok(exists (select 1 from public.day_plan_line_closures where suggestion_id = (select id from ln where n = 2)),
          'fixture: the night run closed the undecided line 2 (include_assigned changed)');
select is(pg_temp.as_user('00000000-0000-4000-a000-0000000009d7',
            format('select public.confirm_suggestion(%L, ''confirmed'', null, gen_random_uuid())', (select id from ln where n = 2))),
          '{"reason": "replaced", "result": "refused"}'::jsonb, 'R8 (iii): a closed line is not confirmed (refused, replaced)');
select is(pg_temp.as_user('00000000-0000-4000-a000-0000000009d7',
            format('select public.confirm_suggestions(array[%L]::uuid[], gen_random_uuid())', (select id from ln where n = 3))) -> 'refused',
          jsonb_build_array(jsonb_build_object('suggestion_id', (select id from ln where n = 3), 'reason', 'replaced')),
          'R8 (iii): a closed line in a ticked list is returned as replaced');
select is((select count(*)::int from public.ai_confirmations where suggestion_id in (select id from ln where n in (2, 3))),
          0, 'R8 (iii): no confirmation row for a closed line');

select * from finish();
rollback;
