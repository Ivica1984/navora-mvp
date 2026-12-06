-- PROBE (do not merge) · TEAM-AUTOPLAN-0 preparation · CGR-144 / PS-129 (S3, `cra` 2026-11-06, open).
-- PLAN2 (`private.generate_case_plan`) names the primary nurse as responsible member of every generated visit without
-- the member-overlap fact and without the per-member-and-day lock that every hand path and PLAN3 take (PLAN3-14/-16,
-- `private.member_visit_overlap`). Two cases with the same primary nurse and the same daily window therefore give one
-- nurse two visits at the same time, which surfaces only as an overdue visit (H-01).
-- Remedy as named by `cra` in PS-129 (not decided here): a yes/no member-overlap fact on each generated visit, shown to the
-- team where it sees its plan; the same lock per member and day; never a refusal or automatic re-assignment. The shape and
-- place of the fact are `po`/`uxa`/`cra` decisions, so this probe asserts only what PS-129 names without a design choice:
-- section 1 reproduces the fault (green), section 2 is the lock (red until fixed), section 3 guards «never a refusal or
-- automatic re-assignment» (green now, must stay green after the fix).
-- Synthetic data only, own fixture, no simulation organisation (QUAL1 does not decide here). No rule is invented: whether an
-- overlap is allowed is not decided by NAVORA (CR-173).
begin;
create extension if not exists pgtap with schema extensions;

select plan(7);

create function pg_temp.u() returns uuid language sql immutable as $$ select 'a2150000-0000-4000-a000-000000000001'::uuid $$;
create function pg_temp.org() returns uuid language sql immutable as $$ select 'a2150000-0000-4000-b000-000000000001'::uuid $$;
create function pg_temp.ta() returns uuid language sql immutable as $$ select 'a2150000-0000-4000-a000-000000000011'::uuid $$;
create function pg_temp.c(n int) returns uuid language sql immutable as $$
  select ('a2150000-0000-4000-c000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.add_item(p_case int) returns text language plpgsql as $$
declare st text; msg text;
begin
  insert into public.care_plan_items (organization_id, case_id, team_id, service, category, planned_minutes, frequency,
                                      review_date, created_by, freq_times, freq_period, window_start, window_end)
  values (pg_temp.org(), pg_temp.c(p_case), pg_temp.ta(), 'Synth Leistung C', 'C', 30, 'täglich',
          current_date + 90, pg_temp.u(), 1, 'day', '08:00', '09:00');
  return null;
exception when others then
  get stacked diagnostics st = returned_sqlstate, msg = message_text;
  return st || ' ' || msg;
end $$;
-- Future generated visit pairs of K1 and K2 with the same responsible member and overlapping planned intervals.
create function pg_temp.pairs() returns int language sql stable as $$
  select count(*)::int
  from public.care_visits a join public.care_visits b
    on b.case_id = pg_temp.c(2) and b.responsible_user_id = a.responsible_user_id and b.status <> 'cancelled'
   and private.visit_interval(a) && private.visit_interval(b)
  where a.case_id = pg_temp.c(1) and a.plan_generated and b.plan_generated and a.status <> 'cancelled'
    and a.responsible_user_id = pg_temp.u() $$;

-- Fixture (as the table owner) ------------------------------------------------------------------------------------------------
insert into public.organizations (id, name) values (pg_temp.org(), 'Synthetische Organisation Probe CGR-144');
insert into auth.users (id, email) values (pg_temp.u(), 'probe-cgr144-n1@navora.test');
insert into public.organization_memberships (organization_id, user_id, role) values (pg_temp.org(), pg_temp.u(), 'nurse');
insert into public.teams (organization_id, id, name, region, status)
values (pg_temp.org(), pg_temp.ta(), 'Synth Team Probe CGR-144', 'Basel', 'active');
insert into public.team_memberships (team_id, user_id, qualification) values (pg_temp.ta(), pg_temp.u(), 'registered_nurse');
insert into public.cases (organization_id, id, name, first_name, last_name, region, status, urgency, assigned_team_id,
                          primary_nurse_id, deputy_nurse_id, needs_assessment_done_at, medical_order_status)
values (pg_temp.org(), pg_temp.c(1), 'Synth P1', 'Synth', 'P1', 'Basel', 'laufend', 'mittel', pg_temp.ta(), pg_temp.u(), null, now(), 'present'),
       (pg_temp.org(), pg_temp.c(2), 'Synth P2', 'Synth', 'P2', 'Basel', 'laufend', 'mittel', pg_temp.ta(), pg_temp.u(), null, now(), 'present');

-- 1. Reproduction (green: the fault exists) -----------------------------------------------------------------------------------
select is(pg_temp.add_item(1), null, 'P1: a daily 08:00–09:00 item is saved, the PLAN2 series generated');
select is(pg_temp.add_item(2), null, 'P2: the same window for a second case with the same primary nurse is saved');
select ok(pg_temp.pairs() > 0,
  'CGR-144 reproduced: PLAN2 gives the same member overlapping visits of P1 and P2 (' || pg_temp.pairs() || ' pairs)');
select ok(private.member_visit_overlap(
            (select id from public.care_visits where case_id = pg_temp.c(2) and plan_generated order by visit_date limit 1),
            pg_temp.u()),
  'the existing PLAN3-16 fact function already detects the overlap of a generated visit (the remedy can reuse it)');

-- 2. RED until fixed: PS-129 «same lock per member and day» -------------------------------------------------------------------
select ok((select p.prosrc ~ '(plan3_busy|member_visit_overlap)'
           from pg_proc p where p.oid = 'private.generate_case_plan(uuid, uuid)'::regprocedure),
  'PS-129: PLAN2 takes the plan3_busy lock per member and day (directly or through member_visit_overlap)');

-- 3. Guard for the fix (green now, must stay green): never a refusal or automatic re-assignment -------------------------------
select is((select count(*)::int from public.care_visits
           where case_id in (pg_temp.c(1), pg_temp.c(2)) and plan_generated and status = 'planned'
             and responsible_user_id is distinct from pg_temp.u()), 0,
  'PS-129: the overlap never re-assigns or opens a generated visit (both series keep the primary nurse)');
select is((private.generate_case_plan(pg_temp.c(2), private.plan_system_actor()) ->> 'regenerated')::int, 0,
  'PS-129: a second run neither refuses nor churns the overlapping series');

select * from finish();
rollback;
