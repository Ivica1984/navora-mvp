-- SIG-JOB-COST (brief docs/agents/briefs/SIG-JOB-COST.md, criterion 4; measurement docs/engineering/SIG-JOB-COST_MEASUREMENT.md).
-- Red first (TESTS 1): on `recovery/main` 1153b34b the `take_member_dropped` branch of private.derived_exceptions_of
-- calls private.order_member_step once per UNRELEASED take of the organisation and filters afterwards; on
-- navora-staging the branch reads 364 live take visits (≈ 0.5 s) for 11 candidate visits. The structural bound (set from step 1, never
-- loosened to get green): order_member_step runs at most once per CANDIDATE take visit (under way, or planned and past
-- its block start). Counted with pg_stat_xact_user_functions (track_functions = all is set by the db job, asserted
-- first; the positive control proves the counter counts). No wall-clock assertion.
-- Fixture: the split order of pgTAP 184 (home «Testheim Rhein» …4c1, lead …9e8), taken by nurse …a208-…11 of team
-- …b208-…01 in Testorganisation S (…b000-…019); plus 60 copies of that order, its take and its two block visits on later
-- days (no candidate). Pinned clock. Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(8);

-- CGR-110: hold the SIG1 lock of organisation S, so the scheduler's evaluator cannot run on this file's fixture.
select pg_advisory_xact_lock(hashtext('navora.sig1'), hashtext('00000000-0000-4000-b000-000000000019'));
select is((select count(*)::int from pg_locks
           where locktype = 'advisory' and pid = pg_backend_pid() and granted and objsubid = 2
             and classid::text::bigint = (hashtext('navora.sig1')::bigint & 4294967295)
             and objid::text::bigint = (hashtext('00000000-0000-4000-b000-000000000019')::bigint & 4294967295)),
  1, 'CGR-110: this file holds the SIG1 evaluation lock of organisation S, so no concurrent evaluator takes it');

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
create function pg_temp.calls(p_fn text) returns bigint language sql volatile as $$
  select coalesce((select s.calls from pg_stat_xact_user_functions s
                   where s.schemaname = 'private' and s.funcname = p_fn), 0)
$$;
select set_config('navora.test_now', '2026-11-16 12:00:00+01', true);
create function pg_temp.lead() returns text language sql as $$ select '00000000-0000-4000-a000-0000000009e8' $$;
create function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-4000-a208-0000000000' || n)::uuid $$;
create function pg_temp.inst() returns uuid language sql as $$ select '00000000-0000-4000-a000-0000000004c1'::uuid $$;
create function pg_temp.st() returns uuid language sql as $$ select '00000000-0000-4000-c208-000000000001'::uuid $$;
create function pg_temp.sp() returns uuid language sql as $$ select '00000000-0000-4000-c208-000000000003'::uuid $$;
create function pg_temp.team() returns uuid language sql as $$ select '00000000-0000-4000-b208-000000000001'::uuid $$;
create function pg_temp.org() returns uuid language sql as $$ select '00000000-0000-4000-b000-000000000019'::uuid $$;
create function pg_temp.k(n int) returns uuid language sql as $$
  select ('eeee0000-0000-4000-8208-' || lpad(n::text, 12, '0'))::uuid $$;
create temp table ids (k text primary key, id uuid);
grant all on ids to authenticated;
create function pg_temp.id(p_k text) returns uuid language sql as $$ select id from ids where k = p_k $$;

select is(current_setting('track_functions'), 'all', 'the db job sets track_functions = all, so the call counts below measure');

-- Fixture (synthetic), as the table owner (as pgTAP 184) -------------------------------------------------------------
insert into auth.users (id, aud, role, email)
  values (pg_temp.u('11'), 'authenticated', 'authenticated', 'sigjobcost-11.fixture@navora.test');
insert into public.institution_stations (id, institution_id, name, sort) values (pg_temp.st(), pg_temp.inst(), 'Station SJC', 1);
insert into public.institution_shift_types (id, institution_id, code, label, starts_at, block1_ends_at, block2_starts_at,
                                            ends_at, shift_class, sort) values
  (pg_temp.sp(), pg_temp.inst(), 'GJ', 'Geteilt SJC', '07:00', '11:30', '16:00', '20:00', 'split', 1);
insert into public.institution_staffing_rules (institution_id, station_id, shift_type_id, required_total, required_grade,
                                               required_grade_count, example) values
  (pg_temp.inst(), pg_temp.st(), pg_temp.sp(), 1, 'nurse_hf_fh', 1, true);
insert into public.teams (organization_id, id, name, region, status, max_distance_km) values
  (pg_temp.org(), pg_temp.team(), 'SJC Team', 'Basel-Landschaft', 'active', 10);
insert into public.team_service_postcodes (team_id, postcode) values (pg_temp.team(), '4102');
insert into public.organization_memberships (organization_id, user_id, role) values (pg_temp.org(), pg_temp.u('11'), 'nurse');
insert into public.team_memberships (team_id, user_id, qualification) values (pg_temp.team(), pg_temp.u('11'), 'registered_nurse');
insert into public.member_qualification_evidence (organization_id, user_id, requirement, grade, state, synthetic, valid_until)
  values (pg_temp.org(), pg_temp.u('11'), 'grade', 'nurse_hf_fh', 'verified', true, null::date),
         (pg_temp.org(), pg_temp.u('11'), 'practice_licence', null, 'verified', true, null);

create temp table g as select pg_temp.cmd(pg_temp.lead(), format('select public.institution_prepare_gap_order(%L, %L, %L, %L)',
  pg_temp.inst(), pg_temp.st(), pg_temp.sp(), '2026-11-19')) as r;
insert into ids select 'g1', (r ->> 'gap_order_id')::uuid from g;
insert into ids select 'o1', (pg_temp.cmd(pg_temp.lead(), format($q$select public.institution_send_gap_order(%L, '4102',
  'nurse_hf_fh', '{A1}', '{}', null, %L)$q$, pg_temp.id('g1'), pg_temp.k(1))) ->> 'order_id')::uuid;
select pg_temp.act_as(pg_temp.u('11')::text);
set local role authenticated;
create temp table t1 as select public.take_order(pg_temp.id('o1'), pg_temp.team(), pg_temp.u('11'), pg_temp.k(2)) as r;
reset role;
select pg_temp.as_owner();

-- 60 copies of order and take (each with its two block visits) on later days (2026-11-20 … 2027-01-18): live takes, no candidate.
create temp table o0 as select * from public.partner_requests where id = pg_temp.id('o1');
create temp table k0 as select * from public.order_takes where order_id = pg_temp.id('o1') and released_at is null;
create temp table cp as select i, gen_random_uuid() as o_id, gen_random_uuid() as k_id from generate_series(1, 60) i;
insert into public.partner_requests
select (jsonb_populate_record(o, jsonb_build_object('id', cp.o_id,
          'starts_at', o.starts_at + make_interval(days => i), 'ends_at', o.ends_at + make_interval(days => i),
          'pause_starts_at', o.pause_starts_at + make_interval(days => i),
          'pause_ends_at', o.pause_ends_at + make_interval(days => i)))).*
from o0 o, cp;
insert into public.order_takes
select (jsonb_populate_record(k, jsonb_build_object('id', cp.k_id, 'order_id', cp.o_id))).*
from k0 k, cp;
-- (the take writer trigger writes both block visits of each copied take, as for a real take; BK-7)

select is((select count(*)::int from public.care_visits v join public.order_takes k on k.id = v.order_take_id
           where k.organization_id = pg_temp.org() and k.released_at is null and k.member_id = pg_temp.u('11')),
          122, 'fixture: 61 live takes of …11 with two block visits each');

-- 07:30 on the order day: block 1 is planned past its start (the only candidate); block 2 and all copies are not.
select set_config('navora.test_now', '2026-11-19 07:30:00+01', true);
create temp table c0 as select pg_temp.calls('order_member_step') as n;
create temp table r1 as select * from private.derived_exceptions_of(pg_temp.org(), array['take_member_dropped']);
create temp table c1 as select pg_temp.calls('order_member_step') - (select n from c0) as n;
select diag('SIG-JOB-COST: order_member_step calls for one take_member_dropped read with 122 live take visits, 1 candidate: '
            || (select n from c1));

select ok((select n from c1) >= 1, 'positive control: the counter sees order_member_step for the candidate visit');
select is((select count(*)::int from r1), 0, 'the candidate passes (step 4), so no take_member_dropped row: unchanged result');
select cmp_ok((select n from c1), '<=', 1::bigint,
  'criterion 4: order_member_step runs at most once per candidate take visit (1), not once per live take (61)');

-- Same bound through the scheduled evaluator path (evaluate_signals of organisation S, forced).
create temp table c2 as select pg_temp.calls('order_member_step') as n, pg_temp.calls('effective_exception_rules') as r;
select private.evaluate_signals('00000000-0000-4000-b000-000000000019', true);
select cmp_ok(pg_temp.calls('order_member_step') - (select n from c2), '<=', 1::bigint,
  'criterion 4: evaluate_signals(org S) calls order_member_step at most once per candidate take visit');
select cmp_ok(pg_temp.calls('effective_exception_rules') - (select r from c2), '<=', 3::bigint,
  'criterion 4: evaluate_signals(org S) reads the rules at most 3 times (main read, derived read, untaken threshold)');

select * from finish();
rollback;
