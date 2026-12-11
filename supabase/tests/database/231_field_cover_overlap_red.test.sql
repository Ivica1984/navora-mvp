-- PROBE FIELD-COVER-OVERLAP (do not merge): characterization of CGR-354 (b) / PS-284 on the base. Since migration 0029
-- (COVER1 cover safety) `accept_cover` records the covering nurse in `covered_by` and leaves `responsible_user_id`
-- empty (D-3). The three readers of the member-overlap fact read `responsible_user_id` only, so a nurse who covers a
-- team-B visit 09:00-09:30 is reported «no overlap» for a team-A visit 09:15-09:45. The shift-take check
-- (0135, `order_member_step`) reads `responsible_user_id or covered_by`: two readings of «busy».
-- Expected on the base: cases 1-3 red (the gap), cases 4-6 green (controls). A fix makes 1-3 green and keeps 4-6.
-- Nothing here decides whether an overlap is refused or only shown: that is UNKNOWN for the Clinical Owner (D-27);
-- the fact stays yes/no only. pgTAP 111 still seeds a covered visit with `responsible_user_id` set (the 0028 model),
-- which the product no longer produces since 0029; that is why 111 stays green beside this gap.
-- All data synthetic; no AI service is called. Dormant on staging while `cover_enabled` is false (default).
-- Seed: Testorganisation A …011. Team A "Synth Team COVER-OVERLAP A", team B "… B", same organisation.
-- m1 (RN, team A only) covers a team-B visit; m3 (RN, team A) asks the pre-save fact.
begin;
create extension if not exists pgtap with schema extensions;

select plan(6);

select set_config('navora.test_now',
  (((private.now() at time zone 'Europe/Zurich')::date + time '10:00') at time zone 'Europe/Zurich')::text, true);
create temp table d0 as select (private.now() at time zone 'Europe/Zurich')::date as t;
create function pg_temp.t() returns date language sql stable as $$ select t from d0 $$;

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;
create function pg_temp.u(n text) returns uuid language sql immutable as $$
  select (case n when 'm1' then 'a2310000-0000-4000-a000-0000000000b1' when 'm3' then 'a2310000-0000-4000-a000-0000000000b3'
            end)::uuid
$$;
create function pg_temp.ta() returns uuid language sql immutable as $$ select 'a2310000-0000-4000-a000-000000000001'::uuid $$;
create function pg_temp.tb() returns uuid language sql immutable as $$ select 'a2310000-0000-4000-a000-000000000002'::uuid $$;
create function pg_temp.org() returns uuid language sql immutable as $$ select '00000000-0000-4000-b000-000000000011'::uuid $$;
create function pg_temp.c(n int) returns uuid language sql immutable as $$
  select ('a2310000-0000-4000-c000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.v(n int) returns uuid language sql immutable as $$
  select ('a2310000-0000-4000-d000-' || lpad(n::text, 12, '0'))::uuid $$;
-- The pre-save fact as a team-A member sees it (public, RLS context authenticated).
create function pg_temp.slot(p_asker text, p_visit int, p_member text) returns boolean language plpgsql as $$
declare r boolean;
begin
  perform pg_temp.act_as(pg_temp.u(p_asker)::text);
  execute 'set local role authenticated';
  select public.member_slot_overlap(null, pg_temp.v(p_visit), pg_temp.u(p_member), x.visit_date, x.time_start, x.time_end)
    into r from (select pg_temp.t() + 2 as visit_date,
                        (select time_start from public.care_visits where id = pg_temp.v(p_visit)) as time_start,
                        (select time_end from public.care_visits where id = pg_temp.v(p_visit)) as time_end) x;
  execute 'reset role';
  return r;
end $$;

-- Fixtures (as the table owner) ----------------------------------------------------------------------------------------------
insert into auth.users (id, email)
select pg_temp.u(n), 'cover-overlap-' || n || '@navora.test' from unnest(array['m1', 'm3']) n;
insert into public.organization_memberships (organization_id, user_id, role)
select pg_temp.org(), pg_temp.u(n), 'nurse' from unnest(array['m1', 'm3']) n;
insert into public.member_profiles (organization_id, user_id, display_name)
select pg_temp.org(), pg_temp.u(n), 'Synth ' || upper(n) from unnest(array['m1', 'm3']) n;
insert into public.teams (organization_id, id, name, region, status)
values (pg_temp.org(), pg_temp.ta(), 'Synth Team COVER-OVERLAP A', 'Bern Nord', 'active'),
       (pg_temp.org(), pg_temp.tb(), 'Synth Team COVER-OVERLAP B', 'Bern Nord', 'active');
insert into public.team_memberships (team_id, user_id, qualification)
select pg_temp.ta(), pg_temp.u(n), 'registered_nurse' from unnest(array['m1', 'm3']) n;
-- Cases: copies of the seeded case 208, no automatic planning. Case 1 in team A, case 9 in team B.
create temp table kc as select * from public.cases where id = '00000000-0000-4000-a000-000000000208';
insert into public.cases
select (jsonb_populate_record(k, jsonb_build_object('id', pg_temp.c(n), 'assigned_team_id',
          case when n = 9 then pg_temp.tb() else pg_temp.ta() end,
          'auto_planning', false, 'primary_nurse_id', null, 'deputy_nurse_id', null,
          'proposed_primary_nurse_id', null))).*
from kc k, unnest(array[1, 9]) n;
create function pg_temp.mk(n int, k int, team uuid, s time, e time, resp text) returns void language sql as $$
  insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, services_provided,
                                  billable, status, planned_minutes_a, planned_minutes_b, responsible_user_id)
  values (pg_temp.org(), pg_temp.v(n), pg_temp.c(k), team, pg_temp.t() + 2, s, e, array['Grundpflege'], false, 'planned',
          30, 0, pg_temp.u(resp)) $$;
-- Team B on D: VB 09:00-09:30 covered by m1 as accept_cover leaves it since 0029 (covered_by, cover_team_id; the
-- responsible member stays empty; team stays B).
select pg_temp.mk(101, 9, pg_temp.tb(), '09:00', '09:30', null);
update public.care_visits set covered_by = pg_temp.u('m1'), covered_at = now(), cover_team_id = pg_temp.ta()
where id = pg_temp.v(101);
-- Team A on D: VA1 09:15-09:45 open (overlaps the cover); VA2 10:00-10:30 open (no overlap);
-- VA3 13:00-13:30 of m1 by hand; VA4 13:15-13:45 open (overlaps her own visit, control).
select pg_temp.mk(1, 1, pg_temp.ta(), '09:15', '09:45', null);
select pg_temp.mk(2, 1, pg_temp.ta(), '10:00', '10:30', null);
select pg_temp.mk(3, 1, pg_temp.ta(), '13:00', '13:30', 'm1');
select pg_temp.mk(4, 1, pg_temp.ta(), '13:15', '13:45', null);

-- The gap (red on the base) -------------------------------------------------------------------------------------------------
select is(private.visit_overlap_fact(pg_temp.v(1), pg_temp.u('m1')), true,
  'CGR-354 (b): visit_overlap_fact counts a visit she covers for team B (covered_by) as busy for a team-A visit at that time');
select is(private.member_visit_overlap(pg_temp.v(1), pg_temp.u('m1')), true,
  'CGR-354 (b): member_visit_overlap (hand paths, PLAN3 confirm) reports the overlap with her covered visit');
select is(pg_temp.slot('m3', 1, 'm1'), true,
  'CGR-354 (b): member_slot_overlap (pre-save fact for a team-A member) reports the overlap with her covered visit');

-- Controls (green on the base, must stay green) -----------------------------------------------------------------------------
select is(private.visit_overlap_fact(pg_temp.v(4), pg_temp.u('m1')), true,
  'control: her own responsible visit 13:00-13:30 counts as busy for 13:15-13:45');
select is(private.visit_overlap_fact(pg_temp.v(2), pg_temp.u('m1')), false,
  'control: a visit after the covered one (10:00-10:30) is not an overlap');
select is(pg_temp.slot('m3', 2, 'm1'), false,
  'control: the pre-save fact is no for the non-overlapping slot');

select * from finish();
rollback;
