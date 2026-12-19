-- FIELD-57014b R2 item 1 (PO decision 2026-12-11 06:39 on #2468, §1; proposal docs/engineering/FIELD-57014b_R2_PROPOSAL.md
-- §3): public.client_orders() keeps its answer row for row, but its cost no longer grows per order with
--   (a) a sequential scan of public.order_takes per order (staging, read only 2026-12-11 07:15: order_takes 18.0 M seq
--       scans, 11.8 G tuples read, the hottest table; the reads «any take of this order» in private.order_cover and
--       «an acknowledged take of this order» in private.order_client_state have no index: order_takes_one_live covers
--       live takes only), and
--   (b) one private.is_client_member() call per order (and with it one private.access_ended() per order).
--
-- Red first: sections 2 and 3 fail on recovery/main b21c6fdc (order_takes is scanned sequentially several times per
-- order; is_client_member runs once per order). Section 4 (R2 equality) and section 5 (guards) are green before and
-- after: they prove that the change keeps the answer and every guard.
--
-- Deterministic: scan and call counts from pg_stat_xact_user_tables / pg_stat_xact_user_functions after ANALYZE of the
-- fixture (track_functions = all, asserted first, as pgTAP 206); no wall clock asserted (wall time only as diag()).
--
-- Reference: pg_temp.ref_client_orders is a FROZEN copy of public.client_orders() as it was before this package
-- (migration 20261021000217 state, body unchanged). Section 4 compares the new answer with it, row for row and in the
-- same order, for every kind of caller: a client member, a member of another client account, a team member who is no
-- client member, a client member whose access ended (LEAVE1-3) and, for both, anon (no execute right).
--
-- Fixture (scaled, synthetic; org S 019 client accounts X, Y; pinned clock Friday 2026-11-13 12:00 Europe/Zurich):
-- 1 200 upcoming orders of X (one confirmed through the client command, copies one day apart), each with one offer
-- to team 101; every 3rd with a released take, every 7th with a live take (safety-net path), every 11th with a decline,
-- every 13th withdrawn; 40 past orders (20 within the last 30 days, 20 older). Y has 3 orders. Rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(17);

set local statement_timeout = '120s';

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('request.jwt.claims', '', true);
  select set_config('request.jwt.claim.sub', '', true);
$$;
select set_config('navora.test_now', '2026-11-13 12:00:00+01', true);

create function pg_temp.ux() returns uuid language sql immutable as $$ select '00000000-0000-4000-a229-000000000001'::uuid $$;
create function pg_temp.uy() returns uuid language sql immutable as $$ select '00000000-0000-4000-a229-000000000002'::uuid $$;
create function pg_temp.ue() returns uuid language sql immutable as $$ select '00000000-0000-4000-a229-000000000003'::uuid $$;
-- Seed member of team 101 (org 011), no client membership.
create function pg_temp.ut() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-000000000902'::uuid $$;
create function pg_temp.ax() returns uuid language sql immutable as $$ select '00000000-0000-4000-a229-0000000000a1'::uuid $$;
create function pg_temp.ay() returns uuid language sql immutable as $$ select '00000000-0000-4000-a229-0000000000a2'::uuid $$;
create function pg_temp.team() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-000000000101'::uuid $$;
create function pg_temp.po(i int) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-e229-' || lpad(i::text, 12, '0'))::uuid $$;

-- The frozen reference: public.client_orders() before FIELD-57014b (0217 state), body unchanged.
create function pg_temp.ref_client_orders()
 returns table(id uuid, client_account_id uuid, sentence text, starts_at timestamp with time zone, ends_at timestamp with time zone, duration_minutes integer, postcode text, place_name text, grade text, activity_tags text[], required_tags text[], radius_km numeric, shift_label text, confirmed_at timestamp with time zone, cover_state text, cover_detail text, latest_cover_at timestamp with time zone, covered_team_name text, taken_at timestamp with time zone)
 language sql stable security definer set search_path to ''
as $function$
  with clock as (select private.now() as at)
  select p.id, p.client_account_id, p.request_title, p.starts_at, p.ends_at,
         private.order_work_minutes(p.starts_at, p.pause_starts_at, p.pause_ends_at, p.ends_at),
         p.postcode, p.city, p.grade, p.activity_tags,
         p.required_tags, p.radius_km, p.shift_label, p.confirmed_at,
         c.cover_state, c.cover_detail, c.latest_cover_at,
         (select t.name from public.teams t where t.id = c.covered_team_id),
         c.taken_at
  from clock k
  cross join public.partner_requests p
  cross join lateral private.order_client_state(p.id, k.at) c
  where p.order_kind is not null and private.is_client_member(p.client_account_id)
    and not (select private.access_ended((select auth.uid())))
    and p.ends_at >= k.at - interval '30 days'
  order by (p.ends_at < k.at),
           case when p.ends_at >= k.at then p.starts_at end asc,
           p.starts_at desc
$function$;
grant execute on function pg_temp.ref_client_orders() to authenticated;

-- 0. Measuring is on ------------------------------------------------------------------------------------------------
select is(current_setting('track_functions'), 'all', 'the db job sets track_functions = all, so the call counts below measure');

-- Fixture ----------------------------------------------------------------------------------------------------------
insert into auth.users (id, aud, role, email) values
  (pg_temp.ux(), 'authenticated', 'authenticated', 'f57014b.x@navora.test'),
  (pg_temp.uy(), 'authenticated', 'authenticated', 'f57014b.y@navora.test'),
  (pg_temp.ue(), 'authenticated', 'authenticated', 'f57014b.ended@navora.test');
insert into public.client_accounts (id, organization_id, display_name, client_kind) values
  (pg_temp.ax(), '00000000-0000-4000-b000-000000000019', 'Haushalt 57014b X (synthetisch)', 'household'),
  (pg_temp.ay(), '00000000-0000-4000-b000-000000000019', 'Haushalt 57014b Y (synthetisch)', 'household');
-- UE works for another organisation (011) as well, so her access can end (as pgTAP 222).
insert into public.organization_memberships (organization_id, user_id, role) values
  ('00000000-0000-4000-b000-000000000011', pg_temp.ue(), 'admin');
insert into public.client_account_members (client_account_id, user_id) values
  (pg_temp.ax(), pg_temp.ux()), (pg_temp.ay(), pg_temp.uy()), (pg_temp.ax(), pg_temp.ue());

create temp table made (k text primary key, r jsonb);
grant all on made to authenticated;
select pg_temp.act_as(pg_temp.ux()::text);
set local role authenticated;
insert into made select 'x', public.confirm_client_order(pg_temp.ax(), date '2026-11-20', time '08:00', time '12:00', '4102',
  'fage_efz', array['C1'], array['C1'], null, 'dddd0000-0000-4000-8229-000000000001'::uuid);
reset role;
select pg_temp.act_as(pg_temp.uy()::text);
set local role authenticated;
insert into made select 'y', public.confirm_client_order(pg_temp.ay(), date '2026-11-21', time '08:00', time '12:00', '4102',
  'fage_efz', array['C1'], array['C1'], null, 'dddd0000-0000-4000-8229-000000000002'::uuid);
reset role;
select pg_temp.as_owner();

create temp table tpl as select * from public.partner_requests where id = (select (r ->> 'order_id')::uuid from made where k = 'x');
-- 1 199 further upcoming copies (i = 1..1199), 20 recent past (i = 2001..2020), 20 older past (i = 3001..3020).
insert into public.partner_requests
select (jsonb_populate_record(b, jsonb_build_object('id', pg_temp.po(i),
          'starts_at', b.starts_at + make_interval(days => d), 'ends_at', b.ends_at + make_interval(days => d)))).*
from tpl b,
     lateral (select i, case when i < 2000 then i when i < 3000 then -(i - 2000) - 7 else -(i - 3000) - 40 end as d
              from (select generate_series(1, 1199) union all select generate_series(2001, 2020)
                    union all select generate_series(3001, 3020)) g(i)) s;
-- Y: two more copies of its own order.
insert into public.partner_requests
select (jsonb_populate_record(b, jsonb_build_object('id', pg_temp.po(5000 + i),
          'starts_at', b.starts_at + make_interval(days => i), 'ends_at', b.ends_at + make_interval(days => i)))).*
from public.partner_requests b, generate_series(1, 2) i
where b.id = (select (r ->> 'order_id')::uuid from made where k = 'y');

create temp table copies as
  select p.id, p.organization_id, (substr(p.id::text, 25))::int as i from public.partner_requests p
  where p.client_account_id = pg_temp.ax() and p.id <> (select id from tpl);
insert into public.order_offers (organization_id, order_id, team_id, distance_km, limit_km, round)
  select c.organization_id, c.id, pg_temp.team(), 1, 10, 1 from copies c
  on conflict do nothing;
insert into public.order_takes (organization_id, order_id, round, team_id, member_id, taken_by, released_at, release_reason)
  select c.organization_id, c.id, 1, pg_temp.team(), pg_temp.ut(), pg_temp.ut(), private.now() - interval '1 hour', 'step_3'
  from copies c where c.i % 3 = 0;
insert into public.order_takes (organization_id, order_id, round, team_id, member_id, taken_by)
  select c.organization_id, c.id, 1, pg_temp.team(), pg_temp.ut(), pg_temp.ut()
  from copies c where c.i % 7 = 0;
insert into public.order_declines (organization_id, order_id, round, team_id, declined_by)
  select c.organization_id, c.id, 1, pg_temp.team(), pg_temp.ut() from copies c where c.i % 11 = 0 and c.i % 7 <> 0;
update public.partner_requests p set withdrawn_at = private.now() - interval '2 hours', withdrawn_by = pg_temp.ux()
  from copies c where c.id = p.id and c.i % 13 = 0 and c.i % 7 <> 0;
analyze public.partner_requests;
analyze public.order_takes;
analyze public.order_offers;
analyze public.order_declines;
analyze public.client_account_members;

-- Fixture facts (owner reads): the answer has every cover state the fixture can produce, so the equality is not vacuous.
select is((select count(*)::int from public.partner_requests p where p.client_account_id = pg_temp.ax()
           and p.ends_at >= private.now() - interval '30 days'), 1220,
          'fixture: X has 1 200 upcoming and 20 recent past orders in the read window (plus 20 older)');

-- Readers: the new function and the reference, as one caller, row number kept.
create temp table rows_new (who text, pos int, r jsonb);
create temp table rows_ref (who text, pos int, r jsonb);
create temp table scans (who text, rel text, seq bigint, idx bigint);
create temp table calls (who text, fn text, n bigint);
grant all on rows_new, rows_ref, scans, calls to authenticated;
create function pg_temp.read_as(uid uuid, who text) returns void language plpgsql as $$
declare t0 timestamptz;
begin
  insert into scans select who || ':before', relname, seq_scan, idx_scan from pg_stat_xact_user_tables
    where schemaname = 'public' and relname in ('order_takes', 'partner_requests', 'client_account_members');
  insert into calls select who || ':before', f.funcname, f.calls from pg_stat_xact_user_functions f
    where f.schemaname = 'private' and f.funcname in ('is_client_member', 'access_ended', 'order_client_state', 'order_client_state_on');
  perform pg_temp.act_as(uid::text);
  set local role authenticated;
  t0 := clock_timestamp();
  insert into rows_new select who, (row_number() over ())::int, to_jsonb(x) from public.client_orders() x;
  reset role;
  perform pg_temp.as_owner();
  raise notice 'client_orders() as % took % ms (diag only)', who, round(extract(epoch from clock_timestamp() - t0) * 1000);
  insert into scans select who || ':after', relname, seq_scan, idx_scan from pg_stat_xact_user_tables
    where schemaname = 'public' and relname in ('order_takes', 'partner_requests', 'client_account_members');
  insert into calls select who || ':after', f.funcname, f.calls from pg_stat_xact_user_functions f
    where f.schemaname = 'private' and f.funcname in ('is_client_member', 'access_ended', 'order_client_state', 'order_client_state_on');
  perform pg_temp.act_as(uid::text);
  set local role authenticated;
  insert into rows_ref select who, (row_number() over ())::int, to_jsonb(x) from pg_temp.ref_client_orders() x;
  reset role;
  perform pg_temp.as_owner();
end $$;
create function pg_temp.d_seq(who text, rel text) returns bigint language sql as $$
  select coalesce((select seq from scans where scans.who = $1 || ':after' and scans.rel = $2), 0)
       - coalesce((select seq from scans where scans.who = $1 || ':before' and scans.rel = $2), 0) $$;
create function pg_temp.d_calls(who text, fn text) returns bigint language sql as $$
  select coalesce((select n from calls where calls.who = $1 || ':after' and calls.fn = $2), 0)
       - coalesce((select n from calls where calls.who = $1 || ':before' and calls.fn = $2), 0) $$;

select pg_temp.read_as(pg_temp.ux(), 'ux');

-- 1. Positive control: the measured call read every order of the window ------------------------------------------
select is((select count(*)::int from rows_new where who = 'ux'), 1220, 'X''s member reads all 1 220 orders of the window');

-- 2. (a) No sequential scan of order_takes per order (red on the base) --------------------------------------------
select cmp_ok(pg_temp.d_seq('ux', 'order_takes'), '<=', 1::bigint,
              '(a) client_orders() over 1 220 orders scans order_takes sequentially at most once (base: several times per order)');

-- 3. (b) Membership and access end are read once per call, not per order (red on the base) ------------------------
select cmp_ok(pg_temp.d_calls('ux', 'is_client_member'), '<=', 2::bigint,
              '(b) private.is_client_member runs at most twice per call (base: once per order)');
-- access_ended still runs inside the unchanged cover rule: private.order_member_step checks the member of a LIVE take
-- (LEAVE1-3). So the bound is «once per live take in the window, plus a constant», no longer once per order.
select cmp_ok(pg_temp.d_calls('ux', 'access_ended'), '<=',
              (select count(*) + 4 from public.order_takes t join public.partner_requests p on p.id = t.order_id
               where t.released_at is null and p.client_account_id = pg_temp.ax()
                 and p.ends_at >= private.now() - interval '30 days'),
              '(b) private.access_ended runs once per live take (cover rule, unchanged) plus a constant, not once per order');
-- The cover is still read per order through the one reading (HD-2): this package changes no cover rule.
-- FIELD-57014d D2 (b), migration 0227: the body of that reading is private.order_client_state_on (facts read once per
-- call); private.order_client_state is its wrapper and is no longer reached from client_orders().
select is(pg_temp.d_calls('ux', 'order_client_state_on'), 1220::bigint,
          'the cover of each order is still read once through the one cover reading, private.order_client_state_on (unchanged rule)');

-- 4. R2 equality with the frozen reference, every kind of caller ------------------------------------------------
select is((select jsonb_agg(r order by pos) from rows_new where who = 'ux'),
          (select jsonb_agg(r order by pos) from rows_ref where who = 'ux'),
          'R2: X''s member reads exactly the reference answer, row for row and in the same order');
select is((select count(distinct (r ->> 'cover_state', r ->> 'cover_detail'))::int from rows_new where who = 'ux'), 6,
          'R2 (not vacuous): the answer holds six cover readings (open; open take_fell_away and take_fell_away_no_offer; not_covered no_team_free and started; withdrawn)');

select pg_temp.read_as(pg_temp.uy(), 'uy');
select is((select jsonb_agg(r order by pos) from rows_new where who = 'uy'),
          (select jsonb_agg(r order by pos) from rows_ref where who = 'uy'),
          'R2: the member of another client account reads exactly the reference answer (its own three orders)');
select is((select count(*)::int from rows_new where who = 'uy' and (r ->> 'client_account_id')::uuid = pg_temp.ax()), 0,
          'access: the member of another client account reads no order of X');

select pg_temp.read_as(pg_temp.ut(), 'ut');
select is((select count(*)::int from rows_new where who = 'ut'), (select count(*)::int from rows_ref where who = 'ut'),
          'R2: a team member without client membership reads the same as the reference');
select is((select count(*)::int from rows_new where who = 'ut'), 0, 'access: a team member without client membership reads no order');

select pg_temp.read_as(pg_temp.ue(), 'ue-open');
select is((select count(*)::int from rows_new where who = 'ue-open'), 1220, 'positive control: UE reads X''s list while her access is open');
insert into public.member_access_events (organization_id, user_id, kind, reason_code, actor_id) values
  ('00000000-0000-4000-b000-000000000011', pg_temp.ue(), 'ended', 'employment_ended', pg_temp.ux());
select pg_temp.read_as(pg_temp.ue(), 'ue-ended');
select is((select count(*)::int from rows_new where who = 'ue-ended') + (select count(*)::int from rows_ref where who = 'ue-ended'), 0,
          'R2 and LEAVE1-3: after her access end both the new function and the reference return no row');

-- 5. Guards kept (also in the generated pgTAP 157) ----------------------------------------------------------------
select is(has_function_privilege('anon', 'public.client_orders()', 'execute'), false, 'anon cannot call client_orders()');
select ok((select p.prosecdef and p.proconfig = array['search_path=""'] from pg_proc p
           where p.oid = 'public.client_orders()'::regprocedure),
          'client_orders() stays security definer with an empty search_path');

select * from finish();
rollback;
