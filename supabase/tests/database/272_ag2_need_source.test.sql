-- AG-2 AUT-485 (aia review 257; migration 0261; contract docs/engineering/contract-drafts/AG-2.md, D-AG2-1 option (a)
-- bridge condition): the care need a team reads on its offer card carries its source, as the urgency does (IPA1-7).
--   Q0 schema: both new columns accept only the two codes; no app role reads cases.care_needs_source; team_offers()
--      ends with required_services_source and keeps security definer, an empty search_path, LEAVE1-3 and its grants.
--   Q1 a client-sent request whose need Operations states at conversion: case, matching request and the nurse's
--      team_offers() read operations_entered.
--   Q2 a phone referral with services, converted without the care_needs key: the case records no source, the matching
--      request and team_offers() read referrer_stated (the list is the referral's own).
--   Q3 the same, converted with the same list again: still referrer_stated (no change, no new source).
--   Q4 the same, converted with a different list: operations_entered.
--   Q5 the matching request's audit row records the source (audit_matching_requests, as urgency_source since 0086).
--   Q6 a refused change (the client herself) writes no source.
-- Synthetic data only (seed: org S …019, household account a121 with privatbs …a101, opsbs …9e5, pflegebs …9e6 in
-- Testteam Basel); rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(22);

create function pg_temp.org_s() returns uuid language sql immutable as $$ select '00000000-0000-4000-b000-000000000019'::uuid $$;
create function pg_temp.client() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-00000000a101'::uuid $$;
create function pg_temp.acct() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-00000000a121'::uuid $$;
create function pg_temp.ops() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000009e5'::uuid $$;
create function pg_temp.nurse() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000009e6'::uuid $$;
create function pg_temp.k(n int) returns uuid language sql immutable as $$
  select ('a2720000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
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
    'medical_order_status', 'requested') $$;
-- A phone referral in org S, recorded by Operations, with the referrer's services; returns its id.
create function pg_temp.referral(p_title text, p_key int) returns uuid language plpgsql as $$
declare r jsonb;
begin
  r := pg_temp.cmd(pg_temp.ops(), format(
    'select public.record_partner_request(%L::uuid, ''Spital Q'', ''Spital'', ''Basel-Stadt'', null, ''mittel'', null, %L,'
    ' ''Synthetischer Bedarf'', array[''Grundpflege''], %L::uuid, ''referrer_stated'', null)',
    pg_temp.org_s(), p_title, pg_temp.k(p_key)));
  return (select id from public.partner_requests where request_title = p_title);
end $$;
-- Converts request p_req as Operations with the base facts plus p_more; returns the case id.
create function pg_temp.convert(p_req uuid, p_last text, p_more jsonb, p_key int) returns uuid language plpgsql as $$
begin
  perform pg_temp.cmd(pg_temp.ops(), format(
    'select public.convert_partner_request(%L::uuid, ''Synth'', %L, true, %L::jsonb, %L::uuid)',
    p_req, p_last, pg_temp.base_facts() || p_more, pg_temp.k(p_key)));
  return (select id from public.cases where last_name = p_last);
end $$;
-- The source the nurse of Testteam Basel reads on her offer for the case, through team_offers() under RLS.
create function pg_temp.offer_source(p_case uuid) returns text language plpgsql as $$
begin
  return pg_temp.cmd(pg_temp.nurse(), format(
    'select coalesce(o.required_services_source, ''(null)'') from public.team_offers() o where o.matching_request_id = %L::uuid',
    (select m.id from public.matching_requests m where m.case_id = p_case))) #>> '{}';
end $$;

-- Q0 ------------------------------------------------------------------------------------------------------------------------
select throws_ok($$ update public.cases set care_needs_source = 'guessed' where id = (select id from public.cases limit 1) $$,
  '23514', null, 'Q0: cases.care_needs_source accepts only the two codes');
select throws_ok($$ update public.matching_requests set required_services_source = 'guessed'
                    where id = (select id from public.matching_requests limit 1) $$,
  '23514', null, 'Q0: matching_requests.required_services_source accepts only the two codes');
select ok(not has_column_privilege('authenticated', 'public.cases', 'care_needs_source', 'select')
          and not has_column_privilege('anon', 'public.cases', 'care_needs_source', 'select'),
  'Q0: no app role reads cases.care_needs_source (teams read the source through team_offers only)');
select ok(pg_get_function_result('public.team_offers()'::regprocedure)
            like '%, referrer_requested_start date, required_services_source text%',  -- end pinned in 088 and 273 (0262 appends one column)
  'Q0: team_offers() appends required_services_source after every earlier column');
select ok((select p.prosecdef and p.proconfig @> array['search_path=""']
             and position('LEAVE1-3' in p.prosrc) > 0 from pg_proc p where p.oid = 'public.team_offers()'::regprocedure),
  'Q0: team_offers() keeps security definer, an empty search_path and the LEAVE1-3 guard');
select ok(has_function_privilege('authenticated', 'public.team_offers()', 'execute')
          and not has_function_privilege('anon', 'public.team_offers()', 'execute'),
  'Q0: team_offers() is executable by authenticated and not by anon, as before');

-- Q1 ------------------------------------------------------------------------------------------------------------------------
select is(pg_temp.cmd(pg_temp.client(), format(
            'select public.request_care_at_home(%L::uuid, ''self'', true, ''4051'', ''mittel'', %L::date, %L::uuid)',
            pg_temp.acct(), pg_temp.today() + 7, pg_temp.k(1))) ->> 'result', 'ok', 'Q1: the client sends a care request');
create temp table q1 as
  select pg_temp.convert((select partner_request_id from public.client_care_requests where client_account_id = pg_temp.acct()
                          order by requested_at desc limit 1),
                         'AG2srcQ1', '{"care_needs": ["Grundpflege"]}', 901) as case_id;
select is((select care_needs_source from public.cases where id = (select case_id from q1)), 'operations_entered',
  'Q1: the case records that Operations entered the need');
select is((select required_services_source from public.matching_requests where case_id = (select case_id from q1)),
  'operations_entered', 'Q1: the matching request carries the source with the copied list');
select is(pg_temp.offer_source((select case_id from q1)), 'operations_entered',
  'Q1: the nurse reads operations_entered on her offer (team_offers under RLS)');

-- Q2 ------------------------------------------------------------------------------------------------------------------------
create temp table q2 as select pg_temp.convert(pg_temp.referral('AG2 Quelle Q2', 2), 'AG2srcQ2', '{}', 902) as case_id;
select is((select care_needs_source from public.cases where id = (select case_id from q2)), null,
  'Q2: a need taken over from the referral unchanged records no Operations source on the case');
select is((select required_services from public.matching_requests where case_id = (select case_id from q2)),
  array['Grundpflege'], 'Q2: the matching request carries the referral''s services');
select is((select required_services_source from public.matching_requests where case_id = (select case_id from q2)),
  'referrer_stated', 'Q2: the list reads referrer_stated');
select is(pg_temp.offer_source((select case_id from q2)), 'referrer_stated', 'Q2: the nurse reads referrer_stated');

-- Q3 ------------------------------------------------------------------------------------------------------------------------
create temp table q3 as select pg_temp.convert(pg_temp.referral('AG2 Quelle Q3', 3), 'AG2srcQ3',
  '{"care_needs": ["Grundpflege"]}', 903) as case_id;
select is((select required_services_source from public.matching_requests where case_id = (select case_id from q3)),
  'referrer_stated', 'Q3: the same list sent again keeps referrer_stated');

-- Q4 ------------------------------------------------------------------------------------------------------------------------
create temp table q4 as select pg_temp.convert(pg_temp.referral('AG2 Quelle Q4', 4), 'AG2srcQ4',
  '{"care_needs": ["Grundpflege", "Hauswirtschaft"]}', 904) as case_id;
select is((select required_services from public.matching_requests where case_id = (select case_id from q4)),
  array['Grundpflege', 'Hauswirtschaft'], 'Q4: the matching request carries the changed list');
select is((select required_services_source from public.matching_requests where case_id = (select case_id from q4)),
  'operations_entered', 'Q4: a list Operations changed reads operations_entered');
select is(pg_temp.offer_source((select case_id from q4)), 'operations_entered', 'Q4: the nurse reads operations_entered');

-- Q5 ------------------------------------------------------------------------------------------------------------------------
select is((select a.changed #>> '{required_services_source,new}' from public.audit_events a
            where a.table_name = 'matching_requests'
              and a.entity_id = (select m.id from public.matching_requests m where m.case_id = (select case_id from q4))
            order by a.id limit 1),
  'operations_entered', 'Q5: the matching request''s insert audit row records the source');
select is((select a.changed #>> '{required_services_source,new}' from public.audit_events a
            where a.table_name = 'matching_requests'
              and a.entity_id = (select m.id from public.matching_requests m where m.case_id = (select case_id from q2))
            order by a.id limit 1),
  'referrer_stated', 'Q5: the referrer source is audited the same way');

-- Q6 ------------------------------------------------------------------------------------------------------------------------
select is(pg_temp.cmd(pg_temp.client(), format(
            'select public.update_case_intake(%L::uuid, ''{"care_needs": ["Begleitung"]}''::jsonb, %L::uuid)',
            (select case_id from q2), pg_temp.k(20))) ->> 'result', 'rejected',
  'Q6: the client herself cannot change the need');
select is((select care_needs_source from public.cases where id = (select case_id from q2)), null,
  'Q6: the refused change wrote no source');

select * from finish();
rollback;
