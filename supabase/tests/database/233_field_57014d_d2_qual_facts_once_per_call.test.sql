-- FIELD-57014d D2 change (b) (brief docs/agents/briefs/FIELD-57014c.md §PO decision on the D2 addendum, 2026-12-13
-- 17:39; addendum docs/engineering/FIELD-57014d_D2_ADDENDUM.md §3; design docs/engineering/FIELD-57014d_D2_DESIGN.md).
-- A member's qualification facts (evidence rows, matrix version) are read once per call of the two staging readers,
-- public.team_order_offers() and public.client_orders(), not once per order and member.
-- Red first: on recovery/main bc5d66de this file fails (the per-call helpers do not exist; qual_evidence_state and
-- qual_matrix_version calls grow with the number of orders read).
--
-- What it proves (this file: catalogue and counted cost; output equality against frozen copies is pgTAP 234):
-- (1) Catalogue: the per-call helpers exist; no app role may execute them (security definer, empty search_path and kept
--     guards are asserted by the generated pgTAP 157 from MANIFEST.json).
-- (2) Cost (counted, no wall clock asserted): with ten more orders (offered to the caller's team and taken by her),
--     one team_order_offers() call and one client_orders() call make the same number of private.qual_evidence_state
--     and private.qual_matrix_version calls as before; the step still runs per order (positive control: the per-call
--     step private.order_member_step_on grows with the orders). Wall times are printed with diag(), never asserted.
-- Deterministic: call counts from pg_stat_xact_user_functions (track_functions = all, asserted first, as pgTAP 180).
-- Pinned clock. Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

set local statement_timeout = '300s';

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid::text, true);
$$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('request.jwt.claims', '', true);
  select set_config('request.jwt.claim.sub', '', true);
$$;
create function pg_temp.clock(ts text) returns void language sql as $$ select set_config('navora.test_now', ts, true) $$;
create function pg_temp.u(n text) returns uuid language sql immutable as $$
  select (case n when 'm1' then '00000000-0000-4000-a233-000000000001' when 'm2' then '00000000-0000-4000-a233-000000000002'
                 when 'client' then '00000000-0000-4000-a000-0000000009e8' end)::uuid
$$;
create function pg_temp.t1() returns uuid language sql immutable as $$ select '00000000-0000-4000-b233-000000000001'::uuid $$;
create function pg_temp.fo(i int) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-e233-' || lpad(i::text, 12, '0'))::uuid $$;
create function pg_temp.org() returns uuid language sql immutable as $$ select '00000000-0000-4000-b000-000000000019'::uuid $$;
create function pg_temp.acct() returns uuid language sql immutable as $$ select '00000000-0000-4000-a233-0000000000c1'::uuid $$;

-- Call counts of the helpers one read reaches (private schema).
create temp table helper (f text primary key);
insert into helper values ('qual_evidence_state'), ('qual_matrix_version'), ('member_activity_ok'), ('order_member_step'),
  ('order_member_step_on'), ('member_qual_rows'), ('qual_evidence_state_of');
create temp table stat (k text, f text, calls bigint, primary key (k, f));
create function pg_temp.snap(p_k text) returns void language sql as $$
  insert into stat select p_k, h.f, coalesce(sum(s.calls), 0)
  from helper h left join pg_stat_xact_user_functions s on s.schemaname = 'private' and s.funcname = h.f
  group by h.f
$$;
create function pg_temp.used(p_k text, p_f text) returns bigint language sql as $$
  select b.calls - a.calls from stat a join stat b on b.f = a.f and b.k = p_k || '1' where a.k = p_k || '0' and a.f = p_f
$$;
create temp table wall (k text primary key, ms numeric, n int);
-- One reader call as `uid`, through `authenticated`; p_reader 'offers' or 'orders'.
create function pg_temp.read(p_k text, uid uuid, p_reader text) returns int language plpgsql as $$
declare t0 timestamptz; n int;
begin
  perform pg_temp.snap(p_k || '0');
  perform pg_temp.act_as(uid);
  set local role authenticated;
  t0 := clock_timestamp();
  if p_reader = 'offers' then
    select count(*) into n from public.team_order_offers();
  else
    select count(*) into n from public.client_orders();
  end if;
  reset role;
  insert into wall values (p_k, round(extract(epoch from clock_timestamp() - t0) * 1000, 1), n);
  perform pg_temp.as_owner();
  perform pg_temp.snap(p_k || '1');
  return n;
end $$;

select is(current_setting('track_functions'), 'all', 'the db job sets track_functions = all, so the call counts below measure');

-- (1) Catalogue -------------------------------------------------------------------------------------------------------------
select has_function('private', 'member_qual_rows', array['uuid[]'], 'D2: private.member_qual_rows(uuid[]) exists');
select has_function('private', 'order_member_step_on',
                    array['uuid', 'uuid', 'uuid', 'member_qualification_evidence[]', 'text', 'member_contract_events[]'],
                    'D2: private.order_member_step_on(order, team, user, evidence rows, matrix version, contract rows) exists');
select ok(coalesce((select bool_and(not has_function_privilege(r, p.oid, 'execute'))
                    from pg_proc p join pg_namespace n on n.oid = p.pronamespace,
                         unnest(array['anon', 'authenticated', 'service_role']) r
                    where n.nspname = 'private'
                      and p.proname in ('member_qual_rows', 'qual_evidence_state_of', 'qual_cell_for_client_at',
                                        'qual_activity_orderable_at', 'member_activity_ok_on', 'order_member_step_on',
                                        'order_offer_reasons_on', 'order_cover_on', 'order_client_state_on')
                    having count(distinct p.proname) = 9), false),
          'D2: the nine per-call helpers exist and no app role may execute any of them');

-- Fixture (synthetic), as the table owner ------------------------------------------------------------------------------------
select pg_temp.clock('2026-11-25 10:00:00+01');
insert into public.client_accounts (id, organization_id, display_name, client_kind) values
  (pg_temp.acct(), pg_temp.org(), 'Haushalt FIELD-57014d D2 (synthetisch)', 'household');
insert into public.client_account_members (client_account_id, user_id) values (pg_temp.acct(), pg_temp.u('client'));
insert into auth.users (id, aud, role, email)
select pg_temp.u(n), 'authenticated', 'authenticated', 'field-57014d-d2-' || n || '.fixture@navora.test'
from unnest(array['m1', 'm2']) n;
insert into public.organization_memberships (organization_id, user_id, role)
select pg_temp.org(), pg_temp.u(n), 'nurse' from unnest(array['m1', 'm2']) n;
insert into public.teams (organization_id, id, name, region, status, max_distance_km) values
  (pg_temp.org(), pg_temp.t1(), 'FIELD-57014d D2 Fixture T1', 'Basel-Landschaft', 'active', 10);
insert into public.team_service_postcodes (team_id, postcode) values (pg_temp.t1(), '4102');
insert into public.team_memberships (team_id, user_id, qualification) values
  (pg_temp.t1(), pg_temp.u('m1'), 'care_assistant'), (pg_temp.t1(), pg_temp.u('m2'), 'care_assistant');
insert into public.member_qualification_evidence (organization_id, user_id, requirement, grade, state, synthetic, valid_until)
select pg_temp.org(), pg_temp.u(n), 'grade', 'fage_efz', 'verified', true, null from unnest(array['m1', 'm2']) n;

create temp table made (k text primary key, r jsonb);
grant all on made to authenticated;
create function pg_temp.confirm(k text, d date, key text) returns void language plpgsql as $$
begin
  perform pg_temp.act_as(pg_temp.u('client'));
  set local role authenticated;
  insert into made select k, public.confirm_client_order(pg_temp.acct(), d, time '08:00', time '12:00', '4102', 'fage_efz',
                                                         array['C1'], array['C1'], null, key::uuid);
  reset role;
  perform pg_temp.as_owner();
end $$;
create function pg_temp.oid(k text) returns uuid language sql as $$ select (r ->> 'order_id')::uuid from made where made.k = $1 $$;
select pg_temp.confirm('f', date '2026-12-01', 'dddd0000-0000-4000-8233-000000000001');
create temp table ft as select * from public.partner_requests where id = pg_temp.oid('f');
create temp table ot as select * from public.order_offers where order_id = pg_temp.oid('f') and team_id = pg_temp.t1();
select is((select count(*)::int from ot), 1, 'fixture: the template order F is offered to T1');

-- Copies of F, one day apart (no overlap between them), each offered to T1 in F's round; odd copies taken by M1.
create function pg_temp.add_copies(a int, b int) returns void language plpgsql as $$
begin
  insert into public.partner_requests
  select (jsonb_populate_record(f, jsonb_build_object('id', pg_temp.fo(i),
            'starts_at', f.starts_at + make_interval(days => i), 'ends_at', f.ends_at + make_interval(days => i)))).*
  from ft f, generate_series(a, b) i;
  insert into public.order_offers
  select (jsonb_populate_record(o, jsonb_build_object('id', gen_random_uuid(), 'order_id', pg_temp.fo(i)))).*
  from ot o, generate_series(a, b) i;
  insert into public.order_takes (organization_id, order_id, round, team_id, member_id, taken_by, acknowledged_at)
  select pg_temp.org(), pg_temp.fo(i), o.round, pg_temp.t1(), pg_temp.u('m1'), pg_temp.u('m1'), private.now()
  from ot o, generate_series(a, b) i where i % 2 = 1;
end $$;
select pg_temp.add_copies(1, 20);

-- (2) Cost --------------------------------------------------------------------------------------------------------------
select pg_temp.clock('2026-11-30 10:00:00+01');
select pg_temp.read('warm_o', pg_temp.u('m1'), 'offers');
select pg_temp.read('warm_c', pg_temp.u('client'), 'orders');
select cmp_ok(pg_temp.read('a_o', pg_temp.u('m1'), 'offers'), '>=', 20, 'positive control: M1 reads her team''s offers (config A)');
select cmp_ok(pg_temp.read('a_c', pg_temp.u('client'), 'orders'), '>=', 21, 'positive control: the client reads her orders (config A)');
select pg_temp.add_copies(21, 30);   -- config B: ten more orders, five of them taken by M1
select pg_temp.read('b_o', pg_temp.u('m1'), 'offers');
select pg_temp.read('b_c', pg_temp.u('client'), 'orders');
select is((select n from wall where k = 'b_o') - (select n from wall where k = 'a_o'), 10,
          'fixture: team_order_offers() returns exactly ten more rows in config B');

select is(pg_temp.used('b_o', 'qual_evidence_state'), pg_temp.used('a_o', 'qual_evidence_state'),
          'D2 cost: qual_evidence_state calls of one team_order_offers() call do not grow with ten more orders');
select is(pg_temp.used('b_o', 'qual_matrix_version'), pg_temp.used('a_o', 'qual_matrix_version'),
          'D2 cost: qual_matrix_version calls of one team_order_offers() call do not grow with ten more orders');
select is(pg_temp.used('b_c', 'qual_evidence_state'), pg_temp.used('a_c', 'qual_evidence_state'),
          'D2 cost: qual_evidence_state calls of one client_orders() call do not grow with ten more orders');
select is(pg_temp.used('b_c', 'qual_matrix_version'), pg_temp.used('a_c', 'qual_matrix_version'),
          'D2 cost: qual_matrix_version calls of one client_orders() call do not grow with ten more orders');
select cmp_ok(pg_temp.used('b_o', 'order_member_step_on'), '>', pg_temp.used('a_o', 'order_member_step_on'),
              'positive control: team_order_offers() still checks the step per order (order_member_step_on grows)');
select cmp_ok(pg_temp.used('b_c', 'order_member_step_on'), '>', pg_temp.used('a_c', 'order_member_step_on'),
              'positive control: client_orders() still checks the step per live take (order_member_step_on grows)');

select diag(format('FIELD-57014d D2 wall (not asserted): team_order_offers A %s ms (%s rows), B %s ms (%s rows); client_orders A %s ms (%s rows), B %s ms (%s rows)',
                   (select ms from wall where k = 'a_o'), (select n from wall where k = 'a_o'),
                   (select ms from wall where k = 'b_o'), (select n from wall where k = 'b_o'),
                   (select ms from wall where k = 'a_c'), (select n from wall where k = 'a_c'),
                   (select ms from wall where k = 'b_c'), (select n from wall where k = 'b_c')));
select diag(format('FIELD-57014d D2 calls %s: offers A %s / B %s | orders A %s / B %s', h.f,
                   pg_temp.used('a_o', h.f), pg_temp.used('b_o', h.f), pg_temp.used('a_c', h.f), pg_temp.used('b_c', h.f)))
from helper h order by h.f;

select * from finish();
rollback;
