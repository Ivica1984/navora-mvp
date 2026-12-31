-- TEAM-AUTOPLAN-3 R5 (brief docs/agents/briefs/TEAM-AUTOPLAN-3.md, po decision 2; migration 0221): when change_absence
-- returns released visits to the nurse, it closes their undecided current day-plan lines in the same transaction.
-- Shortening returns the visits after the new end (their lines close, the earlier ones stay); withdrawal returns the
-- rest. Synthetic data only (fixtures as in pgTAP 225: Testteam Nord …101, case …208, …906 primary, …902 deputy).
begin;
create extension if not exists pgtap with schema extensions;

select plan(13);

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

create function pg_temp.open_lines(d_from integer, d_to integer) returns int language sql as $$
  select count(*)::int from public.day_plan_lines dl
  where dl.team_id = pg_temp.team() and dl.plan_date between pg_temp.today() + d_from and pg_temp.today() + d_to
    and not exists (select 1 from public.day_plan_line_closures z where z.suggestion_id = dl.suggestion_id)
    and not exists (select 1 from public.ai_confirmations k where k.suggestion_id = dl.suggestion_id)
    and dl.visit_id in (select x.id from public.care_visits x where x.case_id = '00000000-0000-4000-a000-000000000208' and x.plan_generated) $$;
create function pg_temp.change(p_withdraw boolean, p_until date) returns jsonb language sql as $$
  select pg_temp.as_user('00000000-0000-4000-a000-000000000906',
    format('public.change_absence(%L::uuid, %L::boolean, %L::date, null, gen_random_uuid())',
           (select grp from abs), p_withdraw, p_until)) $$;
insert into public.team_day_proposal_settings (organization_id, team_id, enabled, switched_on_at)
values ('00000000-0000-4000-b000-000000000011', pg_temp.team(), true, private.now());

select is(pg_temp.pa('00000000-0000-4000-a000-000000000906', (select grp from abs)) ->> 'proposal', 'ok', 'R3 ran: proposal ok');
select is(pg_temp.open_lines(1, 7), 7, 'seven open lines for the released visits of days +1..+7 (this case)');

-- Shortening to day +3: the visits of days +4..+9 return to her; the lines of days +4..+7 close, days +1..+3 stay.
create temp table c1 as select pg_temp.change(false, pg_temp.today() + 3) as r;
select is((select r ->> 'result' from c1), 'ok', 'R5: the absence is shortened to day +3');
select is((select (r ->> 'returned', r ->> 'lines_closed')::text from c1), '(6,4)',
          'R5: six visits (days +4..+9) return, the four lines of days +4..+7 are closed');
select is(pg_temp.open_lines(4, 7), 0, 'R5: no open line is left for a returned visit');
select is(pg_temp.open_lines(1, 3), 3, 'R5: the lines of days +1..+3 (still released) stay open');
select ok((select bool_and(responsible_user_id = '00000000-0000-4000-a000-000000000906')
           from public.care_visits where id in (select (pg_temp.vis(g)).id from generate_series(4, 9) g)),
          'R5: the returned visits are hers again');
select is((select count(*)::int from public.day_plan_line_closures z
           where z.team_id = pg_temp.team() and z.closed_by_proposal_id = (select grp from abs)), 4,
          'R5: the closures name the absence group (not a proposal: AUT-345)');
select is((select count(*)::int from public.day_plan_line_closures z
           where z.team_id = pg_temp.team() and z.closed_by_proposal_id = (select grp from abs)
             and z.closure_source = 'absence_end'), 4,
          'TEAM-AUTOPLAN-2 W5 (AUT-352): the four closures are recorded as absence_end, never as a team request');

-- Withdrawal: the rest returns; their lines close. A second change of a withdrawn absence closes nothing.
create temp table c2 as select pg_temp.change(true, null) as r;
select is((select (r ->> 'result', r ->> 'returned', r ->> 'lines_closed')::text from c2), '(ok,3,3)',
          'R5: withdrawal returns days +1..+3 and closes their three lines');
select is(pg_temp.open_lines(1, 7), 0, 'R5: after the withdrawal no open line is left in the week');
select is(pg_temp.open_released(), 0, 'every released visit has its nurse again');
select is((select count(*)::int from public.day_plan_lines where team_id = pg_temp.team()
             and visit_id in (select x.id from public.care_visits x where x.case_id = '00000000-0000-4000-a000-000000000208' and x.plan_generated)), 7,
          'R5: nothing is deleted (the seven ledger lines stay, closed)');

select * from finish();
rollback;
