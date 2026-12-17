-- PROBE (do not merge) · TEAM-AUTOPLAN-0 preparation · AUT-324 (`aia` review 143, 2026-12-05, «as read, not executed").
-- A visit released by an absence stays «untouched» for PLAN2; the next `private.generate_case_plan` run gives a series visit
-- dated tomorrow or later to the case's deputy (reproduced by `eng` 15:30, TEAM-AUTOPLAN-0 ADR draft §8). The release row
-- records `responsible_id` before/after (0046), but the PLAN2 row for the re-assignment is `regenerated` with
-- before/after = `private.visit_slot_json`, which holds no responsible person (0030). So the plan-change log cannot say who
-- was responsible before or after that change, and AN2 (`pilot_hypotheses`, 0058) rebuilds the responsible person only from
-- `released`, `taken`, `returned`.
-- Remedy as proposed by `aia` (not decided here; AUTOPLAN-3, decision `po`): any change of the responsible person logs
-- before/after. This probe asserts only that design-neutral property, not the change kind or the deputy flow:
-- section 1 reproduces the path (green), section 2 is the log property (red until fixed), section 3 guards what must not
-- change (green now, must stay green).
-- Synthetic data only, own fixture, no simulation organisation (QUAL1 does not decide here). No rule is invented.
begin;
create extension if not exists pgtap with schema extensions;

select plan(8);

create function pg_temp.n1() returns uuid language sql immutable as $$ select 'a2160000-0000-4000-a000-000000000001'::uuid $$;
create function pg_temp.n2() returns uuid language sql immutable as $$ select 'a2160000-0000-4000-a000-000000000002'::uuid $$;
create function pg_temp.org() returns uuid language sql immutable as $$ select 'a2160000-0000-4000-b000-000000000001'::uuid $$;
create function pg_temp.ta() returns uuid language sql immutable as $$ select 'a2160000-0000-4000-a000-000000000011'::uuid $$;
create function pg_temp.k() returns uuid language sql immutable as $$ select 'a2160000-0000-4000-c000-000000000001'::uuid $$;
create function pg_temp.day2() returns date language sql stable as $$ select (private.at_zurich(private.now()))::date + 2 $$;
-- The day +2 series visit of the case.
create function pg_temp.v() returns uuid language sql stable as $$
  select id from public.care_visits where case_id = pg_temp.k() and plan_generated and visit_date = pg_temp.day2()
  order by time_start limit 1 $$;

-- Fixture (as the table owner) ------------------------------------------------------------------------------------------------
insert into public.organizations (id, name) values (pg_temp.org(), 'Synthetische Organisation Probe AUT-324');
insert into auth.users (id, email) values (pg_temp.n1(), 'probe-aut324-n1@navora.test'), (pg_temp.n2(), 'probe-aut324-n2@navora.test');
insert into public.organization_memberships (organization_id, user_id, role)
values (pg_temp.org(), pg_temp.n1(), 'nurse'), (pg_temp.org(), pg_temp.n2(), 'nurse');
insert into public.teams (organization_id, id, name, region, status)
values (pg_temp.org(), pg_temp.ta(), 'Synth Team Probe AUT-324', 'Basel', 'active');
insert into public.team_memberships (team_id, user_id, qualification)
values (pg_temp.ta(), pg_temp.n1(), 'registered_nurse'), (pg_temp.ta(), pg_temp.n2(), 'registered_nurse');
insert into public.cases (organization_id, id, name, first_name, last_name, region, status, urgency, assigned_team_id,
                          primary_nurse_id, deputy_nurse_id, needs_assessment_done_at, medical_order_status)
values (pg_temp.org(), pg_temp.k(), 'Synth P1', 'Synth', 'P1', 'Basel', 'laufend', 'mittel', pg_temp.ta(),
        pg_temp.n1(), pg_temp.n2(), now(), 'present');
insert into public.care_plan_items (organization_id, case_id, team_id, service, category, planned_minutes, frequency,
                                    review_date, created_by, freq_times, freq_period, window_start, window_end)
values (pg_temp.org(), pg_temp.k(), pg_temp.ta(), 'Synth Leistung C', 'C', 30, 'täglich',
        current_date + 90, pg_temp.n1(), 1, 'day', '08:00', '09:00');
-- N1 is absent the whole day +2 (row as `record_absence` writes it; reason-free, 0046), then her visits are released the way
-- `record_absence` does it.
insert into public.member_absences (organization_id, team_id, user_id, starts_at, ends_at, recorded_by, absence_group)
values (pg_temp.org(), pg_temp.ta(), pg_temp.n1(), private.at_zurich(pg_temp.day2() + time '00:00'),
        private.at_zurich_end((pg_temp.day2() + 1) + time '00:00'), pg_temp.n1(), gen_random_uuid());

-- 1. Reproduction (green: the path exists) ------------------------------------------------------------------------------------
select is((select count(*)::int from private.release_visits_between(pg_temp.ta(), pg_temp.n1(),
             private.at_zurich(pg_temp.day2() + time '00:00'), private.at_zurich_end((pg_temp.day2() + 1) + time '00:00'),
             'Abwesenheit', pg_temp.n1(), false)), 1,
  'the absence releases exactly the day +2 series visit of N1 (as record_absence does)');
select is((select responsible_user_id from public.care_visits where id = pg_temp.v()), null,
  'the day +2 series visit of N1 is released by her absence (open in the team)');
select is((select (after ->> 'responsible_id') from public.visit_plan_changes where visit_id = pg_temp.v() and change = 'released'),
          null, 'the release row records responsible_id (before N1, after null), 0046');
select is((private.generate_case_plan(pg_temp.k(), private.plan_system_actor()) ->> 'regenerated')::int, 1,
  'the next PLAN2 run re-assigns exactly the released visit (it was «untouched»)');
select is((select responsible_user_id from public.care_visits where id = pg_temp.v()), pg_temp.n2(),
  'the released visit now belongs to the deputy N2, without a human act (ADR draft §8 reproduced)');

-- 2. RED until fixed: AUT-324 «any change of the responsible person logs before/after» ---------------------------------------
select ok(exists (select 1 from public.visit_plan_changes pc
                  where pc.visit_id = pg_temp.v() and pc.change <> 'released'
                    and pc.before ? 'responsible_id' and pc.after ? 'responsible_id'
                    and (pc.before ->> 'responsible_id') is null
                    and (pc.after ->> 'responsible_id')::uuid = pg_temp.n2()),
  'AUT-324: the log row of the re-assignment records responsible_id before (null) and after (N2)');

-- 3. Guards (green now, must stay green) -------------------------------------------------------------------------------------
select is((select count(*)::int from public.visit_plan_changes where visit_id = pg_temp.v() and change = 'released'), 1,
  'the release itself is logged once and stays the source of the «released» fact');
select is((private.generate_case_plan(pg_temp.k(), private.plan_system_actor()) ->> 'regenerated')::int, 0,
  'a second PLAN2 run neither churns the re-assigned visit nor logs it again');

select * from finish();
rollback;
