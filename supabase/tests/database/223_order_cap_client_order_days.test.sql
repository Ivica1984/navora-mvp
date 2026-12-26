-- ORDER-CAP OC6 path (C1), PO decision 2026-12-08 02:39 CET on #2300 (brief docs/agents/briefs/ORDER-CAP.md; migration 0218).
-- The staging smoke no longer reads the whole /order list to find free days: it reads the days of the window it searches
-- through public.client_order_days(p_from, p_to). Bounds of the decision, each proved here:
--   days only      one column `day date`; no id, time, place, grade or cover state;
--   reader rule    as client_orders() (OC5): only the caller's own client accounts; a member of another account sees
--                  none of them; after an access end (LEAVE1-3) and for a caller without a client account: no row, and
--                  no window error either (checked before the window, so the check tells her nothing);
--   server bound   the window must run forward and span at most 366 days (SQLSTATE 22023 otherwise), so the result
--                  (at most 368 days) can never reach the API row cap (1000); a full 366-day window of daily orders
--                  returns 366 rows;
--   superset       every order counts (taken or not); a night touches both days; a window clips to its own days; an
--                  order ending exactly at the window start counts (the smoke moves on, never onto a busy slot).
-- Security definer, empty search_path, revoke/grant and the guard markers are in the generated pgTAP 157; pgTAP 074
-- covers the LEAVE1 catalogue rule for every read model.
-- Users: fixture only (client accounts X, Y in org S 019; UX member of X; UY member of Y; UE member of X and admin of
-- org 011, whose access is ended in section 5; UN without any client account). Pinned clock (private.test_clock):
-- Friday 2026-11-13 12:00 Europe/Zurich (the order command refuses past days). Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(19);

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

create function pg_temp.ux() returns uuid language sql immutable as $$ select '00000000-0000-4000-a223-000000000001'::uuid $$;
create function pg_temp.uy() returns uuid language sql immutable as $$ select '00000000-0000-4000-a223-000000000002'::uuid $$;
create function pg_temp.ue() returns uuid language sql immutable as $$ select '00000000-0000-4000-a223-000000000003'::uuid $$;
create function pg_temp.un() returns uuid language sql immutable as $$ select '00000000-0000-4000-a223-000000000004'::uuid $$;
create function pg_temp.ax() returns uuid language sql immutable as $$ select '00000000-0000-4000-a223-0000000000a1'::uuid $$;
create function pg_temp.ay() returns uuid language sql immutable as $$ select '00000000-0000-4000-a223-0000000000a2'::uuid $$;
create function pg_temp.po(i int) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-e223-' || lpad(i::text, 12, '0'))::uuid $$;

insert into auth.users (id, aud, role, email) values
  (pg_temp.ux(), 'authenticated', 'authenticated', 'orderdays.x@navora.test'),
  (pg_temp.uy(), 'authenticated', 'authenticated', 'orderdays.y@navora.test'),
  (pg_temp.ue(), 'authenticated', 'authenticated', 'orderdays.ended@navora.test'),
  (pg_temp.un(), 'authenticated', 'authenticated', 'orderdays.none@navora.test');
insert into public.client_accounts (id, organization_id, display_name, client_kind) values
  (pg_temp.ax(), '00000000-0000-4000-b000-000000000019', 'Haushalt ORDER-DAYS X (synthetisch)', 'household'),
  (pg_temp.ay(), '00000000-0000-4000-b000-000000000019', 'Haushalt ORDER-DAYS Y (synthetisch)', 'household');
-- UE works for another organisation (011) as well; the client/member trigger refuses both roles in ONE organisation only.
insert into public.organization_memberships (organization_id, user_id, role) values
  ('00000000-0000-4000-b000-000000000011', pg_temp.ue(), 'admin');
insert into public.client_account_members (client_account_id, user_id) values
  (pg_temp.ax(), pg_temp.ux()), (pg_temp.ay(), pg_temp.uy()), (pg_temp.ax(), pg_temp.ue());

-- Orders through the client command (the shape the app writes): X a day order on Fri 20.11. 08:00–12:00 and a night
-- Tue 24.11. 22:00 – Wed 25.11. 07:00; Y one order on Sat 21.11.
create temp table made (k text primary key, r jsonb);
grant all on made to authenticated;
create function pg_temp.co(k text, acct uuid, d date, s time, e time, key text) returns void language sql as $$
  insert into made select k, public.confirm_client_order(acct, d, s, e, '4102', 'fage_efz', array['C1'], array['C1'], null, key::uuid)
$$;
create function pg_temp.oid(k text) returns uuid language sql as $$ select (r ->> 'order_id')::uuid from made where made.k = $1 $$;
select pg_temp.act_as(pg_temp.ux()::text);
set local role authenticated;
select pg_temp.co('day', pg_temp.ax(), date '2026-11-20', time '08:00', time '12:00', 'dddd0000-0000-4000-8223-000000000001');
select pg_temp.co('night', pg_temp.ax(), date '2026-11-24', time '22:00', time '07:00', 'dddd0000-0000-4000-8223-000000000002');
reset role;
select pg_temp.act_as(pg_temp.uy()::text);
set local role authenticated;
select pg_temp.co('y', pg_temp.ay(), date '2026-11-21', time '08:00', time '12:00', 'dddd0000-0000-4000-8223-000000000003');
reset role;
select pg_temp.as_owner();

-- Fixture sanity (owner read): the three orders exist and the night spans two Zurich days.
select is((select count(*)::int from public.partner_requests where id in (pg_temp.oid('day'), pg_temp.oid('night'), pg_temp.oid('y'))
             and order_kind is not null), 3, 'fixture: three orders written by the client command');

create temp table got (who text, day date);
grant all on got to authenticated;
create function pg_temp.days_as(uid uuid, who text, f timestamptz, t timestamptz) returns void language plpgsql as $$
begin
  perform pg_temp.act_as(uid::text);
  set local role authenticated;
  delete from got where got.who = days_as.who;
  insert into got select who, d.day from public.client_order_days(f, t) d;
  reset role;
  perform pg_temp.as_owner();
end $$;
create function pg_temp.got(who text) returns text language sql as $$
  select coalesce(string_agg(day::text, ',' order by day), '') from got where got.who = $1 $$;

-- 1. Days only ---------------------------------------------------------------------------------------------------------
select is(pg_get_function_result('public.client_order_days(timestamptz, timestamptz)'::regprocedure), 'TABLE(day date)',
          'days only: the function returns one column, a date; no order content');

-- 2. The days of a window, a night on both days, clipping --------------------------------------------------------------
select pg_temp.days_as(pg_temp.ux(), 'ux', '2026-11-16 00:00+01', '2026-11-30 00:00+01');
select is(pg_temp.got('ux'), '2026-11-20,2026-11-24,2026-11-25',
          'UX reads the days of her account in the window: the day order and both days of the night (not Y''s 21.11.)');
select pg_temp.days_as(pg_temp.ux(), 'ux', '2026-11-25 00:00+01', '2026-11-26 00:00+01');
select is(pg_temp.got('ux'), '2026-11-25', 'a window clips to its own days (the night''s first day lies before it)');
select pg_temp.days_as(pg_temp.ux(), 'ux', '2026-11-26 00:00+01', '2026-11-30 00:00+01');
select is(pg_temp.got('ux'), '', 'a window without orders returns no day');

-- 3. Short windows (smoke path 3 probes a 10-minute slot of today) -----------------------------------------------------
select pg_temp.days_as(pg_temp.ux(), 'ux', '2026-11-20 11:50+01', '2026-11-20 12:00+01');
select is(pg_temp.got('ux'), '2026-11-20', 'a slot overlapping an order is busy');
select pg_temp.days_as(pg_temp.ux(), 'ux', '2026-11-20 12:00+01', '2026-11-20 12:10+01');
select is(pg_temp.got('ux'), '2026-11-20', 'superset: a slot starting exactly at an order''s end still counts as busy');
select pg_temp.days_as(pg_temp.ux(), 'ux', '2026-11-20 12:10+01', '2026-11-20 12:20+01');
select is(pg_temp.got('ux'), '', 'a slot after the order is free');

-- 4. Server-side bound -------------------------------------------------------------------------------------------------
select pg_temp.act_as(pg_temp.ux()::text);
set local role authenticated;
select throws_ok($$ select * from public.client_order_days('2026-11-16 00:00+01', '2027-11-18 00:00+01') $$, '22023', null,
                 'a window longer than 366 days is refused (the result could otherwise approach the row cap)');
select throws_ok($$ select * from public.client_order_days('2026-11-30 00:00+01', '2026-11-16 00:00+01') $$, '22023', null,
                 'a backward window is refused');
select throws_ok($$ select * from public.client_order_days(null, '2026-11-16 00:00+01') $$, '22023', null,
                 'a window without a start is refused (never read as «no orders»)');
reset role;
select pg_temp.as_owner();
-- 400 daily copies of the day order from Tue 01.12.2026: a full 366-day window returns 366 days, far below 1000.
create temp table tpl as select * from public.partner_requests where id = pg_temp.oid('day');
insert into public.partner_requests
select (jsonb_populate_record(b, jsonb_build_object('id', pg_temp.po(i),
          'starts_at', b.starts_at + make_interval(days => 11 + i), 'ends_at', b.ends_at + make_interval(days => 11 + i)))).*
from tpl b, generate_series(0, 399) i;
select pg_temp.days_as(pg_temp.ux(), 'ux', '2026-12-01 00:00+01', timestamptz '2026-12-01 00:00+01' + interval '366 days');
select is((select count(*)::int from got where who = 'ux'), 366,
          'a full 366-day window of daily orders returns 366 days (bounded, below the API row cap of 1000)');

-- 5. Reader rule (OC5): another account, access end, no client account ------------------------------------------------
select pg_temp.days_as(pg_temp.uy(), 'uy', '2026-11-16 00:00+01', '2026-11-30 00:00+01');
select is(pg_temp.got('uy'), '2026-11-21', 'a member of Y reads only Y''s day, none of X');
select pg_temp.days_as(pg_temp.un(), 'un', '2026-11-16 00:00+01', '2026-11-30 00:00+01');
select is(pg_temp.got('un'), '', 'a user without a client account reads no day');
select pg_temp.days_as(pg_temp.ue(), 'ue', '2026-11-16 00:00+01', '2026-11-30 00:00+01');
select is(pg_temp.got('ue'), '2026-11-20,2026-11-24,2026-11-25', 'positive control: UE reads X''s days while her access is open');
insert into public.member_access_events (organization_id, user_id, kind, reason_code, actor_id) values
  ('00000000-0000-4000-b000-000000000011', pg_temp.ue(), 'ended', 'employment_ended', pg_temp.ux());
select ok((select private.access_ended(pg_temp.ue())), 'UE''s access has ended');
select pg_temp.days_as(pg_temp.ue(), 'ue', '2026-11-16 00:00+01', '2026-11-30 00:00+01');
select is(pg_temp.got('ue'), '', 'LEAVE1-3: after the access end she reads no day');
select pg_temp.days_as(pg_temp.ue(), 'ue', '2026-11-30 00:00+01', '2026-11-16 00:00+01');
select is(pg_temp.got('ue'), '', 'LEAVE1-3: and an invalid window gives her no error either (the access rule comes first)');

-- 6. Anonymous callers ------------------------------------------------------------------------------------------------
select is(has_function_privilege('anon', 'public.client_order_days(timestamptz, timestamptz)', 'execute'), false,
          'anon cannot call client_order_days()');

select * from finish();
rollback;
