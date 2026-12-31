-- AG-2 D-AG2-1 option (a) (contract docs/engineering/contract-drafts/AG-2.md §8; red probe #3116 `probe/ag2-care-need-red`;
-- built as proposed under FE-175 (c), migration 0258): a care request the client sends herself reaches the teams after
-- the unchanged intake step once the intake role states its care need (`care_needs` intake fact). Before 0258 test 2 was
-- red (convert_partner_request copied the empty requested_services, the case stayed «Pflegebedarf fehlt» and
-- open_matching_if_ready opened no matching request; CI db on #3116).
-- Guards: one matching request after the conversion with a stated need; the need stored trimmed and without duplicates;
-- never an overwrite of a recorded need; invalid shapes refused; the client cannot state it (no intake right).
-- Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;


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


select plan(9);

select is(pg_temp.cmd(pg_temp.client(), format(
            'select public.request_care_at_home(%L::uuid, ''self'', true, ''4051'', ''mittel'', %L::date, %L::uuid)',
            pg_temp.acct(), pg_temp.today() + 7, pg_temp.k(1))) ->> 'result', 'ok', 'the client sends a care request');
create temp table probe as
  select partner_request_id as req from public.client_care_requests where client_account_id = pg_temp.acct();
grant select on probe to authenticated;
select pg_temp.act_as(pg_temp.ops());
set local role authenticated;
do $$ begin
  perform public.convert_partner_request(
    (select req from probe),
    'Synth', 'AG2probe', true,
    jsonb_build_object('residence_municipality', 'Basel', 'residence_canton', 'BS', 'insurer_name', 'Testkasse',
      'insurance_type', 'KVG', 'requested_start', (private.now() at time zone 'Europe/Zurich')::date + 1,
      'medical_order_status', 'requested', 'care_needs', jsonb_build_array(' Grundpflege ', 'Hauswirtschaft', 'Grundpflege')),
    'a2660000-0000-4000-8000-000000000903');
end $$;
reset role;
select pg_temp.as_owner();
select is((select count(*)::int from public.matching_requests m join public.cases c on c.id = m.case_id
            where c.last_name = 'AG2probe'), 1,
  'D-AG2-1: the converted client-sent request reaches the teams (one matching request)');


select is((select care_needs from public.cases where last_name = 'AG2probe'), array['Grundpflege', 'Hauswirtschaft'],
  'the stated need is stored trimmed, without duplicates');

-- Never an overwrite: a case with a recorded need refuses a new one; the need stays as it was.
select is(pg_temp.cmd(pg_temp.ops(), format(
            'select public.update_case_intake(%L::uuid, %L::jsonb, %L::uuid, null)',
            (select id from public.cases where last_name = 'AG2probe'), '{"care_needs": ["Wundversorgung"]}', pg_temp.k(2))) ->> 'sqlstate',
          '22023', 'a recorded care need is never overwritten through the intake facts (refused)');
select is((select care_needs from public.cases where last_name = 'AG2probe'), array['Grundpflege', 'Hauswirtschaft'],
  'the recorded need is unchanged after the refusal');

-- Invalid shapes are refused before anything is written (an empty list, a non-array, an over-long entry).
select pg_temp.as_owner();
update public.cases set care_needs = '{}' where last_name = 'AG2probe';
select is(pg_temp.cmd(pg_temp.ops(), format('select public.update_case_intake(%L::uuid, %L::jsonb, %L::uuid, null)',
            (select id from public.cases where last_name = 'AG2probe'), '{"care_needs": ["  "]}', pg_temp.k(3))) ->> 'sqlstate',
          '22023', 'an empty need list is refused');
select is(pg_temp.cmd(pg_temp.ops(), format('select public.update_case_intake(%L::uuid, %L::jsonb, %L::uuid, null)',
            (select id from public.cases where last_name = 'AG2probe'), '{"care_needs": "Grundpflege"}', pg_temp.k(4))) ->> 'sqlstate',
          '22023', 'a need that is not a list is refused');
select is(pg_temp.cmd(pg_temp.ops(), format('select public.update_case_intake(%L::uuid, %L::jsonb, %L::uuid, null)',
            (select id from public.cases where last_name = 'AG2probe'), jsonb_build_object('care_needs', jsonb_build_array(repeat('x', 81))),
            pg_temp.k(5))) ->> 'sqlstate', '22023', 'an entry over 80 characters is refused');

-- Only the intake role states it: the client herself cannot (no intake right, rejected; nothing written).
select is(pg_temp.cmd(pg_temp.client(), format('select public.update_case_intake(%L::uuid, %L::jsonb, %L::uuid, null)',
            (select id from public.cases where last_name = 'AG2probe'), '{"care_needs": ["Grundpflege"]}', pg_temp.k(6))) ->> 'result',
          'rejected', 'the client cannot state a care need on the case (no intake right)');

select * from finish();
rollback;
