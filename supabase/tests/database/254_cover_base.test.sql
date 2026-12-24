-- COVER-BASE (po 2026-12-24 09:39, option A; contract docs/engineering/contract-drafts/COVER-BASE.md; migration 0246).
-- public.pilot_kpis: the cover base is every visit of the month with an «offered» OR an «accepted» row, so a visit a
-- neighbouring team took before any cover sync saw it open (AUT-435, CGR-413 (b) first case) is counted in
-- `cover_without_operations` and `cover_median_hours`. A visit with neither row stays outside (fact 4, a named limit).
-- The record says when its rows are written (CGR-413 (a)): column comment on cover_events.created_at.
--
-- Red first: P1 and P2 are red on the definition before 0246 (base 2 and 50.0 %; median base 1 and 14.0 h).
-- Fixture: own teams of seed organisation B (…012) and one synthetic nurse, so no seed visit or job row can reach the
-- asserted team rows. Everything runs in this transaction and is rolled back. Synthetic data only.
begin;
create extension if not exists pgtap with schema extensions;

select plan(15);

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;
create function pg_temp.kpi(p_kpi text, p_team uuid) returns jsonb language sql as $$
  select to_jsonb(k) from public.pilot_kpis((private.now() at time zone 'Europe/Zurich')::date) k
  where k.kpi = p_kpi and k.team_id is not distinct from p_team
$$;
-- Start of the fixture visits: the second day of this month, 10:00 Zurich (inside the month on every day it runs).
create function pg_temp.start_at() returns timestamptz language sql as $$
  select (date_trunc('month', (private.now() at time zone 'Europe/Zurich')::date)::date + 1 + time '10:00') at time zone 'Europe/Zurich'
$$;

-- Two own teams of org B: T1 (the asserted team) and T2 (another team of the same organisation).
insert into public.teams (organization_id, id, name, region, status) values
  ('00000000-0000-4000-b000-000000000012', 'c5e00000-0000-4000-8000-0000000000a1', 'Cover-Base T1', 'Basel-Stadt', 'active'),
  ('00000000-0000-4000-b000-000000000012', 'c5e00000-0000-4000-8000-0000000000a2', 'Cover-Base T2', 'Basel-Stadt', 'active');

-- A synthetic nurse of org B, member of T1 only, without a coordination role (R1).
insert into auth.users (id, aud, role, email) values
  ('c5e00000-0000-4000-8000-0000000000e1', 'authenticated', 'authenticated', 'cover-base-nurse.fixture@navora.test');
insert into public.organization_memberships (organization_id, user_id, role) values
  ('00000000-0000-4000-b000-000000000012', 'c5e00000-0000-4000-8000-0000000000e1', 'nurse');
insert into public.team_memberships (team_id, user_id, qualification) values
  ('c5e00000-0000-4000-8000-0000000000a1', 'c5e00000-0000-4000-8000-0000000000e1', 'registered_nurse');

-- Visits (all planned, created 5 days before the month, so each enters the 24 h offer window 24 h before its start):
--   v1 T1: «accepted» only (taken before any sync saw it open, AUT-435), 18 h before the start  → 6 h after entry
--   v2 T1: «offered» and «accepted», accepted 10 h before the start                              → 14 h after entry
--   v3 T1: «offered» and «expired», never accepted (uncovered)
--   v4 T1: neither row (fact 4: no sync saw it open; stays outside the base, a named limit)
--   v5 T2: «accepted» only (another team of the same organisation)
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, billable, status, created_at)
select '00000000-0000-4000-b000-000000000012', x.id, '00000000-0000-4000-a000-000000000251', x.team,
       date_trunc('month', (private.now() at time zone 'Europe/Zurich')::date)::date + 1, '10:00', false, 'planned',
       date_trunc('month', (private.now() at time zone 'Europe/Zurich')::date) - interval '5 days'
from (values ('c5e00000-0000-4000-8000-0000000000c1'::uuid, 'c5e00000-0000-4000-8000-0000000000a1'::uuid),
             ('c5e00000-0000-4000-8000-0000000000c2'::uuid, 'c5e00000-0000-4000-8000-0000000000a1'::uuid),
             ('c5e00000-0000-4000-8000-0000000000c3'::uuid, 'c5e00000-0000-4000-8000-0000000000a1'::uuid),
             ('c5e00000-0000-4000-8000-0000000000c4'::uuid, 'c5e00000-0000-4000-8000-0000000000a1'::uuid),
             ('c5e00000-0000-4000-8000-0000000000c5'::uuid, 'c5e00000-0000-4000-8000-0000000000a2'::uuid)) x(id, team);
insert into public.cover_events (organization_id, visit_id, kind, nurse_id, team_id, created_at)
select '00000000-0000-4000-b000-000000000012', x.id, x.kind, x.nurse, x.team, pg_temp.start_at() - x.before
from (values ('c5e00000-0000-4000-8000-0000000000c1'::uuid, 'accepted', '00000000-0000-4000-a000-000000000903'::uuid,
              '00000000-0000-4000-a000-000000000151'::uuid, interval '18 hours'),
             ('c5e00000-0000-4000-8000-0000000000c2'::uuid, 'offered', null::uuid, null::uuid, interval '23 hours'),
             ('c5e00000-0000-4000-8000-0000000000c2'::uuid, 'accepted', '00000000-0000-4000-a000-000000000903'::uuid,
              '00000000-0000-4000-a000-000000000151'::uuid, interval '10 hours'),
             ('c5e00000-0000-4000-8000-0000000000c3'::uuid, 'offered', null::uuid, null::uuid, interval '23 hours'),
             ('c5e00000-0000-4000-8000-0000000000c3'::uuid, 'expired', null::uuid, null::uuid, interval '2 hours'),
             ('c5e00000-0000-4000-8000-0000000000c5'::uuid, 'accepted', '00000000-0000-4000-a000-000000000903'::uuid,
              '00000000-0000-4000-a000-000000000151'::uuid, interval '12 hours')) x(id, kind, nurse, team, before);

-- Coordinator of org B (seed admin …903).
select pg_temp.act_as('00000000-0000-4000-a000-000000000903');
set local role authenticated;
-- P1 (red before 0246: base 2, value 50.0): the visit taken before any sync is in the base and counts as covered.
select is((pg_temp.kpi('cover_without_operations', 'c5e00000-0000-4000-8000-0000000000a1') ->> 'base')::int, 3,
  'P1: base = v1 («accepted» only), v2, v3; the visit taken before any sync is counted');
-- P2 (red before 0246: median base 1, value 14.0): v1 joins the time to cover; 6 h and 14 h → median 10 h.
select is((pg_temp.kpi('cover_median_hours', 'c5e00000-0000-4000-8000-0000000000a1') ->> 'base')::int, 2,
  'P2: time to cover counts v1 and v2');
-- P3: v2 has both rows and is counted once; v3 (offered, expired) stays in the base and not in the value (P4).
select is((select count(*)::int from public.pilot_kpis((private.now() at time zone 'Europe/Zurich')::date) k
           where k.kpi = 'cover_without_operations' and k.team_id = 'c5e00000-0000-4000-8000-0000000000a1'), 1,
  'P3: one cover row for the team, no double row from «offered or accepted»');
reset role;

-- pilot_kpis returns a team's values only from 3 performers of completed visits in the month (AN1 suppression); the
-- base is always returned. So give T1 three performers (as 032 does for team …151) and read the values. These
-- completed visits have no cover row and stay outside the cover base.
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, billable, status)
select '00000000-0000-4000-b000-000000000012', ('c5e00000-0000-4000-8000-0000000000d' || g)::uuid, '00000000-0000-4000-a000-000000000251',
       'c5e00000-0000-4000-8000-0000000000a1', date_trunc('month', (private.now() at time zone 'Europe/Zurich')::date)::date, '08:00', '09:00', false, 'completed'
from generate_series(1, 3) g;
insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, actor_id, occurred_at)
select '00000000-0000-4000-b000-000000000012', ('c5e00000-0000-4000-8000-0000000000d' || g)::uuid, 'c5e00000-0000-4000-8000-0000000000a1',
       e.t, e.f, e.s,
       (array['00000000-0000-4000-a000-000000000903', 'c5e00000-0000-4000-8000-0000000000f1', 'c5e00000-0000-4000-8000-0000000000f2'])[1 + g % 3]::uuid,
       date_trunc('month', (private.now() at time zone 'Europe/Zurich')::date) + e.at
from generate_series(1, 3) g
cross join (values ('departed', 'planned', 'on_the_way', interval '8 hours'),
                   ('started', 'on_the_way', 'started', interval '8 hours 15 minutes'),
                   ('completed', 'started', 'completed', interval '9 hours')) e(t, f, s, at);

select pg_temp.act_as('00000000-0000-4000-a000-000000000903');
set local role authenticated;
select is((pg_temp.kpi('cover_without_operations', 'c5e00000-0000-4000-8000-0000000000a1') ->> 'value')::numeric, 66.7::numeric,
  'P1: v1 and v2 covered without Operations, v3 not: 2 of 3 = 66.7 % (was 50.0 % of 2 without v1)');
select is((pg_temp.kpi('cover_median_hours', 'c5e00000-0000-4000-8000-0000000000a1') ->> 'value')::numeric, 10.0::numeric,
  'P2: time to cover from entering the window: 6 h (v1) and 14 h (v2) → median 10.0 h (was 14.0 h from v2 alone)');
select is((pg_temp.kpi('cover_without_operations', 'c5e00000-0000-4000-8000-0000000000a1') ->> 'base')::int, 3,
  'N1: v4 (neither row) is not in the base (fact 4, a named limit); completed visits without cover rows are not either');
select is((pg_temp.kpi('cover_without_operations', 'c5e00000-0000-4000-8000-0000000000a2') ->> 'base')::int, 1,
  'R1: T2 counts its own «accepted only» visit v5, not T1''s');
reset role;

-- R1 (permission): the nurse of T1 without a coordination role sees T1's cover row with v1, no T2 row, no
-- organisation row; a coordinator of another organisation sees no row of org B.
select pg_temp.act_as('c5e00000-0000-4000-8000-0000000000e1');
set local role authenticated;
select is((pg_temp.kpi('cover_without_operations', 'c5e00000-0000-4000-8000-0000000000a1') ->> 'base')::int, 3,
  'R1: a team member counts the visits of her own team, including the one taken before any sync');
select is((select count(*)::int from public.pilot_kpis((private.now() at time zone 'Europe/Zurich')::date) k
           where k.kpi like 'cover%' and k.team_id is distinct from 'c5e00000-0000-4000-8000-0000000000a1'), 0,
  'R1: no cover row of another team and no organisation cover row for a member without a coordination role');
reset role;
select pg_temp.act_as('00000000-0000-4000-a000-000000000905');
set local role authenticated;
select is((select count(*)::int from public.pilot_kpis((private.now() at time zone 'Europe/Zurich')::date) k
           where k.organization_id = '00000000-0000-4000-b000-000000000012'), 0,
  'R1: a coordinator of another organisation gets no row of org B');
reset role;

-- G1 (kept guards, TESTS 6): security definer, search_path '', stable, owner-only body, EXECUTE grants unchanged.
select ok((select p.prosecdef from pg_proc p where p.oid = 'public.pilot_kpis(date)'::regprocedure),
  'G1: pilot_kpis is security definer');
select ok((select 'search_path=""' = any(p.proconfig) from pg_proc p where p.oid = 'public.pilot_kpis(date)'::regprocedure),
  'G1: pilot_kpis keeps search_path = ''''');
select ok(has_function_privilege('authenticated', 'public.pilot_kpis(date)', 'execute')
          and not has_function_privilege('anon', 'public.pilot_kpis(date)', 'execute'),
  'G1: EXECUTE for authenticated, not for anon');
select ok((select pg_get_functiondef(p.oid) like '%private.access_ended(%' from pg_proc p where p.oid = 'public.pilot_kpis(date)'::regprocedure),
  'G1: the LEAVE1 access-end check is kept');

-- C1 (CGR-413 (a)): the record says when an «offered» or «expired» row is written.
select ok(col_description('public.cover_events'::regclass,
            (select attnum from pg_attribute where attrelid = 'public.cover_events'::regclass and attname = 'created_at'))
          like '%up to one job interval%',
  'C1: cover_events.created_at says an «offered» or «expired» row can be up to one job interval late');

select * from finish();
rollback;
