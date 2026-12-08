-- ORDER-CAP (named fix, = STAB1-F5 (a); brief docs/agents/briefs/ORDER-CAP.md, PO 2026-12-08 01:39 CET; migration 0217).
-- public.client_orders() returned every order of the account, ascending, without a bound; PostgREST returns at most 1000
-- rows, so a client with 1000 or more orders silently missed its newest (upcoming) orders (staging-smoke 47947762647).
--
-- Red first: section 1 (OC1) is the first assertion and fails on recovery/main bbc0fb4f (the two upcoming orders are rows
-- 1002 and 1003 of the ascending list, outside the first 1000); the file then stops at the first call of the new
-- public.client_order_counts(). Migration 0217 turns it green.
--
-- What it guards:
--   OC1 every order with ends_at >= now is within the first 1000 rows, whatever the number of past orders (1001 here);
--   OC2 past orders only for the last 30 days; order: upcoming by start ascending, then past by start descending;
--   OC3 the older orders are counted (client_order_counts().older), never listed;
--   OC4 (database side) upcoming + recent_past equals the number of rows client_orders() returns, so the page can tell
--       a cut list from a complete one; the page side is unit-tested (tests/unit/order-cap-notice.test.ts);
--   OC5 access unchanged: a member of another client account and a client member whose access ended (LEAVE1-3) read no
--       order; the first counts zeros, the second gets no count row at all (pgTAP 074 catalogue rule); a positive control shows the same user read the list before the end. Security definer, empty
--       search_path, grants and the guards are in the generated pgTAP 157.
-- Users: fixture only (client accounts X, Y in org S 019; UX member of X; UY member of Y; UE member of X and nurse of org
-- 011, whose access is ended in section 5). Pinned clock (private.test_clock): Friday 2026-11-13 12:00 Europe/Zurich.
-- Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(16);

set local statement_timeout = '60s';

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('request.jwt.claims', '', true);
  select set_config('request.jwt.claim.sub', '', true);
$$;
select set_config('navora.test_now', '2026-11-13 12:00:00+01', true);

create function pg_temp.ux() returns uuid language sql immutable as $$ select '00000000-0000-4000-a222-000000000001'::uuid $$;
create function pg_temp.uy() returns uuid language sql immutable as $$ select '00000000-0000-4000-a222-000000000002'::uuid $$;
create function pg_temp.ue() returns uuid language sql immutable as $$ select '00000000-0000-4000-a222-000000000003'::uuid $$;
create function pg_temp.ax() returns uuid language sql immutable as $$ select '00000000-0000-4000-a222-0000000000a1'::uuid $$;
create function pg_temp.ay() returns uuid language sql immutable as $$ select '00000000-0000-4000-a222-0000000000a2'::uuid $$;
create function pg_temp.po(i int) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-e222-' || lpad(i::text, 12, '0'))::uuid $$;

insert into auth.users (id, aud, role, email) values
  (pg_temp.ux(), 'authenticated', 'authenticated', 'ordercap.x@navora.test'),
  (pg_temp.uy(), 'authenticated', 'authenticated', 'ordercap.y@navora.test'),
  (pg_temp.ue(), 'authenticated', 'authenticated', 'ordercap.ended@navora.test');
insert into public.client_accounts (id, organization_id, display_name, client_kind) values
  (pg_temp.ax(), '00000000-0000-4000-b000-000000000019', 'Haushalt ORDER-CAP X (synthetisch)', 'household'),
  (pg_temp.ay(), '00000000-0000-4000-b000-000000000019', 'Haushalt ORDER-CAP Y (synthetisch)', 'household');
-- UE works for another organisation (011) as well; the client/member trigger refuses both roles in ONE organisation only.
insert into public.organization_memberships (organization_id, user_id, role) values
  ('00000000-0000-4000-b000-000000000011', pg_temp.ue(), 'admin');
insert into public.client_account_members (client_account_id, user_id) values
  (pg_temp.ax(), pg_temp.ux()), (pg_temp.ay(), pg_temp.uy()), (pg_temp.ax(), pg_temp.ue());

-- Orders of X: two upcoming orders confirmed through the client command, then 1001 past copies of the first one, one day
-- apart, the newest ending one week before it (the same shape the order command writes; synthetic).
create temp table made (k text primary key, r jsonb);
grant all on made to authenticated;
create function pg_temp.co(k text, acct uuid, d date, s time, e time, key text) returns void language sql as $$
  insert into made select k, public.confirm_client_order(acct, d, s, e, '4102', 'fage_efz', array['C1'], array['C1'], null, key::uuid)
$$;
create function pg_temp.oid(k text) returns uuid language sql as $$ select (r ->> 'order_id')::uuid from made where made.k = $1 $$;
select pg_temp.act_as(pg_temp.ux()::text);
set local role authenticated;
select pg_temp.co('t', pg_temp.ax(), date '2026-11-20', time '08:00', time '12:00', 'dddd0000-0000-4000-8222-000000000001');
select pg_temp.co('f', pg_temp.ax(), date '2026-12-01', time '08:00', time '12:00', 'dddd0000-0000-4000-8222-000000000002');
reset role;
select pg_temp.as_owner();

create temp table tpl as select * from public.partner_requests where id = pg_temp.oid('t');
insert into public.partner_requests
select (jsonb_populate_record(b, jsonb_build_object('id', pg_temp.po(i),
          'starts_at', b.starts_at - make_interval(days => 7 + i), 'ends_at', b.ends_at - make_interval(days => 7 + i)))).*
from tpl b, generate_series(1, 1001) i;

-- Fixture facts (owner reads, no function under test): 2 upcoming, 1001 past, of which 30 end within the last 30 days.
create temp table expect as
  select count(*) filter (where p.ends_at >= private.now())::int as upcoming,
         count(*) filter (where p.ends_at < private.now() and p.ends_at >= private.now() - interval '30 days')::int as recent,
         count(*) filter (where p.ends_at < private.now() - interval '30 days')::int as older
  from public.partner_requests p where p.client_account_id = pg_temp.ax();
grant select on expect to authenticated;

create temp table rows_x (pos int, id uuid, starts_at timestamptz, ends_at timestamptz);
create temp table counts_x (who text, upcoming int, recent_past int, older int);
grant all on rows_x, counts_x to authenticated;
create function pg_temp.read_as(uid uuid, who text) returns void language plpgsql as $$
begin
  perform pg_temp.act_as(uid::text);
  set local role authenticated;
  delete from rows_x;
  insert into rows_x select row_number() over ()::int, x.id, x.starts_at, x.ends_at from public.client_orders() x;
  reset role;
  perform pg_temp.as_owner();
end $$;
create function pg_temp.count_as(uid uuid, who text) returns void language plpgsql as $$
begin
  perform pg_temp.act_as(uid::text);
  set local role authenticated;
  insert into counts_x select who, c.upcoming, c.recent_past, c.older from public.client_order_counts() c;
  reset role;
  perform pg_temp.as_owner();
end $$;

-- 1. OC1 (red first) -----------------------------------------------------------------------------------------------------
select pg_temp.read_as(pg_temp.ux(), 'ux');
select is((select count(*)::int from (select id from rows_x where pos <= 1000) r where r.id in (pg_temp.oid('t'), pg_temp.oid('f'))),
          2, 'OC1: both upcoming orders are within the first 1000 rows, after 1001 past orders');

-- Fixture sanity (positive control of the shape, independent of the function).
select is((select array[upcoming, recent, older] from expect), array[2, 30, 971],
          'fixture: 2 upcoming, 30 past within 30 days, 971 older');

-- 2. OC2: bound and order ---------------------------------------------------------------------------------------------
select is((select count(*)::int from rows_x), 32, 'OC2: the list holds the 2 upcoming and the 30 recent past orders only');
select is((select count(*)::int from rows_x where ends_at < private.now() - interval '30 days'), 0,
          'OC2: no order that ended more than 30 days ago is listed');
select is((select array_agg(id order by pos) from rows_x where pos <= 4),
          array[pg_temp.oid('t'), pg_temp.oid('f'), pg_temp.po(1), pg_temp.po(2)],
          'OC2: upcoming first by start ascending, then the past by start descending (newest past first)');
select ok((select bool_and(a.starts_at >= b.starts_at) from rows_x a join rows_x b on b.pos = a.pos + 1 where a.pos >= 3),
          'OC2: the whole past part is ordered by start descending');

-- 3. OC3 / OC4: the counts behind the list ----------------------------------------------------------------------------
select pg_temp.count_as(pg_temp.ux(), 'ux');
select is((select array[upcoming, recent_past, older] from counts_x where who = 'ux'), (select array[upcoming, recent, older] from expect),
          'OC3: client_order_counts() returns upcoming, recent past and older as in the data');
select is((select upcoming + recent_past from counts_x where who = 'ux'), (select count(*)::int from rows_x),
          'OC4: upcoming + recent_past equals the rows client_orders() returns (the page compares the two)');

-- 4. OC5: another client account -------------------------------------------------------------------------------------
select pg_temp.read_as(pg_temp.uy(), 'uy');
select is((select count(*)::int from rows_x), 0, 'OC5: a member of another client account reads no order of X');
select pg_temp.count_as(pg_temp.uy(), 'uy');
select is((select array[upcoming, recent_past, older] from counts_x where who = 'uy'), array[0, 0, 0],
          'OC5: and counts none of X (one row of zeros for the member of Y without orders)');

-- 5. OC5: LEAVE1-3 access end -----------------------------------------------------------------------------------------
select pg_temp.read_as(pg_temp.ue(), 'ue');
select is((select count(*)::int from rows_x), 32, 'positive control: UE reads the list of X while her access is open');
insert into public.member_access_events (organization_id, user_id, kind, reason_code, actor_id) values
  ('00000000-0000-4000-b000-000000000011', pg_temp.ue(), 'ended', 'employment_ended', pg_temp.ux());
select ok((select private.access_ended(pg_temp.ue())), 'UE''s access has ended');
select pg_temp.read_as(pg_temp.ue(), 'ue');
select is((select count(*)::int from rows_x), 0, 'OC5 (LEAVE1-3): after the access end she reads no order');
select pg_temp.count_as(pg_temp.ue(), 'ue');
select is((select count(*)::int from counts_x where who = 'ue'), 0,
          'OC5 (LEAVE1-3): and client_order_counts() returns no row for her (LEAVE1 catalogue rule)');

-- 6. Anonymous callers ------------------------------------------------------------------------------------------------
select is(has_function_privilege('anon', 'public.client_order_counts()', 'execute'), false, 'anon cannot call client_order_counts()');
select is(has_function_privilege('anon', 'public.client_orders()', 'execute'), false, 'anon cannot call client_orders()');

select * from finish();
rollback;
