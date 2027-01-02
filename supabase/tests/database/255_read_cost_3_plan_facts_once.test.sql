-- READ-COST-3 scope 3 (brief docs/agents/briefs/READ-COST-3.md, approved by po 2026-12-25 13:39; design D of
-- docs/engineering/contract-drafts/READ-COST-3.md; migration 20261021000247).
-- public.institution_plan reads the qualification facts of its cells' external orders once per call (as public.client_orders
-- does since FIELD-57014d D2 (b)), not once per cell with an order. The cover rule is unchanged.
-- Red first: on recovery/main 3d8a9877 the E2 cases fail (private.member_qual_rows and private.qual_matrix_version are
-- called once per cell whose order has a live take); E1, G1 and R1 are green there and must stay green.
--
-- What it proves:
-- (E1) Equality: for every cell with an external order, at two clocks and two ranges, the plan's cover_state,
--      cover_detail and latest_cover_at equal private.order_client_state(order, now) (the unchanged per-order reading
--      /order used before D2 (b)), and the fixture reaches covered, open (offer out), open (awaiting acknowledgement),
--      no longer covered (her evidence ran out: the case where the facts handed in decide), withdrawn and not covered.
-- (E2) Cost (counted, no wall clock asserted): one plan call reads member_qual_rows and qual_matrix_version once, with
--      twelve order cells; positive control: the cover still runs once per order cell. Wall time printed with diag().
-- (G1) Kept guards: security definer, stable, search_path '', jit off; EXECUTE for authenticated and service_role only;
--      the new private helper private.institution_plan_cover_facts is executable by no app role.
-- (R1) Permission: a stranger is rejected; a viewer reads the plan, and after her access ended (LEAVE1-3) she is rejected.
-- Deterministic: call counts from pg_stat_xact_user_functions (track_functions = all, asserted first, as pgTAP 233).
-- Pinned clock. Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(18);

set local statement_timeout = '300s';

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('request.jwt.claims', '', true);
  select set_config('request.jwt.claim.sub', '', true);
$$;
create function pg_temp.cmd(p_user text, p_sql text) returns jsonb language plpgsql as $$
declare r jsonb;
begin
  perform pg_temp.act_as(p_user);
  execute 'set local role authenticated';
  execute format('select to_jsonb(x) from (%s) s(x)', p_sql) into r;
  execute 'reset role';
  perform pg_temp.as_owner();
  return r;
end $$;
create function pg_temp.clock(ts text) returns void language sql as $$ select set_config('navora.test_now', ts, true) $$;
create function pg_temp.lead() returns text language sql as $$ select '00000000-0000-4000-a000-0000000009e8' $$;
create function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-4000-a255-0000000000' || n)::uuid $$;
create function pg_temp.org() returns uuid language sql as $$ select '00000000-0000-4000-b000-000000000019'::uuid $$;
create function pg_temp.team() returns uuid language sql as $$ select '00000000-0000-4000-b255-000000000001'::uuid $$;
create function pg_temp.inst() returns uuid language sql as $$ select '00000000-0000-4000-a000-0000000004c1'::uuid $$;
create function pg_temp.acct() returns uuid language sql as $$ select '00000000-0000-4000-a000-0000000003c1'::uuid $$;
create function pg_temp.st() returns uuid language sql as $$ select '00000000-0000-4000-c255-000000000001'::uuid $$;
create function pg_temp.fr() returns uuid language sql as $$ select '00000000-0000-4000-c255-000000000002'::uuid $$;
create function pg_temp.co(i int) returns uuid language sql as $$ select ('00000000-0000-4000-e255-' || lpad(i::text, 12, '0'))::uuid $$;
create function pg_temp.plan(p_user text, p_from text, p_to text) returns jsonb language sql as $$
  select pg_temp.cmd(p_user, format('select public.institution_plan(%L, %L, %L)', pg_temp.inst(), p_from, p_to)) #> '{}'
$$;

select is(current_setting('track_functions'), 'all', 'the db job sets track_functions = all, so the call counts below measure');

-- Fixture (synthetic), as the table owner; the home «Testheim Rhein» of the seed, its lead kundebs …9e8 --------------------
select pg_temp.clock('2026-11-16 12:00:00+01');
insert into auth.users (id, aud, role, email)
  select pg_temp.u(n), 'authenticated', 'authenticated', 'read-cost-3-' || n || '.fixture@navora.test'
  from unnest(array['02', '03', '09', '11', '12']) n;
insert into public.institution_members (institution_id, user_id, role) values (pg_temp.inst(), pg_temp.u('02'), 'viewer');
insert into public.institution_stations (id, institution_id, name, sort) values (pg_temp.st(), pg_temp.inst(), 'Station RC3', 1);
insert into public.institution_shift_types (id, institution_id, code, label, starts_at, ends_at, sort) values
  (pg_temp.fr(), pg_temp.inst(), 'R3', 'Früh RC3', '07:00', '15:30', 1);
insert into public.institution_staffing_rules (institution_id, station_id, shift_type_id, required_total, required_grade,
                                               required_grade_count, example) values
  (pg_temp.inst(), pg_temp.st(), pg_temp.fr(), 1, 'nurse_hf_fh', 1, true);
insert into public.teams (organization_id, id, name, region, status, max_distance_km) values
  (pg_temp.org(), pg_temp.team(), 'RC3 Team HF', 'Basel-Landschaft', 'active', 10);
insert into public.team_service_postcodes (team_id, postcode) values (pg_temp.team(), '4102');
insert into public.organization_memberships (organization_id, user_id, role) values
  (pg_temp.org(), pg_temp.u('11'), 'nurse'), (pg_temp.org(), pg_temp.u('12'), 'nurse'), (pg_temp.org(), pg_temp.u('09'), 'admin'),
  (pg_temp.org(), pg_temp.u('02'), 'nurse');  -- the viewer's organisation row carries her access events (LEAVE1-3, R1)
insert into public.team_memberships (team_id, user_id, qualification) values
  (pg_temp.team(), pg_temp.u('11'), 'registered_nurse'), (pg_temp.team(), pg_temp.u('12'), 'registered_nurse');
-- N12's grade evidence is valid now; it runs out on 2026-11-24 after her takes (below), so her takes of orders ending later
-- no longer pass: the safety net of the cover reads it (the case where the facts handed in decide).
insert into public.member_qualification_evidence (organization_id, user_id, requirement, grade, state, synthetic, valid_until) values
  (pg_temp.org(), pg_temp.u('11'), 'grade', 'nurse_hf_fh', 'verified', true, null),
  (pg_temp.org(), pg_temp.u('12'), 'grade', 'nurse_hf_fh', 'verified', true, null),
  (pg_temp.org(), pg_temp.u('11'), 'practice_licence', null, 'verified', true, null),
  (pg_temp.org(), pg_temp.u('12'), 'practice_licence', null, 'verified', true, null);

-- One gap order sent through the app's own commands (19 Nov), the template for eleven more days (20 to 30 Nov).
create temp table ids (k text primary key, id uuid);
grant all on ids to authenticated;
insert into ids select 'g0', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_prepare_gap_order(%L, %L, %L, %L)',
  pg_temp.inst(), pg_temp.st(), pg_temp.fr(), '2026-11-19')) ->> 'gap_order_id')::uuid;
insert into ids select 'o0', (pg_temp.cmd(pg_temp.lead(), format(
  'select public.institution_send_gap_order(%L, %L, %L, %L::text[], %L::text[], null, %L)',
  (select id from ids where k = 'g0'), '4102', 'nurse_hf_fh', '{A1}', '{}', 'eeee0000-0000-4000-8255-000000000001'))
  ->> 'order_id')::uuid;
create temp table ft as select * from public.partner_requests where id = (select id from ids where k = 'o0');
create temp table ot as select * from public.order_offers where order_id = (select id from ids where k = 'o0');
create temp table gt as select * from public.institution_gap_orders where id = (select id from ids where k = 'g0');
select ok((select count(*) from ot) >= 1 and (select count(*) from gt where state = 'sent') = 1,
          'fixture: the gap order of 19 Nov is sent and its order is offered to a team');

-- Copies 1..11: one order, its offers and a sent gap order per day. Takes by i % 4: 0 N11 acknowledged (covered),
-- 1 N12 acknowledged (covered until her evidence runs out), 2 N11 not acknowledged (awaiting acknowledgement), 3 none.
insert into public.partner_requests
  select (jsonb_populate_record(f, jsonb_build_object('id', pg_temp.co(i), 'idempotency_key', gen_random_uuid(),
            'starts_at', f.starts_at + make_interval(days => i), 'ends_at', f.ends_at + make_interval(days => i)))).*
  from ft f, generate_series(1, 11) i;
insert into public.order_offers
  select (jsonb_populate_record(o, jsonb_build_object('id', gen_random_uuid(), 'order_id', pg_temp.co(i)))).*
  from ot o, generate_series(1, 11) i;
insert into public.institution_gap_orders
  select (jsonb_populate_record(g, jsonb_build_object('id', gen_random_uuid(), 'order_id', pg_temp.co(i),
            'work_date', g.work_date + i))).*
  from gt g, generate_series(1, 11) i;
insert into public.order_takes (organization_id, order_id, round, team_id, member_id, taken_by, acknowledged_at)
  select pg_temp.org(), pg_temp.co(i), (select min(round) from ot), pg_temp.team(),
         pg_temp.u(case when i % 4 = 1 then '12' else '11' end), pg_temp.u(case when i % 4 = 1 then '12' else '11' end),
         case when i % 4 = 2 then null else private.now() end
  from generate_series(1, 11) i where i % 4 <> 3;
-- Her evidence runs out on 24 Nov. Written with the evidence re-check triggers off: the state of a live take whose member
-- no longer passes and that no command released (as pgTAP 161 §4 reaches it), which the cover shows as «no longer covered,
-- no offer open» from her own facts.
alter table public.member_qualification_evidence disable trigger user;
update public.member_qualification_evidence set valid_until = date '2026-11-24'
  where user_id = pg_temp.u('12') and requirement = 'grade';
alter table public.member_qualification_evidence enable trigger user;
-- Copy 11 (30 Nov) is withdrawn by the client on /order; its gap order stays `sent`.
update public.partner_requests set withdrawn_at = private.now(), withdrawn_by = pg_temp.lead()::uuid where id = pg_temp.co(11);

-- Cells with an order: plan reading vs the unchanged per-order reading, as one sorted JSON array each.
create function pg_temp.cells(p jsonb) returns jsonb language sql as $$
  select coalesce(jsonb_agg(jsonb_build_object('order_id', c -> 'order' ->> 'order_id',
            'cover_state', c -> 'order' -> 'cover_state', 'cover_detail', c -> 'order' -> 'cover_detail',
            'latest_cover_at', c -> 'order' -> 'latest_cover_at') order by c ->> 'date'), '[]'::jsonb)
  from jsonb_array_elements(p -> 'cells') c where c -> 'order' ->> 'order_id' is not null
$$;
create function pg_temp.reference(p jsonb) returns jsonb language sql as $$
  select coalesce(jsonb_agg(jsonb_build_object('order_id', c -> 'order' ->> 'order_id',
            'cover_state', to_jsonb(cs.cover_state), 'cover_detail', to_jsonb(cs.cover_detail),
            'latest_cover_at', to_jsonb(cs.latest_cover_at)) order by c ->> 'date'), '[]'::jsonb)
  from jsonb_array_elements(p -> 'cells') c
  cross join lateral private.order_client_state((c -> 'order' ->> 'order_id')::uuid, private.now()) cs
  where c -> 'order' ->> 'order_id' is not null
$$;
create function pg_temp.states(p jsonb) returns text[] language sql as $$
  select array_agg(distinct (c -> 'order' ->> 'cover_state') || coalesce('/' || (c -> 'order' ->> 'cover_detail'), '')
                   order by (c -> 'order' ->> 'cover_state') || coalesce('/' || (c -> 'order' ->> 'cover_detail'), ''))
  from jsonb_array_elements(p -> 'cells') c where c -> 'order' ->> 'order_id' is not null
$$;

-- (E1) Equality ----------------------------------------------------------------------------------------------------------
create temp table p1 as select pg_temp.plan(pg_temp.lead(), '2026-11-19', '2026-11-30') as p;
select is(jsonb_array_length(pg_temp.cells((select p from p1))), 12, 'E1: twelve cells carry an external order (19 to 30 Nov)');
select is(pg_temp.cells((select p from p1)), pg_temp.reference((select p from p1)),
          'E1: clock 16 Nov, range 19 to 30 Nov: every order cell reads exactly the per-order cover');
select ok(pg_temp.states((select p from p1)) @> array['covered', 'no_longer_covered/no_offer_open', 'open',
                                                      'open/awaiting_acknowledgement', 'withdrawn'],
          'E1: covered, no longer covered (evidence ran out), open, awaiting acknowledgement and withdrawn are all read');
create temp table p2 as select pg_temp.plan(pg_temp.lead(), '2026-11-22', '2026-11-26') as p;
select is(pg_temp.cells((select p from p2)), pg_temp.reference((select p from p2)),
          'E1: clock 16 Nov, range 22 to 26 Nov (a smaller range): same per-order cover');
select pg_temp.clock('2026-11-24 12:00:00+01');
create temp table p3 as select pg_temp.plan(pg_temp.lead(), '2026-11-19', '2026-11-30') as p;
select is(pg_temp.cells((select p from p3)), pg_temp.reference((select p from p3)),
          'E1: clock 24 Nov (some shifts started): every order cell reads exactly the per-order cover');
select ok('not_covered/started' = any (pg_temp.states((select p from p3))),
          'E1: at the later clock a started order without cover reads «not covered / started»');
create temp table p4 as select pg_temp.plan(pg_temp.lead(), '2026-11-22', '2026-11-26') as p;
select is(pg_temp.cells((select p from p4)), pg_temp.reference((select p from p4)),
          'E1: clock 24 Nov, range 22 to 26 Nov: same per-order cover');
select pg_temp.clock('2026-11-16 12:00:00+01');

-- (E2) Cost --------------------------------------------------------------------------------------------------------------
create temp table helper (f text primary key);
insert into helper values ('member_qual_rows'), ('qual_matrix_version'), ('order_cover_on'), ('order_member_step_on');
create temp table stat (k text, f text, calls bigint, primary key (k, f));
create function pg_temp.snap(p_k text) returns void language sql as $$
  insert into stat select p_k, h.f, coalesce(sum(s.calls), 0)
  from helper h left join pg_stat_xact_user_functions s on s.schemaname = 'private' and s.funcname = h.f
  group by h.f
$$;
create function pg_temp.used(p_f text) returns bigint language sql as $$
  select b.calls - a.calls from stat a join stat b on b.f = a.f and b.k = '1' where a.k = '0' and a.f = p_f
$$;
select pg_temp.plan(pg_temp.lead(), '2026-11-19', '2026-11-30');  -- warm
create temp table wall (ms numeric);
select pg_temp.snap('0');
create temp table t0 as select clock_timestamp() as t;
create temp table p5 as select pg_temp.plan(pg_temp.lead(), '2026-11-19', '2026-11-30') as p;
insert into wall select round(extract(epoch from clock_timestamp() - (select t from t0)) * 1000, 1);
select pg_temp.snap('1');
select diag('READ-COST-3 E2: one institution_plan call (12 order cells) took ' || (select ms from wall) || ' ms locally; '
            || 'order_cover_on ' || pg_temp.used('order_cover_on') || ', order_member_step_on ' || pg_temp.used('order_member_step_on')
            || ', member_qual_rows ' || pg_temp.used('member_qual_rows') || ', qual_matrix_version ' || pg_temp.used('qual_matrix_version'));
select is(pg_temp.used('order_cover_on'), 12::bigint, 'E2 positive control: the cover rule still runs once per order cell');
select is(pg_temp.used('member_qual_rows'), 1::bigint, 'E2: the evidence rows are read once per plan call, not once per cell');
select is(pg_temp.used('qual_matrix_version'), 1::bigint, 'E2: the matrix version is read once per plan call, not once per cell');

-- (G1) Kept guards -------------------------------------------------------------------------------------------------------
select ok((select p.prosecdef and p.provolatile = 's' and p.proconfig @> array['search_path=""', 'jit=off']
           from pg_proc p where p.oid = 'public.institution_plan(uuid, date, date)'::regprocedure),
          'G1: security definer, stable, search_path empty and jit off are kept');
select ok(not has_function_privilege('anon', 'public.institution_plan(uuid, date, date)', 'execute')
          and has_function_privilege('authenticated', 'public.institution_plan(uuid, date, date)', 'execute')
          and has_function_privilege('service_role', 'public.institution_plan(uuid, date, date)', 'execute'),
          'G1: EXECUTE for authenticated and service_role only, never anon');

select ok(coalesce((select bool_and(not has_function_privilege(r, 'private.institution_plan_cover_facts(uuid, date, date)', 'execute'))
                    from unnest(array['anon', 'authenticated', 'service_role']) r), false),
          'G1: the helper private.institution_plan_cover_facts exists and no app role may execute it');

-- (R1) Permission --------------------------------------------------------------------------------------------------------
select is(pg_temp.plan(pg_temp.u('03')::text, '2026-11-19', '2026-11-30') ->> 'result', 'rejected',
          'R1: a stranger reads no plan of the home');
select is(pg_temp.cells(pg_temp.plan(pg_temp.u('02')::text, '2026-11-19', '2026-11-30')), pg_temp.cells((select p from p1)),
          'R1: a viewer of the home reads the same order cells as the lead');
insert into public.member_access_events (organization_id, user_id, kind, reason_code, actor_id) values
  (pg_temp.org(), pg_temp.u('02'), 'ended', 'access_withdrawn', pg_temp.u('09'));
select is(pg_temp.plan(pg_temp.u('02')::text, '2026-11-19', '2026-11-30') ->> 'result', 'rejected',
          'R1 (LEAVE1-3): after her access ended the viewer is rejected');

select * from finish();
rollback;
