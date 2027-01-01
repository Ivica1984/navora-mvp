-- AG-2 closed state (contract docs/engineering/contract-drafts/AG-2.md, finding of 2026-12-31 18:55): after the case a
-- client-sent care request became is closed, public.client_care_requests() reads case_closed, never case_opened.
-- Guards: received before intake; case_opened while the case is open; case_closed after close_case (commands only); the
-- read adds no column (no closure reason, no case content); without her account membership she reads nothing; another client account of
-- the same organisation reads nothing of hers; grants unchanged. Red before migration 0260 (R2 reads case_opened).
-- Synthetic data only (seed: household account a121 of organisation S, client a101, operations a9e5); rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

create function pg_temp.u2(n text) returns uuid language sql immutable as $$ select ('00000000-0000-4000-a000-00000000' || n)::uuid $$;
create function pg_temp.org_s() returns uuid language sql immutable as $$ select '00000000-0000-4000-b000-000000000019'::uuid $$;
create function pg_temp.team_s() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000001b9'::uuid $$;
create function pg_temp.client() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-00000000a101'::uuid $$;
create function pg_temp.acct() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-00000000a121'::uuid $$;
create function pg_temp.ops() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000009e5'::uuid $$;
create function pg_temp.nurse() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000009e6'::uuid $$;
create function pg_temp.k(n int) returns uuid language sql immutable as $$
  select ('a2710000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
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

-- R0: she sends a request for herself; it reads «received».
select is(pg_temp.cmd(pg_temp.client(), format(
            'select public.request_care_at_home(%L::uuid, ''self'', true, ''4051'', ''mittel'', %L::date, %L::uuid)',
            pg_temp.acct(), pg_temp.today() + 7, pg_temp.k(1))) ->> 'result',
  'ok', 'R0: privatbs.test sends a care request for herself');
create temp table ag2 as
  select r.partner_request_id as req from public.client_care_requests r where r.client_account_id = pg_temp.acct();
grant select on ag2 to authenticated;
select is(pg_temp.cmd(pg_temp.client(), 'select jsonb_agg(state) from public.client_care_requests()'),
  '["received"]'::jsonb, 'R0: before intake the client reads received');

-- R1: Operations converts it; the client reads case_opened.
select pg_temp.act_as(pg_temp.ops());
set local role authenticated;
do $$
begin
  perform public.convert_partner_request((select req from ag2), 'Synth', 'AG2zu', true,
    jsonb_build_object('residence_municipality', 'Basel', 'residence_canton', 'BS', 'insurer_name', 'Testkasse',
      'insurance_type', 'KVG', 'requested_start', (private.now() at time zone 'Europe/Zurich')::date + 1,
      'medical_order_status', 'requested'),
    'a2710000-0000-4000-8000-000000000003');
end $$;
reset role;
select pg_temp.as_owner();
create temp table ag2case as select converted_case_id as id from public.partner_requests where id = (select req from ag2);
grant select on ag2case to authenticated;
select isnt((select id from ag2case), null, 'R1: the request became a case');
select is(pg_temp.cmd(pg_temp.client(), 'select jsonb_agg(state) from public.client_care_requests()'),
  '["case_opened"]'::jsonb, 'R1: an open case reads case_opened');

-- R2: Operations closes the case (audited command); the client reads case_closed, not «Fall eröffnet».
select is(pg_temp.cmd(pg_temp.ops(), format('select public.close_case(%L::uuid, ''declined'', null, %L::uuid)',
            (select id from ag2case), pg_temp.k(4))) #>> '{}',
  'ok', 'R2: Operations closes the case');
select is((select lifecycle from public.cases where id = (select id from ag2case)), 'closed', 'R2: the case is closed');
select is(pg_temp.cmd(pg_temp.client(), 'select jsonb_agg(state) from public.client_care_requests()'),
  '["case_closed"]'::jsonb, 'R2: a closed case reads case_closed');
select is(pg_temp.cmd(pg_temp.client(), 'select jsonb_agg(to_jsonb(x) - ''request_id'' - ''client_account_id'' - ''kind'' - ''requested_at'' - ''postcode'' - ''place_name'' - ''wished_start'' - ''state'') from public.client_care_requests() x'),
  '[{}]'::jsonb, 'R2: the read carries no closure reason and no other case column');

-- R3: once she is no longer a member of the client account, she reads nothing, also of a closed case.
-- (A client is never an organisation member (ADR-192), so her access ends with the account membership.)
savepoint s3;
delete from public.client_account_members where client_account_id = pg_temp.acct() and user_id = pg_temp.client();
select is(pg_temp.cmd(pg_temp.client(), 'select count(*) from public.client_care_requests()') #>> '{}', '0',
  'R3: without her account membership she reads nothing');
rollback to savepoint s3;

-- R4: another client of the same organisation does not see her request.
select is(pg_temp.cmd(pg_temp.u2('a102'), 'select count(*) from public.client_care_requests() where client_account_id = ''00000000-0000-4000-a000-00000000a121''') #>> '{}', '0',
  'R4: the hospital ward account does not read the household request');

-- R5: the grants stay as before (authenticated only).
select ok(has_function_privilege('authenticated', 'public.client_care_requests()', 'execute'), 'R5: authenticated may execute');
select ok(not has_function_privilege('anon', 'public.client_care_requests()', 'execute'), 'R5: anon may not execute');

select * from finish();
rollback;
