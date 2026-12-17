-- PAUSE-MOVE (draft brief; CGR-386 of `cra`): red probe, do not merge. Decision of `po`, 2026-12-17: a visit can not be
-- moved into a pause. Today `reschedule_visit` does not read the case status (the guard of 0024 runs on insert only).
-- P: red today, the decision. Q: red today, a second gap found while writing this probe; the rule is not decided yet,
--    so Q only states what a person may expect after «ok». C: controls, green today and after the fix.
-- Case …208 (Testteam Nord) · nurse …902 in the team. Pause: hospital stay, expected end today + 3. Synthetic data only.
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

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

select * from finish();
rollback;
