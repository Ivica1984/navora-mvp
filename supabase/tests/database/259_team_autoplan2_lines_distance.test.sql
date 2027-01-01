-- TEAM-AUTOPLAN-2 W2 + W3 + W4 (founder FE-175, 2026-12-30; contract draft
-- docs/engineering/contract-drafts/TEAM-AUTOPLAN-2.md; migration 20261021000251). private.plan3_lines gives each
-- candidate `km`: the synthetic distance (public.postcode_distances, seed grid) between the case postcode of her
-- previous visit of the day IN THIS TEAM (assigned before the run, or proposed earlier in the same greedy run, start
-- strictly before) and this visit's case postcode. The chooser (0250, pgTAP 258) uses it only to break an exact tie
-- inside tiers 3 and 4 after the existing keys. The label decided_by_distance is stored on day_plan_lines and read by
-- public.day_plan; it is true only when km decided, never a km figure.
-- Expected red on the 0250 head (reasoned, not shown in CI): plan3_lines passes no km there and has no
-- decided_by_distance column, so D1 and D5 pick the smaller member id and the label asserts cannot run.
-- (D1) tier 4, equal load: the colleague whose previous visit is nearer is proposed, labelled.
-- (D2) another team's visit is never her «previous visit» here (it would be nearer), ABS1-N1 principle.
-- (D3) no case postcode on the visit: no km, member id as before, no label (W4: nothing fails or blocks).
-- (D4) an unlisted postcode gives null km and is not a failure: every line is found.
-- (D5) greedy run: a line proposed earlier in the same run is her previous visit for a later visit.
-- (D6) visits at the same start: no label (the other candidate fails on overlap, km decided nothing).
-- (P1-P4) propose_day_plan stores the label, day_plan returns it to a team member, the night run keeps both lines
--         unchanged (AUT-322: 0 written, 0 closed), and the column refuses false (true or null only).
-- Synthetic data only (Testorganisation A, synthetic teams and members, seed postcodes); pinned clock; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(16);

-- Pinned clock (DST1 pattern): 10:00 Zurich today = day T.
select set_config('navora.test_now',
  (((private.now() at time zone 'Europe/Zurich')::date + time '10:00') at time zone 'Europe/Zurich')::text, true);
create temp table d0 as select (private.now() at time zone 'Europe/Zurich')::date as t;
create function pg_temp.t() returns date language sql stable as $$ select t from d0 $$;

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid::text, true);
$$;
create function pg_temp.cmd(p_user uuid, p_sql text) returns jsonb language plpgsql as $$
declare r jsonb;
begin
  perform pg_temp.act_as(p_user);
  execute 'set local role authenticated';
  execute format('select to_jsonb(x) from (%s) s(x)', p_sql) into r;
  execute 'reset role';
  return r;
end $$;
create function pg_temp.res(p_user uuid, p_sql text) returns text language sql as $$
  select coalesce(r ->> 'result', r #>> '{}') from (select pg_temp.cmd(p_user, p_sql) as r) s $$;
create function pg_temp.m(n int) returns uuid language sql immutable as $$
  select ('a2590000-0000-4000-a000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.admin() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-000000000905'::uuid $$;
create function pg_temp.org() returns uuid language sql immutable as $$ select '00000000-0000-4000-b000-000000000011'::uuid $$;
create function pg_temp.team() returns uuid language sql immutable as $$ select 'a2590000-0000-4000-b000-000000000001'::uuid $$;
create function pg_temp.team2() returns uuid language sql immutable as $$ select 'a2590000-0000-4000-b000-000000000002'::uuid $$;
create function pg_temp.k(n int) returns uuid language sql immutable as $$
  select ('a2591000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.c(n int) returns uuid language sql immutable as $$
  select ('a2590000-0000-4000-c000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.v(n int) returns uuid language sql immutable as $$
  select ('a2590000-0000-4000-d000-' || lpad(n::text, 12, '0'))::uuid $$;
-- One line of plan3_lines for a visit: [member n or null, decided_by_distance].
create function pg_temp.line(p_day int, p_visit int) returns jsonb language sql as $$
  select jsonb_build_array((select n from generate_series(1, 3) n where pg_temp.m(n) = l.member_id), l.decided_by_distance)
  from private.plan3_lines(pg_temp.team(), pg_temp.t() + p_day, false) l where l.visit_id = pg_temp.v(p_visit) $$;

-- Fixtures (as the table owner) ----------------------------------------------------------------------------------------------
insert into auth.users (id, email)
select pg_temp.m(n), 'team-autoplan2-259-' || n || '@navora.test' from generate_series(1, 3) n;
insert into public.organization_memberships (organization_id, user_id, role)
select pg_temp.org(), pg_temp.m(n), 'nurse' from generate_series(1, 3) n;
insert into public.member_profiles (organization_id, user_id, display_name)
select pg_temp.org(), pg_temp.m(n), 'Synth W' || n from generate_series(1, 3) n;
insert into public.teams (organization_id, id, name, region, status) values
  (pg_temp.org(), pg_temp.team(), 'Synth Team TEAM-AUTOPLAN-2', 'Basel-Stadt', 'active'),
  (pg_temp.org(), pg_temp.team2(), 'Synth Team TEAM-AUTOPLAN-2 other', 'Basel-Stadt', 'active');
insert into public.team_memberships (team_id, user_id, qualification)
select pg_temp.team(), pg_temp.m(n), 'registered_nurse' from generate_series(1, 3) n;
insert into public.team_memberships (team_id, user_id, qualification)
values (pg_temp.team2(), pg_temp.m(1), 'registered_nurse');
-- Cases: copies of the seeded case 208, no automatic planning, no primary nurse or deputy (tier 4 throughout), each with
-- its own postcode: c1 4410 (Liestal), c2 9999 (not listed), c3 4051, c4 4052, c5 none; c6 4052 in the other team.
create temp table kc as select * from public.cases where id = '00000000-0000-4000-a000-000000000208';
insert into public.cases
select (jsonb_populate_record(k, jsonb_build_object('id', pg_temp.c(n),
          'assigned_team_id', case when n = 6 then pg_temp.team2() else pg_temp.team() end,
          'auto_planning', false, 'primary_nurse_id', null, 'deputy_nurse_id', null, 'proposed_primary_nurse_id', null,
          'plz', case n when 1 then '4410' when 2 then '9999' when 3 then '4051' when 4 then '4052' when 6 then '4052' end))).*
from kc k, generate_series(1, 6) n;
-- Visits, 30 A minutes each. Day +1: assigned 08:00 m1 at c1 (4410), m2 at c2 (9999), m3 at c3 (4051); m1 also 09:00 in
-- the other team at c6 (4052); open v11 10:00 at c4 (4052) and v12 14:00 at c5 (no postcode).
-- Day +2: m3 busy 05:00-21:00 (assigned, c3); open v21 08:00 at c3 (4051), v22 08:00 at c1 (4410), v23 10:00 at c1.
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, services_provided,
                                billable, status, planned_minutes_a, planned_minutes_b, responsible_user_id)
select pg_temp.org(), pg_temp.v(x.n), pg_temp.c(x.c), case when x.c = 6 then pg_temp.team2() else pg_temp.team() end,
       pg_temp.t() + x.d, x.s::time, x.e::time, array['Grundpflege'], false, 'planned', 30, 0,
       case when x.who is null then null else pg_temp.m(x.who) end
from (values (1, 1, 1, '08:00', '08:30', 1), (2, 1, 2, '08:00', '08:30', 2), (3, 1, 3, '08:00', '08:30', 3),
             (4, 1, 6, '09:00', '09:30', 1),
             (11, 1, 4, '10:00', '10:30', null), (12, 1, 5, '14:00', '14:30', null),
             (20, 2, 3, '05:00', '21:00', 3),
             (21, 2, 3, '08:00', '08:30', null), (22, 2, 1, '08:00', '08:30', null), (23, 2, 1, '10:00', '10:30', null))
     as x(n, d, c, s, e, who);

-- Day +1 -------------------------------------------------------------------------------------------------------------------
select is(pg_temp.line(1, 11), '[3, true]'::jsonb,
  'D1 tier 4, equal load: m3 (previous visit 4051, nearer to 4052) beats m1 (4410) and m2 (unlisted), labelled');
select ok((select (d.distance_km < x.distance_km)
           from public.postcode_distances d, public.postcode_distances x
           where d.from_postcode = '4051' and d.to_postcode = '4052' and x.from_postcode = '4410' and x.to_postcode = '4052'),
  'D1 fixture check: the seed distance 4051-4052 is shorter than 4410-4052');
select is((select n from generate_series(1, 3) n
           where pg_temp.m(n) = (select l.member_id from private.plan3_lines(pg_temp.team(), pg_temp.t() + 1, false) l
                                 where l.visit_id = pg_temp.v(11))), 3,
  'D2 m1''s 09:00 visit in the other team (at 4052 itself) is not her previous visit here');
select is(pg_temp.line(1, 12), '[1, null]'::jsonb,
  'D3 a visit without a case postcode: no km, the member id decides as before, no label');
select is((select count(*)::int from private.plan3_lines(pg_temp.team(), pg_temp.t() + 1, false) l where l.member_id is null), 0,
  'D4 an unlisted postcode (9999) gives no km and fails nobody: every line of day +1 is found');

-- Day +2 (greedy) ----------------------------------------------------------------------------------------------------------
select is(pg_temp.line(2, 21), '[1, null]'::jsonb, 'D5 setup: v21 08:00 goes to m1 (equal load, no previous visit), no label');
select is(pg_temp.line(2, 22), '[2, null]'::jsonb,
  'D6 v22 08:00: m1 overlaps, m3 is busy, so m2 without a label (km decided nothing)');
select is(pg_temp.line(2, 23), '[2, true]'::jsonb,
  'D5 v23 10:00 at 4410: m2 (proposed v22 at 4410 earlier in this run) beats m1 (v21 at 4051), labelled');

-- Through the request, the reader and the night run ------------------------------------------------------------------------
select is(pg_temp.res(pg_temp.admin(), format('select public.set_agent_state(%L, %L, true, 50, 20, 7, %L)', pg_temp.org(),
            'plan3_day_proposal', pg_temp.k(1))), 'ok', 'P setup: the administrator switches the agent on');
select is(pg_temp.res(pg_temp.m(1), format('select public.set_team_day_proposal(%L, true, %L)', pg_temp.team(), pg_temp.k(2))),
  'ok', 'P setup: a member switches the team''s day proposal on');
select is(pg_temp.res(pg_temp.m(1), format('select public.propose_day_plan(%L, %L, false, %L)', pg_temp.team(),
            pg_temp.t() + 1, pg_temp.k(3))), 'ok', 'P1 the day +1 proposal is written');
select is((select jsonb_agg(jsonb_build_array(right(dl.visit_id::text, 2), dl.decided_by_distance) order by dl.visit_id)
           from public.day_plan_lines dl where dl.team_id = pg_temp.team() and dl.plan_date = pg_temp.t() + 1),
          '[["11", true], ["12", null]]'::jsonb,
  'P1 day_plan_lines stores the label on v11 only');
create temp table rd as
select pg_temp.cmd(pg_temp.m(2), format(
  'select coalesce(jsonb_agg(jsonb_build_array(right(x.visit_id::text, 2), x.decided_by_distance) order by x.visit_id), ''[]'')
   from public.day_plan(%L, %L) x', pg_temp.team(), pg_temp.t() + 1)) as r;
select is((select r from rd), '[["11", true], ["12", false]]'::jsonb,
  'P2 public.day_plan gives a team member the label (true on v11, false on v12), no km figure');
select set_config('request.jwt.claims', '', true), set_config('request.jwt.claim.sub', '', true);
select is((private.plan3_propose(pg_temp.team(), pg_temp.t() + 1, false, 'night') - 'proposal_id'),
          '{"result": "ok", "lines": 0, "not_found": 0, "kept": 2, "closed": 0}'::jsonb,
  'P3 the night run keeps both lines with their label (AUT-322: 0 written, 0 closed)');
select throws_ok(format(
  $q$insert into public.day_plan_lines (suggestion_id, proposal_id, organization_id, team_id, visit_id, plan_date,
                                        include_assigned, reason, decided_by_distance)
     select gen_random_uuid(), gen_random_uuid(), %L, %L, %L, %L, false, 'free_capacity', false$q$,
  pg_temp.org(), pg_temp.team(), pg_temp.v(11), pg_temp.t() + 1), '23514',
  'new row for relation "day_plan_lines" violates check constraint "day_plan_lines_decided_by_distance_true"',
  'P4 the column holds true or null only (false refused by its check)');
select is((select atttypid::regtype::text from pg_attribute
           where attrelid = 'public.day_plan_lines'::regclass and attname = 'decided_by_distance' and not attisdropped),
  'boolean', 'P4 the label is a boolean column; no distance figure is stored');

select * from finish();
rollback;
