-- TEAM-AUTOPLAN-3 R3/R4 (brief docs/agents/briefs/TEAM-AUTOPLAN-3.md, PO 2026-12-08 08:39; migrations 0219, 0220):
-- public.propose_after_absence, the proposal right after an absence as its own command after record_absence.
-- Synthetic data only: Testorganisation A …011, Testteam Nord …101 (members …906 care assistant, …902 registered nurse),
-- case …208 (primary …906, deputy …902, one daily 06:00 slot); Testorganisation H member …9d7 (another organisation);
-- client account member …9e8. No AI service is called. Every command runs as role authenticated (grant checked too).
-- The night run itself (plan_night) commits per case and belongs to scripts/db-concurrency/, as in pgTAP 224.
begin;
create extension if not exists pgtap with schema extensions;

select plan(33);

create function pg_temp.team() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-000000000101'::uuid $$;
create function pg_temp.today() returns date language sql stable as $$ select (private.at_zurich(private.now()))::date $$;
-- A command as a signed-in person: the jsonb result, or the SQLSTATE.
create function pg_temp.as_user(uid text, cmd text) returns jsonb language plpgsql as $$
declare r jsonb; st text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', uid, true);
  execute 'set local role authenticated';
  begin
    execute 'select ' || cmd into r;
  exception when others then
    get stacked diagnostics st = returned_sqlstate;
  end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);
  return coalesce(r, jsonb_build_object('sqlstate', st));
end $$;
create function pg_temp.pa(uid text, grp uuid, k uuid default gen_random_uuid()) returns jsonb language sql as $$
  select pg_temp.as_user(uid, format('public.propose_after_absence(%L::uuid, %L::uuid)', grp, k)) $$;
create function pg_temp.vis(d integer) returns public.care_visits language sql as $$
  select x from public.care_visits x where x.case_id = '00000000-0000-4000-a000-000000000208' and x.plan_generated
    and x.plan_slot_date = pg_temp.today() + d and x.plan_slot_start = '06:00' $$;
create function pg_temp.runs(st text) returns int language sql as $$
  select count(*)::int from public.team_plan_night_runs where team_id = pg_temp.team() and trigger = 'absence' and status = st $$;
create function pg_temp.lines() returns int language sql as $$
  select count(*)::int from public.day_plan_lines where team_id = pg_temp.team() $$;
create function pg_temp.open_released() returns int language sql as $$
  select count(*)::int from public.care_visits x where x.case_id = '00000000-0000-4000-a000-000000000208'
    and x.plan_generated and x.responsible_user_id is null and x.visit_date > pg_temp.today() $$;

-- Fixtures (synthetic) ----------------------------------------------------------------------------------------------
insert into public.member_profiles (organization_id, user_id, display_name, updated_by) values
  ('00000000-0000-4000-b000-000000000011', '00000000-0000-4000-a000-000000000902', 'Test Pflege RN', '00000000-0000-4000-a000-000000000905'),
  ('00000000-0000-4000-b000-000000000011', '00000000-0000-4000-a000-000000000906', 'Test Pflege FaGe', '00000000-0000-4000-a000-000000000905')
on conflict (organization_id, user_id) do update set display_name = excluded.display_name;
update public.cases set primary_nurse_id = '00000000-0000-4000-a000-000000000906', deputy_nurse_id = '00000000-0000-4000-a000-000000000902',
                        medical_order_status = 'present'
  where id = '00000000-0000-4000-a000-000000000208';
insert into public.care_plan_items (organization_id, case_id, team_id, service, category, planned_minutes, frequency, review_date, created_by,
                                    freq_times, freq_period, freq_weekdays, window_start, window_end) values
  ('00000000-0000-4000-b000-000000000011', '00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101',
   'Körperpflege', 'A', 30, 'täglich', pg_temp.today() + 30, '00000000-0000-4000-a000-000000000902', 1, 'day', null, '06:00', '07:00');
select private.generate_case_plan('00000000-0000-4000-a000-000000000208', private.plan_system_actor());
-- The organisation's administrator switched the proposer on (as set_agent_state writes it); the team's switch starts off.
insert into public.ai_agent_settings (organization_id, agent_key, state, stop_share, stop_min_proposals, stop_window_days,
                                      switched_on_by, switched_on_at, on_version, on_provider, on_region)
select '00000000-0000-4000-b000-000000000011', d.key, 'on', 50, 10, 30, '00000000-0000-4000-a000-000000000905',
       private.now() - interval '1 day', d.version, d.provider, d.region
from public.ai_agent_definitions d where d.key = 'plan3_day_proposal'
on conflict do nothing;
update public.ai_agent_settings set state = 'on' where organization_id = '00000000-0000-4000-b000-000000000011' and agent_key = 'plan3_day_proposal';
delete from public.team_day_proposal_settings where team_id = pg_temp.team();

-- The care assistant records her absence for days +1..+9 (record_absence, unchanged). Days +1..+7 are the window.
create temp table abs as
select (pg_temp.as_user('00000000-0000-4000-a000-000000000906',
          format('public.record_absence(%L::uuid, null, %L::date, %L::date, null, null, gen_random_uuid())',
                 pg_temp.team(), pg_temp.today() + 1, pg_temp.today() + 9)) ->> 'absence_id')::uuid as grp;
create temp table k_dup as select gen_random_uuid() as k;

-- 1. Catalogue ----------------------------------------------------------------------------------------------------------
select is(has_function_privilege('anon', 'public.propose_after_absence(uuid, uuid)', 'execute'), false, 'R3: anon cannot call it');
select is(has_function_privilege('authenticated', 'public.propose_after_absence(uuid, uuid)', 'execute'), true,
          'R3: a signed-in person may call it (the function checks the teams of the absence)');
select is(has_function_privilege('service_role', 'public.propose_after_absence(uuid, uuid)', 'execute'), false,
          'R3: no grant to service_role (no background caller)');
select is((select (p.prosecdef, p.proconfig = array['search_path=""'])::text from pg_proc p
           where p.oid = 'public.propose_after_absence(uuid, uuid)'::regprocedure), '(t,t)', 'R3: SECURITY DEFINER, empty search_path');
select is((select pg_get_constraintdef(c.oid) from pg_constraint c
           where c.conrelid = 'public.team_plan_night_runs'::regclass and c.conname = 'team_plan_night_runs_trigger_check'),
          'CHECK ((trigger = ANY (ARRAY[''night''::text, ''member''::text, ''absence''::text])))', 'R3: state rows accept trigger absence');

-- 2. The release itself (R2 precondition) -------------------------------------------------------------------------------
select ok((select grp from abs) is not null, 'the absence is recorded (record_absence ok)');
select is(pg_temp.open_released(), 9, 'her nine visits of days +1..+9 are released and open');

-- 3. Refusals: nothing written, nothing read -------------------------------------------------------------------------
select is((select public.propose_after_absence((select grp from abs), gen_random_uuid())) ->> 'result', 'rejected',
          'R3: without a sign-in → rejected');
select is(pg_temp.pa('00000000-0000-4000-a000-000000000906', null) ->> 'sqlstate', '22023', 'R3: the absence is required');
select is(pg_temp.as_user('00000000-0000-4000-a000-000000000906',
          format('public.propose_after_absence(%L::uuid, null)', (select grp from abs))) ->> 'sqlstate', '22023',
          'R3: the idempotency key is required');
select is(pg_temp.pa('00000000-0000-4000-a000-0000000009d7', (select grp from abs)) ->> 'sqlstate', '42501',
          'R3 / PLAN3-8: a person of another organisation cannot run it');
select is(pg_temp.pa('00000000-0000-4000-a000-0000000009e8', (select grp from abs)) ->> 'sqlstate', '42501',
          'R3: a client account member cannot run it');
select is(pg_temp.pa('00000000-0000-4000-a000-000000000906', gen_random_uuid()) ->> 'sqlstate', '42501',
          'R3: an unknown absence gets the same refusal');
select is(pg_temp.runs('ok') + pg_temp.runs('team_off') + pg_temp.lines(), 0, 'R3: refused calls leave no state row and no line');

-- 4. Team switch off: a team_off row, no line, the released visits stay open (no deputy fallback, po decision 3) -----
select is(pg_temp.pa('00000000-0000-4000-a000-000000000906', (select grp from abs)) ->> 'proposal', 'team_off',
          'R3: switch off → proposal team_off');
select is(pg_temp.runs('team_off'), 1, 'R3: one state row (absence, team_off)');
select is(pg_temp.lines() + (9 - pg_temp.open_released()), 0, 'R3: no line, and every released visit is still open');

-- 5. Agent stopped (AIG1 kill switch) ---------------------------------------------------------------------------------
insert into public.team_day_proposal_settings (organization_id, team_id, enabled, switched_on_at)
values ('00000000-0000-4000-b000-000000000011', pg_temp.team(), true, private.now());
update public.ai_agent_settings set state = 'stopped', last_stop_id = coalesce(last_stop_id, gen_random_uuid())
  where organization_id = '00000000-0000-4000-b000-000000000011' and agent_key = 'plan3_day_proposal';
select is(pg_temp.pa('00000000-0000-4000-a000-000000000906', (select grp from abs)) ->> 'proposal', 'agent_stopped',
          'R3: agent stopped → proposal agent_stopped');
select is(pg_temp.runs('agent_stopped') * 100 + pg_temp.lines(), 100, 'R3: one agent_stopped row, no ledger line');
update public.ai_agent_settings set state = 'on'
  where organization_id = '00000000-0000-4000-b000-000000000011' and agent_key = 'plan3_day_proposal';

-- 6. The proposal: named lines for days +1..+7, nothing applied -------------------------------------------------------
create temp table r1 as select pg_temp.pa('00000000-0000-4000-a000-000000000906', (select grp from abs), (select k from k_dup)) as r;
select is((select r ->> 'proposal' from r1), 'ok', 'R3: switch and agent on → proposal ok');
select is((select (r ->> 'proposed', r ->> 'without', r ->> 'today', r ->> 'later', r ->> 'teams')::text from r1),
          '(7,0,0,2,1)', 'R3: 7 visits of the window have a named line, 0 without, 0 today, 2 later (night run), 1 team');
select is((select (r.status, r.days, r.first_day = pg_temp.today() + 1, r.cases_planned, r.cases_failed)::text
           from public.team_plan_night_runs r where r.team_id = pg_temp.team() and r.trigger = 'absence'
           order by r.finished_at desc, r.id desc limit 1),
          '(ok,7,t,0,0)', 'R3: one state row (absence, ok), 7 days from tomorrow, no PLAN2 counts');
select is((select count(*)::int from public.day_plan_lines dl join public.ai_suggestions s on s.id = dl.suggestion_id
           where dl.team_id = pg_temp.team() and dl.reason = 'deputy' and not s.not_found
             and dl.visit_id in (select (pg_temp.vis(g)).id from generate_series(1, 7) g)), 7,
          'R3: each released visit of days +1..+7 has a line naming the deputy (reason deputy)');
select is((select count(*)::int from public.day_plan_lines dl
           where dl.team_id = pg_temp.team() and (dl.plan_date < pg_temp.today() + 1 or dl.plan_date > pg_temp.today() + 7)), 0,
          'R3: no line before day +1 or after day +7');
select is(pg_temp.open_released(), 9, 'R3 / FE-039: no visit changed its person (a line is never applied without a confirmation)');
select is((select (count(*) filter (where m) >= 7, count(*) filter (where not m))::text
           from (select (a.actor_id is not distinct from '00000000-0000-4000-a000-000000000906'::uuid
                         and a.command is not distinct from 'propose_after_absence') as m
                 from public.audit_events a where a.table_name = 'ai_suggestions'
                   and a.entity_id in (select suggestion_id from public.day_plan_lines where team_id = pg_temp.team())) q),
          '(t,0)',
          'R3: the ledger rows name the recording person and the command propose_after_absence');

-- 7. Idempotent per key; R2 still holds after the proposal ------------------------------------------------------------
select is(pg_temp.pa('00000000-0000-4000-a000-000000000906', (select grp from abs), (select k from k_dup)) ->> 'result', 'duplicate',
          'R3: the same key again → duplicate');
select is(pg_temp.runs('ok'), 1, 'R3: and no second state row');
select private.generate_case_plan('00000000-0000-4000-a000-000000000208', private.plan_system_actor());
select is(pg_temp.open_released(), 9, 'R2: a PLAN2 run after the proposal still sets no person on a released visit');

-- 8. A withdrawn absence runs nothing ---------------------------------------------------------------------------------
update public.member_absences set withdrawn_at = private.now(), withdrawn_by = '00000000-0000-4000-a000-000000000906' where absence_group = (select grp from abs);
select is(pg_temp.pa('00000000-0000-4000-a000-000000000906', (select grp from abs)) ->> 'result', 'withdrawn',
          'R3: a withdrawn absence → withdrawn, no run');
select is(pg_temp.runs('ok'), 1, 'R3: no new state row for a withdrawn absence');

-- 9. LEAVE1-3: a member whose access ended runs no command (begin_command), whatever the absence's state ------------
insert into public.member_access_events (organization_id, user_id, kind, reason_code, actor_id) values
  ('00000000-0000-4000-b000-000000000011', '00000000-0000-4000-a000-000000000906', 'ended', 'employment_ended',
   '00000000-0000-4000-a000-000000000905');
select ok((select private.access_ended('00000000-0000-4000-a000-000000000906')), 'her access has ended');
select is(pg_temp.pa('00000000-0000-4000-a000-000000000906', (select grp from abs)) ->> 'sqlstate', '42501',
          'R3 / LEAVE1-3: after the access end she cannot run it');

select * from finish();
rollback;
