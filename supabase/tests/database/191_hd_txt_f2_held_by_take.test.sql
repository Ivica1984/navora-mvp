-- HD-TXT-F2 (PO brief docs/agents/briefs/HD-TXT-F2.md; `uxa` UXR-323; `cra` CLINICAL_GOVERNANCE 2026-11-29 answer 5;
-- migration 0194): `propose_day_plan` returns `held_by_take`, the number of the team's visits of that day it left out
-- because they belong to a take (they stay with the taking person, CR-266). Fixed, checkable rule; synthetic data; rolled
-- back. Same fixture shape as pgTAP 190: pinned clock Mon 2026-11-16 12:00 Europe/Zurich; split take Thu 2026-11-19
-- 07:00–11:30 und 16:00–20:00 of nurse …11 (two block visits, hers); open visits 08:00 and 12:00, one ordinary visit of
-- …12 at 14:00; …13 is an organisation member outside the team.
--   §1 precondition: take live, two block visits planned and hers.
--   §2 count: with «auch zugewiesene» `held_by_take` = 2, three lines (red before 0194: key missing).
--   §3 negative `cra` (proposal unchanged): the stored lines equal private.plan3_lines (same visits, same persons, the
--      function 0194 does not touch); no take visit is a line.
--   §4 negative `cra` (data minimisation): the answer has only the known keys; `held_by_take` is a bare number.
--   §5 boundaries: without «auch zugewiesene» nothing is left out (key absent); a day without a take: key absent, the
--      answer is exactly the 0116 keys; `nothing_open` carries the count when only take visits remain.
--   §6 rights: a caller outside the team is refused (42501) and gets no count; the count is per team and day.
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
create function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-4000-a191-0000000000' || n)::uuid $$;
create function pg_temp.us(n text) returns text language sql as $$ select pg_temp.u(n)::text $$;
create function pg_temp.inst() returns uuid language sql as $$ select '00000000-0000-4000-a000-0000000004c1'::uuid $$;
create function pg_temp.st() returns uuid language sql as $$ select '00000000-0000-4000-c191-000000000001'::uuid $$;
create function pg_temp.sp() returns uuid language sql as $$ select '00000000-0000-4000-c191-000000000003'::uuid $$;
create function pg_temp.team() returns uuid language sql as $$ select '00000000-0000-4000-b191-000000000001'::uuid $$;
create function pg_temp.org() returns uuid language sql as $$ select '00000000-0000-4000-b000-000000000019'::uuid $$;
create function pg_temp.c() returns uuid language sql as $$ select '00000000-0000-4000-c191-000000000101'::uuid $$;
create function pg_temp.k(n int) returns uuid language sql as $$
  select ('eeee0000-0000-4000-8191-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.v(n int) returns uuid language sql as $$
  select ('dddd0000-0000-4000-8191-' || lpad(n::text, 12, '0'))::uuid $$;
create temp table ids (k text primary key, id uuid);
grant all on ids to authenticated;
create function pg_temp.id(p_k text) returns uuid language sql as $$ select id from ids where k = p_k $$;

-- Fixture (synthetic), as the table owner; same shape as pgTAP 184 and 189 ---------------------------------------
insert into auth.users (id, aud, role, email)
  select pg_temp.u(n), 'authenticated', 'authenticated', 'hdtxtf2-' || n || '.fixture@navora.test'
  from unnest(array['11', '12', '13']) n;
insert into public.institution_stations (id, institution_id, name, sort) values (pg_temp.st(), pg_temp.inst(), 'Station Q', 1);
insert into public.institution_shift_types (id, institution_id, code, label, starts_at, block1_ends_at, block2_starts_at,
                                            ends_at, shift_class, sort) values
  (pg_temp.sp(), pg_temp.inst(), 'GQ', 'Geteilt Q', '07:00', '11:30', '16:00', '20:00', 'split', 1);
insert into public.institution_staffing_rules (institution_id, station_id, shift_type_id, required_total, required_grade,
                                               required_grade_count, example) values
  (pg_temp.inst(), pg_temp.st(), pg_temp.sp(), 1, 'nurse_hf_fh', 1, true);
insert into public.teams (organization_id, id, name, region, status, max_distance_km) values
  (pg_temp.org(), pg_temp.team(), 'Q Team', 'Basel-Landschaft', 'active', 10);
insert into public.team_service_postcodes (team_id, postcode) values (pg_temp.team(), '4102');
insert into public.organization_memberships (organization_id, user_id, role)
  select pg_temp.org(), pg_temp.u(n), 'nurse' from unnest(array['11', '12', '13']) n;
insert into public.team_memberships (team_id, user_id, qualification) values
  (pg_temp.team(), pg_temp.u('11'), 'registered_nurse'), (pg_temp.team(), pg_temp.u('12'), 'registered_nurse');
insert into public.member_qualification_evidence (organization_id, user_id, requirement, grade, state, synthetic, valid_until)
  select pg_temp.org(), pg_temp.u(n), 'grade', 'nurse_hf_fh', 'verified', true, null::date from unnest(array['11', '12', '13']) n
  union all  -- the matrix cell A1 × HF requires `practice_licence` (PROPOSED matrix, synthetic evidence only)
  select pg_temp.org(), pg_temp.u(n), 'practice_licence', null, 'verified', true, null from unnest(array['11', '12', '13']) n;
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

-- A second day without a take: one open visit on Fri 2026-11-20.
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, services_provided,
                                billable, status, planned_minutes_a, responsible_user_id)
values (pg_temp.org(), pg_temp.v(5), pg_temp.c(), pg_temp.team(), '2026-11-20', '09:00', '09:30', array['Grundpflege'],
        false, 'planned', 30, null);
create temp table pa as select * from private.plan3_lines(pg_temp.team(), '2026-11-19', true);

-- §1 Precondition ---------------------------------------------------------------------------------------------------
select is((select r ->> 'result' from t1) || '/' || (select count(*)::int from tv)::text || '/' ||
          (select count(*)::int from public.care_visits v where v.id in (select id from tv)
             and v.responsible_user_id = pg_temp.u('11') and v.status = 'planned')::text,
          'ok/2/2', '§1 precondition: she took the split order; its two block visits are planned and hers; the take is live');
select is(pg_temp.cmd(pg_temp.us('12'), format('select public.set_team_day_proposal(%L, true, %L)', pg_temp.team(),
            pg_temp.k(3))) #>> '{}', 'ok', '§1 a team member switches the day proposal on for the team');

-- §2 The count ------------------------------------------------------------------------------------------------------
create temp table pr as select pg_temp.cmd(pg_temp.us('12'), format('select public.propose_day_plan(%L, %L, true, %L)',
  pg_temp.team(), '2026-11-19', pg_temp.k(4))) as r;
select is((select r ->> 'result' || '/' || (r ->> 'lines') from pr), 'ok/3',
          '§2 propose_day_plan with «auch zugewiesene» succeeds with three lines');
select is((select (r -> 'held_by_take')::int from pr), 2,
          '§2 held_by_take = 2: the two block visits of her take were left out and are counted (red before 0194)');

-- §3 Negative (`cra`): the proposal is unchanged ------------------------------------------------------------------
create temp table st as
  select dl.visit_id, (s.proposed_value #>> '{}')::uuid as member_id
  from public.day_plan_lines dl join public.ai_suggestions s on s.id = dl.suggestion_id
  where dl.proposal_id = (select (r ->> 'proposal_id')::uuid from pr);
select set_eq('select visit_id, member_id from st', 'select visit_id, member_id from pa',
              '§3 the stored lines are exactly the proposer''s lines: same visits, same persons');
select is((select count(*)::int from st where visit_id in (select id from tv)), 0,
          '§3 no block visit of the take became a proposal line');
select is((select count(*)::int from public.care_visits v where v.id in (select id from tv)
             and v.responsible_user_id = pg_temp.u('11') and v.status = 'planned'), 2,
          '§3 the block visits are still hers and planned (the request writes no visit)');

-- §4 Negative (`cra`, CGR-137): only the number -----------------------------------------------------------------
select is((select array_agg(k order by k) from pr, jsonb_object_keys(r) k),
          array['held_by_take', 'lines', 'not_found', 'proposal_id', 'result'],
          '§4 the answer has only the known keys; nothing about the take beyond held_by_take');
select is((select jsonb_typeof(r -> 'held_by_take') from pr), 'number',
          '§4 held_by_take is a bare number: no person, take, order, client or time');

-- §5 Boundaries -----------------------------------------------------------------------------------------------------
create temp table pn as select pg_temp.cmd(pg_temp.us('12'), format('select public.propose_day_plan(%L, %L, false, %L)',
  pg_temp.team(), '2026-11-19', pg_temp.k(5))) as r;
select is((select (r ->> 'result') || '/' || (r ? 'held_by_take')::text from pn), 'ok/false',
          '§5 without «auch zugewiesene» the assigned block visits are not left out by the take: no held_by_take');
create temp table pd as select pg_temp.cmd(pg_temp.us('12'), format('select public.propose_day_plan(%L, %L, true, %L)',
  pg_temp.team(), '2026-11-20', pg_temp.k(6))) as r;
select is((select array_agg(k order by k) from pd, jsonb_object_keys(r) k),
          array['lines', 'not_found', 'proposal_id', 'result'],
          '§5 a day without a take: exactly the 0116 answer (held_by_take absent, read as 0)');
update public.care_visits set status = 'cancelled' where id in (pg_temp.v(1), pg_temp.v(3), pg_temp.v(4));
create temp table po as select pg_temp.cmd(pg_temp.us('12'), format('select public.propose_day_plan(%L, %L, true, %L)',
  pg_temp.team(), '2026-11-19', pg_temp.k(7))) as r;
select is((select (r ->> 'result') || '/' || (r ->> 'held_by_take') from po), 'nothing_open/2',
          '§5 only take visits left: nothing_open still says that two visits stay with the taking person');

-- §6 Rights ---------------------------------------------------------------------------------------------------------
select throws_ok(format('select pg_temp.cmd(%L, %L)', pg_temp.us('13'),
                 format('select public.propose_day_plan(%L, %L, true, %L)', pg_temp.team(), '2026-11-19', pg_temp.k(8))),
                 '42501', null, '§6 an organisation member outside the team is refused as before and gets no count');
-- The count is per team and day: move one block visit to the next day (as the owner, only to test the filter).
alter table public.care_visits disable trigger user;
update public.care_visits set visit_date = '2026-11-20'
  where id = (select v.id from public.care_visits v where v.id in (select id from tv) order by v.time_start limit 1);
alter table public.care_visits enable trigger user;
create temp table pc as select pg_temp.cmd(pg_temp.us('12'), format('select public.propose_day_plan(%L, %L, true, %L)',
  pg_temp.team(), '2026-11-19', pg_temp.k(9))) as r;
select is((select (r ->> 'result') || '/' || (r ->> 'held_by_take') from pc), 'nothing_open/1',
          '§6 the count reads only the asked day: one block visit left on 2026-11-19');
-- …and the other one to another team of the organisation (synthetic seed team), same day.
alter table public.care_visits disable trigger user;
update public.care_visits
  set team_id = (select t.id from public.teams t where t.organization_id = pg_temp.org() and t.id <> pg_temp.team()
                 order by t.id limit 1)
  where id in (select id from tv) and visit_date = '2026-11-19';
alter table public.care_visits enable trigger user;
create temp table pt as select pg_temp.cmd(pg_temp.us('12'), format('select public.propose_day_plan(%L, %L, true, %L)',
  pg_temp.team(), '2026-11-19', pg_temp.k(10))) as r;
select is((select (r ->> 'result') || '/' || (r ? 'held_by_take')::text from pt), 'nothing_open/false',
          '§6 the count reads only the asked team: a take visit of another team that day is not counted');

select * from finish();
rollback;
