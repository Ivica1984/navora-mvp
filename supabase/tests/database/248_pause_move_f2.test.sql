-- PAUSE-MOVE-F2 (CGR-393, CGR-394 of `cra`; brief docs/agents/briefs/PAUSE-MOVE-F2.md). Red first on recovery/main 3f5609d2:
-- R1, R6, C15 (CGR-393) and R2 to R4 (CGR-394) were red there (local PG16, 24/30); the rest are controls (R5 passes there only
-- because the column is missing).
-- A: a closed case names its closing date on /field (field_visits.case_closed_on); starting stays possible.
-- B: a reopened case that is not ready and then paused with an expected end E refuses a move to E + 1 like an active one.
-- K: catalogue: guards of private.case_pause_on and the grants of public.field_visits are kept.
-- Case …208 (Testteam Nord) · nurse …902 in the team · …901 not in the team. Synthetic data only.
begin;
create extension if not exists pgtap with schema extensions;
select plan(30);

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;
create function pg_temp.day(n integer) returns date language sql as $$
  select (private.now() at time zone 'Europe/Zurich')::date + n
$$;
create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('f2480000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid
$$;
create function pg_temp.answer(n integer, to_day integer, key integer) returns jsonb language sql as $$
  select public.reschedule_visit(pg_temp.id(n), pg_temp.day(to_day), '13:00', '13:30', 'Synthetischer Grund', pg_temp.id(key))
$$;
-- The closing date as /field reads it, with the caller's own rights. to_jsonb keeps the red run a failure, not an error.
create function pg_temp.closed_on(n integer, on_day integer) returns text language sql as $$
  select to_jsonb(f) ->> 'case_closed_on' from public.field_visits(pg_temp.day(on_day)) f where f.visit_id = pg_temp.id(n)
$$;
create function pg_temp.listed(n integer, on_day integer) returns boolean language sql as $$
  select exists (select 1 from public.field_visits(pg_temp.day(on_day)) f where f.visit_id = pg_temp.id(n))
$$;

-- 1 yesterday and open (the /field card), 2 and 3 past and open (moves), 4 yesterday and open (started after the closing).
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, billable, status, planned_minutes_a)
select '00000000-0000-4000-b000-000000000011', pg_temp.id(x.n), '00000000-0000-4000-a000-000000000208',
       '00000000-0000-4000-a000-000000000101', pg_temp.day(x.d), '13:00', '13:30', false, 'planned', 0
from (values (1, -1), (2, -3), (3, -4), (4, -1)) x(n, d);

-- A: the case is active, then closed (CGR-394) --------------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
select ok(pg_temp.listed(1, -1), 'C1: the open visit of yesterday is on her list of yesterday');
select is(pg_temp.closed_on(1, -1), null, 'C2: an active case names no closing date');
select is(public.close_case('00000000-0000-4000-a000-000000000208', 'died', null, pg_temp.id(101)), 'ok', 'C3: the team closes the case');
select is(pg_temp.closed_on(1, -1), pg_temp.day(0)::text, 'R2: the card of the past open visit names the closing date');
select is(pg_temp.closed_on(4, -1), pg_temp.day(0)::text, 'R3: on every open visit of the closed case');
select is(public.start_visit(pg_temp.id(4), pg_temp.id(102)), 'ok', 'C4: starting a visit of a closed case is not refused (cra, #2772 point 2)');
select is(pg_temp.closed_on(4, -1), pg_temp.day(0)::text, 'R4: the started visit still names the closing date');
reset role;
select pg_temp.act_as('00000000-0000-4000-a000-000000000901');
set local role authenticated;
select ok(not pg_temp.listed(1, -1), 'C5: somebody who is not in the team gets no row and so no closing date');
select is((select count(*)::integer from public.field_visits(pg_temp.day(-1)) f where f.case_id = '00000000-0000-4000-a000-000000000208'), 0,
  'C6: no row of this case at all');
reset role;

-- B: reopened, not ready, paused with an expected end (CGR-393) -----------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
select is(public.reopen_case('00000000-0000-4000-a000-000000000208', 'Synthetisch wiedereröffnet', pg_temp.id(111)), 'ok', 'C7: the case is reopened');
select is(pg_temp.closed_on(1, -1), null, 'R5: a reopened case names no closing date');
reset role;
select ok(jsonb_array_length(private.case_readiness('00000000-0000-4000-a000-000000000208')) > 0, 'C8: it is not ready, entries are missing');
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
select is(pg_temp.answer(2, 3, 112), '{"result": "rejected", "reason": "case_not_ready"}', 'C9: while active, a move to a later day names the missing entries');
select is(public.pause_case('00000000-0000-4000-a000-000000000208', 'hospital_stay', null, pg_temp.day(2), pg_temp.id(113)), 'ok',
  'C10: the case is paused with an expected end in two days');
select is(pg_temp.answer(2, 3, 114), '{"result": "rejected", "reason": "case_not_ready"}', 'R1: paused and not ready, a move to the day after the end is refused the same way');
select is(pg_temp.answer(2, 2, 115) ->> 'reason', 'case_paused', 'C11: a move to the end day is refused for the pause, as before');
select is(pg_temp.answer(2, 1, 116) ->> 'reason', 'case_paused', 'C12: a move to tomorrow is refused for the pause, as before');
select is(pg_temp.answer(2, -1, 117) ->> 'result', 'ok', 'C13: a move to yesterday is not touched by this rule');
reset role;
select is((select visit_date from public.care_visits where id = pg_temp.id(2)), pg_temp.day(-1), 'C14: only the move to the past was stored');
select is((select count(*)::integer from public.audit_events where table_name = 'care_visits' and entity_id = pg_temp.id(2)
             and command = 'reschedule_visit' and changed #>> '{outcome,new}' = 'case_not_ready'), 2,
  'C15: each refusal for missing entries is recorded once (one while active, one while paused)');
select is((private.case_pause_on('00000000-0000-4000-a000-000000000208', pg_temp.day(3))) ->> 'state', 'not_ready', 'R6: the rule itself answers not_ready');
select is((private.case_pause_on('00000000-0000-4000-a000-000000000208', pg_temp.day(-1))) ->> 'state', 'other', 'C16: a day before today stays other');

update public.cases set intake_consent_confirmed_at = private.now(), residence_municipality = 'Basel', residence_canton = 'BS',
  insurer_name = 'Synth Kasse', insurance_type = 'KVG', requested_start = pg_temp.day(0), needs_assessment_done_at = private.now(),
  care_needs = case when cardinality(coalesce(care_needs, '{}')) = 0 then array['Grundpflege'] else care_needs end
where id = '00000000-0000-4000-a000-000000000208';
select is(private.case_readiness('00000000-0000-4000-a000-000000000208'), '[]'::jsonb, 'C17: the missing entries are added, the case is ready');
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
select is(pg_temp.answer(3, 2, 121) ->> 'reason', 'case_paused', 'C18: ready, a move to the end day is still refused for the pause');
select is(pg_temp.answer(3, 3, 122) ->> 'result', 'ok', 'C19: ready, a move to the day after the end works');
reset role;
select is((select visit_date from public.care_visits where id = pg_temp.id(3)), pg_temp.day(3), 'C20: on the new day');

-- K: catalogue ----------------------------------------------------------------------------------------------------------------
select is((select p.prosecdef and p.provolatile = 's' and p.proconfig = array['search_path=""']
           from pg_proc p where p.oid = 'private.case_pause_on(uuid, date)'::regprocedure), true,
  'K1: private.case_pause_on stays security definer, stable, search_path empty');
select is((select count(*)::integer from unnest(array['public', 'anon', 'authenticated', 'service_role']) r
           where r <> 'public' and has_function_privilege(r, 'private.case_pause_on(uuid, date)', 'execute')), 0,
  'K2: no app role may call private.case_pause_on');
select is((select array_agg(r order by r) from unnest(array['anon', 'authenticated', 'service_role']) r
           where has_function_privilege(r, 'public.field_visits(date)', 'execute')), array['authenticated', 'service_role'],
  'K3: public.field_visits keeps its grants: authenticated and service_role, not anon');
select is((select not p.prosecdef and p.provolatile = 's' and p.proconfig = array['search_path=""']
           from pg_proc p where p.oid = 'public.field_visits(date)'::regprocedure), true,
  'K4: public.field_visits stays invoker (her own rights), stable, search_path empty');

select * from finish();
rollback;
