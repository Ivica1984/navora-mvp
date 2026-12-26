-- PAUSE-MOVE-F1 (0237; CGR-391 of `cra`; brief docs/agents/briefs/PAUSE-MOVE-F1.md; ADR-269). Red first: #2771 (A1 to A7 and
-- B1 to B3 were red there, C1 to C14 are its controls; all unchanged here).
-- A past open visit of a closed case is not moved to today or later; nor on a reopened case that is not ready, where a new
-- visit is refused too (NV003). A: closed case. B: reopened, not ready. C: controls. D: new with the fix.
-- Case …208 (Testteam Nord) · nurse …902 in the team. Synthetic data only.
begin;
create extension if not exists pgtap with schema extensions;
select plan(31);

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;
create function pg_temp.day(n integer) returns date language sql as $$
  select (private.now() at time zone 'Europe/Zurich')::date + n
$$;
create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('f2460000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid
$$;
create function pg_temp.move(n integer, to_day integer, key integer) returns text language sql as $$
  select public.reschedule_visit(pg_temp.id(n), pg_temp.day(to_day), '13:00', '13:30', 'Synthetischer Grund', pg_temp.id(key)) ->> 'result'
$$;
create function pg_temp.answer(n integer, to_day integer, key integer) returns jsonb language sql as $$
  select public.reschedule_visit(pg_temp.id(n), pg_temp.day(to_day), '13:00', '13:30', 'Synthetischer Grund', pg_temp.id(key))
$$;
create function pg_temp.refusals(n integer) returns integer language sql as $$
  select count(*)::integer from public.audit_events
  where table_name = 'care_visits' and entity_id = pg_temp.id(n) and command = 'reschedule_visit' and changed ? 'outcome'
$$;

-- 1 to 4 past and open, 5 in five days, 6 past and open for part B, 7 past and open for C4, 8 for D.
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, billable, status, planned_minutes_a)
select '00000000-0000-4000-b000-000000000011', pg_temp.id(x.n), '00000000-0000-4000-a000-000000000208',
       '00000000-0000-4000-a000-000000000101', pg_temp.day(x.d), '13:00', '13:30', false, 'planned', 0
from (values (1, -1), (2, -2), (3, -3), (4, -4), (5, 5), (6, -5), (7, -1), (8, -6)) x(n, d);

-- A: the case is closed ---------------------------------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
select is(public.close_case('00000000-0000-4000-a000-000000000208', 'died', null, pg_temp.id(101)), 'ok', 'C1: the team closes the case');
reset role;
select is((select status from public.care_visits where id = pg_temp.id(5)), 'cancelled', 'C2: closing cancels the visit in five days');
select is((select count(*)::integer from public.care_visits where id in (select pg_temp.id(n) from unnest(array[1, 2, 3, 4, 6, 7, 8]) n) and status = 'planned'), 7,
  'C3: the past open visits stay as they are');

select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
-- C4 describes today's behaviour for the open question of the brief (should a start check the case?); it is not a decided rule.
select is(public.start_visit(pg_temp.id(7), pg_temp.id(102)), 'ok', 'C4: care given yesterday can still be recorded late after the closing');
select is(public.cancel_visit(pg_temp.id(4), 'team_cancelled', null, pg_temp.id(103)), 'ok', 'C5: cancelling a past open visit of a closed case works');
select is(pg_temp.move(1, 0, 111), 'rejected', 'A1: a move to today is refused');
select is(pg_temp.move(2, 3, 112), 'rejected', 'A2: a move to a later day is refused');
select is(public.move_visit_to_today(pg_temp.id(3), pg_temp.day(0), '23:00', '23:30', 'Synthetischer Grund', pg_temp.id(113)) ->> 'result', 'rejected',
  'A3: «Heute machen» is refused');
reset role;
select is((select count(*)::integer from public.care_visits where case_id = '00000000-0000-4000-a000-000000000208' and status = 'planned'
             and visit_date >= pg_temp.day(0)), 0, 'A4: the closed case has no planned visit from today on');
select is(pg_temp.refusals(1), 1, 'A5: the refusal to today is recorded once');
select is(pg_temp.refusals(2), 1, 'A6: the refusal to a later day is recorded once');
select is(pg_temp.refusals(3), 1, 'A7: the refused «Heute machen» is recorded once');
select pg_temp.act_as('00000000-0000-4000-a000-000000000901');
set local role authenticated;
select is(pg_temp.move(2, 1, 122), 'rejected', 'C6: somebody who is not in the team is refused as before');
reset role;

select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
select is(pg_temp.answer(8, 0, 151), '{"result": "rejected", "reason": "case_closed"}', 'D1: the answer names the closed case');
select is(pg_temp.move(8, 0, 151), 'rejected', 'D2: the same tap again is refused again');
select is(pg_temp.move(8, -1, 152), 'ok', 'D3: a move to yesterday is not touched by this rule');
reset role;
select is((select string_agg(distinct changed #>> '{outcome,new}', ',') from public.audit_events where entity_id = pg_temp.id(8) and command = 'reschedule_visit' and changed ? 'outcome'),
  'case_closed', 'D4: the recorded refusal names the closed case');

-- B: the case is reopened and not ready -------------------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
select is(public.reopen_case('00000000-0000-4000-a000-000000000208', 'Synthetisch wiedereröffnet', pg_temp.id(131)), 'ok', 'C7: the case is reopened');
reset role;
select ok(jsonb_array_length(private.case_readiness('00000000-0000-4000-a000-000000000208')) > 0, 'C8: it is not ready, entries are missing');
-- The assessment entry is set so that the planning itself reaches the readiness guard.
update public.cases set needs_assessment_done_at = private.now() where id = '00000000-0000-4000-a000-000000000208';
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
select throws_ok($$ select public.plan_visit('00000000-0000-4000-a000-000000000208', pg_temp.day(2), '09:00', '09:30', 30, 0, 0, false, null, pg_temp.id(132)) $$,
  'NV003', null, 'C9: a new visit is refused');
select is(pg_temp.move(6, 2, 133), 'rejected', 'B1: so a past open visit can not be moved to that day either');
select is(pg_temp.answer(8, 2, 153), '{"result": "rejected", "reason": "case_not_ready"}', 'D5: the answer names the missing entries');
select is(pg_temp.move(8, -1, 154), 'ok', 'D6: a move to yesterday works here too');
select is(public.cancel_visit(pg_temp.id(8), 'team_cancelled', null, pg_temp.id(155)), 'ok', 'D7: and cancelling it works');
reset role;
select is(pg_temp.refusals(6), 1, 'B2: the refusal is recorded once');
select is((select visit_date from public.care_visits where id = pg_temp.id(6)), pg_temp.day(-5), 'B3: and nothing moved');

update public.cases set intake_consent_confirmed_at = private.now(), residence_municipality = 'Basel', residence_canton = 'BS',
  insurer_name = 'Synth Kasse', insurance_type = 'KVG', requested_start = pg_temp.day(0),
  care_needs = case when cardinality(coalesce(care_needs, '{}')) = 0 then array['Grundpflege'] else care_needs end
where id = '00000000-0000-4000-a000-000000000208';
select is(private.case_readiness('00000000-0000-4000-a000-000000000208'), '[]'::jsonb, 'C10: the missing entries are added, the case is ready');
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
select is(pg_temp.move(6, 4, 141), 'ok', 'C11: then the move works');
select is(pg_temp.move(6, 5, 141), 'duplicate', 'C12: the same tap again is a duplicate');
reset role;
select is((select status from public.care_visits where id = pg_temp.id(6)), 'planned', 'C13: the moved visit is planned');
select is((select visit_date from public.care_visits where id = pg_temp.id(6)), pg_temp.day(4), 'C14: on the new day');

select * from finish();
rollback;
