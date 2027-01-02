-- FIELD-57014d D1 (brief docs/agents/briefs/FIELD-57014c.md §PO decision on the FIELD-57014d proposal, 2026-12-13 04:39;
-- design docs/engineering/FIELD-57014d_PROPOSAL.md §3 D1; migration 20261021000226). `/team` reads the take candidates of
-- all open offers in one call, public.team_take_candidates(), instead of one public.order_take_candidates() per offer.
-- Red first: on recovery/main 94939e19 this file fails (team_take_candidates and private.order_pair_candidates do not
-- exist).
--
-- What it proves:
-- (1) Catalogue: both new functions exist; execute on team_take_candidates for authenticated only (not anon, not
--     service_role); no app role may execute the helper. (Security definer, empty search_path and the kept guards of all
--     three functions are asserted by the generated pgTAP 157 from MANIFEST.json.)
-- (2) Equality: for every user below, the rows of team_take_candidates() equal, as a list in the same order, the union
--     of order_take_candidates(o, t) over the OPEN rows of team_order_offers() (ordered by order, team), and equal the
--     same union computed with a frozen copy of the previous order_take_candidates (migration 0136, read from the CI
--     database and from navora-staging on 2026-12-13): same pairs, same candidates, caller first.
--     Fixture: caller M1 in two teams (T1, T2); T1 also has M2 (absent during one order), M3 (access ended, LEAVE1-3)
--     and M4 (no grade evidence); T2 has M5; T3 (X1 only) is another team of the same organisation. Orders: F (taken by
--     M1 for T1, so no longer open), 20 future copies of F offered to T1 (copy 4 declined by T1, copy 6 withdrawn by the
--     client), copies 1-2 also offered to T2, copies 1-20 offered to T3, one ended copy offered to T1 and T2.
-- (3) Negative / permission: a caller whose access ended (M3) reads no row; a client without a team reads no row; X1
--     reads T3 pairs only; declined, withdrawn, taken and ended offers have no candidate row; M3 and M4 are never a
--     candidate.
-- (4) Cost (counted, no wall clock asserted): private.is_team_member calls of one team_take_candidates() call do not
--     grow when T1 gets ten more open offers, while the per-offer reads of today do grow (positive control:
--     order_member_step grows in both). Wall time of the set call and of the per-offer calls on the 20-offer fixture
--     is printed with diag() for the PO's product bar (set call at most 1 s), never asserted.
-- Deterministic: call counts from pg_stat_xact_user_functions (track_functions = all, asserted first, as pgTAP 180).
-- Pinned clock. Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(27);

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
  select (case n when 'm1' then '00000000-0000-4000-a232-000000000001' when 'm2' then '00000000-0000-4000-a232-000000000002'
                 when 'm3' then '00000000-0000-4000-a232-000000000003' when 'm4' then '00000000-0000-4000-a232-000000000004'
                 when 'm5' then '00000000-0000-4000-a232-000000000005' when 'x1' then '00000000-0000-4000-a232-000000000006'
                 when 'client' then '00000000-0000-4000-a000-0000000009e8' end)::uuid
$$;
create function pg_temp.t(n int) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-b232-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.fo(i int) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-e232-' || lpad(i::text, 12, '0'))::uuid $$;
create function pg_temp.org() returns uuid language sql immutable as $$ select '00000000-0000-4000-b000-000000000019'::uuid $$;
create function pg_temp.acct() returns uuid language sql immutable as $$ select '00000000-0000-4000-a232-0000000000c1'::uuid $$;

-- Frozen copy of the previous public.order_take_candidates (migration 0136; pg_get_functiondef on navora-staging and the
-- CI database, 2026-12-13). Called as the owner (who bypasses RLS like the security definer did) with the caller's claims.
create function pg_temp.old_otc(p_order_id uuid, p_team_id uuid) returns table(user_id uuid, is_caller boolean)
language sql stable as $$
  select m.user_id, m.user_id = (select auth.uid())
  from public.team_memberships m
  where m.team_id = p_team_id
    and private.is_team_member(p_team_id)   -- LEAVE1-3 inside
    and exists (select 1 from public.order_offers f
                where f.order_id = p_order_id and f.team_id = p_team_id and f.round = private.order_round(p_order_id))
    and private.order_member_step(p_order_id, p_team_id, m.user_id) = 4
  order by m.user_id <> (select auth.uid()), m.user_id
$$;

-- Call counts of the helpers one read reaches (private schema).
create temp table helper (f text primary key);
insert into helper values ('is_team_member'), ('order_member_step'), ('order_round'), ('order_pair_candidates');
create temp table stat (k text, f text, calls bigint, primary key (k, f));
create function pg_temp.snap(p_k text) returns void language sql as $$
  insert into stat select p_k, h.f, coalesce(sum(s.calls), 0)
  from helper h left join pg_stat_xact_user_functions s on s.schemaname = 'private' and s.funcname = h.f
  group by h.f
$$;
create function pg_temp.used(p_k text, p_f text) returns bigint language sql as $$
  select b.calls - a.calls from stat a join stat b on b.f = a.f and b.k = p_k || '1' where a.k = p_k || '0' and a.f = p_f
$$;
create temp table got (k text, ord int, order_id uuid, team_id uuid, user_id uuid, is_caller boolean, primary key (k, ord));
grant all on got to authenticated;
create temp table wall (k text primary key, ms numeric);
create temp table open_rows (order_id uuid, team_id uuid);
grant all on open_rows to authenticated;

-- (a) The set call as `uid`, through `authenticated`.
create function pg_temp.set_read(p_k text, uid uuid) returns int language plpgsql as $$
declare t0 timestamptz; n int;
begin
  perform pg_temp.snap(p_k || '0');
  perform pg_temp.act_as(uid);
  set local role authenticated;
  t0 := clock_timestamp();
  insert into got select p_k, (row_number() over ())::int, c.order_id, c.team_id, c.user_id, c.is_caller
  from public.team_take_candidates() c;
  get diagnostics n = row_count;
  reset role;
  insert into wall values (p_k, round(extract(epoch from clock_timestamp() - t0) * 1000, 1));
  perform pg_temp.as_owner();
  perform pg_temp.snap(p_k || '1');
  return n;
end $$;
-- (b) Today's read as `uid`: the open rows of team_order_offers(), then one order_take_candidates() per open row
-- (sequentially; the app ran them in parallel), through `authenticated`. p_old: the frozen previous definition instead.
create function pg_temp.per_offer_read(p_k text, uid uuid, p_old boolean) returns int language plpgsql as $$
declare t0 timestamptz; r record; n int := 0; k int;
begin
  perform pg_temp.snap(p_k || '0');
  perform pg_temp.act_as(uid);
  truncate open_rows;
  t0 := clock_timestamp();
  set local role authenticated;
  insert into open_rows select o.order_id, o.team_id from public.team_order_offers() o where o.offer_state = 'open';
  reset role;
  for r in select x.order_id, x.team_id from open_rows x order by x.order_id, x.team_id loop
    if p_old then
      insert into got select p_k, n + (row_number() over ())::int, r.order_id, r.team_id, c.user_id, c.is_caller
      from pg_temp.old_otc(r.order_id, r.team_id) c;
      get diagnostics k = row_count;   -- right after the insert: a later `reset role` would set row_count to 0
    else
      set local role authenticated;
      insert into got select p_k, n + (row_number() over ())::int, r.order_id, r.team_id, c.user_id, c.is_caller
      from public.order_take_candidates(r.order_id, r.team_id) c;
      get diagnostics k = row_count;
      reset role;
    end if;
    n := n + k;
  end loop;
  insert into wall values (p_k, round(extract(epoch from clock_timestamp() - t0) * 1000, 1));
  perform pg_temp.as_owner();
  perform pg_temp.snap(p_k || '1');
  return n;
end $$;
create function pg_temp.rows_of(p_k text) returns text[] language sql as $$
  select coalesce(array_agg(g.order_id || '/' || g.team_id || '/' || g.user_id || '/' || g.is_caller order by g.ord), '{}')
  from got g where g.k = p_k
$$;
-- anon tries the set call; returns the SQLSTATE of the refusal, or 'ok'.
create function pg_temp.anon_try() returns text language plpgsql as $$
begin
  perform pg_temp.act_as('00000000-0000-4000-a232-000000000001'::uuid);
  set local role anon;
  begin
    perform count(*) from public.team_take_candidates();
    reset role;
    perform pg_temp.as_owner();
    return 'ok';
  exception when others then
    reset role;
    perform pg_temp.as_owner();
    return sqlstate;
  end;
end $$;

select is(current_setting('track_functions'), 'all', 'the db job sets track_functions = all, so the call counts below measure');

-- (1) Catalogue -------------------------------------------------------------------------------------------------------------
select has_function('public', 'team_take_candidates', array[]::text[], 'D1: public.team_take_candidates() exists');
select has_function('private', 'order_pair_candidates', array['uuid', 'uuid'], 'D1: private.order_pair_candidates(uuid, uuid) exists');
select ok(has_function_privilege('authenticated', 'public.team_take_candidates()', 'execute')
          and not has_function_privilege('anon', 'public.team_take_candidates()', 'execute')
          and not has_function_privilege('service_role', 'public.team_take_candidates()', 'execute'),
          'D1: team_take_candidates() is executable by authenticated only (not anon, not service_role)');
select ok(not has_function_privilege('authenticated', 'private.order_pair_candidates(uuid, uuid)', 'execute')
          and not has_function_privilege('anon', 'private.order_pair_candidates(uuid, uuid)', 'execute')
          and not has_function_privilege('service_role', 'private.order_pair_candidates(uuid, uuid)', 'execute'),
          'D1: no app role may execute the per-pair helper');

-- Fixture (synthetic), as the table owner ------------------------------------------------------------------------------------
select pg_temp.clock('2026-11-25 10:00:00+01');
insert into public.client_accounts (id, organization_id, display_name, client_kind) values
  (pg_temp.acct(), pg_temp.org(), 'Haushalt FIELD-57014d D1 (synthetisch)', 'household');
insert into public.client_account_members (client_account_id, user_id) values (pg_temp.acct(), pg_temp.u('client'));
insert into auth.users (id, aud, role, email)
select pg_temp.u(n), 'authenticated', 'authenticated', 'field-57014d-d1-' || n || '.fixture@navora.test'
from unnest(array['m1', 'm2', 'm3', 'm4', 'm5', 'x1']) n;
insert into public.organization_memberships (organization_id, user_id, role)
select pg_temp.org(), pg_temp.u(n), 'nurse' from unnest(array['m1', 'm2', 'm3', 'm4', 'm5', 'x1']) n;
insert into public.teams (organization_id, id, name, region, status, max_distance_km) values
  (pg_temp.org(), pg_temp.t(1), 'FIELD-57014d D1 Fixture T1', 'Basel-Landschaft', 'active', 10),
  (pg_temp.org(), pg_temp.t(2), 'FIELD-57014d D1 Fixture T2', 'Basel-Landschaft', 'active', 10),
  (pg_temp.org(), pg_temp.t(3), 'FIELD-57014d D1 Fixture T3', 'Basel-Landschaft', 'active', 10);
insert into public.team_service_postcodes (team_id, postcode) values (pg_temp.t(1), '4102');
insert into public.team_memberships (team_id, user_id, qualification) values
  (pg_temp.t(1), pg_temp.u('m1'), 'care_assistant'), (pg_temp.t(1), pg_temp.u('m2'), 'care_assistant'),
  (pg_temp.t(1), pg_temp.u('m3'), 'care_assistant'), (pg_temp.t(1), pg_temp.u('m4'), 'care_assistant'),
  (pg_temp.t(2), pg_temp.u('m1'), 'care_assistant'), (pg_temp.t(2), pg_temp.u('m5'), 'care_assistant'),
  (pg_temp.t(3), pg_temp.u('x1'), 'care_assistant');
-- Grade evidence for everyone except M4 (M4 stays below step 4 on every order).
insert into public.member_qualification_evidence (organization_id, user_id, requirement, grade, state, synthetic, valid_until)
select pg_temp.org(), pg_temp.u(n), 'grade', 'fage_efz', 'verified', true, null from unnest(array['m1', 'm2', 'm3', 'm5', 'x1']) n;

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

-- F: the open order offered to T1 (template of the copies).
select pg_temp.confirm('f', date '2026-12-01', 'dddd0000-0000-4000-8232-000000000001');
create temp table ft as select * from public.partner_requests where id = pg_temp.oid('f');
create temp table ot as select * from public.order_offers where order_id = pg_temp.oid('f') and team_id = pg_temp.t(1);
-- 20 future copies of F (one hour apart), each offered to T1 in F's round; copies 1-2 also to T2; copies 1-20 to T3.
insert into public.partner_requests
select (jsonb_populate_record(b, jsonb_build_object('id', pg_temp.fo(i),
          'starts_at', b.starts_at + make_interval(hours => i), 'ends_at', b.ends_at + make_interval(hours => i)))).*
from ft b, generate_series(1, 20) i;
insert into public.order_offers
select (jsonb_populate_record(o, jsonb_build_object('id', gen_random_uuid(), 'order_id', pg_temp.fo(i), 'team_id', t.id))).*
from ot o, generate_series(1, 20) i, (values (pg_temp.t(1)), (pg_temp.t(3))) t(id);
insert into public.order_offers
select (jsonb_populate_record(o, jsonb_build_object('id', gen_random_uuid(), 'order_id', pg_temp.fo(i), 'team_id', pg_temp.t(2)))).*
from ot o, generate_series(1, 2) i;
-- One ended copy (a month back), offered to T1 and T2.
insert into public.partner_requests
select (jsonb_populate_record(b, jsonb_build_object('id', pg_temp.fo(900),
          'starts_at', b.starts_at - interval '30 days', 'ends_at', b.ends_at - interval '30 days'))).*
from ft b;
insert into public.order_offers
select (jsonb_populate_record(o, jsonb_build_object('id', gen_random_uuid(), 'order_id', pg_temp.fo(900), 'team_id', t.id))).*
from ot o, (values (pg_temp.t(1)), (pg_temp.t(2))) t(id);
-- Copy 4 declined by T1; copy 6 withdrawn by the client.
insert into public.order_declines (organization_id, order_id, round, team_id, declined_by)
select pg_temp.org(), pg_temp.fo(4), o.round, pg_temp.t(1), pg_temp.u('m1') from ot o;
update public.partner_requests set withdrawn_at = private.now() - interval '1 hour', withdrawn_by = pg_temp.u('client')
where id = pg_temp.fo(6);
-- M2 is away during copy 7 (15:00-19:00 on 2026-12-01); M3's access ended (LEAVE1-3).
insert into public.member_absences (organization_id, team_id, user_id, starts_at, ends_at, recorded_by) values
  (pg_temp.org(), pg_temp.t(1), pg_temp.u('m2'), timestamptz '2026-12-01 15:00:00+01', timestamptz '2026-12-01 19:00:00+01',
   pg_temp.u('m2'));
insert into public.member_access_events (organization_id, user_id, kind, reason_code, actor_id) values
  (pg_temp.org(), pg_temp.u('m3'), 'ended', 'employment_ended', pg_temp.u('m1'));
-- M1 takes F for T1: F has a live take and is open for no team any more.
create function pg_temp.take(k text, key text) returns jsonb language plpgsql as $$
declare res jsonb;
begin
  perform pg_temp.act_as(pg_temp.u('m1'));
  set local role authenticated;
  res := public.take_order(pg_temp.oid(k), pg_temp.t(1), pg_temp.u('m1'), key::uuid);
  reset role;
  perform pg_temp.as_owner();
  return res;
end $$;
select is(pg_temp.take('f', 'ffff0000-0000-4000-8232-000000000001') ->> 'result', 'ok', 'fixture: M1 takes order F for T1');

-- (2) Equality ---------------------------------------------------------------------------------------------------------------
select pg_temp.clock('2026-11-30 10:00:00+01');
-- Warm once (plans and caches), then the measured reads of the 20-offer fixture (config A).
select pg_temp.set_read('warm', pg_temp.u('m1'));
select pg_temp.per_offer_read('warm_per', pg_temp.u('m1'), false);
select cmp_ok(pg_temp.set_read('m1', pg_temp.u('m1')), '>', 0, 'positive control: M1 reads candidate rows in one call');
select pg_temp.per_offer_read('m1_per', pg_temp.u('m1'), false);
select pg_temp.per_offer_read('m1_old', pg_temp.u('m1'), true);
select is((select count(*)::int from open_rows), 20, 'fixture: M1''s teams see exactly 20 open offers (18 of T1, 2 of T2)');
select is(pg_temp.rows_of('m1'), pg_temp.rows_of('m1_per'),
          'M1: team_take_candidates() = order_take_candidates() over the open rows of team_order_offers(), same order');
select is(pg_temp.rows_of('m1'), pg_temp.rows_of('m1_old'),
          'M1: team_take_candidates() = the previous order_take_candidates (frozen copy) over the same open rows');
select cmp_ok((select count(*)::int from got where k = 'm1' and not is_caller), '>', 0,
              'positive control: M1''s set holds candidates other than herself');

select pg_temp.set_read('m2', pg_temp.u('m2'));
select pg_temp.per_offer_read('m2_old', pg_temp.u('m2'), true);
select is(pg_temp.rows_of('m2'), pg_temp.rows_of('m2_old'), 'M2 (T1): set call = previous per-offer reads');
select pg_temp.set_read('m5', pg_temp.u('m5'));
select pg_temp.per_offer_read('m5_old', pg_temp.u('m5'), true);
select is(pg_temp.rows_of('m5'), pg_temp.rows_of('m5_old'), 'M5 (T2): set call = previous per-offer reads');
select pg_temp.set_read('x1', pg_temp.u('x1'));
select pg_temp.per_offer_read('x1_old', pg_temp.u('x1'), true);
select is(pg_temp.rows_of('x1'), pg_temp.rows_of('x1_old'), 'X1 (T3, another team): set call = previous per-offer reads');
select pg_temp.per_offer_read('m1_new_order_take', pg_temp.u('m1'), false);
select is(pg_temp.rows_of('m1_new_order_take'), pg_temp.rows_of('m1_old'),
          'order_take_candidates() through the shared helper returns what its previous definition returned');

-- (3) Negative / permission ------------------------------------------------------------------------------------------------
select is(pg_temp.set_read('m3', pg_temp.u('m3')), 0, 'LEAVE1-3: M3, whose access ended, reads no row');
select is(pg_temp.set_read('client', pg_temp.u('client')), 0, 'a client without a team reads no row');
select ok((select count(*) from got where k = 'x1') > 0 and not exists (select 1 from got where k = 'x1' and team_id <> pg_temp.t(3)),
          'X1 reads rows of T3 only, none of T1 or T2');
select ok(not exists (select 1 from got where k = 'm1' and order_id = pg_temp.fo(4) and team_id = pg_temp.t(1)),
          'the offer T1 declined has no candidate row for T1');
select ok(not exists (select 1 from got where k in ('m1', 'x1') and order_id = pg_temp.fo(6)), 'the withdrawn order has no candidate row');
select ok(not exists (select 1 from got where k in ('m1', 'x1') and order_id = pg_temp.oid('f')), 'the taken order F has no candidate row');
select ok(not exists (select 1 from got where k = 'm1' and order_id = pg_temp.fo(900)), 'the ended order has no candidate row');
select ok(not exists (select 1 from got where k not like '%warm%' and user_id in (pg_temp.u('m3'), pg_temp.u('m4'))),
          'M3 (access ended) and M4 (no grade evidence) are never a candidate');
select is(pg_temp.anon_try(), '42501', 'anon cannot execute team_take_candidates() (insufficient privilege)');

-- (4) Cost ------------------------------------------------------------------------------------------------------------------
-- Config B: ten more open offers for T1 (copies 21-30).
insert into public.partner_requests
select (jsonb_populate_record(b, jsonb_build_object('id', pg_temp.fo(i),
          'starts_at', b.starts_at + make_interval(hours => i), 'ends_at', b.ends_at + make_interval(hours => i)))).*
from ft b, generate_series(21, 30) i;
insert into public.order_offers
select (jsonb_populate_record(o, jsonb_build_object('id', gen_random_uuid(), 'order_id', pg_temp.fo(i)))).*
from ot o, generate_series(21, 30) i;
select pg_temp.set_read('m1_b', pg_temp.u('m1'));
select pg_temp.per_offer_read('m1_b_per', pg_temp.u('m1'), false);
select is(pg_temp.used('m1_b', 'is_team_member'), pg_temp.used('m1', 'is_team_member'),
          'D1 cost: is_team_member calls of one set call do not grow with ten more open offers');
select cmp_ok(pg_temp.used('m1_b_per', 'is_team_member'), '>', pg_temp.used('m1_per', 'is_team_member'),
              'contrast: the per-offer reads of today call is_team_member more often with ten more open offers');
select cmp_ok(pg_temp.used('m1_b', 'order_member_step'), '>', pg_temp.used('m1', 'order_member_step'),
              'positive control: the set call checks the step of the members of the ten new offers');

-- Diagnostic for the PO's product bar (set call at most 1 s on the 20-offer fixture; not asserted).
select diag(format('FIELD-57014d D1 bar, 20 open offers (config A): set call %s ms; per-offer reads %s ms (team_order_offers + %s sequential order_take_candidates calls)',
                   (select ms from wall where k = 'm1'), (select ms from wall where k = 'm1_per'),
                   (select count(*) from (select distinct order_id, team_id from got where k = 'm1_per') x)));
select diag(format('FIELD-57014d D1 config B (30 open offers): set call %s ms; per-offer reads %s ms',
                   (select ms from wall where k = 'm1_b'), (select ms from wall where k = 'm1_b_per')));
select diag(format('FIELD-57014d D1 calls %s: A set %s / per-offer %s | B set %s / per-offer %s', h.f,
                   pg_temp.used('m1', h.f), pg_temp.used('m1_per', h.f), pg_temp.used('m1_b', h.f), pg_temp.used('m1_b_per', h.f)))
from helper h order by h.f;

select * from finish();
rollback;
