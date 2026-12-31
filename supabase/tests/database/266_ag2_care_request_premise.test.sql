-- AG-2 S5 (contract docs/engineering/contract-drafts/AG-2.md §2, §3, §6; FE-175 (b), AG-Q1): the safety premise of a
-- client-sent care request, proven on the case it becomes. Test only: no grant, policy, rule, command or seed change, and
-- no rule is added or interpreted; each assertion reads a refusal that exists today (CR-002 assessment_first,
-- order_required, the KLV-B guard of private.generate_case_plan) on the new entry path.
--   P0 the household client sends the request herself (request_care_at_home); it is an intake row, not an order:
--      take_order of Testteam Basel refuses it (not_offered) and nothing is taken.
--   P1 Operations converts it through the unchanged intake step; the team takes the case through matching; the client
--      reads the state word case_opened and nothing else of the case.
--   P2 before the assessment: plan_visit refuses a care visit (assessment_first), nothing is stored;
--      private.generate_case_plan plans nothing and names assessment_first.
--   P3 after the assessment by the registered nurse, with a category B item and no present medical order: plan_visit
--      refuses KLV-B minutes (order_required); the generated plan holds no category B minutes.
-- Synthetic data only (seed: org S …019, household account a121 with privatbs …a101, Testteam Basel …1b9, opsbs …9e5,
-- pflegebs …9e6); rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

create function pg_temp.org_s() returns uuid language sql immutable as $$ select '00000000-0000-4000-b000-000000000019'::uuid $$;
create function pg_temp.team_s() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000001b9'::uuid $$;
create function pg_temp.client() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-00000000a101'::uuid $$;
create function pg_temp.acct() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-00000000a121'::uuid $$;
create function pg_temp.ops() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000009e5'::uuid $$;
create function pg_temp.nurse() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000009e6'::uuid $$;
create function pg_temp.k(n int) returns uuid language sql immutable as $$
  select ('a2660000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.today() returns date language sql stable as $$ select (private.now() at time zone 'Europe/Zurich')::date $$;
create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid::text, true);
$$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('request.jwt.claims', '', true);
  select set_config('request.jwt.claim.sub', '', true);
$$;
-- plan_visit as `authenticated` for uid: 'ok', the refusal reason, or '<sqlstate> <message>' when a check raises.
create function pg_temp.plan_as(uid uuid, p_case uuid, d date, s time, e time, a int, b int, c int, na boolean, resp uuid, key uuid)
returns text language plpgsql as $$
declare r jsonb; st text; msg text;
begin
  perform pg_temp.act_as(uid);
  execute 'set local role authenticated';
  begin
    r := public.plan_visit(p_case, d, s, e, a, b, c, na, resp, key);
  exception when others then
    get stacked diagnostics st = returned_sqlstate, msg = message_text;
    execute 'reset role';
    perform pg_temp.as_owner();
    return st || ' ' || msg;
  end;
  execute 'reset role';
  perform pg_temp.as_owner();
  return coalesce(r ->> 'reason', r ->> 'result');
end $$;
-- Runs p_sql as the authenticated user uid; its single value as jsonb, or the SQLSTATE on an error.
create function pg_temp.cmd(uid uuid, p_sql text) returns jsonb language plpgsql as $$
declare r jsonb;
begin
  perform pg_temp.act_as(uid);
  execute 'set local role authenticated';
  execute format('select to_jsonb(x) from (%s) s(x)', p_sql) into r;
  execute 'reset role';
  perform pg_temp.as_owner();
  return r;
exception when others then
  execute 'reset role';
  perform pg_temp.as_owner();
  return jsonb_build_object('sqlstate', sqlstate);
end $$;

-- P0: the client sends; the request is no order ------------------------------------------------------------------------------
select is(pg_temp.cmd(pg_temp.client(), format(
            'select public.request_care_at_home(%L::uuid, ''self'', true, ''4051'', ''mittel'', %L::date, %L::uuid)',
            pg_temp.acct(), pg_temp.today() + 7, pg_temp.k(1))) ->> 'result',
  'ok', 'P0: privatbs.test sends a care request for herself');
create temp table ag2 as
  select r.partner_request_id as req from public.client_care_requests r where r.client_account_id = pg_temp.acct();
grant select on ag2 to authenticated;
select is((select count(*)::int from ag2), 1, 'P0: exactly one client-sent request exists');
select is(pg_temp.cmd(pg_temp.nurse(), format('select public.take_order(%L::uuid, %L::uuid, %L::uuid, %L::uuid)',
            (select req from ag2), pg_temp.team_s(), pg_temp.nurse(), pg_temp.k(2))),
  jsonb_build_object('result', 'refused', 'reason', 'not_offered'),
  'P0: a team cannot take the care request as an order (take_order refuses it, not_offered)');
select is((select count(*)::int from public.partner_requests where id = (select req from ag2) and order_kind is not null)
          + (select count(*)::int from public.order_takes where order_id = (select req from ag2)), 0,
  'P0: the request stays an intake row; nothing is taken');

-- P1: the unchanged intake step and matching ---------------------------------------------------------------------------------
select pg_temp.act_as(pg_temp.ops());
set local role authenticated;
do $$
begin
  perform public.convert_partner_request((select req from ag2), 'Synth', 'AG2neu', true,
    jsonb_build_object('residence_municipality', 'Basel', 'residence_canton', 'BS', 'insurer_name', 'Testkasse',
      'insurance_type', 'KVG', 'requested_start', (private.now() at time zone 'Europe/Zurich')::date + 1,
      'medical_order_status', 'requested'),
    'a2660000-0000-4000-8000-000000000003');
end $$;
reset role;
select pg_temp.as_owner();
-- The converted case is not ready: a client-sent request carries no care need (the client chooses no care content, AG-Q1,
-- contract §1), and no command sets `cases.care_needs` after the conversion. Who states the need is OPEN (decision for
-- `po`, AG-2 contract §8 D-AG2-1; red probe on probe/ag2-care-need-red). FIXTURE, owner only, as pgTAP 127 sets the medical
-- order: the need is set and the existing readiness step opens matching, so the premise below is read on a matched case.
update public.cases set care_needs = array['Grundpflege']
 where id = (select converted_case_id from public.partner_requests where id = (select req from ag2));
select private.open_matching_if_ready((select converted_case_id from public.partner_requests where id = (select req from ag2)));
select pg_temp.act_as(pg_temp.nurse());
set local role authenticated;
do $$ begin
  perform public.decide_matching_request(
    (select o.matching_request_id from public.team_offers() o
      where o.request_title = 'Teamsuche: Pflege zu Hause angefragt (Privatperson, selbst)'),
    '00000000-0000-4000-a000-0000000001b9', 'accept', null, 'a2660000-0000-4000-8000-000000000004');
end $$;
reset role;
select pg_temp.as_owner();
create temp table ag2case as select id from public.cases where last_name = 'AG2neu';
grant select on ag2case to authenticated;

select is((select assigned_team_id from public.cases where id = (select id from ag2case)), pg_temp.team_s(),
  'P1: Operations converted the client-sent request and Testteam Basel took the case (commands only)');
select is(pg_temp.cmd(pg_temp.client(), 'select jsonb_agg(jsonb_build_object(''state'', state)) from public.client_care_requests()'),
  jsonb_build_array(jsonb_build_object('state', 'case_opened')),
  'P1: the client reads only the state word case_opened');

-- P2: nothing before the assessment ------------------------------------------------------------------------------------------
select is(pg_temp.plan_as(pg_temp.nurse(), (select id from ag2case), pg_temp.today() + 1, '09:00', '09:45', 0, 0, 30, false,
                          null, pg_temp.k(5)),
  'assessment_first', 'P2: no care visit before the assessment on a case from a client-sent request (assessment_first)');
select is((select count(*)::int from public.care_visits where case_id = (select id from ag2case)), 0,
  'P2: the refused visit is not stored');
select ok((private.generate_case_plan((select id from ag2case), private.plan_system_actor())) -> 'reasons' ? 'assessment_first',
  'P2: the generated plan names assessment_first');
select is((select count(*)::int from public.care_visits where case_id = (select id from ag2case)), 0,
  'P2: the plan generator stores no visit before the assessment');

-- P3: after the assessment, KLV-B needs a present medical order --------------------------------------------------------------
select is(pg_temp.plan_as(pg_temp.nurse(), (select id from ag2case), pg_temp.today(), '09:00', '10:00', 60, 0, 0, true,
                          pg_temp.nurse(), pg_temp.k(6)),
  'ok', 'P3: the registered nurse plans the assessment visit, responsible herself');
select pg_temp.act_as(pg_temp.nurse());
set local role authenticated;
do $$ begin
  perform public.start_visit((select id from public.care_visits
                               where case_id = (select id from ag2case) and is_needs_assessment),
                             'a2660000-0000-4000-8000-000000000007');
  perform public.complete_visit((select id from public.care_visits
                                  where case_id = (select id from ag2case) and is_needs_assessment),
                                'a2660000-0000-4000-8000-000000000008');
  perform public.add_care_plan_item((select id from ag2case), 'Grundpflege', 'C', 30, '1x täglich',
                                    (private.now() at time zone 'Europe/Zurich')::date + 30, null,
                                    'a2660000-0000-4000-8000-000000000009');
  perform public.add_care_plan_item((select id from ag2case), 'Wundversorgung', 'B', 15, '3x pro Woche',
                                    (private.now() at time zone 'Europe/Zurich')::date + 30, null,
                                    'a2660000-0000-4000-8000-000000000010');
end $$;
reset role;
select pg_temp.as_owner();
select is((select needs_assessment_done_at is not null from public.cases where id = (select id from ag2case)), true,
  'P3: the case is assessed');
select is(pg_temp.plan_as(pg_temp.nurse(), (select id from ag2case), pg_temp.today() + 2, '08:00', '08:45', 0, 15, 30, false,
                          pg_temp.nurse(), pg_temp.k(11)),
  'order_required', 'P3: KLV-B minutes without a present medical order are refused (order_required)');
create temp table ag2gen as
  select private.generate_case_plan((select id from ag2case), private.plan_system_actor()) as r;
select is((select coalesce(sum(planned_minutes_b), 0)::int from public.care_visits where case_id = (select id from ag2case)), 0,
  'P3: no visit of the case holds category B minutes without a present medical order (plan_visit and generator)');

select * from finish();
rollback;
