-- FIELD-57014b R2 item 2 (PO decision 2026-12-11 06:39 on #2468, §1; proposal docs/engineering/FIELD-57014b_R2_PROPOSAL.md
-- §3): public.team_order_offers() keeps its answer, but private.order_member_step no longer computes the exact interval
-- of a visit that the same clause then drops because it was written from a take of THIS order (BK-E1B, CGR-232).
--
-- R0 on navora-staging (read only, 2026-12-11 ~11:30 Zurich, eng): one team_order_offers() call for the busiest team
-- (884 rows) took 1 756 ms; order_member_step 573 calls = 1 618 ms of it; private.visit_interval 1 126 calls = 551 ms.
-- 634 of the 1 113 (order, visit) pairs that pass the cheap superset filter are the caller's own take visit of the same
-- order: their interval was computed and then thrown away by «not exists (… vt.order_id = o.id)». The planner orders the
-- two quals by cost and runs visit_interval (cost 100, cheap per call in its estimate) before the subplan.
--
-- Change (migration 0224, whole-file source private.order_member_step.sql): the own-take test is written first, inside
-- a CASE, so visit_interval runs only for a visit that is not from a take of this order. Same rows: «A and B» with A =
-- own-take exclusion and B = interval overlap is «case when not A then false else B end» for every value (A is never
-- null: not exists). No other line of the eligibility function changes.
--
-- Red first: section 2 fails on the base 38a63036 (one visit_interval call per own take visit). Sections 3 and 4 are
-- green before and after: R2 equality with a frozen copy of the previous definition for every (order, member) pair of
-- the fixture, and every kept guard.
--
-- Deterministic: call counts from pg_stat_xact_user_functions (track_functions = all, asserted first); no wall clock
-- asserted. Fixture (synthetic, org 019, pinned clock 2026-11-25 10:00 Europe/Zurich): team T1 with M1 and M3 (both
-- verified FaGe), team T2 with M2; 40 orders three days apart (no neighbour inside the 32 h / 6 h window), each offered
-- to T1; M1 takes 30 of them (one take visit each). Order G overlaps taken order 5 (M1: step 3 by her take and visit);
-- order H lies in an absence of M1 (step 3). Rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

set local statement_timeout = '120s';

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('request.jwt.claims', '', true);
  select set_config('request.jwt.claim.sub', '', true);
$$;
select set_config('navora.test_now', '2026-11-25 10:00:00+01', true);
create function pg_temp.m1() returns uuid language sql immutable as $$ select '00000000-0000-4000-a230-000000000001'::uuid $$;
create function pg_temp.m2() returns uuid language sql immutable as $$ select '00000000-0000-4000-a230-000000000002'::uuid $$;
create function pg_temp.m3() returns uuid language sql immutable as $$ select '00000000-0000-4000-a230-000000000003'::uuid $$;
create function pg_temp.t1() returns uuid language sql immutable as $$ select '00000000-0000-4000-b230-000000000001'::uuid $$;
create function pg_temp.t2() returns uuid language sql immutable as $$ select '00000000-0000-4000-b230-000000000002'::uuid $$;
create function pg_temp.ca() returns uuid language sql immutable as $$ select '00000000-0000-4000-a230-0000000003e1'::uuid $$;
create function pg_temp.fo(i int) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-e230-' || lpad(i::text, 12, '0'))::uuid $$;

-- The frozen reference: private.order_member_step before FIELD-57014b item 2 (source file at 38a63036), body unchanged.
create function pg_temp.ref_order_member_step(p_order_id uuid, p_team_id uuid, p_user_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  o    public.partner_requests;
  g    record;
  kind text;
begin
  select * into o from public.partner_requests where id = p_order_id;
  if o.id is null or o.starts_at is null or o.ends_at is null then return 0; end if;
  if not private.user_in_team(p_team_id, p_user_id) or private.access_ended(p_user_id) then return 0; end if;  -- LEAVE1-3

  -- Level: verified, equal to the ordered grade, still valid at the end of the slot (QUAL1-2, -4; CGR-205 (d)).
  select * into g from private.qual_evidence_state(o.organization_id, p_user_id, 'grade', o.ends_at);
  if g.state is distinct from 'verified' or g.grade is distinct from o.grade then return 1; end if;

  -- Activities: the one reading of 0133 (CGR-218 (A), CGR-219), through the client kind of the order's account.
  select a.client_kind into kind from public.client_accounts a where a.id = o.client_account_id;
  if not private.member_activity_ok(o.organization_id, p_user_id, kind, o.grade, o.activity_tags, o.required_tags,
                                    o.ends_at) then
    return 2;
  end if;

  -- Availability for the whole slot [start, end): her absences in any team, her open visits, and (BK-c1, AUT-130,
  -- CGR-224) her live take of ANOTHER shift order whose slot overlaps. The own order never counts.
  if exists (select 1 from public.member_absences x
             where x.user_id = p_user_id and x.withdrawn_at is null
               and x.starts_at < o.ends_at and x.ends_at > o.starts_at)
     or exists (select 1 from public.care_visits v
                where (v.responsible_user_id = p_user_id or v.covered_by = p_user_id)
                  and v.status in ('planned', 'on_the_way', 'started', 'paused')
                  -- ORDER-F1: a cheap, index-backed superset before the exact test, so visit_interval runs only for
                  -- visits near the slot. visit_interval(v) lies within [visit_date - 2 days, visit_date + 3 days) UTC
                  -- (time < 24:00, overnight +1 day, planned minutes <= 3 x 600, Zurich offset <= 2 h); the window
                  -- keeps a further day each side. A visit without a date has an unbounded interval and always counts.
                  and (v.visit_date is null
                       or v.visit_date between (o.starts_at at time zone 'UTC')::date - 4
                                           and (o.ends_at at time zone 'UTC')::date + 4)
                  -- Tighter, still a superset, from the visit's start t0 = visit_date + time_start (00:00 without a
                  -- time), read as UTC: visit_interval(v) lies within [t0 - 3 h, t0 + 29 h] (Zurich is 1-2 h ahead;
                  -- the clock-change branch reaches at most 1 h lower; at most 1 800 planned minutes after the start).
                  -- Kept with 3 h more each side. Plain column arithmetic, so visit_interval runs for few visits.
                  and (v.visit_date is null
                       or ((v.visit_date + coalesce(v.time_start, time '00:00')) at time zone 'UTC')
                          between o.starts_at - interval '32 hours' and o.ends_at + interval '6 hours')
                  and private.visit_interval(v) && tstzrange(o.starts_at, o.ends_at, '[)')
                  -- BK-E1B (CGR-232): the visit written from a take of THIS order never counts.
                  and not exists (select 1 from public.order_takes vt
                                  where vt.id = v.order_take_id and vt.order_id = o.id))
     or exists (select 1 from public.order_takes k
                join public.partner_requests q on q.id = k.order_id
                where k.member_id = p_user_id and k.released_at is null and k.order_id <> o.id
                  and q.starts_at < o.ends_at and q.ends_at > o.starts_at
                  -- ORDER-F1: the same overlap as a range, so the GiST index partner_requests_slot finds the few
                  -- overlapping orders instead of walking every live take of hers. Implied by the two lines above for
                  -- every row partner_requests_order_shape allows (ends_at > starts_at, or both null; null stays false).
                  and tstzrange(q.starts_at, q.ends_at, '[)') && tstzrange(o.starts_at, o.ends_at, '[)'))
     -- BK-C2 (ADR-200 (4)): she said «Ich kann nicht» for THIS order; never re-offered as the going person.
     or exists (select 1 from public.order_takes c
                where c.order_id = o.id and c.member_id = p_user_id and c.release_reason = 'member_cannot') then
    return 3;
  end if;
  return 4;
end;
$function$;

-- 0. Measuring is on ------------------------------------------------------------------------------------------------
select is(current_setting('track_functions'), 'all', 'the db job sets track_functions = all, so the call counts below measure');

-- Fixture (synthetic), as the table owner -----------------------------------------------------------------------------
insert into public.client_accounts (id, organization_id, display_name, client_kind) values
  (pg_temp.ca(), '00000000-0000-4000-b000-000000000019', 'Haushalt 57014b item 2 (synthetisch)', 'household');
insert into public.client_account_members (client_account_id, user_id) values
  (pg_temp.ca(), '00000000-0000-4000-a000-0000000009e8');
insert into auth.users (id, aud, role, email) values
  (pg_temp.m1(), 'authenticated', 'authenticated', 'f57014b-2-m1.fixture@navora.test'),
  (pg_temp.m2(), 'authenticated', 'authenticated', 'f57014b-2-m2.fixture@navora.test'),
  (pg_temp.m3(), 'authenticated', 'authenticated', 'f57014b-2-m3.fixture@navora.test');
insert into public.organization_memberships (organization_id, user_id, role) values
  ('00000000-0000-4000-b000-000000000019', pg_temp.m1(), 'nurse'), ('00000000-0000-4000-b000-000000000019', pg_temp.m2(), 'nurse'),
  ('00000000-0000-4000-b000-000000000019', pg_temp.m3(), 'nurse');
insert into public.teams (organization_id, id, name, region, status, max_distance_km) values
  ('00000000-0000-4000-b000-000000000019', pg_temp.t1(), 'FIELD-57014b-2 Fixture T1', 'Basel-Landschaft', 'active', 10),
  ('00000000-0000-4000-b000-000000000019', pg_temp.t2(), 'FIELD-57014b-2 Fixture T2', 'Basel-Landschaft', 'active', 10);
insert into public.team_service_postcodes (team_id, postcode) values (pg_temp.t1(), '4102');
insert into public.team_memberships (team_id, user_id, qualification) values
  (pg_temp.t1(), pg_temp.m1(), 'care_assistant'), (pg_temp.t1(), pg_temp.m3(), 'care_assistant'),
  (pg_temp.t2(), pg_temp.m2(), 'care_assistant');
insert into public.member_qualification_evidence (organization_id, user_id, requirement, grade, state, synthetic, valid_until)
  values ('00000000-0000-4000-b000-000000000019', pg_temp.m1(), 'grade', 'fage_efz', 'verified', true, null),
         ('00000000-0000-4000-b000-000000000019', pg_temp.m2(), 'grade', 'fage_efz', 'verified', true, null),
         ('00000000-0000-4000-b000-000000000019', pg_temp.m3(), 'grade', 'fage_efz', 'verified', true, null);

create temp table made (k text primary key, r jsonb);
grant all on made to authenticated;
select pg_temp.act_as('00000000-0000-4000-a000-0000000009e8');
set local role authenticated;
insert into made select 'f', public.confirm_client_order(pg_temp.ca(), date '2026-12-01', time '08:00', time '12:00', '4102',
  'fage_efz', array['C1'], array['C1'], null, 'dddd0000-0000-4000-8230-000000000001'::uuid);
reset role;
select pg_temp.as_owner();
create function pg_temp.oid(k text) returns uuid language sql as $$ select (r ->> 'order_id')::uuid from made where made.k = $1 $$;

-- 40 copies of F, three days apart (i = 1..40); G overlaps copy 5 by one hour; H is copy 41 (absence of M1).
create temp table ft as select * from public.partner_requests where id = pg_temp.oid('f');
insert into public.partner_requests
select (jsonb_populate_record(b, jsonb_build_object('id', pg_temp.fo(i),
          'starts_at', b.starts_at + make_interval(days => 3 * i) + case when i = 100 then make_interval(days => 15 - 300, hours => 1) else interval '0' end,
          'ends_at', b.ends_at + make_interval(days => 3 * i) + case when i = 100 then make_interval(days => 15 - 300, hours => 1) else interval '0' end))).*
from ft b, (select generate_series(1, 41) union all select 100) g(i);
create temp table ot as select * from public.order_offers where order_id = pg_temp.oid('f') and team_id = pg_temp.t1();
insert into public.order_offers
select (jsonb_populate_record(o, jsonb_build_object('id', gen_random_uuid(), 'order_id', pg_temp.fo(i)))).*
from ot o, (select generate_series(1, 41) union all select 100) g(i);
insert into public.member_absences (organization_id, team_id, user_id, starts_at, ends_at, recorded_by)
  select '00000000-0000-4000-b000-000000000019', pg_temp.t1(), pg_temp.m1(), p.starts_at - interval '1 hour',
         p.ends_at + interval '1 hour', pg_temp.m1()
  from public.partner_requests p where p.id = pg_temp.fo(41);

-- M1 takes copies 1..30 through the command (each writes its take visit, BK-E1B).
create temp table took (i int primary key, r jsonb);
grant all on took to authenticated;
create function pg_temp.take_all() returns void language plpgsql as $$
declare i int;
begin
  perform pg_temp.act_as(pg_temp.m1()::text);
  set local role authenticated;
  for i in 1..30 loop
    insert into took select i, public.take_order(pg_temp.fo(i), pg_temp.t1(), pg_temp.m1(),
                                                 ('ffff0000-0000-4000-8230-' || lpad(i::text, 12, '0'))::uuid);
  end loop;
  reset role;
  perform pg_temp.as_owner();
end $$;
select pg_temp.take_all();
analyze public.care_visits;
analyze public.order_takes;
analyze public.partner_requests;

-- 1. Fixture facts (not vacuous) ----------------------------------------------------------------------------------
select is((select count(*)::int from took where r ->> 'result' = 'ok'), 30, 'fixture: M1 took 30 orders through take_order');
select is((select count(*)::int from public.care_visits v join public.order_takes k on k.id = v.order_take_id
           where k.member_id = pg_temp.m1() and k.released_at is null and v.status = 'planned'), 30,
          'fixture: each take wrote one planned take visit for M1');

-- 2. The own take visit of an order is not measured (red on the base) ---------------------------------------------
create temp table calls (k text, n bigint);
create function pg_temp.vi_calls() returns bigint language sql as $$
  select coalesce(sum(f.calls), 0)::bigint from pg_stat_xact_user_functions f
  where f.schemaname = 'private' and f.funcname = 'visit_interval' $$;
create temp table steps (k text, order_id uuid, team_id uuid, user_id uuid, step int);
insert into calls values ('own:0', pg_temp.vi_calls());
insert into steps select 'own', pg_temp.fo(i), pg_temp.t1(), pg_temp.m1(), private.order_member_step(pg_temp.fo(i), pg_temp.t1(), pg_temp.m1())
  from generate_series(1, 30) i;
insert into calls values ('own:1', pg_temp.vi_calls());
select is((select n from calls where k = 'own:1') - (select n from calls where k = 'own:0'), 0::bigint,
          'item 2: order_member_step on her 30 own taken orders computes no visit interval (base: one per own take visit)');
select is((select count(*)::int from steps where k = 'own' and step = 4), 30,
          'item 2: on each of her own taken orders she is still eligible (her own take visit never counts, CGR-232)');

-- Positive control: a visit that is not from a take of this order is still measured and still blocks.
insert into calls values ('g:0', pg_temp.vi_calls());
insert into steps select 'g', pg_temp.fo(100), pg_temp.t1(), pg_temp.m1(), private.order_member_step(pg_temp.fo(100), pg_temp.t1(), pg_temp.m1());
insert into calls values ('g:1', pg_temp.vi_calls());
select cmp_ok((select n from calls where k = 'g:1') - (select n from calls where k = 'g:0'), '>=', 1::bigint,
              'positive control: for order G her take visit of order 5 is measured');
select is((select step from steps where k = 'g'), 3, 'positive control: order G overlaps her take of order 5, so step 3');

-- 3. R2 equality with the frozen reference, every (order, team, member) pair of the fixture -----------------------
create temp table pairs as
  select p.id as order_id, t.team_id, u.user_id
  from public.partner_requests p
  cross join (values (pg_temp.t1()), (pg_temp.t2())) t(team_id)
  cross join (values (pg_temp.m1()), (pg_temp.m2()), (pg_temp.m3()), ('00000000-0000-4000-a000-000000000902'::uuid)) u(user_id)
  where p.client_account_id = pg_temp.ca();
select is((select jsonb_agg(jsonb_build_array(x.order_id, x.team_id, x.user_id,
                                              private.order_member_step(x.order_id, x.team_id, x.user_id))
                            order by x.order_id, x.team_id, x.user_id) from pairs x),
          (select jsonb_agg(jsonb_build_array(x.order_id, x.team_id, x.user_id,
                                              pg_temp.ref_order_member_step(x.order_id, x.team_id, x.user_id))
                            order by x.order_id, x.team_id, x.user_id) from pairs x),
          'R2: order_member_step equals the frozen reference for every (order, team, member) pair');
select is((select array_agg(z.s order by z.s) from (select distinct pg_temp.ref_order_member_step(x.order_id, x.team_id, x.user_id) as s
                                                     from pairs x) z),
          array[0, 3, 4], 'R2 (not vacuous): the pairs hold steps 0 (not in team), 3 (overlap, absence) and 4 (eligible)');

-- team_order_offers() as M1, row for row, before and after an access end (LEAVE1-3) -------------------------------
create temp table rows_new (k text, pos int, r jsonb);
grant all on rows_new to authenticated;
select pg_temp.act_as(pg_temp.m1()::text);
set local role authenticated;
insert into rows_new select 'm1', (row_number() over ())::int, to_jsonb(x) from public.team_order_offers() x;
reset role;
select pg_temp.as_owner();
select is((select count(*)::int from rows_new where k = 'm1'), 43,
          'M1 reads her team''s 43 offers (F, 41 copies, G: 30 taken by her, 13 open)');
-- Changed expectation (CONTRACT-END-COVER, `po` 2026-12-15 23:39): the taken orders read «true» here before. Whether she could
-- take a shift her team already holds is read by no screen and was 94 % of the checks of this list, so it is no longer worked
-- out: null, «not checked», never «no».
select is((select jsonb_agg(jsonb_build_array(r ->> 'order_id', r ->> 'offer_state', r ->> 'caller_free') order by pos)
           from rows_new where k = 'm1'),
          (select jsonb_agg(jsonb_build_array(p.id::text,
                                              case when p.id in (select pg_temp.fo(t.i) from took t) then 'taken_by_us' else 'open' end,
                                              case when p.id in (select pg_temp.fo(t.i) from took t) then null
                                                   when p.id in (pg_temp.fo(41), pg_temp.fo(100)) then 'false' else 'true' end)
                            order by p.starts_at, p.id)
           from public.partner_requests p where p.client_account_id = pg_temp.ca()),
          'R2: rows, order and offer state as before; caller_free: her 30 taken orders «not checked» (null), of the open ones G and H not free, the other 11 free');

-- 4. Guards kept (also in the generated pgTAP 157) ----------------------------------------------------------------
select ok((select p.prosecdef and p.proconfig = array['search_path=""'] and not has_function_privilege('authenticated', p.oid, 'execute')
                  and not has_function_privilege('anon', p.oid, 'execute')
           from pg_proc p where p.oid = 'private.order_member_step(uuid, uuid, uuid)'::regprocedure),
          'order_member_step stays security definer, empty search_path, no execute for anon or authenticated');

select * from finish();
rollback;
