-- AG-2 D-AG2-2, reason half (migration 0264; contract docs/engineering/contract-drafts/AG-2.md §8, PROPOSED for the `po`
-- release): changing the care need of a case that is already ready for matching needs a reason, as changing insurer,
-- insurance type or order status does (F0 rule, ADR-034). The reason goes to change_log as for the funding facts; the
-- need text does not (the audit half of D-AG2-2 is a privacy question for `lca`, not built).
--   R0 kept guards: signature, security definer, an empty search_path and the grants of update_case_intake.
--   R1 a ready case, a changed need without a reason: refused with 22023; case, open request and change_log unchanged.
--   R2 a reason of two characters is refused, as before.
--   R3 the same key after the refusal, now with a reason: ok (the refusal wrote nothing); the case and the open request
--      carry the new list (AUT-484 kept); one change_log row with command, reason, actor and key; its changes name
--      care_needs as changed and hold no need text.
--   R4 the same list again without a reason: ok, no second change_log row (nothing changed).
--   R5 a case not yet ready: stating or changing the need needs no reason (D-AG2-1 (a) unchanged) and writes no row.
--   R6 insurer and need changed in one call: one change_log row with both keys (unique actor and key).
-- Synthetic data only (seed: org S …019, opsbs …9e5); rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(22);

create function pg_temp.org_s() returns uuid language sql immutable as $$ select '00000000-0000-4000-b000-000000000019'::uuid $$;
create function pg_temp.ops() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000009e5'::uuid $$;
create function pg_temp.k(n int) returns uuid language sql immutable as $$
  select ('a2750000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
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
create function pg_temp.convert(p_req uuid, p_last text, p_facts jsonb, p_key int) returns uuid language plpgsql as $$
begin
  perform pg_temp.cmd(pg_temp.ops(), format(
    'select public.convert_partner_request(%L::uuid, ''Synth'', %L, true, %L::jsonb, %L::uuid)',
    p_req, p_last, p_facts, pg_temp.k(p_key)));
  return (select id from public.cases where last_name = p_last);
end $$;
-- update_case_intake as Operations, with or without a reason; the jsonb result, or the SQLSTATE.
create function pg_temp.intake(p_case uuid, p_facts jsonb, p_key int, p_reason text default null) returns jsonb
language sql as $$
  select pg_temp.cmd(pg_temp.ops(), format('select public.update_case_intake(%L::uuid, %L::jsonb, %L::uuid, %L)',
                                           p_case, p_facts, pg_temp.k(p_key), p_reason)) $$;
create function pg_temp.logs(p_case uuid) returns int language sql stable as $$
  select count(*)::int from public.change_log l
   where l.entity_table = 'cases' and l.entity_id = p_case::text and l.command = 'update_case_intake' $$;
create function pg_temp.copy(p_case uuid) returns text[] language sql stable as $$
  select m.required_services from public.matching_requests m where m.case_id = p_case and m.status = 'open' $$;

-- R0 ------------------------------------------------------------------------------------------------------------------------
select ok((select p.prosecdef and p.proconfig @> array['search_path=""'] from pg_proc p
            where p.oid = 'public.update_case_intake(uuid,jsonb,uuid,text)'::regprocedure),
  'R0: update_case_intake keeps its signature, security definer and an empty search_path');
select ok(has_function_privilege('authenticated', 'public.update_case_intake(uuid,jsonb,uuid,text)', 'execute')
          and not has_function_privilege('anon', 'public.update_case_intake(uuid,jsonb,uuid,text)', 'execute'),
  'R0: update_case_intake is executable by authenticated and not by anon, as before');

-- R1 ------------------------------------------------------------------------------------------------------------------------
create temp table r1 as
  select pg_temp.convert(pg_temp.referral('AG2 Grund R1', 1), 'AG2reasonR1', pg_temp.base_facts(), 901) as case_id;
select isnt((select ready_for_matching_at from public.cases where id = (select case_id from r1)), null,
  'R1: the converted referral is ready for matching');
select is(pg_temp.intake((select case_id from r1), '{"care_needs": ["Grundpflege", "Wundpflege"]}', 2),
  '{"sqlstate": "22023"}'::jsonb, 'R1: a changed need on a ready case without a reason is refused');
select is((select care_needs from public.cases where id = (select case_id from r1)), array['Grundpflege'],
  'R1: the case keeps its need');
select is(pg_temp.copy((select case_id from r1)), array['Grundpflege'], 'R1: the open request keeps its copy');
select is(pg_temp.logs((select case_id from r1)), 0, 'R1: no change_log row');

-- R2 ------------------------------------------------------------------------------------------------------------------------
select is(pg_temp.intake((select case_id from r1), '{"care_needs": ["Grundpflege", "Wundpflege"]}', 3, 'ab'),
  '{"sqlstate": "22023"}'::jsonb, 'R2: a reason of two characters is refused');

-- R3 ------------------------------------------------------------------------------------------------------------------------
select is(pg_temp.intake((select case_id from r1), '{"care_needs": ["Grundpflege", "Wundpflege"]}', 2,
                         'Synthetischer Grund: Abklärung ergänzt') ->> 'result', 'ok',
  'R3: the same key after the refusal, now with a reason, is accepted (the refusal wrote nothing)');
select is((select care_needs from public.cases where id = (select case_id from r1)), array['Grundpflege', 'Wundpflege'],
  'R3: the case carries the new need');
select is(pg_temp.copy((select case_id from r1)), array['Grundpflege', 'Wundpflege'],
  'R3: the open request follows (AUT-484 kept)');
select is(pg_temp.logs((select case_id from r1)), 1, 'R3: exactly one change_log row');
select ok(exists (select 1 from public.change_log l
                   where l.entity_id = (select case_id from r1)::text and l.command = 'update_case_intake'
                     and l.reason = 'Synthetischer Grund: Abklärung ergänzt' and l.actor_id = pg_temp.ops()
                     and l.idempotency_key = pg_temp.k(2) and l.organization_id = pg_temp.org_s()),
  'R3: the row records reason, actor, key and organisation');
select is((select l.changes from public.change_log l where l.entity_id = (select case_id from r1)::text),
  '{"care_needs": {"changed": true}}'::jsonb, 'R3: the row names the need as changed and holds no need text');

-- R4 ------------------------------------------------------------------------------------------------------------------------
select is(pg_temp.intake((select case_id from r1), '{"care_needs": ["Grundpflege", "Wundpflege"]}', 4) ->> 'result', 'ok',
  'R4: the same list again needs no reason');
select is(pg_temp.logs((select case_id from r1)), 1, 'R4: no second change_log row');

-- R5 ------------------------------------------------------------------------------------------------------------------------
create temp table r5 as
  select pg_temp.convert(pg_temp.referral('AG2 Grund R5', 5), 'AG2reasonR5', pg_temp.base_facts() - 'insurer_name', 905)
         as case_id;
select is((select ready_for_matching_at from public.cases where id = (select case_id from r5)), null,
  'R5: without an insurer the converted case is not ready');
select is(pg_temp.intake((select case_id from r5), '{"care_needs": ["Begleitung"]}', 6) ->> 'result', 'ok',
  'R5: on a case not yet ready the need changes without a reason');
select is(pg_temp.logs((select case_id from r5)), 0, 'R5: and writes no change_log row');

-- R6 ------------------------------------------------------------------------------------------------------------------------
select is(pg_temp.intake((select case_id from r1), '{"care_needs": ["Grundpflege"], "insurer_name": "Testkasse Neu"}', 7,
                         'Synthetischer Grund: Kasse und Bedarf') ->> 'result', 'ok',
  'R6: insurer and need changed in one call with a reason');
select is(pg_temp.logs((select case_id from r1)), 2, 'R6: one more change_log row, not two');
select is((select l.changes from public.change_log l
            where l.entity_id = (select case_id from r1)::text and l.idempotency_key = pg_temp.k(7)),
  '{"care_needs": {"changed": true}, "insurer_name": {"old": "Testkasse", "new": "Testkasse Neu"}}'::jsonb,
  'R6: the row holds both keys; the insurer with old and new value, the need without text');

select * from finish();
rollback;
