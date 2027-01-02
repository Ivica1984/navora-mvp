-- READ-COST-PAA step 1 (brief docs/agents/briefs/READ-COST-PAA.md, approved by po 2026-12-29 10:39; red probe #3066;
-- migration 20261021000249).
-- private.plan3_lines read three member-level facts once per member x visit pair: may_perform_visit(team, member, 0,
-- false), adm2_in_contract(org, member, day) and, inside private.qual_may_perform_in, the member's LEAVE1 answer. None
-- depends on the visit. Now they are read once per member and call; QUAL1-10 runs through its one body
-- private.qual_may_perform_in_on with the caller's LEAVE1 answer (FIELD-57014c-C4 contract). No rule changes.
-- Red first: on recovery/main 6b3558be the E2 cases fail (may_perform_visit 480 and qual_may_perform_in 456 calls for
-- one day of 40 members x 12 visits); E1, N1-N4, C1 and G1 are green there and must stay green.
--
-- What it proves:
-- (E1) Equality: a frozen copy of the previous plan3_lines (private.plan3_lines_paa_before, created here, rolled back)
--      and the new one give the same rows, in the same order, for each day +1..+7 of a 40-member team with 12 open
--      visits a day (84; the probe's scaled case), and for day +1 with "auch zugewiesene" (include_assigned).
--      The team holds one member with an ended access (LEAVE1, m37), one outside her contract (ADM2, m38), one care
--      assistant without the qualification for the visits with B minutes (QUAL1-10 / J3, m39) and one already busy the
--      whole day (assigned visit, m36); on day +7 everybody else is absent, so lines without a member occur.
-- (N1-N4) Negative: in the new rows none of the four is ever proposed where her limit holds; positive control: m39
--      is proposed for visits without B minutes.
-- (E2) Cost (counted, no wall clock asserted): one new plan3_lines call for day +1 calls may_perform_visit and
--      adm2_in_contract once per member (40) and private.qual_may_perform_in never; positive control: the one QUAL1-10
--      body private.qual_may_perform_in_on still runs once per pair that reaches it (38 x 12). Wall times via diag().
-- (C1) Confirmation unchanged: after a proposal, the proposed member's access ends; confirm_suggestion refuses the
--      line (not_qualified, the re-check on the locked visit row in aig1_apply_visit_responsible) and the visit stays
--      unassigned.
-- (G1) Kept guards: security definer, stable, search_path '', EXECUTE for no app role and not for public.
-- Deterministic: call counts from pg_stat_xact_user_functions (track_functions = all, asserted first, as pgTAP 233,
-- 255). Pinned clock. Synthetic data only (Testorganisation A, synthetic team and members); rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(25);

set local statement_timeout = '300s';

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
  select ('a2570000-0000-4000-a000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.admin() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-000000000905'::uuid $$;
create function pg_temp.team() returns uuid language sql immutable as $$ select 'a2570000-0000-4000-b000-000000000001'::uuid $$;
create function pg_temp.org() returns uuid language sql immutable as $$ select '00000000-0000-4000-b000-000000000011'::uuid $$;
create function pg_temp.k(n int) returns uuid language sql immutable as $$
  select ('a2571000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.c(n int) returns uuid language sql immutable as $$
  select ('a2570000-0000-4000-c000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.v(n int) returns uuid language sql immutable as $$
  select ('a2570000-0000-4000-d000-' || lpad(n::text, 12, '0'))::uuid $$;

-- The previous plan3_lines, frozen (recovery/main 6b3558be, supabase/schema/functions/private.plan3_lines.sql), under
-- its own name. Created by the test owner inside this transaction; rolled back with it.
CREATE OR REPLACE FUNCTION private.plan3_lines_paa_before(p_team uuid, p_date date, p_include_assigned boolean)
 RETURNS TABLE(visit_id uuid, case_id uuid, member_id uuid, reason text, known_visits integer, not_found_reason text, assigned_before uuid)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  org   uuid := private.team_organization(p_team);
  today date := (private.at_zurich(private.now()))::date;
  mem   uuid[];
  lod   integer[] := '{}';
  bus   tstzmultirange[] := '{}';
  v     public.care_visits%rowtype;
  pn    uuid;
  dp    uuid;
  rng   tstzrange;
  cands jsonb;
  pick  jsonb;
  f     text;
  k     integer;
  i     integer;
  m     uuid;
begin
  select coalesce(array_agg(tm.user_id order by tm.user_id::text), '{}') into mem
  from public.team_memberships tm where tm.team_id = p_team;
  -- Each member's day before the run: the team's visits of that day assigned to her that are not re-proposed now
  -- (load and busy time), plus, for the busy time only, her visits of that day in every other team (PLAN3-14 (1)).
  for i in 1 .. cardinality(mem) loop
    lod[i] := (select coalesce(sum(private.plan3_visit_minutes(x)), 0)::int
               from public.care_visits x
               where x.team_id = p_team and x.visit_date = p_date and x.status <> 'cancelled'
                 and x.responsible_user_id = mem[i] and not private.plan3_visit_open_run(x, p_include_assigned));
    bus[i] := (select coalesce(range_agg(private.visit_interval(x)), '{}'::tstzmultirange)
               from public.care_visits x
               where x.team_id = p_team and x.visit_date = p_date and x.status <> 'cancelled'
                 and x.responsible_user_id = mem[i] and not private.plan3_visit_open_run(x, p_include_assigned))
              + private.plan3_other_team_busy(org, mem[i], p_date, p_team);
  end loop;

  for v in
    select x.* from public.care_visits x
    where x.team_id = p_team and x.visit_date = p_date and private.plan3_visit_open_run(x, p_include_assigned)
    order by x.time_start nulls last, x.time_end nulls last, x.id::text
  loop
    select c.primary_nurse_id, c.deputy_nurse_id into pn, dp from public.cases c where c.id = v.case_id;
    rng := private.visit_interval(v);
    cands := '[]'::jsonb;
    for i in 1 .. cardinality(mem) loop
      f := case
        when not private.may_perform_visit(p_team, mem[i], 0, false)
             or not private.adm2_in_contract(org, mem[i], v.visit_date) then 'not_active'
        when not private.qual_may_perform_in(v.id, p_team, mem[i]) /* QUAL1-10 */ then 'needs_rn'
        when private.member_absent_during(p_team, mem[i], lower(rng), upper(rng)) then 'absent'
        when bus[i] && rng then 'overlap'
        -- HD-3s-F2-F1-F1 (`cra` CGR-291, ADR-230): the window of her live take counts as busy, pause included, through
        -- the one rule source of the hand path (member_take_window). A take never blocks its own block visits
        -- (v.order_take_id). Same reason as the confirm-time check (plan3_confirm_overlaps -> member_visit_overlap).
        when private.member_take_window(mem[i], rng, v.order_take_id) is not null then 'overlap'
      end;
      k := 0;
      if f is null then
        -- Completed visits to this client in the last 90 days whose performer (first start event, F6) is she.
        select count(*)::int into k from public.care_visits h
        where h.case_id = v.case_id and h.team_id = p_team and h.status = 'completed'
          and h.visit_date between today - 90 and today and private.visit_performer(h.id) = mem[i];
      end if;
      cands := cands || jsonb_build_array(jsonb_build_object('id', mem[i], 'fail', f, 'known', k, 'load', lod[i]));
    end loop;
    pick := private.plan3_choose(cands, pn, dp);
    m := (pick ->> 'member')::uuid;
    if m is not null then
      i := array_position(mem, m);
      lod[i] := lod[i] + private.plan3_visit_minutes(v);
      bus[i] := bus[i] + tstzmultirange(rng);
    end if;
    visit_id := v.id;
    case_id := v.case_id;
    member_id := m;
    reason := pick ->> 'reason';
    known_visits := case when m is null then null else (pick ->> 'known')::int end;
    not_found_reason := pick ->> 'not_found_reason';
    assigned_before := v.responsible_user_id;
    return next;
  end loop;
end;
$function$;

-- Fixtures (as the table owner) ----------------------------------------------------------------------------------------------
insert into auth.users (id, email)
select pg_temp.m(n), 'read-cost-paa-257-' || n || '@navora.test' from generate_series(1, 40) n;
insert into public.organization_memberships (organization_id, user_id, role)
select pg_temp.org(), pg_temp.m(n), 'nurse' from generate_series(1, 40) n;
insert into public.member_profiles (organization_id, user_id, display_name)
select pg_temp.org(), pg_temp.m(n), 'Synth P' || n from generate_series(1, 40) n;
insert into public.teams (organization_id, id, name, region, status)
values (pg_temp.org(), pg_temp.team(), 'Synth Team READ-COST-PAA', 'Bern Nord', 'active');
insert into public.team_memberships (team_id, user_id, qualification)
select pg_temp.team(), pg_temp.m(n), case n when 39 then 'care_assistant' else 'registered_nurse' end
from generate_series(1, 40) n;
-- m37: access ended (LEAVE1). m38: contract ended today, so outside it on +1..+7 while her access is still open (ADM2).
insert into public.member_access_events (organization_id, user_id, kind, reason_code, actor_id)
values (pg_temp.org(), pg_temp.m(37), 'ended', 'access_withdrawn', pg_temp.admin());
insert into public.member_contract_events (organization_id, user_id, start_date, end_date, actor_id)
values (pg_temp.org(), pg_temp.m(38), pg_temp.t() - 100, pg_temp.t(), pg_temp.admin());
-- Cases: copies of the seeded case 208 in the synthetic team, no automatic planning. K1 primary m01, deputy m02;
-- K2 primary m03; K3 none.
create temp table kc as select * from public.cases where id = '00000000-0000-4000-a000-000000000208';
insert into public.cases
select (jsonb_populate_record(k, jsonb_build_object('id', pg_temp.c(n), 'assigned_team_id', pg_temp.team(),
          'auto_planning', false, 'primary_nurse_id', case n when 1 then pg_temp.m(1) when 2 then pg_temp.m(3) end,
          'deputy_nurse_id', case when n = 1 then pg_temp.m(2) end, 'proposed_primary_nurse_id', null))).*
from kc k, generate_series(1, 3) n;
-- 84 open visits: days +1..+7, 12 slots a day (06:00 + slot hours, 30 min), slot 1 with B minutes (RN only).
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, services_provided,
                                billable, status, planned_minutes_a, planned_minutes_b, responsible_user_id)
select pg_temp.org(), pg_temp.v(d * 100 + s), pg_temp.c(s % 3 + 1), pg_temp.team(), pg_temp.t() + d,
       time '06:00' + make_interval(hours => s - 1), time '06:30' + make_interval(hours => s - 1), array['Grundpflege'],
       false, 'planned', case when s = 1 then 0 else 30 end, case when s = 1 then 30 else 0 end, null
from generate_series(1, 7) d, generate_series(1, 12) s;
-- m36: busy the whole day +1..+7 (one assigned visit 05:00-21:00, not re-proposed without "auch zugewiesene").
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, services_provided,
                                billable, status, planned_minutes_a, planned_minutes_b, responsible_user_id)
select pg_temp.org(), pg_temp.v(d * 100 + 99), pg_temp.c(3), pg_temp.team(), pg_temp.t() + d, '05:00', '21:00',
       array['Grundpflege'], false, 'planned', 30, 0, pg_temp.m(36)
from generate_series(1, 7) d;
-- Day +7: everybody absent except m37, m38 and m39, so only m39 may take visits, and the B visit finds nobody.
insert into public.member_absences (organization_id, team_id, user_id, starts_at, ends_at, recorded_by)
select pg_temp.org(), pg_temp.team(), pg_temp.m(n), private.at_zurich(pg_temp.t() + 7 + time '00:00'),
       private.at_zurich(pg_temp.t() + 8 + time '00:00'), pg_temp.m(n)
from generate_series(1, 40) n where n not in (37, 38, 39);

select is(current_setting('track_functions'), 'all', 'the db job sets track_functions = all, so the call counts below measure');

-- (E1) Equality, old against new ----------------------------------------------------------------------------------------------
create function pg_temp.old_rows(p_day int, p_incl boolean) returns jsonb language sql as $$
  select coalesce(jsonb_agg(to_jsonb(l) order by o), '[]')
  from private.plan3_lines_paa_before(pg_temp.team(), pg_temp.t() + p_day, p_incl) with ordinality l(visit_id, case_id,
       member_id, reason, known_visits, not_found_reason, assigned_before, o) $$;
-- TEAM-AUTOPLAN-2 (0251): plan3_lines gained decided_by_distance after the frozen copy; it is named here so that the
-- ordinality stays `o`, and left out of the row compared with the frozen copy (which has no such column).
create function pg_temp.new_rows(p_day int, p_incl boolean) returns jsonb language sql as $$
  select coalesce(jsonb_agg(to_jsonb(l) - 'decided_by_distance' order by o), '[]')
  from private.plan3_lines(pg_temp.team(), pg_temp.t() + p_day, p_incl) with ordinality l(visit_id, case_id,
       member_id, reason, known_visits, not_found_reason, assigned_before, decided_by_distance, o) $$;
create temp table eq (d int, incl boolean, old_rows jsonb, new_rows jsonb, old_ms numeric, new_ms numeric);
create function pg_temp.compare(p_day int, p_incl boolean) returns void language plpgsql as $$
declare a timestamptz; o jsonb; n jsonb; om numeric;
begin
  a := clock_timestamp(); o := pg_temp.old_rows(p_day, p_incl);
  om := extract(epoch from clock_timestamp() - a) * 1000;
  a := clock_timestamp(); n := pg_temp.new_rows(p_day, p_incl);
  insert into eq values (p_day, p_incl, o, n, round(om), round(extract(epoch from clock_timestamp() - a) * 1000));
end $$;
select pg_temp.compare(d, false) from generate_series(1, 7) d;
select pg_temp.compare(1, true);
select is((select new_rows from eq where d = x and not incl), (select old_rows from eq where d = x and not incl),
          format('E1: day +%s, the new plan3_lines gives the same rows in the same order as the previous one', x))
from generate_series(1, 7) x;
select is((select new_rows from eq where d = 1 and incl), (select old_rows from eq where d = 1 and incl),
  'E1: day +1 with "auch zugewiesene" (the busy member''s visit re-proposed too), the same rows');
select diag(format('day +%s%s: %s rows, previous %s ms, new %s ms', d, case when incl then ' incl' else '' end,
                   jsonb_array_length(new_rows), old_ms, new_ms)) from eq order by incl, d;
create temp table nr as
select (e ->> 'visit_id')::uuid as visit_id, (e ->> 'member_id')::uuid as member_id, e ->> 'not_found_reason' as nf
from eq, jsonb_array_elements(eq.new_rows) e where not eq.incl;
select ok((select count(*) from nr where member_id is null and nf is not null) > 0
          and (select count(*) from nr) = 84,
  'E1 reach: 84 lines over the seven days, and day +7 has lines without a member (with their reason)');
select ok(exists (select 1 from nr join public.care_visits x on x.id = nr.visit_id
                  where nr.member_id = pg_temp.m(39) and x.planned_minutes_b = 0),
  'N3 positive control: the care assistant is proposed for visits without B minutes');

-- (N1-N4) Negative --------------------------------------------------------------------------------------------------------------
select is((select count(*)::int from nr where member_id = pg_temp.m(37)), 0,
  'N1: the member whose access ended is never proposed (LEAVE1)');
select is((select count(*)::int from nr where member_id = pg_temp.m(38)), 0,
  'N2: the member outside her contract is never proposed (ADM2)');
select is((select count(*)::int from nr join public.care_visits x on x.id = nr.visit_id
           where nr.member_id = pg_temp.m(39) and x.planned_minutes_b > 0), 0,
  'N3: the care assistant is never proposed for a visit with B minutes (QUAL1-10 / J3)');
select is((select count(*)::int from nr where member_id = pg_temp.m(36)), 0,
  'N4: the member busy the whole day is never proposed (overlap)');

-- (E2) Cost, counted --------------------------------------------------------------------------------------------------------------
create temp table helper (f text primary key);
insert into helper values ('may_perform_visit'), ('adm2_in_contract'), ('qual_may_perform_in'), ('qual_may_perform_in_on');
create temp table stat (k text, f text, calls bigint, primary key (k, f));
create function pg_temp.snap(p_k text) returns void language sql as $$
  insert into stat select p_k, h.f, coalesce(sum(s.calls), 0)
  from helper h left join pg_stat_xact_user_functions s on s.schemaname = 'private' and s.funcname = h.f
  group by h.f
$$;
create function pg_temp.used(p_f text) returns bigint language sql as $$
  select b.calls - a.calls from stat a join stat b on b.f = a.f and b.k = '1' where a.k = '0' and a.f = p_f
$$;
select pg_temp.snap('0');
create temp table e2 as select count(*)::int as n from private.plan3_lines(pg_temp.team(), pg_temp.t() + 1, false);
select pg_temp.snap('1');
select diag(format('one call, day +1 (%s lines): %s', (select n from e2),
                   (select string_agg(f || ' ' || pg_temp.used(f), ', ' order by f) from helper)));
select is(pg_temp.used('qual_may_perform_in'), 0::bigint,
  'E2: plan3_lines calls the QUAL1-10 wrapper never (it hands her LEAVE1 answer to the one body)');
select is(pg_temp.used('may_perform_visit'), 40::bigint,
  'E2: may_perform_visit once per member (40), not once per member x visit pair (480)');
select is(pg_temp.used('adm2_in_contract'), 40::bigint,
  'E2: adm2_in_contract once per member (40), not once per member x visit pair');
select is(pg_temp.used('qual_may_perform_in_on'), 456::bigint,
  'E2 positive control: the one QUAL1-10 body still runs for every pair that reaches it (38 members x 12 visits)');

-- (C1) Confirmation re-checks on the locked visit row ------------------------------------------------------------------------
select is(pg_temp.res(pg_temp.admin(), format('select public.set_agent_state(%L, %L, true, 50, 20, 7, %L)', pg_temp.org(),
            'plan3_day_proposal', pg_temp.k(1))), 'ok', 'C1 setup: the administrator switches the agent on');
select is(pg_temp.res(pg_temp.m(1), format('select public.set_team_day_proposal(%L, true, %L)', pg_temp.team(), pg_temp.k(2))),
  'ok', 'C1 setup: a member switches the team''s day proposal on');
select is(pg_temp.res(pg_temp.m(1), format('select public.propose_day_plan(%L, %L, false, %L)', pg_temp.team(), pg_temp.t() + 2,
            pg_temp.k(3))), 'ok', 'C1 setup: the proposal for day +2 is written');
create temp table c1 as
select s.id as sug, s.entity_id as visit, (s.proposed_value #>> '{}')::uuid as who
from public.ai_suggestions s
where s.agent_key = 'plan3_day_proposal' and s.team_id = pg_temp.team() and s.proposed_value is not null
  and s.proposed_value <> 'null'::jsonb
order by s.seq limit 1;
-- Her access ends after the proposal (a later transaction in real life; here a later statement).
insert into public.member_access_events (organization_id, user_id, kind, reason_code, actor_id)
select pg_temp.org(), who, 'ended', 'access_withdrawn', pg_temp.admin() from c1;
select is(pg_temp.cmd(case when (select who from c1) = pg_temp.m(40) then pg_temp.m(35) else pg_temp.m(40) end,
            format('select public.confirm_suggestion(%L, %L, null, %L)', (select sug from c1), 'confirmed', pg_temp.k(4))),
  '{"result":"refused","reason":"not_qualified"}'::jsonb,
  'C1: a line whose member''s access ended after the proposal is refused at confirmation (QUAL1-10 with LEAVE1)');
select is((select responsible_user_id from public.care_visits where id = (select visit from c1)), null::uuid,
  'C1: the visit stays unassigned');

-- (G1) Kept guards ------------------------------------------------------------------------------------------------------------
select ok((select p.prosecdef and p.provolatile = 's' and 'search_path=""' = any(p.proconfig)
                  and not has_function_privilege('anon', p.oid, 'execute')
                  and not has_function_privilege('authenticated', p.oid, 'execute')
                  and not has_function_privilege('service_role', p.oid, 'execute')
                  and not exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0)
           from pg_proc p where p.oid = 'private.plan3_lines(uuid, date, boolean)'::regprocedure),
  'G1: plan3_lines stays security definer, stable, search_path '''', executable by no app role and not by public');

select * from finish();
rollback;
