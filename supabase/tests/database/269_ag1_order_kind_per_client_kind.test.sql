-- AG-1 S3 (contract docs/engineering/contract-drafts/AG-1.md §2 S3, §7; FE-175 (c), built as proposed for the `po`
-- release): the recorded order kind follows the client kind. Red before migration 0256 (every client order was written
-- as `shift`, CONFIRMED in the 03:35 code read of confirm_client_order), green after it.
-- Guards:
--   * a household client's confirmed order is recorded `household`, a home client's order `shift`; partner_type keeps
--     naming the kind for both;
--   * the readers that only test `order_kind is not null` still see the household order (client_orders(),
--     client_order_counts() as its client);
--   * the hospital ward stays unorderable (no row), unchanged;
--   * confirm_client_order keeps security definer and an empty search_path (TESTS 6).
-- Seed accounts (AG-1 S5): privatbs …a101 → household …a121, heimkundebs …a103 → home …a123, spitalbs …a102 → hospital
-- ward …a122. Pinned clock; synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(9);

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
create function pg_temp.cf(acct text, k text) returns text language sql as $$
  select format('select public.confirm_client_order(%L::uuid, date %L, time %L, time %L, %L, %L, %L::text[], %L::text[], '
                || 'null, %L::uuid)', pg_temp.u(acct), '2026-11-22', '08:00', '12:00', '4102', 'ags_eba', '{C1}', '{}',
                'dddd0000-0000-4000-8269-0000000000' || k)
$$;

select set_config('navora.test_now', '2026-11-16 12:00:00+01', true);
select pg_temp.as_owner();

create temp table made as
  select 'household'::text as k, pg_temp.cmd(pg_temp.u('a101'), pg_temp.cf('a121', '01')) as r
  union all select 'home', pg_temp.cmd(pg_temp.u('a103'), pg_temp.cf('a123', '02'))
  union all select 'hospital', pg_temp.cmd(pg_temp.u('a102'), pg_temp.cf('a122', '03'));

-- 1–2. Household ------------------------------------------------------------------------------------------------------
select is((select r ->> 'result' from made where k = 'household'), 'ok', 'precondition: the household order is confirmed');
select is((select order_kind || '/' || partner_type from public.partner_requests
           where id = (select (r ->> 'order_id')::uuid from made where k = 'household')),
          'household/household', 'a household order is recorded as order kind household (red before 0256: shift)');

-- 3–4. Home -----------------------------------------------------------------------------------------------------------
select is((select r ->> 'result' from made where k = 'home'), 'ok', 'precondition: the home order is confirmed');
select is((select order_kind || '/' || partner_type from public.partner_requests
           where id = (select (r ->> 'order_id')::uuid from made where k = 'home')),
          'shift/home', 'a home order stays order kind shift');

-- 5. Hospital ward unchanged ------------------------------------------------------------------------------------------
select is((select count(*)::int from public.partner_requests where client_account_id = pg_temp.u('a122')::uuid), 0,
          'the hospital ward writes no order row (unchanged)');

-- 6–7. The is-not-null readers still see the household order ---------------------------------------------------------
select is((select count(*)::int from jsonb_array_elements(
             pg_temp.cmd(pg_temp.u('a101'), 'select coalesce(jsonb_agg(o), ''[]'') from public.client_orders() o')) e
           where e ->> 'id' = (select r ->> 'order_id' from made where k = 'household')), 1,
          'client_orders() lists the household order to its client');
select ok((pg_temp.cmd(pg_temp.u('a101'),
             'select coalesce(sum(c.upcoming), 0) from public.client_order_counts() c') #>> '{}')::int >= 1,
          'client_order_counts() counts the household order as upcoming');

-- 8–9. Kept guards ----------------------------------------------------------------------------------------------------
select ok((select prosecdef from pg_proc where oid = 'public.confirm_client_order(uuid, date, time, time, text, text, text[], text[], numeric, uuid)'::regprocedure),
          'confirm_client_order stays security definer');
select is((select proconfig from pg_proc where oid = 'public.confirm_client_order(uuid, date, time, time, text, text, text[], text[], numeric, uuid)'::regprocedure),
          array['search_path=""'], 'confirm_client_order keeps an empty search_path');

select * from finish();
rollback;
