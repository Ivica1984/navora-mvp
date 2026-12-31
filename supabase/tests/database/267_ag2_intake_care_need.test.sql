-- AG-2 D-AG2-1 option (a) (contract docs/engineering/contract-drafts/AG-2.md §8; migration 0257; PROPOSED by `eng` for the
-- `po` release, FE-175 (c)): Operations states the care need of a case at intake, so a care request the client sends
-- herself reaches the teams through the unchanged intake step. Replaces the red probe #3116 (pgTAP 267 there).
--   N0 the client sends; Operations converts without a need: not ready, «Pflegebedarf fehlt» named, no matching request.
--   N1 JSON null clears and is accepted; still not ready.
--   N2 Operations states the need with update_case_intake: trimmed, empty entries and duplicates dropped, order kept;
--      ready; exactly one matching request carrying the same services; a replay of the key changes nothing.
--   N3 permission: the client herself and a nurse of the team are refused, the need stays; the function has no execute
--      grant for any app role, keeps security definer and an empty search_path.
--   N4 shape: more than 20 entries, an entry over 80 characters, a non-string entry and a non-list value are refused
--      (22023) and change nothing; an unknown key is still refused.
--   N5 the W8 key plz of TEAM-AUTOPLAN-2 (0253) is kept: a listed postcode is stored, an unlisted one refused.
--   N6 the convert step takes the need directly: a second client-sent request converted with care_needs is ready at once.
-- Synthetic data only (seed: org S …019, household account a121 with privatbs …a101, opsbs …9e5, pflegebs …9e6); rolled
-- back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(28);

create function pg_temp.org_s() returns uuid language sql immutable as $$ select '00000000-0000-4000-b000-000000000019'::uuid $$;
create function pg_temp.team_s() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000001b9'::uuid $$;
create function pg_temp.client() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-00000000a101'::uuid $$;
create function pg_temp.acct() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-00000000a121'::uuid $$;
create function pg_temp.ops() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000009e5'::uuid $$;
create function pg_temp.nurse() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000009e6'::uuid $$;
create function pg_temp.k(n int) returns uuid language sql immutable as $$
  select ('a2670000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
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


-- Runs update_case_intake as uid on the case; the jsonb result, or the SQLSTATE.
create function pg_temp.intake(uid uuid, p_case uuid, p_facts jsonb, key uuid) returns jsonb language plpgsql as $$
declare r jsonb;
begin
  perform pg_temp.act_as(uid);
  execute 'set local role authenticated';
  r := public.update_case_intake(p_case, p_facts, key);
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

-- N0 ------------------------------------------------------------------------------------------------------------------------
select is(pg_temp.cmd(pg_temp.client(), format(
            'select public.request_care_at_home(%L::uuid, ''self'', true, ''4051'', ''mittel'', %L::date, %L::uuid)',
            pg_temp.acct(), pg_temp.today() + 7, pg_temp.k(1))) ->> 'result', 'ok', 'N0: the client sends a care request');
create temp table n0 as
  select partner_request_id as req from public.client_care_requests where client_account_id = pg_temp.acct();
grant select on n0 to authenticated;
create temp table conv (r jsonb);
grant select, insert on conv to authenticated;
select pg_temp.act_as(pg_temp.ops());
set local role authenticated;
insert into conv select public.convert_partner_request((select req from n0), 'Synth', 'AG2need', true,
  pg_temp.base_facts(), 'a2670000-0000-4000-8000-000000000901');
reset role;
select pg_temp.as_owner();
create temp table n0case as select id from public.cases where last_name = 'AG2need';
grant select on n0case to authenticated;

select ok((select (r ->> 'ready')::boolean is false and (r -> 'missing') @> '[{"item": "care_need"}]' from conv),
  'N0: converted without a need, the case is not ready and names «Pflegebedarf fehlt»');
select is((select count(*)::int from public.matching_requests where case_id = (select id from n0case)), 0,
  'N0: no matching request before the need is stated');

-- N1 ------------------------------------------------------------------------------------------------------------------------
select is(pg_temp.intake(pg_temp.ops(), (select id from n0case), '{"care_needs": null}', pg_temp.k(10)) ->> 'ready', 'false',
  'N1: JSON null is accepted and clears; the case stays not ready');
select is((select care_needs from public.cases where id = (select id from n0case)), null::text[],
  'N1: the cleared need is stored as null');

-- N2 ------------------------------------------------------------------------------------------------------------------------
select is(pg_temp.intake(pg_temp.ops(), (select id from n0case),
            '{"care_needs": [" Grundpflege ", "", "Hauswirtschaft", "Grundpflege"]}', pg_temp.k(11)) ->> 'ready', 'true',
  'N2: Operations states the need; the case is ready');
select is((select care_needs from public.cases where id = (select id from n0case)), array['Grundpflege', 'Hauswirtschaft'],
  'N2: entries trimmed, empty and duplicate entries dropped, order kept');
select is((select count(*)::int from public.matching_requests where case_id = (select id from n0case)), 1,
  'N2: exactly one matching request is opened: the client-sent request reaches the teams');
select is((select required_services from public.matching_requests where case_id = (select id from n0case)),
  array['Grundpflege', 'Hauswirtschaft'], 'N2: the matching request carries the stated services');
select is(pg_temp.intake(pg_temp.ops(), (select id from n0case), '{"care_needs": ["Begleitung"]}', pg_temp.k(11)) ->> 'result',
  'duplicate', 'N2: a replay of the same key is a duplicate');
select is((select care_needs from public.cases where id = (select id from n0case)), array['Grundpflege', 'Hauswirtschaft'],
  'N2: the replay changed nothing');
select is((select count(*)::int from public.matching_requests where case_id = (select id from n0case)), 1,
  'N2: still exactly one matching request');
select ok(exists (select 1 from public.audit_events a where a.table_name = 'cases' and a.entity_id = (select id from n0case)
                  and a.command = 'update_case_intake' and a.idempotency_key = pg_temp.k(11) and a.actor_id = pg_temp.ops()),
  'N2: the statement is audited with its command, key and Operations as actor');

-- N3 ------------------------------------------------------------------------------------------------------------------------
select is(pg_temp.intake(pg_temp.client(), (select id from n0case), '{"care_needs": ["Wundversorgung"]}', pg_temp.k(12))
            ->> 'result', 'rejected', 'N3: the client herself cannot state or change the care need');
select is(pg_temp.intake(pg_temp.nurse(), (select id from n0case), '{"care_needs": null}', pg_temp.k(13)) ->> 'result',
  'rejected', 'N3: a nurse without the intake role is refused');
select is((select care_needs from public.cases where id = (select id from n0case)), array['Grundpflege', 'Hauswirtschaft'],
  'N3: the need is unchanged after both refusals');
select ok(not has_function_privilege('authenticated', 'private.apply_case_facts(uuid, jsonb)', 'execute')
          and not has_function_privilege('anon', 'private.apply_case_facts(uuid, jsonb)', 'execute'),
  'N3: private.apply_case_facts has no execute grant for authenticated or anon');
select ok((select p.prosecdef and p.proconfig @> array['search_path=""'] from pg_proc p
            where p.oid = 'private.apply_case_facts(uuid, jsonb)'::regprocedure),
  'N3: private.apply_case_facts keeps security definer and an empty search_path');

-- N4 ------------------------------------------------------------------------------------------------------------------------
select is(pg_temp.intake(pg_temp.ops(), (select id from n0case),
            jsonb_build_object('care_needs', (select jsonb_agg('L' || g) from generate_series(1, 21) g)), pg_temp.k(14)),
  '{"sqlstate": "22023"}', 'N4: 21 entries are refused');
select is(pg_temp.intake(pg_temp.ops(), (select id from n0case),
            jsonb_build_object('care_needs', jsonb_build_array(repeat('x', 81))), pg_temp.k(15)),
  '{"sqlstate": "22023"}', 'N4: an entry of 81 characters is refused');
select is(pg_temp.intake(pg_temp.ops(), (select id from n0case), '{"care_needs": ["Grundpflege", 3]}', pg_temp.k(16)),
  '{"sqlstate": "22023"}', 'N4: a non-string entry is refused');
select is(pg_temp.intake(pg_temp.ops(), (select id from n0case), '{"care_needs": "Grundpflege"}', pg_temp.k(17)),
  '{"sqlstate": "22023"}', 'N4: a value that is not a list is refused');
select is(pg_temp.intake(pg_temp.ops(), (select id from n0case), '{"care_need": ["Grundpflege"]}', pg_temp.k(18)),
  '{"sqlstate": "22023"}', 'N4: an unknown key is still refused');
select is((select care_needs from public.cases where id = (select id from n0case)), array['Grundpflege', 'Hauswirtschaft'],
  'N4: the need is unchanged after the refused values');

-- N5 ------------------------------------------------------------------------------------------------------------------------
select is(pg_temp.intake(pg_temp.ops(), (select id from n0case), '{"plz": "9999"}', pg_temp.k(19)),
  '{"sqlstate": "22023"}', 'N5: W8 kept: an unlisted postcode is refused');
select is(pg_temp.intake(pg_temp.ops(), (select id from n0case), '{"plz": "4051"}', pg_temp.k(20)) ->> 'result', 'ok',
  'N5: W8 kept: a listed postcode is accepted');

-- N6 ------------------------------------------------------------------------------------------------------------------------
select is(pg_temp.cmd(pg_temp.client(), format(
            'select public.request_care_at_home(%L::uuid, ''self'', true, ''4052'', ''niedrig'', %L::date, %L::uuid)',
            pg_temp.acct(), pg_temp.today() + 9, pg_temp.k(2))) ->> 'result', 'ok', 'N6: the client sends a second request');
delete from conv;
create temp table n6 as
  select r.partner_request_id as req from public.client_care_requests r
   where r.client_account_id = pg_temp.acct() and r.partner_request_id <> (select req from n0);
grant select on n6 to authenticated;
select pg_temp.act_as(pg_temp.ops());
set local role authenticated;
insert into conv select public.convert_partner_request((select req from n6),
  'Synth', 'AG2need2', true, pg_temp.base_facts() || '{"care_needs": ["Begleitung"]}', 'a2670000-0000-4000-8000-000000000902');
reset role;
select pg_temp.as_owner();
select ok((select (r ->> 'ready')::boolean from conv)
          and (select count(*) = 1 from public.matching_requests m join public.cases c on c.id = m.case_id
                where c.last_name = 'AG2need2' and m.required_services = array['Begleitung']),
  'N6: converted with the stated need, the case is ready at once and one matching request carries it');

select * from finish();
rollback;
