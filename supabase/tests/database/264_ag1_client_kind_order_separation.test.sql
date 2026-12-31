-- AG-1 S4 rest (contract docs/engineering/contract-drafts/AG-1.md §2 S4; FE-175 (b); T-2, T-5): with orders present,
-- a client of one kind reads no order of an account of another kind, and a home lead without a client membership reads
-- no client order and no client invoice. pgTAP 263 proved the account lists; this file proves the order reads behind
-- /order (client_orders(), client_order_counts()) with real order rows of two kinds in place.
-- Guards:
--   * positive: privatbs.test (household) reads exactly her household order; heimkundebs.test (home client, not a home
--     lead) reads exactly her home order; the counts match the list;
--   * negative (T-5): spitalbs.test (hospital ward), zweikontenbs.test (two accounts without orders) and kundebs.test
--     (home lead and client of another account, AG-L1 as recorded) read neither order; the household client never
--     reads the home order and the home client never reads the household order;
--   * negative (T-2): heim60.test, a home lead with no client membership, reads no client account, no client order,
--     no count row and no client invoice;
--   * invoices: client_invoices() keeps the one membership rule (private.is_client_member) and has no kind branch; the
--     case with a sent invoice present is proven in pgTAP 156 («another client account sees nothing»).
-- Fixture: two confirmed orders inserted as the owner (the shape of pgTAP 141 §15), not screened, on a pinned clock.
-- Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(17);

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
create function pg_temp.o(n text) returns text language sql as $$ select '00000000-0000-4000-c264-0000000000' || n $$;

-- Pinned clock: both orders lie ahead of it (upcoming).
select set_config('navora.test_now', '2027-01-04 08:00:00+01', true);

-- Fixture: one household order (a121, privatbs) and one home order (a123, heimkundebs), organisation S.
select pg_temp.as_owner();
insert into public.partner_requests
  (id, organization_id, partner_name, partner_type, region, city, urgency, urgency_source, request_title, need_summary,
   status, order_kind, client_account_id, starts_at, ends_at, postcode, grade, activity_tags, required_tags, shift_label,
   confirmed_at, confirmed_by)
values
  (pg_temp.o('01')::uuid, '00000000-0000-4000-b000-000000000019', 'Haushalt Muster (synthetisch)', 'household',
   'Basel-Stadt', 'Basel', null, 'unknown', 'AG-1 Fixture Haushalt', 'AG-1 Fixture Haushalt',
   'client_confirmed', 'shift', pg_temp.u('a121')::uuid, timestamptz '2027-01-06 08:00:00+01',
   timestamptz '2027-01-06 11:00:00+01', '4051', 'fage_efz', array['C1'], array['C1'], null,
   timestamptz '2027-01-04 07:00:00+01', pg_temp.u('a101')::uuid),
  (pg_temp.o('02')::uuid, '00000000-0000-4000-b000-000000000019', 'Testheim Birs (synthetisch, Auftraggeber)', 'home',
   'Basel-Landschaft', 'Muttenz', null, 'unknown', 'AG-1 Fixture Heim', 'AG-1 Fixture Heim',
   'client_confirmed', 'shift', pg_temp.u('a123')::uuid, timestamptz '2027-01-07 07:00:00+01',
   timestamptz '2027-01-07 15:00:00+01', '4132', 'fage_efz', array['C1'], array['C1'], null,
   timestamptz '2027-01-04 07:00:00+01', pg_temp.u('a103')::uuid);

-- Positive: each client reads exactly her own order, and the counts agree with the list
select is(pg_temp.cmd(pg_temp.u('a101'), 'select array_agg(id::text) from public.client_orders()'),
  to_jsonb(array[pg_temp.o('01')]), 'privatbs.test (household) reads exactly her household order');
select is(pg_temp.cmd(pg_temp.u('a101'), 'select upcoming from public.client_order_counts()'),
  to_jsonb(1), 'privatbs.test: one upcoming order counted, the same as the list');
select is(pg_temp.cmd(pg_temp.u('a103'), 'select array_agg(id::text) from public.client_orders()'),
  to_jsonb(array[pg_temp.o('02')]), 'heimkundebs.test (home client) reads exactly her home order');
select is(pg_temp.cmd(pg_temp.u('a103'), 'select upcoming from public.client_order_counts()'),
  to_jsonb(1), 'heimkundebs.test: one upcoming order counted, the same as the list');

-- Negative (T-5): no order of another kind, with orders present
select is(pg_temp.cmd(pg_temp.u('a101'), format('select count(*) from public.client_orders() where id = %L', pg_temp.o('02'))),
  to_jsonb(0), 'T-5: the household client never reads the home order');
select is(pg_temp.cmd(pg_temp.u('a103'), format('select count(*) from public.client_orders() where id = %L', pg_temp.o('01'))),
  to_jsonb(0), 'T-5: the home client never reads the household order');
select is(pg_temp.cmd(pg_temp.u('a102'), 'select count(*) from public.client_orders()'),
  to_jsonb(0), 'T-5: the hospital ward client reads neither order');
select is(pg_temp.cmd(pg_temp.u('a102'), 'select upcoming from public.client_order_counts()'),
  to_jsonb(0), 'T-5: the hospital ward client counts none of them');
select is(pg_temp.cmd(pg_temp.u('a104'),
    format('select count(*) from public.client_orders() where id in (%L, %L)', pg_temp.o('01'), pg_temp.o('02'))),
  to_jsonb(0), 'T-5: the two-account client (household and home, other accounts) reads neither order');
select is(pg_temp.cmd('00000000-0000-4000-a000-0000000009e8',
    format('select count(*) from public.client_orders() where id in (%L, %L)', pg_temp.o('01'), pg_temp.o('02'))),
  to_jsonb(0), 'T-5: kundebs.test (home lead and client of another account) reads neither order');

-- Negative (T-2): a home lead without a client membership reads nothing of the client role
select is((select count(*)::int from public.institution_members where user_id = '00000000-0000-4000-a000-0000000009ed'),
  1, 'fixture: heim60.test is a home lead');
select is((select count(*)::int from public.client_account_members where user_id = '00000000-0000-4000-a000-0000000009ed'),
  0, 'fixture: heim60.test has no client membership');
select is(pg_temp.cmd('00000000-0000-4000-a000-0000000009ed', 'select count(*) from public.my_client_accounts()'),
  to_jsonb(0), 'T-2: the home lead without a client membership reads no client account');
select is(pg_temp.cmd('00000000-0000-4000-a000-0000000009ed', 'select count(*) from public.client_orders()'),
  to_jsonb(0), 'T-2: the home lead without a client membership reads no client order');
select is(pg_temp.cmd('00000000-0000-4000-a000-0000000009ed', 'select count(*) from public.client_order_counts()'),
  to_jsonb(0), 'T-2: the home lead without a client membership gets no count row');
select is(pg_temp.cmd('00000000-0000-4000-a000-0000000009ed', 'select count(*) from public.client_invoices()'),
  to_jsonb(0), 'T-2: the home lead without a client membership reads no client invoice');

-- Invoices: one membership rule, no kind branch (the present-invoice case is pgTAP 156)
select ok(position('private.is_client_member(' in pg_get_functiondef('public.client_invoices()'::regprocedure)) > 0
          and position('client_kind' in pg_get_functiondef('public.client_invoices()'::regprocedure)) = 0,
  'client_invoices() reads through private.is_client_member and has no kind branch');

select * from finish();
rollback;
