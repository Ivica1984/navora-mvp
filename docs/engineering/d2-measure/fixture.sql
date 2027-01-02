-- D2 measurement fixture (synthetic, org 019, pinned clock 2026-11-25 10:00 Europe/Zurich), adapted from pgTAP 230.
-- 3 teams x 5 members (verified FaGe), 200 orders one day apart offered to all three teams, 20 live takes through
-- take_order (each writes its take visit), 10 of them acknowledged. Rolled back by the caller.
set local statement_timeout = '300s';
set local track_functions = 'all';
create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true); $$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('request.jwt.claims', '', true); select set_config('request.jwt.claim.sub', '', true); $$;
select set_config('navora.test_now', '2026-11-25 10:00:00+01', true);
create function pg_temp.ca() returns uuid language sql immutable as $$ select '00000000-0000-4000-a2d2-0000000000ca'::uuid $$;
create function pg_temp.t(i int) returns uuid language sql immutable as $$ select ('00000000-0000-4000-a2d2-00000000007' || i)::uuid $$;
create function pg_temp.m(i int) returns uuid language sql immutable as $$ select ('00000000-0000-4000-a2d2-0000000001' || lpad(i::text, 2, '0'))::uuid $$;
create function pg_temp.fo(i int) returns uuid language sql immutable as $$ select ('00000000-0000-4000-e2d2-' || lpad(i::text, 12, '0'))::uuid $$;
insert into public.client_accounts (id, organization_id, display_name, client_kind) values
  (pg_temp.ca(), '00000000-0000-4000-b000-000000000019', 'Haushalt D2 Messung (synthetisch)', 'household');
insert into public.client_account_members (client_account_id, user_id) values (pg_temp.ca(), '00000000-0000-4000-a000-0000000009e8');
insert into auth.users (id, aud, role, email) select pg_temp.m(i), 'authenticated', 'authenticated', 'd2-m' || i || '.fixture@navora.test' from generate_series(1, 15) i;
insert into public.organization_memberships (organization_id, user_id, role) select '00000000-0000-4000-b000-000000000019', pg_temp.m(i), 'nurse' from generate_series(1, 15) i;
insert into public.teams (organization_id, id, name, region, status, max_distance_km)
  select '00000000-0000-4000-b000-000000000019', pg_temp.t(j), 'D2 Fixture T' || j, 'Basel-Landschaft', 'active', 10 from generate_series(1, 3) j;
insert into public.team_service_postcodes (team_id, postcode) select pg_temp.t(j), '4102' from generate_series(1, 3) j;
insert into public.team_memberships (team_id, user_id, qualification) select pg_temp.t((i - 1) / 5 + 1), pg_temp.m(i), 'care_assistant' from generate_series(1, 15) i;
insert into public.member_qualification_evidence (organization_id, user_id, requirement, grade, state, synthetic, valid_until)
  select '00000000-0000-4000-b000-000000000019', pg_temp.m(i), 'grade', 'fage_efz', 'verified', true, null from generate_series(1, 15) i;
create temp table made (k text primary key, r jsonb); grant all on made to authenticated;
select pg_temp.act_as('00000000-0000-4000-a000-0000000009e8');
set local role authenticated;
insert into made select 'f', public.confirm_client_order(pg_temp.ca(), date '2026-12-01', time '08:00', time '12:00', '4102',
  'fage_efz', array['C1'], array['C1'], null, 'dddd0000-0000-4000-82d2-000000000001'::uuid);
reset role;
select pg_temp.as_owner();
create temp table ft as select * from public.partner_requests where id = (select (r ->> 'order_id')::uuid from made);
insert into public.partner_requests
select (jsonb_populate_record(b, jsonb_build_object('id', pg_temp.fo(i),
          'starts_at', b.starts_at + make_interval(days => i), 'ends_at', b.ends_at + make_interval(days => i)))).*
from ft b, generate_series(1, 199) i;
create temp table ot as select * from public.order_offers where order_id = (select id from ft) limit 1;
insert into public.order_offers
select (jsonb_populate_record(o, jsonb_build_object('id', gen_random_uuid(), 'order_id', pg_temp.fo(i), 'team_id', pg_temp.t(j)))).*
from ot o, generate_series(1, 199) i, generate_series(1, 3) j on conflict do nothing;
insert into public.order_offers
select (jsonb_populate_record(o, jsonb_build_object('id', gen_random_uuid(), 'team_id', pg_temp.t(j)))).*
from ot o, generate_series(1, 3) j on conflict do nothing;
create temp table took (i int primary key, r jsonb); grant all on took to authenticated;
create function pg_temp.take_all() returns void language plpgsql as $$
declare i int; mm uuid;
begin
  for i in 1..20 loop
    mm := pg_temp.m(i % 15 + 1);
    perform pg_temp.act_as(mm::text);
    set local role authenticated;
    insert into took select i, public.take_order(pg_temp.fo(10 * i - 3), pg_temp.t((i % 15) / 5 + 1), mm,
                                                 ('ffff0000-0000-4000-82d2-' || lpad(i::text, 12, '0'))::uuid);
    reset role;
  end loop;
  perform pg_temp.as_owner();
end $$;
select pg_temp.take_all();
update public.order_takes k set acknowledged_at = coalesce(k.acknowledged_at, private.now())
  where k.order_id in (select pg_temp.fo(20 * i - 3) from generate_series(1, 10) i) and k.released_at is null;
analyze public.care_visits; analyze public.order_takes; analyze public.partner_requests; analyze public.order_offers;
select r ->> 'result' take_result, count(*) from took group by 1;
select (select count(*) from public.partner_requests where client_account_id = pg_temp.ca()) orders,
       (select count(*) from public.order_takes k join public.partner_requests p on p.id = k.order_id
        where p.client_account_id = pg_temp.ca() and k.released_at is null) live_takes,
       (select count(*) from public.order_takes k join public.partner_requests p on p.id = k.order_id
        where p.client_account_id = pg_temp.ca() and k.released_at is null and k.acknowledged_at is not null) acknowledged;
