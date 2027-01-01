-- AG-2 CGR-422 (`cra` gate on #3115 `9093a965`, blocking S1; PO residual list 2027-01-01 10:50 UTC): a request a client
-- sends through AG-2 keeps the referral facts of the existing chain. `request_care_at_home` records the kind as
-- partner_type 'Spital, Austritt' or 'Privatperson, selbst'; until 0267 private.referral_type_of mapped both to 'other',
-- so a converted discharge lost the 4-working-hour response deadline (CR-022) and its uncovered visits never raised the P1
-- `visit_uncovered_hospital` (CR-073). No threshold changes here; only the mapping of the two new strings.
--   R0 kept guards: referral_type_of stays immutable, with an empty search_path, not executable by any app role; the
--      /intake list maps exactly as before (Spital, Pflegeheim, Privat / Angehörige; every other value and null → other).
--   R1 every partner_type request_care_at_home writes maps to its referral type (not 'other').
--   R2 a hospital ward reports a discharge, Operations converts it: the search reads referral_type hospital_discharge and
--      response_due_at = private.response_due(org, 'hospital_discharge', created_at), not null (no deadline_missing).
--   R3 a household sends a self-request, Operations converts it: referral_type private, with the private deadline.
--   R4 an unassigned planned visit of the discharge case within 24 h raises visit_uncovered_hospital, not visit_uncovered.
-- Synthetic data only (seed: org S …019, household account a121 with privatbs …a101, hospital ward account a122 with
-- spitalbs …a102, opsbs …9e5, Testteam Basel …1b9); rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(19);

-- Pinned clock, 10:00 Zurich today (DST1 pattern): the visit of R4 lies 3 hours ahead on the same day.
select set_config('navora.test_now',
  (((private.now() at time zone 'Europe/Zurich')::date + time '10:00') at time zone 'Europe/Zurich')::text, true);

create function pg_temp.org_s() returns uuid language sql immutable as $$ select '00000000-0000-4000-b000-000000000019'::uuid $$;
create function pg_temp.household() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-00000000a121'::uuid $$;
create function pg_temp.ward() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-00000000a122'::uuid $$;
create function pg_temp.privat() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-00000000a101'::uuid $$;
create function pg_temp.spital() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-00000000a102'::uuid $$;
create function pg_temp.ops() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000009e5'::uuid $$;
create function pg_temp.team() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000001b9'::uuid $$;
create function pg_temp.k(n int) returns uuid language sql immutable as $$
  select ('a2780000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.today() returns date language sql stable as $$ select (private.now() at time zone 'Europe/Zurich')::date $$;
create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid::text, true);
$$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('request.jwt.claims', '', true);
  select set_config('request.jwt.claim.sub', '', true);
$$;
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
create function pg_temp.base_facts() returns jsonb language sql stable as $$
  select jsonb_build_object('residence_municipality', 'Basel', 'residence_canton', 'BS', 'insurer_name', 'Testkasse',
    'insurance_type', 'KVG', 'requested_start', (private.now() at time zone 'Europe/Zurich')::date + 1,
    'medical_order_status', 'requested', 'care_needs', jsonb_build_array('Grundpflege')) $$;
-- The client user sends a care request of p_kind for account p_acct; its result code.
create function pg_temp.send(uid uuid, p_acct uuid, p_kind text, p_key int) returns text language sql as $$
  select pg_temp.cmd(uid, format(
    'select public.request_care_at_home(%L::uuid, %L, true, ''4051'', ''mittel'', %L::date, %L::uuid)',
    p_acct, p_kind, pg_temp.today() + 7, pg_temp.k(p_key))) ->> 'result' $$;
-- The newest care request of account p_acct, converted by Operations; returns the case id.
create function pg_temp.convert(p_acct uuid, p_last text, p_key int) returns uuid language plpgsql as $$
begin
  perform pg_temp.cmd(pg_temp.ops(), format(
    'select public.convert_partner_request(%L::uuid, ''Synth'', %L, true, %L::jsonb, %L::uuid)',
    (select partner_request_id from public.client_care_requests where client_account_id = p_acct
     order by requested_at desc limit 1),
    p_last, pg_temp.base_facts(), pg_temp.k(p_key)));
  return (select id from public.cases where last_name = p_last);
end $$;
create function pg_temp.req(p_case uuid) returns public.matching_requests language sql stable as $$
  select m from public.matching_requests m where m.case_id = p_case order by m.created_at desc limit 1 $$;

-- R0 ------------------------------------------------------------------------------------------------------------------------
select ok((select p.provolatile = 'i' and p.proconfig @> array['search_path=""']
             from pg_proc p where p.oid = 'private.referral_type_of(text)'::regprocedure),
  'R0: referral_type_of stays immutable with an empty search_path');
select ok(not has_function_privilege('anon', 'private.referral_type_of(text)', 'execute')
          and not has_function_privilege('authenticated', 'private.referral_type_of(text)', 'execute')
          and not has_function_privilege('service_role', 'private.referral_type_of(text)', 'execute'),
  'R0: no app role executes referral_type_of');
select is(private.referral_type_of('Spital'), 'hospital_discharge', 'R0: /intake «Spital» → hospital_discharge, as before');
select is(private.referral_type_of('Pflegeheim'), 'nursing_home', 'R0: /intake «Pflegeheim» → nursing_home, as before');
select is(private.referral_type_of('Privat / Angehörige'), 'private', 'R0: /intake «Privat / Angehörige» → private, as before');
select is(private.referral_type_of('Hausarzt'), 'other', 'R0: /intake «Hausarzt» → other, as before');
select is(private.referral_type_of(null), 'other', 'R0: a missing partner type → other, as before');

-- R2 (discharge) and R1 ----------------------------------------------------------------------------------------------------
select is(pg_temp.send(pg_temp.spital(), pg_temp.ward(), 'hospital_discharge', 1), 'ok', 'R2: the hospital ward reports a discharge');
select is((select private.referral_type_of(p.partner_type) from public.client_care_requests r
           join public.partner_requests p on p.id = r.partner_request_id
           where r.client_account_id = pg_temp.ward() order by r.requested_at desc limit 1),
  'hospital_discharge', 'R1: the partner type written for a discharge maps to hospital_discharge');
create temp table r2 as select pg_temp.convert(pg_temp.ward(), 'AG2refR2', 901) as case_id;
select isnt((select case_id from r2), null, 'R2: Operations converts the discharge into a case');
select is((pg_temp.req((select case_id from r2))).status, 'open', 'R2: the converted discharge is in an open team search');
select is((pg_temp.req((select case_id from r2))).referral_type, 'hospital_discharge',
  'R2: the search of a reported discharge reads referral_type hospital_discharge (CGR-422)');
select ok((select m.response_due_at is not null
                  and m.response_due_at = private.response_due(pg_temp.org_s(), 'hospital_discharge', m.created_at)
           from public.matching_requests m where m.id = (pg_temp.req((select case_id from r2))).id),
  'R2: its response deadline is the hospital-discharge deadline of CR-022 (not deadline_missing)');

-- R3 (self-request) and R1 -------------------------------------------------------------------------------------------------
select is(pg_temp.send(pg_temp.privat(), pg_temp.household(), 'self', 2), 'ok', 'R3: the household sends a self-request');
select is((select private.referral_type_of(p.partner_type) from public.client_care_requests r
           join public.partner_requests p on p.id = r.partner_request_id
           where r.client_account_id = pg_temp.household() order by r.requested_at desc limit 1),
  'private', 'R1: the partner type written for a self-request maps to private');
create temp table r3 as select pg_temp.convert(pg_temp.household(), 'AG2refR3', 902) as case_id;
select is((pg_temp.req((select case_id from r3))).referral_type, 'private',
  'R3: the search of a self-request reads referral_type private');
select ok((select m.response_due_at is not null
                  and m.response_due_at = private.response_due(pg_temp.org_s(), 'private', m.created_at)
           from public.matching_requests m where m.id = (pg_temp.req((select case_id from r3))).id),
  'R3: its response deadline is the private deadline');

-- R4 ------------------------------------------------------------------------------------------------------------------------
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, services_provided,
                                billable, status, planned_minutes_a, responsible_user_id)
values (pg_temp.org_s(), 'a2780000-0000-4000-8000-0000000000e1', (select case_id from r2), pg_temp.team(),
        pg_temp.today(), time '13:00', time '13:30', array['Grundpflege'], false, 'planned', 30, null);
select is((select count(*)::int from private.derived_exceptions_of(pg_temp.org_s(), array['visit_uncovered_hospital']) x
           where x.entity_id = 'a2780000-0000-4000-8000-0000000000e1' and x.exception_type = 'visit_uncovered_hospital'), 1,
  'R4: an unassigned visit of the discharge case within 24 h raises visit_uncovered_hospital (P1, CR-073)');
select is((select count(*)::int from private.derived_exceptions_of(pg_temp.org_s(), array['visit_uncovered']) x
           where x.entity_id = 'a2780000-0000-4000-8000-0000000000e1' and x.exception_type = 'visit_uncovered'), 0,
  'R4: the same visit is not listed as the ordinary visit_uncovered');

select * from finish();
rollback;
