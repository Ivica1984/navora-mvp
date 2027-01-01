-- AG-2 AUT-484 (aia review 257; migration 0262; contract docs/engineering/contract-drafts/AG-2.md, D-AG2-2): a care need
-- Operations changes while the team search is open follows into the open request, and the teams' cards learn when.
--   N0 schema and kept guards: matching_requests.required_services_changed_at; team_offers() appends it after every
--      earlier column and keeps security definer, an empty search_path, LEAVE1-3 and its grants; update_case_intake
--      keeps security definer, an empty search_path, its grants, and locks the open request before the case row.
--   N1 before any change: the copy is the referral's list, no change time.
--   N2 Operations changes the need: the open request carries the new list, operations_entered and the change time; the
--      nurse reads all three through team_offers() under RLS.
--   N3 the same list again: nothing changes (no second mark).
--   N4 an intake edit without the need key leaves the copy and its mark as they are.
--   N5 the audit row of the change records the change time, never the need text (no required_services key, no
--      service name in any audit row of the request or the case).
--   N6 the client herself cannot change the need: copy and mark unchanged.
--   N7 a team accepts, then Operations changes the need: the accepted request keeps the list the team accepted; the case
--      carries the new list (the notice to that team is OPEN, place for `uxa`).
--   N8 an emptied need empties the copy and drops its source, as the opening does.
-- Synthetic data only (seed: org S …019, opsbs …9e5, pflegebs …9e6 in Testteam Basel); rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(28);

create function pg_temp.org_s() returns uuid language sql immutable as $$ select '00000000-0000-4000-b000-000000000019'::uuid $$;
create function pg_temp.client() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-00000000a101'::uuid $$;
create function pg_temp.ops() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000009e5'::uuid $$;
create function pg_temp.nurse() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000009e6'::uuid $$;
create function pg_temp.k(n int) returns uuid language sql immutable as $$
  select ('a2730000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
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
create function pg_temp.referral(p_title text, p_key int) returns uuid language plpgsql as $$
begin
  perform pg_temp.cmd(pg_temp.ops(), format(
    'select public.record_partner_request(%L::uuid, ''Spital N'', ''Spital'', ''Basel-Stadt'', null, ''mittel'', null, %L,'
    ' ''Synthetischer Bedarf'', array[''Grundpflege''], %L::uuid, ''referrer_stated'', null)',
    pg_temp.org_s(), p_title, pg_temp.k(p_key)));
  return (select id from public.partner_requests where request_title = p_title);
end $$;
create function pg_temp.convert(p_req uuid, p_last text, p_key int) returns uuid language plpgsql as $$
begin
  perform pg_temp.cmd(pg_temp.ops(), format(
    'select public.convert_partner_request(%L::uuid, ''Synth'', %L, true, %L::jsonb, %L::uuid)',
    p_req, p_last, pg_temp.base_facts(), pg_temp.k(p_key)));
  return (select id from public.cases where last_name = p_last);
end $$;
-- update_case_intake as uid; its result code. Every case here is ready for matching, so a changed need carries a
-- reason since 0264 (D-AG2-2 reason half, pgTAP 275); a call that changes no need sends none.
create function pg_temp.intake(uid uuid, p_case uuid, p_facts jsonb, p_key int, p_reason text default null) returns text
language sql as $$
  select pg_temp.cmd(uid, format('select public.update_case_intake(%L::uuid, %L::jsonb, %L::uuid, %L)',
                                 p_case, p_facts, pg_temp.k(p_key), p_reason)) ->> 'result' $$;
-- What the nurse of Testteam Basel reads on her offer for the case, through team_offers() under RLS.
create function pg_temp.offer(p_case uuid) returns jsonb language plpgsql as $$
begin
  return pg_temp.cmd(pg_temp.nurse(), format(
    'select jsonb_build_object(''services'', o.required_services, ''source'', o.required_services_source,'
    ' ''changed'', o.required_services_changed_at is not null)'
    ' from public.team_offers() o where o.matching_request_id = %L::uuid',
    (select m.id from public.matching_requests m where m.case_id = p_case)));
end $$;
create function pg_temp.req(p_case uuid) returns public.matching_requests language sql stable as $$
  select m from public.matching_requests m where m.case_id = p_case $$;

-- N0 ------------------------------------------------------------------------------------------------------------------------
select has_column('public', 'matching_requests', 'required_services_changed_at',
  'N0: matching_requests records when the copied need changed');
select ok(pg_get_function_result('public.team_offers()'::regprocedure)
            like '%, required_services_source text, required_services_changed_at timestamp with time zone)',
  'N0: team_offers() appends required_services_changed_at after every earlier column');
select ok((select p.prosecdef and p.proconfig @> array['search_path=""']
             and position('LEAVE1-3' in p.prosrc) > 0 from pg_proc p where p.oid = 'public.team_offers()'::regprocedure),
  'N0: team_offers() keeps security definer, an empty search_path and the LEAVE1-3 guard');
select ok(has_function_privilege('authenticated', 'public.team_offers()', 'execute')
          and not has_function_privilege('anon', 'public.team_offers()', 'execute'),
  'N0: team_offers() is executable by authenticated and not by anon, as before');
select ok((select p.prosecdef and p.proconfig @> array['search_path=""']
             from pg_proc p where p.oid = 'public.update_case_intake(uuid,jsonb,uuid,text)'::regprocedure),
  'N0: update_case_intake keeps security definer and an empty search_path');
select ok(has_function_privilege('authenticated', 'public.update_case_intake(uuid,jsonb,uuid,text)', 'execute')
          and not has_function_privilege('anon', 'public.update_case_intake(uuid,jsonb,uuid,text)', 'execute'),
  'N0: update_case_intake is executable by authenticated and not by anon, as before');
select ok((select position('m.status = ''open'' order by m.id for update' in p.prosrc) > 0
                  and position('m.status = ''open'' order by m.id for update' in p.prosrc)
                      < position('from public.cases where id = p_case_id for update' in p.prosrc)
             from pg_proc p where p.oid = 'public.update_case_intake(uuid,jsonb,uuid,text)'::regprocedure),
  'N0: update_case_intake locks the open matching request before the case row (order of decide_matching_request)');

-- N1 ------------------------------------------------------------------------------------------------------------------------
create temp table n1 as select pg_temp.convert(pg_temp.referral('AG2 Bedarf N1', 1), 'AG2needN1', 901) as case_id;
select is((pg_temp.req((select case_id from n1))).required_services, array['Grundpflege'],
  'N1: the open request carries the referral''s list');
select is((pg_temp.req((select case_id from n1))).required_services_changed_at, null,
  'N1: no change time before any change');

-- N2 ------------------------------------------------------------------------------------------------------------------------
select is(pg_temp.intake(pg_temp.ops(), (select case_id from n1), '{"care_needs": ["Grundpflege", "Wundpflege"]}', 2,
                          'Synthetischer Grund'), 'ok',
  'N2: Operations changes the need while the search is open');
select is((pg_temp.req((select case_id from n1))).required_services, array['Grundpflege', 'Wundpflege'],
  'N2: the open request carries the changed list');
select is((pg_temp.req((select case_id from n1))).required_services_source, 'operations_entered',
  'N2: the changed list reads operations_entered');
select isnt((pg_temp.req((select case_id from n1))).required_services_changed_at, null,
  'N2: the change time is recorded');
select is(pg_temp.offer((select case_id from n1)),
  '{"services": ["Grundpflege", "Wundpflege"], "source": "operations_entered", "changed": true}'::jsonb,
  'N2: the nurse reads the new list, its source and the change mark (team_offers under RLS)');

-- N3 ------------------------------------------------------------------------------------------------------------------------
-- A known older mark, so that a second mark would be visible (one transaction has one clock).
update public.matching_requests set required_services_changed_at = timestamptz '2026-01-02 10:00+01'
 where case_id = (select case_id from n1);
select is(pg_temp.intake(pg_temp.ops(), (select case_id from n1), '{"care_needs": ["Grundpflege", "Wundpflege"]}', 3), 'ok',
  'N3: the same list sent again is accepted');
select is((pg_temp.req((select case_id from n1))).required_services_changed_at, timestamptz '2026-01-02 10:00+01',
  'N3: the same list again leaves the mark as it was');

-- N4 ------------------------------------------------------------------------------------------------------------------------
select is(pg_temp.intake(pg_temp.ops(), (select case_id from n1), '{"access_notes": "Synth Hinweis"}', 4), 'ok',
  'N4: an intake edit without the need key');
select is((pg_temp.req((select case_id from n1))).required_services_changed_at, timestamptz '2026-01-02 10:00+01',
  'N4: the mark stays');

-- N5 ------------------------------------------------------------------------------------------------------------------------
select ok(exists (select 1 from public.audit_events a
                   where a.table_name = 'matching_requests'
                     and a.entity_id = (pg_temp.req((select case_id from n1))).id
                     and a.changed ? 'required_services_changed_at'),
  'N5: the audit row of the change records the change time');
select ok(not exists (select 1 from public.audit_events a
                       where ((a.table_name = 'matching_requests' and a.entity_id = (pg_temp.req((select case_id from n1))).id)
                              or (a.table_name = 'cases' and a.entity_id = (select case_id from n1)))
                         and (a.changed ? 'required_services' or a.changed::text like '%Wundpflege%')),
  'N5: no audit row of the request or the case holds the need text');

-- N6 ------------------------------------------------------------------------------------------------------------------------
select is(pg_temp.intake(pg_temp.client(), (select case_id from n1), '{"care_needs": ["Begleitung"]}', 6,
                          'Synthetischer Grund'), 'rejected',
  'N6: the client herself cannot change the need');
select is((pg_temp.req((select case_id from n1))).required_services, array['Grundpflege', 'Wundpflege'],
  'N6: the refused change leaves the copy as it was');

-- N7 ------------------------------------------------------------------------------------------------------------------------
create temp table n7 as select pg_temp.convert(pg_temp.referral('AG2 Bedarf N7', 7), 'AG2needN7', 907) as case_id;
select is(pg_temp.cmd(pg_temp.nurse(), format(
            'select public.decide_matching_request(%L::uuid, (select t.id from public.teams t where t.name = ''Testteam Basel''
               and t.organization_id = %L::uuid), ''accept'', null, %L::uuid)',
            (pg_temp.req((select case_id from n7))).id, pg_temp.org_s(), pg_temp.k(71))) #>> '{}', 'ok',
  'N7: the team accepts on the referral''s list');
select is(pg_temp.intake(pg_temp.ops(), (select case_id from n7), '{"care_needs": ["Grundpflege", "Wundpflege"]}', 72,
                          'Synthetischer Grund'), 'ok',
  'N7: Operations changes the need after the acceptance');
select is((pg_temp.req((select case_id from n7))).required_services, array['Grundpflege'],
  'N7: the accepted request keeps the list the team accepted, without a mark');
select is((select care_needs from public.cases where id = (select case_id from n7)), array['Grundpflege', 'Wundpflege'],
  'N7: the case carries the new list');

-- N8 ------------------------------------------------------------------------------------------------------------------------
select is(pg_temp.intake(pg_temp.ops(), (select case_id from n1), '{"care_needs": null}', 8, 'Synthetischer Grund'), 'ok',
  'N8: Operations clears the need while the search is open');
select is(pg_temp.offer((select case_id from n1)), '{"services": [], "source": null, "changed": true}'::jsonb,
  'N8: the copy is empty, without a source, and marked as changed');

select * from finish();
rollback;
