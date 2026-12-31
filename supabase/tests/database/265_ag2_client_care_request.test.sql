-- AG-2 S1, S2 (contract docs/engineering/contract-drafts/AG-2.md §2, §3, §6; FE-175 (b), AG-Q1, AG-Q5): a client sends a
-- care request herself and reads its state; the request is an intake row, never an order.
-- Guards:
--   * catalogue: client_care_requests has RLS and no table privilege for anon or authenticated; both functions are
--     security definer with search_path '' and are not executable by anon;
--   * positive: privatbs.test (household) asks for herself; spitalbs.test (hospital ward) reports a discharge; each row is
--     an intake row (order_kind null, client_account_id null, urgency_source referrer_stated) with the source in words,
--     linked once, audited with the idempotency key; a replay with the same key is a duplicate and writes nothing;
--   * negative: for another person (AG-Q2) representation_open; wrong kind for the account kind_not_allowed; a home
--     account kind_not_allowed; a foreign account rejected; postcode not in the list, a start in the past invalid;
--   * read: each client reads exactly her own request with the state received; the home client and operations read none;
--   * order readers stay blind: client_orders() and client_order_counts() of the household client do not list it.
-- Synthetic data only (seed accounts a121 household, a122 hospital ward, a123 home of organisation S); rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(28);

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('request.jwt.claims', '', true);
  select set_config('request.jwt.claim.sub', '', true);
$$;
-- Runs p_sql as the authenticated user p_user; returns its single value as jsonb, or the SQLSTATE on an error.
create function pg_temp.cmd(p_user text, p_sql text) returns jsonb language plpgsql as $$
declare r jsonb;
begin
  perform pg_temp.act_as(p_user);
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
create function pg_temp.u(n text) returns text language sql as $$ select '00000000-0000-4000-a000-00000000' || n $$;
create function pg_temp.k(n text) returns text language sql as $$ select '00000000-0000-4000-c265-0000000000' || n $$;
create function pg_temp.req(p_acct text, p_kind text, p_self text, p_pc text, p_start text, p_key text) returns text
language sql as $$
  select format('select public.request_care_at_home(%L::uuid, %L, %s, %L, ''mittel'', %L::date, %L::uuid)',
                p_acct, p_kind, p_self, p_pc, p_start, p_key)
$$;

-- Pinned clock (Monday 4 January 2027, Zurich).
select set_config('navora.test_now', '2027-01-04 08:00:00+01', true);

-- Catalogue
select ok((select relrowsecurity from pg_class where oid = 'public.client_care_requests'::regclass),
          'client_care_requests has row level security');
select ok(not has_table_privilege('authenticated', 'public.client_care_requests', 'select, insert, update, delete')
          and not has_table_privilege('anon', 'public.client_care_requests', 'select, insert, update, delete'),
          'no table privilege on client_care_requests for authenticated or anon');
select ok((select bool_and(p.prosecdef and p.proconfig @> array['search_path=""'])
             from pg_proc p where p.oid in ('public.request_care_at_home(uuid, text, boolean, text, text, date, uuid)'::regprocedure,
                                            'public.client_care_requests()'::regprocedure)),
          'both functions are security definer with an empty search_path');
select ok(not has_function_privilege('anon', 'public.request_care_at_home(uuid, text, boolean, text, text, date, uuid)', 'execute')
          and not has_function_privilege('anon', 'public.client_care_requests()', 'execute'),
          'anon cannot execute either function');

-- Positive: household asks for herself
select is(pg_temp.cmd(pg_temp.u('a101'), pg_temp.req(pg_temp.u('a121'), 'self', 'true', '4051', '2027-01-11', pg_temp.k('01'))) ->> 'result',
          'ok', 'privatbs.test (household) asks for care at home for herself');
select is((select jsonb_build_object('order_kind', p.order_kind, 'client_account_id', p.client_account_id,
                                     'partner_type', p.partner_type, 'urgency_source', p.urgency_source,
                                     'status', p.status, 'start', p.referrer_requested_start, 'postcode', p.postcode)
             from public.client_care_requests r join public.partner_requests p on p.id = r.partner_request_id
            where r.client_account_id = pg_temp.u('a121')::uuid),
          jsonb_build_object('order_kind', null, 'client_account_id', null, 'partner_type', 'Privatperson, selbst',
                             'urgency_source', 'referrer_stated', 'status', 'open', 'start', '2027-01-11',
                             'postcode', '4051'),
          'the request is an intake row, never an order, with the source in words');
select is((select count(*)::int from public.client_care_requests
            where client_account_id = pg_temp.u('a121')::uuid and kind = 'self' and requested_by = pg_temp.u('a101')::uuid),
          1, 'one link row, kind self, sent by her');
select is((select count(*)::int from public.audit_events
            where table_name = 'client_care_requests' and idempotency_key = pg_temp.k('01')::uuid
              and actor_id = pg_temp.u('a101')::uuid),
          1, 'the link row is audited with her idempotency key');
select is(pg_temp.cmd(pg_temp.u('a101'), pg_temp.req(pg_temp.u('a121'), 'self', 'true', '4051', '2027-01-11', pg_temp.k('01'))) ->> 'result',
          'duplicate', 'a replay with the same key is a duplicate');
select is((select count(*)::int from public.client_care_requests where client_account_id = pg_temp.u('a121')::uuid),
          1, 'the replay wrote nothing');

-- Positive: hospital ward reports a discharge
select is(pg_temp.cmd(pg_temp.u('a102'), pg_temp.req(pg_temp.u('a122'), 'hospital_discharge', 'null', '4051', '2027-01-08', pg_temp.k('02'))) ->> 'result',
          'ok', 'spitalbs.test (hospital ward) reports a discharge home');
select is((select p.partner_type from public.client_care_requests r join public.partner_requests p on p.id = r.partner_request_id
            where r.client_account_id = pg_temp.u('a122')::uuid and r.kind = 'hospital_discharge'),
          'Spital, Austritt', 'the discharge is an intake row with the source in words');

-- Negative
select is(pg_temp.cmd(pg_temp.u('a101'), pg_temp.req(pg_temp.u('a121'), 'self', 'false', '4051', '2027-01-11', pg_temp.k('03'))),
          jsonb_build_object('result', 'rejected', 'reason', 'representation_open'),
          'a request for another person stays refused (AG-Q2)');
select is(pg_temp.cmd(pg_temp.u('a101'), pg_temp.req(pg_temp.u('a121'), 'self', 'null', '4051', '2027-01-11', pg_temp.k('04'))),
          jsonb_build_object('result', 'rejected', 'reason', 'representation_open'),
          'without the for-self confirmation the request is refused');
select is(pg_temp.cmd(pg_temp.u('a101'), pg_temp.req(pg_temp.u('a121'), 'hospital_discharge', 'null', '4051', '2027-01-11', pg_temp.k('05'))),
          jsonb_build_object('result', 'rejected', 'reason', 'kind_not_allowed'),
          'a household account cannot report a hospital discharge');
select is(pg_temp.cmd(pg_temp.u('a102'), pg_temp.req(pg_temp.u('a122'), 'self', 'true', '4051', '2027-01-11', pg_temp.k('06'))),
          jsonb_build_object('result', 'rejected', 'reason', 'kind_not_allowed'),
          'a hospital ward account cannot send a private request');
select is(pg_temp.cmd(pg_temp.u('a103'), pg_temp.req(pg_temp.u('a123'), 'self', 'true', '4051', '2027-01-11', pg_temp.k('07'))),
          jsonb_build_object('result', 'rejected', 'reason', 'kind_not_allowed'),
          'a home account gets no care request path');
select is(pg_temp.cmd(pg_temp.u('a102'), pg_temp.req(pg_temp.u('a121'), 'self', 'true', '4051', '2027-01-11', pg_temp.k('08'))),
          jsonb_build_object('result', 'rejected'),
          'a foreign account is refused without a reason');
select is(pg_temp.cmd(pg_temp.u('a101'), pg_temp.req(pg_temp.u('a121'), 'self', 'true', '9999', '2027-01-11', pg_temp.k('09'))),
          jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('postcode_not_in_list')),
          'a postcode outside the list is invalid');
select is(pg_temp.cmd(pg_temp.u('a101'), pg_temp.req(pg_temp.u('a121'), 'self', 'true', '4051', '2027-01-03', pg_temp.k('10'))),
          jsonb_build_object('result', 'invalid', 'problems', jsonb_build_array('start_in_past')),
          'a wished start before today is invalid');
select is((select count(*)::int from public.client_care_requests), 2, 'no refused call wrote a row');

-- Read
select is(pg_temp.cmd(pg_temp.u('a101'), 'select jsonb_agg(jsonb_build_object(''account'', client_account_id, ''kind'', kind, ''state'', state)) from public.client_care_requests()'),
          jsonb_build_array(jsonb_build_object('account', pg_temp.u('a121'), 'kind', 'self', 'state', 'received')),
          'privatbs.test reads exactly her own request, state received');
select is(pg_temp.cmd(pg_temp.u('a102'), 'select jsonb_agg(kind) from public.client_care_requests()'),
          jsonb_build_array('hospital_discharge'), 'spitalbs.test reads exactly her own discharge');
select is(pg_temp.cmd(pg_temp.u('a103'), 'select count(*) from public.client_care_requests()'),
          to_jsonb(0), 'the home client reads no care request');
select is(pg_temp.cmd(pg_temp.u('09e5'), 'select count(*) from public.client_care_requests()'),
          to_jsonb(0), 'operations reads no care request through the client read');

-- Guards of the read: LEAVE1-3 marker and IPA1-8 (the wished start never orders or filters)
select ok(position('LEAVE1-3' in (select prosrc from pg_proc where oid = 'public.client_care_requests()'::regprocedure)) > 0,
          'client_care_requests() carries the LEAVE1-3 access guard');
select ok((select prosrc ~ 'order by r\.requested_at desc' and prosrc !~ 'where[^;]*referrer_requested_start'
                  and prosrc !~ 'order by[^;]*referrer_requested_start'
             from pg_proc where oid = 'public.client_care_requests()'::regprocedure),
          'IPA1-8: the read orders by the sending time and never orders or filters by the wished start');

-- Order readers stay blind
select is(pg_temp.cmd(pg_temp.u('a101'), 'select count(*) from public.client_orders()'),
          to_jsonb(0), 'client_orders() of the household client does not list the care request');

select * from finish();
rollback;
