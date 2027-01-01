-- AG-2 withdrawal (contract docs/engineering/contract-drafts/AG-2.md §8 «closing command for an unconverted request»,
-- build record 2027-01-01 05:09; FE-175 (c), Kernregel 2): a client withdraws her own care request before it became a case.
-- Guards: only a member of the client account that sent it (private.is_client_member, LEAVE1 access end); another client
-- account of the same organisation and Operations are refused without saying whether the request exists; only while the
-- intake row is open or in review and has no case; a converted request is refused with case_opened; the same key again is
-- a duplicate, a new key on a withdrawn request is refused with not_open; after the withdrawal Operations can neither
-- convert nor link it, /intake no longer lists it (status outside open, ready_to_convert) and she reads «withdrawn»; the
-- status change is audited with her as actor and no free text; grants (authenticated only).
-- W9 (review of 2027-01-01 06:15 on #3115, finding 1, executed here instead of assumed): a refused command writes no
-- audit row, so private.begin_command does not read its key as used. A second tap with the same key after a refusal gets
-- the refusal again, never «duplicate» (which the /order page would show as success); and a corrected send with the key
-- of an invalid one (the form keeps its key when the answer is not ok) writes the request.
-- Red before migration 0263 (the command does not exist, W3 fails). Synthetic data only (seed: household account a121 of
-- organisation S, client a101, operations a9e5, hospital ward a102); rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(24);

create function pg_temp.u2(n text) returns uuid language sql immutable as $$ select ('00000000-0000-4000-a000-00000000' || n)::uuid $$;
create function pg_temp.org_s() returns uuid language sql immutable as $$ select '00000000-0000-4000-b000-000000000019'::uuid $$;
create function pg_temp.team_s() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000001b9'::uuid $$;
create function pg_temp.client() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-00000000a101'::uuid $$;
create function pg_temp.acct() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-00000000a121'::uuid $$;
create function pg_temp.ops() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000009e5'::uuid $$;
create function pg_temp.nurse() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000009e6'::uuid $$;
create function pg_temp.k(n int) returns uuid language sql immutable as $$
  select ('a2740000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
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

-- W0: she sends two requests for herself (one is converted later, W8) -----------------------------------------------------
select is(pg_temp.cmd(pg_temp.client(), format(
            'select public.request_care_at_home(%L::uuid, ''self'', true, ''4051'', ''mittel'', %L::date, %L::uuid)',
            pg_temp.acct(), pg_temp.today() + 7, pg_temp.k(1))) ->> 'result',
  'ok', 'W0: privatbs.test sends a care request for herself');
select is(pg_temp.cmd(pg_temp.client(), format(
            'select public.request_care_at_home(%L::uuid, ''self'', true, ''4051'', ''niedrig'', %L::date, %L::uuid)',
            pg_temp.acct(), pg_temp.today() + 9, pg_temp.k(2))) ->> 'result',
  'ok', 'W0: she sends a second one');
create temp table ag2 as
  select r.partner_request_id as req, row_number() over (order by p.referrer_requested_start) as n
    from public.client_care_requests r join public.partner_requests p on p.id = r.partner_request_id
   where r.client_account_id = pg_temp.acct();
grant select on ag2 to authenticated;
create function pg_temp.req(i int) returns uuid language sql stable as $$ select req from ag2 where n = i $$;

-- W1: nobody outside her account withdraws it; the refusal does not say whether it exists.
select is(pg_temp.cmd(pg_temp.u2('a102'), format('select public.withdraw_care_request(%L::uuid, %L::uuid)',
            pg_temp.req(1), pg_temp.k(10))), '{"result": "rejected"}'::jsonb,
  'W1: the hospital ward account of the same organisation is refused');
select is(pg_temp.cmd(pg_temp.ops(), format('select public.withdraw_care_request(%L::uuid, %L::uuid)',
            pg_temp.req(1), pg_temp.k(11))), '{"result": "rejected"}'::jsonb,
  'W1: Operations cannot withdraw a client''s request through this command');
select is(pg_temp.cmd(pg_temp.client(), format('select public.withdraw_care_request(%L::uuid, %L::uuid)',
            gen_random_uuid(), pg_temp.k(12))), '{"result": "rejected"}'::jsonb,
  'W1: an unknown request reads the same as a foreign one');
select is((select status from public.partner_requests where id = pg_temp.req(1)), 'open', 'W1: the request is still open');

-- W2: without her account membership (LEAVE1 access end) she cannot withdraw it either.
savepoint s2;
delete from public.client_account_members where client_account_id = pg_temp.acct() and user_id = pg_temp.client();
select is(pg_temp.cmd(pg_temp.client(), format('select public.withdraw_care_request(%L::uuid, %L::uuid)',
            pg_temp.req(1), pg_temp.k(13))) ->> 'result', 'rejected', 'W2: without her account membership she is refused');
rollback to savepoint s2;

-- W3: she withdraws it; it reads «withdrawn» and the intake row is withdrawn.
select is(pg_temp.cmd(pg_temp.client(), format('select public.withdraw_care_request(%L::uuid, %L::uuid)',
            pg_temp.req(1), pg_temp.k(3))), '{"result": "ok"}'::jsonb, 'W3: she withdraws her own request');
select is((select status from public.partner_requests where id = pg_temp.req(1)), 'withdrawn',
  'W3: the intake row is withdrawn');
select is(pg_temp.cmd(pg_temp.client(), 'select jsonb_agg(state order by wished_start) from public.client_care_requests()'),
  '["withdrawn", "received"]'::jsonb, 'W3: she reads withdrawn for it; the other one stays received');

-- W4: the same key again is a duplicate; a new key is refused, nothing changes.
select is(pg_temp.cmd(pg_temp.client(), format('select public.withdraw_care_request(%L::uuid, %L::uuid)',
            pg_temp.req(1), pg_temp.k(3))), '{"result": "duplicate"}'::jsonb, 'W4: the same key again is a duplicate');
select is(pg_temp.cmd(pg_temp.client(), format('select public.withdraw_care_request(%L::uuid, %L::uuid)',
            pg_temp.req(1), pg_temp.k(14))), '{"result": "rejected", "reason": "not_open"}'::jsonb,
  'W4: a new key on a withdrawn request is refused with not_open');

-- W5: Operations can no longer convert it, and the intake list no longer holds it.
select is(pg_temp.cmd(pg_temp.ops(), format(
            'select public.convert_partner_request(%L::uuid, ''Synth'', ''AG2zw'', true, %L::jsonb, %L::uuid)',
            pg_temp.req(1), jsonb_build_object('residence_municipality', 'Basel', 'residence_canton', 'BS'),
            pg_temp.k(15))) ->> 'result', 'rejected', 'W5: a withdrawn request cannot be converted');
select is((select count(*) from public.partner_requests
            where id = pg_temp.req(1) and status in ('open', 'ready_to_convert') and order_kind is null)::int, 0,
  'W5: the /intake list (open or in review, no order) no longer holds it');

-- W6: the withdrawal is audited with her as actor; the status is a code, no free text.
select is((select count(*) from public.audit_events a
            where a.table_name = 'partner_requests' and a.entity_id = pg_temp.req(1) and a.actor_id = pg_temp.client()
              and a.idempotency_key = pg_temp.k(3))::int, 1,
  'W6: one audit row for the withdrawal, her as actor, her key');

-- W7: a request that became a case cannot be withdrawn here (the case is Operations'' record now).
select pg_temp.act_as(pg_temp.ops());
set local role authenticated;
do $$
begin
  perform public.convert_partner_request(pg_temp.req(2), 'Synth', 'AG2zw', true,
    jsonb_build_object('residence_municipality', 'Basel', 'residence_canton', 'BS', 'insurer_name', 'Testkasse',
      'insurance_type', 'KVG', 'requested_start', (private.now() at time zone 'Europe/Zurich')::date + 1,
      'medical_order_status', 'requested'),
    'a2740000-0000-4000-8000-000000000016');
end $$;
reset role;
select pg_temp.as_owner();
select isnt((select converted_case_id from public.partner_requests where id = pg_temp.req(2)), null,
  'W7: the second request became a case');
select is(pg_temp.cmd(pg_temp.client(), format('select public.withdraw_care_request(%L::uuid, %L::uuid)',
            pg_temp.req(2), pg_temp.k(17))), '{"result": "rejected", "reason": "case_opened"}'::jsonb,
  'W7: a converted request is refused with case_opened');

-- W9: a refusal leaves its key unused, for both commands of /order.
select is((select count(*) from public.audit_events a where a.idempotency_key = pg_temp.k(17))::int, 0,
  'W9: the case_opened refusal wrote no audit row with its key');
select is(pg_temp.cmd(pg_temp.client(), format('select public.withdraw_care_request(%L::uuid, %L::uuid)',
            pg_temp.req(2), pg_temp.k(17))), '{"result": "rejected", "reason": "case_opened"}'::jsonb,
  'W9: the same key again after a refusal is refused again with case_opened, not read as a duplicate');
select is(pg_temp.cmd(pg_temp.client(), format(
            'select public.request_care_at_home(%L::uuid, ''self'', true, ''9999'', ''mittel'', %L::date, %L::uuid)',
            pg_temp.acct(), pg_temp.today() + 11, pg_temp.k(20))) ->> 'result',
  'invalid', 'W9: a send with a postcode outside the list is invalid');
select is(pg_temp.cmd(pg_temp.client(), format(
            'select public.request_care_at_home(%L::uuid, ''self'', true, ''4051'', ''mittel'', %L::date, %L::uuid)',
            pg_temp.acct(), pg_temp.today() + 11, pg_temp.k(20))) ->> 'result',
  'ok', 'W9: the corrected send with the same key is written, not read as a duplicate');
select is((select count(*) from public.client_care_requests r join public.partner_requests p on p.id = r.partner_request_id
            where r.client_account_id = pg_temp.acct() and p.referrer_requested_start = pg_temp.today() + 11)::int, 1,
  'W9: exactly one request with that start exists');

-- W8: grants (authenticated only).
select ok(has_function_privilege('authenticated', 'public.withdraw_care_request(uuid, uuid)', 'execute'),
  'W8: authenticated may execute');
select ok(not has_function_privilege('anon', 'public.withdraw_care_request(uuid, uuid)', 'execute')
          and not has_function_privilege('service_role', 'public.withdraw_care_request(uuid, uuid)', 'execute'),
  'W8: anon and service_role may not execute');

select * from finish();
rollback;
