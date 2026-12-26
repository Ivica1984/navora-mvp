-- R-SMK-CAP-A (PO decision 2026-12-10 19:39 on #2453): GET /api/order/state?id= reads ONE order of the signed-in client
-- through the existing public.client_orders(), filtered by id, with the user's JWT (src/app/api/order/state/route.ts:
-- `rpc("client_orders").select(...).eq("id", id).limit(2)`, i.e. `select ... from public.client_orders() where id = $1
-- limit 2`). No function, grant or migration changes; this file pins that exact read shape at the database, so the
-- route can return only a row the client already sees on /order (cra review question (i)):
--   positive  a member of the order's client account reads exactly its one row (positive controls for each reader);
--   foreign   a member of another client account reads no row of it (the route then answers 404);
--   unknown   an id no order has reads no row (same 404 as foreign; the identical body is unit- and e2e-tested);
--   window    an order of the account that ended more than 30 days ago reads no row (OC2 bound, same as /order);
--   LEAVE1-3  a client member whose access ended reads no row of an order she read before the end.
-- Characterization of the unchanged function (not red first: nothing here changes behaviour); its guards (security
-- definer, empty search_path, grants, access_ended) are also in the generated pgTAP 157.
-- Users: fixture only (client accounts X, Y in org S 019; UX member of X; UY member of Y; UE member of X and admin of
-- org 011, whose access to 011 is ended in section 4). Pinned clock: Friday 2026-11-13 12:00 Europe/Zurich.
-- Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(10);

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

create function pg_temp.ux() returns uuid language sql immutable as $$ select '00000000-0000-4000-a228-000000000001'::uuid $$;
create function pg_temp.uy() returns uuid language sql immutable as $$ select '00000000-0000-4000-a228-000000000002'::uuid $$;
create function pg_temp.ue() returns uuid language sql immutable as $$ select '00000000-0000-4000-a228-000000000003'::uuid $$;
create function pg_temp.ax() returns uuid language sql immutable as $$ select '00000000-0000-4000-a228-0000000000a1'::uuid $$;
create function pg_temp.ay() returns uuid language sql immutable as $$ select '00000000-0000-4000-a228-0000000000a2'::uuid $$;
create function pg_temp.old() returns uuid language sql immutable as $$ select '00000000-0000-4000-e228-000000000001'::uuid $$;
create function pg_temp.unknown() returns uuid language sql immutable as $$ select '00000000-0000-4000-e228-0000000000ff'::uuid $$;

insert into auth.users (id, aud, role, email) values
  (pg_temp.ux(), 'authenticated', 'authenticated', 'ordstate.x@navora.test'),
  (pg_temp.uy(), 'authenticated', 'authenticated', 'ordstate.y@navora.test'),
  (pg_temp.ue(), 'authenticated', 'authenticated', 'ordstate.ended@navora.test');
insert into public.client_accounts (id, organization_id, display_name, client_kind) values
  (pg_temp.ax(), '00000000-0000-4000-b000-000000000019', 'Haushalt R-SMK-CAP-A X (synthetisch)', 'household'),
  (pg_temp.ay(), '00000000-0000-4000-b000-000000000019', 'Haushalt R-SMK-CAP-A Y (synthetisch)', 'household');
-- UE works for another organisation (011) as well; the client/member trigger refuses both roles in ONE organisation only.
insert into public.organization_memberships (organization_id, user_id, role) values
  ('00000000-0000-4000-b000-000000000011', pg_temp.ue(), 'admin');
insert into public.client_account_members (client_account_id, user_id) values
  (pg_temp.ax(), pg_temp.ux()), (pg_temp.ay(), pg_temp.uy()), (pg_temp.ax(), pg_temp.ue());

-- One upcoming order per account through the client command (the shape /order writes), and one copy of X's order that
-- ended 40 days ago (outside the 30-day window of OC2).
create temp table made (k text primary key, r jsonb);
grant all on made to authenticated;
create function pg_temp.co(k text, acct uuid, d date, key text) returns void language sql as $$
  insert into made select k, public.confirm_client_order(acct, d, time '08:00', time '12:00', '4102', 'fage_efz', array['C1'], array['C1'], null, key::uuid)
$$;
create function pg_temp.oid(k text) returns uuid language sql as $$ select (r ->> 'order_id')::uuid from made where made.k = $1 $$;
select pg_temp.act_as(pg_temp.ux()::text);
set local role authenticated;
select pg_temp.co('x', pg_temp.ax(), date '2026-11-20', 'dddd0000-0000-4000-8228-000000000001');
reset role;
select pg_temp.act_as(pg_temp.uy()::text);
set local role authenticated;
select pg_temp.co('y', pg_temp.ay(), date '2026-11-21', 'dddd0000-0000-4000-8228-000000000002');
reset role;
select pg_temp.as_owner();

create temp table tpl as select * from public.partner_requests where id = pg_temp.oid('x');
insert into public.partner_requests
select (jsonb_populate_record(b, jsonb_build_object('id', pg_temp.old(),
          'starts_at', b.starts_at - interval '47 days', 'ends_at', b.ends_at - interval '47 days'))).*
from tpl b;

-- The route's read, as the given user: the number of rows `client_orders() where id = $1 limit 2` returns.
create function pg_temp.read_one(uid uuid, who text, order_id uuid) returns int language plpgsql as $$
declare n int;
begin
  perform pg_temp.act_as(uid::text);
  set local role authenticated;
  select count(*)::int into n from (
    select x.cover_state, x.cover_detail, x.starts_at, x.latest_cover_at, x.covered_team_name, x.taken_at, x.grade
    from public.client_orders() x where x.id = order_id limit 2) r;
  reset role;
  perform pg_temp.as_owner();
  return n;
end $$;

-- Fixture sanity (owner reads, no function under test).
select is((select count(*)::int from public.partner_requests where id in (pg_temp.oid('x'), pg_temp.oid('y'), pg_temp.old())), 3,
          'fixture: X''s upcoming order, Y''s upcoming order and X''s order that ended 40 days ago exist');

-- 1. Positive controls -------------------------------------------------------------------------------------------------
select is(pg_temp.read_one(pg_temp.ux(), 'ux', pg_temp.oid('x')), 1, 'positive: UX reads her own order by id, one row');
select is(pg_temp.read_one(pg_temp.uy(), 'uy', pg_temp.oid('y')), 1, 'positive: UY reads her own order by id, one row');
select is(pg_temp.read_one(pg_temp.ue(), 'ue', pg_temp.oid('x')), 1, 'positive control: UE reads X''s order while her access is open');

-- 2. Foreign and unknown ids --------------------------------------------------------------------------------------------
select is(pg_temp.read_one(pg_temp.ux(), 'ux', pg_temp.oid('y')), 0, 'foreign: UX reads no row of Y''s order (route: 404)');
select is(pg_temp.read_one(pg_temp.uy(), 'uy', pg_temp.oid('x')), 0, 'foreign: UY reads no row of X''s order (route: 404)');
select is(pg_temp.read_one(pg_temp.ux(), 'ux', pg_temp.unknown()), 0, 'unknown: an id no order has reads no row (route: 404)');

-- 3. OC2 window ---------------------------------------------------------------------------------------------------------
select is(pg_temp.read_one(pg_temp.ux(), 'ux', pg_temp.old()), 0,
          'window: X''s order that ended more than 30 days ago reads no row, as /order does not list it (route: 404)');

-- 4. LEAVE1-3 access end -------------------------------------------------------------------------------------------------
insert into public.member_access_events (organization_id, user_id, kind, reason_code, actor_id) values
  ('00000000-0000-4000-b000-000000000011', pg_temp.ue(), 'ended', 'employment_ended', pg_temp.ux());
select ok((select private.access_ended(pg_temp.ue())), 'UE''s access has ended');
select is(pg_temp.read_one(pg_temp.ue(), 'ue', pg_temp.oid('x')), 0,
          'LEAVE1-3: after the access end UE reads no row of the order she read before (route: 404)');

select * from finish();
rollback;
