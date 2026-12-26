-- HD-3s-F2-F1-F2 (founder order 2026-11-28; `aia` AUT-248, probes #1868 §4 and #1891; ADR-233; migration 0193):
-- «zugewiesene neu planen» never re-proposes the block visits of a live take. Before 0193, with p_include_assigned = true,
-- `private.plan3_lines` took every assigned planned visit as a proposal line (`private.plan3_visit_open`), the block
-- visits of her take included, and the confirm refused each such line with `not_open` (BK-E1B-A). Red on `a66ebb26`
-- (probe #1891: tests 2 and 3, ci db job 141070329009); green from 0193. Fixed, checkable rule; synthetic data; rolled
-- back. Pinned clock Mon 2026-11-16 12:00 Europe/Zurich; split take Thu 2026-11-19 07:00–11:30 und 16:00–20:00 of nurse
-- …11, primary nurse of the home-care case.
--   §1 precondition: take live, two block visits assigned to her; one ordinary visit of …12 at 14:00 (no take).
--   §2 with include_assigned, no block visit of a take is a proposal line (was red).
--   §3 guard of 0191 kept: with include_assigned, the 12:00 (pause) and 08:00 (block 1) open visits are not hers.
--   §4 boundaries: the ordinary assigned visit (no take) is still re-proposed; without include_assigned nothing changes.
--   §5 public path: a team member's `propose_day_plan` with include_assigned stores no line for a take visit; the
--      backstop is unchanged: a hand-made line for a block visit is still refused `not_open` and writes nothing.
--   §6 catalogue (TESTS 6): plan3_visit_open stays IMMUTABLE, not SECURITY DEFINER, empty search_path, no execute grant.
begin;
create extension if not exists pgtap with schema extensions;

select plan(15);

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
select set_config('navora.test_now', '2026-11-16 12:00:00+01', true);
create function pg_temp.lead() returns text language sql as $$ select '00000000-0000-4000-a000-0000000009e8' $$;
create function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-4000-a190-0000000000' || n)::uuid $$;
create function pg_temp.us(n text) returns text language sql as $$ select pg_temp.u(n)::text $$;
create function pg_temp.inst() returns uuid language sql as $$ select '00000000-0000-4000-a000-0000000004c1'::uuid $$;
create function pg_temp.st() returns uuid language sql as $$ select '00000000-0000-4000-c190-000000000001'::uuid $$;
create function pg_temp.sp() returns uuid language sql as $$ select '00000000-0000-4000-c190-000000000003'::uuid $$;
create function pg_temp.team() returns uuid language sql as $$ select '00000000-0000-4000-b190-000000000001'::uuid $$;
create function pg_temp.org() returns uuid language sql as $$ select '00000000-0000-4000-b000-000000000019'::uuid $$;
create function pg_temp.c() returns uuid language sql as $$ select '00000000-0000-4000-c190-000000000101'::uuid $$;
create function pg_temp.k(n int) returns uuid language sql as $$
  select ('eeee0000-0000-4000-8190-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.v(n int) returns uuid language sql as $$
  select ('dddd0000-0000-4000-8190-' || lpad(n::text, 12, '0'))::uuid $$;
create temp table ids (k text primary key, id uuid);
grant all on ids to authenticated;
create function pg_temp.id(p_k text) returns uuid language sql as $$ select id from ids where k = p_k $$;

-- Fixture (synthetic), as the table owner; same shape as pgTAP 184 and 189 ---------------------------------------
insert into auth.users (id, aud, role, email)
  select pg_temp.u(n), 'authenticated', 'authenticated', 'hd3sf2f1f2-' || n || '.fixture@navora.test'
  from unnest(array['11', '12']) n;
insert into public.institution_stations (id, institution_id, name, sort) values (pg_temp.st(), pg_temp.inst(), 'Station P', 1);
insert into public.institution_shift_types (id, institution_id, code, label, starts_at, block1_ends_at, block2_starts_at,
                                            ends_at, shift_class, sort) values
  (pg_temp.sp(), pg_temp.inst(), 'GP', 'Geteilt P', '07:00', '11:30', '16:00', '20:00', 'split', 1);
insert into public.institution_staffing_rules (institution_id, station_id, shift_type_id, required_total, required_grade,
                                               required_grade_count, example) values
  (pg_temp.inst(), pg_temp.st(), pg_temp.sp(), 1, 'nurse_hf_fh', 1, true);
insert into public.teams (organization_id, id, name, region, status, max_distance_km) values
  (pg_temp.org(), pg_temp.team(), 'P Team', 'Basel-Landschaft', 'active', 10);
insert into public.team_service_postcodes (team_id, postcode) values (pg_temp.team(), '4102');
insert into public.organization_memberships (organization_id, user_id, role)
  select pg_temp.org(), pg_temp.u(n), 'nurse' from unnest(array['11', '12']) n;
insert into public.team_memberships (team_id, user_id, qualification) values
  (pg_temp.team(), pg_temp.u('11'), 'registered_nurse'), (pg_temp.team(), pg_temp.u('12'), 'registered_nurse');
insert into public.member_qualification_evidence (organization_id, user_id, requirement, grade, state, synthetic, valid_until)
  select pg_temp.org(), pg_temp.u(n), 'grade', 'nurse_hf_fh', 'verified', true, null::date from unnest(array['11', '12']) n
  union all  -- the matrix cell A1 × HF requires `practice_licence` (PROPOSED matrix, synthetic evidence only)
  select pg_temp.org(), pg_temp.u(n), 'practice_licence', null, 'verified', true, null from unnest(array['11', '12']) n;
-- One home-care case (copy of the synthetic seed case …208); …11 is its primary nurse.
create temp table kc as select * from public.cases where id = '00000000-0000-4000-a000-000000000208';
insert into public.cases
select (jsonb_populate_record(k, jsonb_build_object('id', pg_temp.c(), 'organization_id', pg_temp.org(),
          'assigned_team_id', pg_temp.team(), 'auto_planning', false, 'primary_nurse_id', pg_temp.u('11'),
          'deputy_nurse_id', null, 'proposed_primary_nurse_id', null, 'previous_case_id', null,
          'source_partner_request_id', null))).*
from kc k;

-- The split order of the home, taken by …11.
create temp table g as select pg_temp.cmd(pg_temp.lead(), format('select public.institution_prepare_gap_order(%L, %L, %L, %L)',
  pg_temp.inst(), pg_temp.st(), pg_temp.sp(), '2026-11-19')) as r;
insert into ids select 'g1', (r ->> 'gap_order_id')::uuid from g;
insert into ids select 'o1', (pg_temp.cmd(pg_temp.lead(), format($q$select public.institution_send_gap_order(%L, '4102',
  'nurse_hf_fh', '{A1}', '{}', null, %L)$q$, pg_temp.id('g1'), pg_temp.k(1))) ->> 'order_id')::uuid;
select pg_temp.act_as(pg_temp.us('11'));
set local role authenticated;
create temp table t1 as select public.take_order(pg_temp.id('o1'), pg_temp.team(), pg_temp.u('11'), pg_temp.k(2)) as r;
reset role;
select pg_temp.as_owner();

-- Open visits of the case: 08:00 inside block 1, 12:00 in the pause; one ordinary visit at 14:00 assigned to …12.
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, services_provided,
                                billable, status, planned_minutes_a, responsible_user_id)
values (pg_temp.org(), pg_temp.v(1), pg_temp.c(), pg_temp.team(), '2026-11-19', '12:00', '12:30', array['Grundpflege'],
        false, 'planned', 30, null),
       (pg_temp.org(), pg_temp.v(3), pg_temp.c(), pg_temp.team(), '2026-11-19', '08:00', '08:30', array['Grundpflege'],
        false, 'planned', 30, null),
       (pg_temp.org(), pg_temp.v(4), pg_temp.c(), pg_temp.team(), '2026-11-19', '14:00', '14:30', array['Grundpflege'],
        false, 'planned', 30, pg_temp.u('12'));
create temp table tv as
  select v.id from public.care_visits v join public.order_takes t on t.id = v.order_take_id
  where t.order_id = pg_temp.id('o1') and t.released_at is null;
create temp table pa as select * from private.plan3_lines(pg_temp.team(), '2026-11-19', true);
create temp table pl as select * from private.plan3_lines(pg_temp.team(), '2026-11-19', false);

-- §1 Precondition ---------------------------------------------------------------------------------------------------
select is((select r ->> 'result' from t1) || '/' || (select count(*)::int from tv)::text || '/' ||
          (select count(*)::int from public.care_visits v where v.id in (select id from tv)
             and v.responsible_user_id = pg_temp.u('11') and v.status = 'planned')::text,
          'ok/2/2', '§1 precondition: she took the split order; its two block visits are planned and hers; the take is live');

-- §2 Block visits of a take are no proposal lines (red before 0193) -------------------------------------------------
select is((select count(*)::int from pa where visit_id in (select id from tv)), 0,
          '§2 with include_assigned no block visit of her take is a proposal line (the confirm would refuse it: not_open)');
select is((select count(*)::int from pa), 3,
          '§2 with include_assigned the proposer returns exactly the three visits without a take (08:00, 12:00, 14:00)');

-- §3 Guard of 0191 kept: the take window stays busy for her ---------------------------------------------------------
select isnt((select member_id from pa where visit_id = pg_temp.v(1)), pg_temp.u('11'),
            '§3 with include_assigned the 12:00 open visit (pause of her take) is not proposed for her');
select isnt((select member_id from pa where visit_id = pg_temp.v(3)), pg_temp.u('11'),
            '§3 with include_assigned the 08:00 open visit (block 1 of her take) is not proposed for her');

-- §4 Positive and negative boundaries -------------------------------------------------------------------------------
select is((select count(*)::int from pa where visit_id = pg_temp.v(4)), 1,
          '§4 with include_assigned the ordinary assigned visit (no take) is still re-proposed');
select is((select count(*)::int from pl where visit_id in (select id from tv)), 0,
          '§4 without include_assigned no block visit of her take is a proposal line');
select is((select count(*)::int from pl), 2,
          '§4 without include_assigned the proposer returns the two open visits only');

-- §5 Public path and the unchanged backstop ------------------------------------------------------------------------
select is(pg_temp.cmd(pg_temp.us('12'), format('select public.set_team_day_proposal(%L, true, %L)', pg_temp.team(),
            pg_temp.k(3))) #>> '{}', 'ok', '§5 a team member switches the day proposal on for the team');
create temp table pr as select pg_temp.cmd(pg_temp.us('12'), format('select public.propose_day_plan(%L, %L, true, %L)',
  pg_temp.team(), '2026-11-19', pg_temp.k(4))) as r;
select is((select r ->> 'result' from pr), 'ok', '§5 propose_day_plan with include_assigned succeeds');
select is((select count(*)::int || '/' || count(*) filter (where dl.visit_id in (select id from tv))::int
           from public.day_plan_lines dl
           where dl.team_id = pg_temp.team() and dl.plan_date = '2026-11-19' and dl.include_assigned),
          '3/0', '§5 it stores three lines, none for a block visit of her take');
create function pg_temp.take_line() returns public.ai_suggestions language plpgsql as $$
declare s public.ai_suggestions; b uuid := (select v.id from public.care_visits v where v.id in (select id from tv)
                                              order by v.time_start limit 1);
begin
  insert into public.ai_suggestions (proposal_id, organization_id, team_id, case_id, agent_key, agent_version, field,
                                     entity_type, entity_id, input_refs, proposed_value)
  values (gen_random_uuid(), pg_temp.org(), pg_temp.team(), pg_temp.c(), 'plan3_day_proposal', '1', 'responsible_user_id',
          'care_visits', b, jsonb_build_array(jsonb_build_object('table', 'care_visits', 'id', b)), to_jsonb(pg_temp.us('12')))
  returning * into s;
  return s;
end $$;
create temp table sb as select (pg_temp.take_line()).*;
select is((select private.aig1_apply(x, to_jsonb(pg_temp.us('12')), pg_temp.u('11')) from public.ai_suggestions x
            where x.id = (select id from sb)), 'not_open',
          '§5 regression: a hand-made line re-assigning a block visit of her take is still refused not_open (BK-E1B-A)');
select is((select count(*)::int from public.care_visits v where v.id in (select id from tv)
             and v.responsible_user_id = pg_temp.u('11') and v.status = 'planned'), 2,
          '§5 the refused line wrote nothing: both block visits are still hers and planned');

-- §6 Catalogue: the kept properties of plan3_visit_open (TESTS 6) ----------------------------------------------------
select is((select p.provolatile::text || '/' || p.prosecdef::text || '/' || coalesce(array_to_string(p.proconfig, ','), '-')
           from pg_proc p where p.oid = 'private.plan3_visit_open(public.care_visits, boolean)'::regprocedure),
          'i/false/search_path=""', '§6 plan3_visit_open: IMMUTABLE, not SECURITY DEFINER, empty search_path');
select ok(not has_function_privilege('anon', 'private.plan3_visit_open(public.care_visits, boolean)', 'execute')
          and not has_function_privilege('authenticated', 'private.plan3_visit_open(public.care_visits, boolean)', 'execute'),
          '§6 plan3_visit_open: no execute for anon or authenticated');

select * from finish();
rollback;
