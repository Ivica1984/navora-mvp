-- PAUSE-MOVE (0236; CGR-386 of `cra`, AUT-403 of `aia`; brief docs/agents/briefs/PAUSE-MOVE.md; ADR-268).
-- Red first: #2747 (P1 to P5 and Q1 to Q4 were red on cf8243a4, C1 to C10 are its controls; all unchanged here).
-- P: no move into a pause. Q: an ok move ends the suspension. N: a pause without an end. E: the end has passed.
-- X: a later end in one act (extend_pause). R: rights. The clock of E and X is the test clock (private.test_clock).
-- Case …208 (Testteam Nord) · nurse …902 in the team. Pause: hospital stay, expected end today + 3. Synthetic data only.
begin;
create extension if not exists pgtap with schema extensions;
select plan(63);

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;
create function pg_temp.day(n integer) returns date language sql as $$
  select (private.now() at time zone 'Europe/Zurich')::date + n
$$;
create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('f2450000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid
$$;
create function pg_temp.move(n integer, to_day integer, key integer) returns text language sql as $$
  select public.reschedule_visit(pg_temp.id(n), pg_temp.day(to_day), '13:00', '13:30', 'Synthetischer Grund', pg_temp.id(key)) ->> 'result'
$$;

insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, billable, status, planned_minutes_a)
select '00000000-0000-4000-b000-000000000011', pg_temp.id(x.n), '00000000-0000-4000-a000-000000000208',
       '00000000-0000-4000-a000-000000000101', pg_temp.day(x.d), '13:00', '13:30', false, 'planned', 0
from (values (1, 10), (2, 11), (3, 12), (4, 13), (5, 14), (6, 2), (7, 1)) x(n, d);

select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
select is(public.pause_case('00000000-0000-4000-a000-000000000208', 'hospital_stay', null, pg_temp.day(3), pg_temp.id(101)), 'ok',
  'C1: the team pauses the case, expected end in three days');
reset role;
select ok((select bool_and(suspended_at is null) from public.care_visits where id in (select pg_temp.id(n) from generate_series(1, 5) n)),
  'C2: visits after the expected end stay planned (0024)');
select ok((select bool_and(suspended_at is not null) from public.care_visits where id in (pg_temp.id(6), pg_temp.id(7))),
  'C3: visits inside the pause are suspended');

-- P: a later visit is moved into the pause -----------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
select isnt(pg_temp.move(1, 2, 111), 'ok', 'P1: a move to a day inside the pause is refused');
select isnt(pg_temp.move(2, 3, 112), 'ok', 'P2: a move to the expected end, the last day of the pause, is refused');
select isnt(public.move_visit_to_today(pg_temp.id(3), pg_temp.day(0), '23:00', '23:30', 'Synthetischer Grund', pg_temp.id(113)) ->> 'result', 'ok',
  'P3: «Heute machen» during the pause is refused');
select is(pg_temp.move(4, 4, 114), 'ok', 'C4: a move to the day after the expected end works as today');
reset role;
select is((select count(*)::integer from public.care_visits
           where case_id = '00000000-0000-4000-a000-000000000208' and status = 'planned' and suspended_at is null
             and visit_date between pg_temp.day(0) and pg_temp.day(3)), 0,
  'P4: no visit of the paused case stays planned inside the pause (nobody travels to a client in hospital)');
select is((select count(*)::integer from public.audit_events
           where table_name = 'care_visits' and entity_id = pg_temp.id(1) and command = 'reschedule_visit' and changed ? 'outcome'), 1,
  'P5: the refusal is recorded once');

-- Q: a suspended visit is moved to a day after the pause -----------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
select is(pg_temp.move(6, 5, 121), 'ok', 'C5: a suspended visit can be moved to a day after the expected end');
reset role;
select ok((select suspended_at is null from public.care_visits where id = pg_temp.id(6)),
  'Q1: after «ok» on a day outside the pause, the visit counts as planned like the visits beside it');

-- The case is resumed two days late: the visit of tomorrow is past by then and stays suspended «for the team to replan»
-- (0024). The test moves its date into the past instead of the clock.
update public.care_visits set visit_date = pg_temp.day(-1) where id = pg_temp.id(7);
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
select is(public.resume_case('00000000-0000-4000-a000-000000000208', pg_temp.id(131)), 'ok', 'C6: the case is resumed');
select is(pg_temp.move(7, 0, 132), 'ok', 'C7: the team replans the past visit, as 0024 intends');
reset role;
select ok((select suspended_at is null from public.care_visits where id = pg_temp.id(7)),
  'Q2: a visit replanned on an active case is not suspended any more');
select is((select lifecycle from public.cases where id = '00000000-0000-4000-a000-000000000208'), 'active', 'C8: the case is active');
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
select lives_ok($$ select public.depart_visit(pg_temp.id(7), pg_temp.id(133)) $$, 'Q3: the nurse can start the replanned visit today');
reset role;

-- An open case visit nobody is responsible for must be seen by Operations, also after it was replanned. A fresh one is the control.
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, billable, status, planned_minutes_a, suspended_at)
select '00000000-0000-4000-b000-000000000011', pg_temp.id(x.n), '00000000-0000-4000-a000-000000000208',
       '00000000-0000-4000-a000-000000000101', pg_temp.day(x.d), '13:00', '13:30', false, 'planned', 0, x.s
from (values (8, 0, null::timestamptz), (9, -1, private.now() - interval '2 days')) x(n, d, s);
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
select is(pg_temp.move(9, 0, 141), 'ok', 'C9: a second past visit is replanned to today');
reset role;
select pg_temp.act_as('00000000-0000-4000-a000-000000000904');
set local role authenticated;
select ok(exists (select 1 from public.operations_exceptions() where entity_id = pg_temp.id(8) and exception_type like 'visit_uncovered%'),
  'C10: Operations sees an uncovered visit of today');
select ok(exists (select 1 from public.operations_exceptions() where entity_id = pg_temp.id(9) and exception_type like 'visit_uncovered%'),
  'Q4: Operations sees the replanned uncovered visit of today too');
reset role;

-- N: a pause without an end, through the same commands -------------------------------------------------------------------
create function pg_temp.at_day(n integer) returns void language sql as $$
  select set_config('navora.test_now', (((current_setting('pm.base')::date + n)::text || ' 09:00')::timestamp at time zone 'Europe/Zurich')::text, true)
$$;
create function pg_temp.refused(n integer, to_day integer, key integer) returns text language sql as $$
  select concat_ws(' ', r ->> 'result', r ->> 'reason', coalesce(r ->> 'expected_end', '-'), r ->> 'end_passed')
  from public.reschedule_visit(pg_temp.id(n), pg_temp.day(to_day), '14:00', '14:30', 'Synthetischer Grund', pg_temp.id(key)) r
$$;
create function pg_temp.extend(to_day integer, key integer) returns text language sql as $$
  select public.extend_pause('00000000-0000-4000-a000-000000000208', pg_temp.day(to_day), pg_temp.id(key))
$$;
create function pg_temp.suspended(n integer) returns boolean language sql security definer as $$
  select suspended_at is not null from public.care_visits where id = pg_temp.id(n)
$$;
grant execute on all functions in schema pg_temp to authenticated;
-- The clock starts tomorrow morning, after every entry of the parts above.
select set_config('pm.base', pg_temp.day(1)::text, true);
insert into private.test_clock (enabled) values (true) on conflict do nothing;
update private.test_clock set enabled = true;
select pg_temp.at_day(0);
-- The visits of this part lie on days of their own.
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, billable, status, planned_minutes_a)
select '00000000-0000-4000-b000-000000000011', pg_temp.id(x.n), '00000000-0000-4000-a000-000000000208',
       '00000000-0000-4000-a000-000000000101', pg_temp.day(x.d), '14:00', '14:30', false, 'planned', 0
from (values (21, 20), (22, 1), (23, 6), (24, 7), (25, 8), (26, 9), (27, 3)) x(n, d);

select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
select set_config('navora.test_now', (private.now() + interval '1 minute')::text, true);
set local role authenticated;
select is(public.extend_pause('00000000-0000-4000-a000-000000000208', pg_temp.day(5), pg_temp.id(201)), 'wrong_state', 'X1: a case that runs has no pause to extend');
select is(public.pause_case('00000000-0000-4000-a000-000000000208', 'hospital_stay', null, null, pg_temp.id(202)), 'ok', 'N1: pause without an end');
select is(pg_temp.refused(21, 1, 203), 'rejected case_paused - false', 'N2: without an end, a move to tomorrow is refused with the reason');
select is(pg_temp.refused(21, 200, 204), 'rejected case_paused - false', 'N3: without an end, a move to a day far ahead is refused too');
select is(pg_temp.extend(5, 205), 'end_not_later', 'X2: a pause without an end already covers every day; no end is entered afterwards');
select set_config('navora.test_now', (private.now() + interval '1 minute')::text, true);
select is(public.resume_case('00000000-0000-4000-a000-000000000208', pg_temp.id(206)), 'ok', 'N4: the case is resumed');
select is(pg_temp.move(21, 19, 207), 'ok', 'N5: after that the same visit can be moved');

-- E: the expected end passes, nobody resumes ------------------------------------------------------------------------------
select set_config('navora.test_now', (private.now() + interval '1 minute')::text, true);
select is(public.pause_case('00000000-0000-4000-a000-000000000208', 'rehabilitation', null, pg_temp.day(2), pg_temp.id(211)), 'ok', 'E1: pause with an end in two days');
select ok(pg_temp.suspended(22) and not pg_temp.suspended(27), 'E2: the visit of tomorrow is suspended, the one after the end is not');
reset role;
select pg_temp.at_day(3);
set local role authenticated;
select is(pg_temp.refused(21, 0, 212), 'rejected case_paused ' || pg_temp.day(-1) || ' true', 'E3: the day after the end, a move to today is refused and says that the end has passed');
select is(pg_temp.refused(21, 30, 213), 'rejected case_paused ' || pg_temp.day(-1) || ' true', 'E4: a later day is refused too');
select ok(not pg_temp.suspended(27), 'E5: the visit planned for today stays planned; nothing is suspended by itself');
select is(pg_temp.refused(22, -1, 214), 'ok -', 'E6: a move to yesterday is not touched by this rule');
select ok(pg_temp.suspended(22), 'E7: it ends no suspension either');

-- X: a later end, in one act ----------------------------------------------------------------------------------------------
select is(pg_temp.extend(-1, 221), 'end_not_later', 'X3: the same end is refused');
select is(pg_temp.extend(-2, 222), 'end_not_later', 'X4: an earlier end is refused');
select throws_ok($$ select public.extend_pause('00000000-0000-4000-a000-000000000208', null, pg_temp.id(223)) $$, '22023', null, 'X5: a date is required');
select is(pg_temp.extend(4, 224), 'ok', 'X6: a new end, four days from now');
select ok(pg_temp.suspended(27) and pg_temp.suspended(23) and pg_temp.suspended(24), 'X7: planned visits from today to the new end are suspended, its last day included');
select ok(not pg_temp.suspended(25) and not pg_temp.suspended(26), 'X8: visits after the new end stay planned');
select is(pg_temp.extend(4, 224), 'duplicate', 'X9: the same tap again is a duplicate');
select is(pg_temp.extend(4, 225), 'end_not_later', 'X10: the same end in a new tap changes nothing');
select is(pg_temp.refused(21, 4, 226), 'rejected case_paused ' || pg_temp.day(4) || ' false', 'X11: the last day of the new pause is refused');
select is(pg_temp.move(21, 5, 227), 'ok', 'X12: the day after it works');
select is(pg_temp.move(23, 6, 228), 'ok', 'X13: a suspended visit moves to a day after the new end');
select ok(not pg_temp.suspended(23), 'X14: and counts as planned again');
select is((select concat_ws(' ', lifecycle, last_kind, last_reason, expected_end::text) from public.team_case_lifecycle()
           where case_id = '00000000-0000-4000-a000-000000000208'),
  'paused pause_extended rehabilitation ' || pg_temp.day(4), 'X15: the card reads paused, the old reason and the new end');
reset role;
select is((select count(*)::integer from public.case_lifecycle_events where case_id = '00000000-0000-4000-a000-000000000208' and kind = 'pause_extended'), 1,
  'X16: one entry for the new end');
select is((select concat_ws(' ', previous_end::text, expected_end::text, actor_id::text) from public.case_lifecycle_events where kind = 'pause_extended'),
  concat_ws(' ', pg_temp.day(-1)::text, pg_temp.day(4)::text, '00000000-0000-4000-a000-000000000902'), 'X17: with both dates and the person');
select is((select count(*)::integer from public.case_lifecycle_events where case_id = '00000000-0000-4000-a000-000000000208' and kind = 'resume'), 2,
  'X18: no «resume» is recorded for it (two earlier ones: C6, N4)');
select is((select count(*)::integer from public.audit_events where table_name = 'case_lifecycle_events' and command = 'extend_pause'), 1, 'X19: audited once, as the other case commands');
select is((select before ->> 'suspended' || ' ' || (after ->> 'suspended') from public.visit_plan_changes where visit_id = pg_temp.id(23)), 'true false',
  'X20: the plan log says that the move ended the suspension');
select throws_ok($$ update public.case_lifecycle_events set expected_end = current_date where kind = 'pause_extended' $$, null, null, 'X21: the entry can not be changed');
select throws_ok($$ insert into public.case_lifecycle_events (organization_id, case_id, kind, expected_end, actor_id, idempotency_key)
  values ('00000000-0000-4000-b000-000000000011', '00000000-0000-4000-a000-000000000208', 'pause_extended', current_date, '00000000-0000-4000-a000-000000000902', gen_random_uuid()) $$,
  '23514', null, 'X22: a new end without the one before it can not be stored');
select is((select h.detail ->> 'previous_end' from private.handover_entries(pg_temp.id(25), '00000000-0000-4000-a000-000000000902') h where h.kind = 'case_pause_extended'),
  pg_temp.day(-1)::text, 'X23: «Seit deinem letzten Einsatz» carries the end before it');

-- R: rights -----------------------------------------------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-a000-000000000904');
set local role authenticated;
select is(pg_temp.extend(9, 231), 'rejected', 'R1: Operations may not pause, so it may not enter a new end');
reset role;
select pg_temp.act_as('00000000-0000-4000-a000-000000000901');
set local role authenticated;
select is(pg_temp.extend(9, 232), 'rejected', 'R2: somebody of the organisation who is not in the team (the coach) may not');
select is(pg_temp.refused(25, 1, 233), 'rejected not_team_member -', 'R3: she learns nothing about the pause from a move');
reset role;
select pg_temp.act_as('00000000-0000-4000-a000-000000000907');
set local role authenticated;
select throws_ok($$ select public.extend_pause('00000000-0000-4000-a000-000000000208', current_date + 9, gen_random_uuid()) $$, '42501', 'access_ended', 'R7: somebody whose access ended runs no command (LEAVE1-3)');
reset role;
set local role anon;
select throws_ok($$ select public.extend_pause('00000000-0000-4000-a000-000000000208', current_date + 9, gen_random_uuid()) $$, '42501', null, 'R4: nobody without a sign-in');
reset role;
select is((select count(*)::integer from unnest(array['private.lock_case_pause(uuid,boolean)', 'private.case_pause_on(uuid,date)', 'private.case_pause_end(uuid)']) f
           where has_function_privilege('authenticated', f, 'execute') or has_function_privilege('anon', f, 'execute')), 0, 'R5: the three internal functions are not callable by an app role');
select ok(has_column_privilege('authenticated', 'public.case_lifecycle_events', 'previous_end', 'select')
          and not has_column_privilege('anon', 'public.case_lifecycle_events', 'previous_end', 'select')
          and not has_column_privilege('authenticated', 'public.case_lifecycle_events', 'previous_end', 'insert, update'),
  'R6: the new column is readable like expected_end, never writable, and not for anon');

-- After a resume every move works again.
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
select is(public.resume_case('00000000-0000-4000-a000-000000000208', pg_temp.id(241)), 'ok', 'E8: the case is resumed');
select is(pg_temp.move(27, 0, 242), 'ok', 'E9: then a move to today works');
reset role;

select * from finish();
rollback;
