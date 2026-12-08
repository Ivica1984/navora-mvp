-- PROBE (do not merge): TEAM-AUTOPLAN-3 R1, red reproduction of AUT-323 / CGR-335 on recovery/main 730b6dc2.
-- Contract input: docs/engineering/TEAM-AUTOPLAN-3_CONTRACT_INPUT.md (PROPOSED; WHAT and the rule stay with `po`, the
-- clinical side with `cra`). The assertions marked [R2] state the PROPOSED rule «PLAN2 never re-assigns a released visit
-- while its newest responsibility change is `released`»; they are expected RED on the base, because a released
-- generated visit stays «untouched» for PLAN2 (`plan_visit_untouched` counts only moved/taken) and the next PLAN2 run
-- silently gives it to the deputy with a `regenerated` row. The assertions marked [guard] must stay GREEN before and
-- after R2 (no behaviour change for normal series; the orphan guard of `drop_generated_visits` keeps working).
-- Paths: (a) the cases_regenerate_plan trigger (0025), (b) a direct private.generate_case_plan call, the per-case step
-- of private.plan_night() (0212; the procedure commits per case and cannot run inside a pgTAP transaction, so the
-- night run itself belongs to scripts/db-concurrency/, as named in the contract input).
-- Users: nurse …906 (care assistant, Testteam Nord …101, primary), nurse …902 (registered nurse, Nord, deputy).
-- Case …208 (Nord). All data synthetic. Fixtures as the table owner; the absence goes through record_absence as
-- `authenticated`.
begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;
create function pg_temp.today() returns date language sql as $$ select (private.now() at time zone 'Europe/Zurich')::date $$;
create function pg_temp.vis(d integer) returns uuid language sql as $$
  select id from public.care_visits where case_id = '00000000-0000-4000-a000-000000000208' and plan_generated
    and plan_slot_date = pg_temp.today() + d and plan_slot_start = '06:00' $$;
create function pg_temp.gen(d integer) returns uuid language sql as $$
  select responsible_user_id from public.care_visits where id = pg_temp.vis(d) $$;
-- `regenerated` rows of a visit; compared with a baseline taken right after the release (one transaction, so every
-- row has the same changed_at and a time comparison would not separate before and after).
create function pg_temp.regen(d integer) returns bigint language sql as $$
  select count(*) from public.visit_plan_changes pc where pc.visit_id = pg_temp.vis(d) and pc.change = 'regenerated' $$;
create temp table base (d integer primary key, n bigint not null);

-- Fixtures (synthetic) ----------------------------------------------------------------------------------------------
insert into public.member_profiles (organization_id, user_id, display_name, updated_by) values
  ('00000000-0000-4000-b000-000000000011', '00000000-0000-4000-a000-000000000902', 'Test Pflege RN', '00000000-0000-4000-a000-000000000905'),
  ('00000000-0000-4000-b000-000000000011', '00000000-0000-4000-a000-000000000906', 'Test Pflege FaGe', '00000000-0000-4000-a000-000000000905')
on conflict (organization_id, user_id) do update set display_name = excluded.display_name;
update public.cases set primary_nurse_id = '00000000-0000-4000-a000-000000000906', deputy_nurse_id = '00000000-0000-4000-a000-000000000902',
                        medical_order_status = 'present'
  where id = '00000000-0000-4000-a000-000000000208';
insert into public.care_plan_items (organization_id, case_id, team_id, service, category, planned_minutes, frequency, review_date, created_by,
                                    freq_times, freq_period, freq_weekdays, window_start, window_end) values
  ('00000000-0000-4000-b000-000000000011', '00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101',
   'Körperpflege', 'A', 30, 'täglich', pg_temp.today() + 30, '00000000-0000-4000-a000-000000000902', 1, 'day', null, '06:00', '07:00');
select lives_ok($$ select private.generate_case_plan('00000000-0000-4000-a000-000000000208', private.plan_system_actor()) $$,
  'the series is generated');
select ok(pg_temp.gen(2) = '00000000-0000-4000-a000-000000000906' and pg_temp.gen(4) = '00000000-0000-4000-a000-000000000906',
  '[guard] before any absence the series goes to the primary nurse');

-- (a) Absence on day +2, then the case trigger runs PLAN2 ---------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-a000-000000000906');
set local role authenticated;
select is(public.record_absence('00000000-0000-4000-a000-000000000101', null, pg_temp.today() + 2, null, null, null,
          'a2240000-0000-4000-8000-000000000001') ->> 'result', 'ok', 'the primary nurse records an absence on day +2');
reset role;
select is(pg_temp.gen(2), null, '[guard] the absence releases her day +2 visit (open in the team)');
insert into base values (2, pg_temp.regen(2));
-- Any watched case column fires cases_regenerate_plan (0025); here the order validity date.
update public.cases set medical_order_valid_until = pg_temp.today() + 60 where id = '00000000-0000-4000-a000-000000000208';
select is(pg_temp.gen(2), null,
  '[R2] (a) after the case trigger the released visit is still open (today: silently given to the deputy)');
select is(pg_temp.regen(2) - (select n from base where d = 2), 0::bigint,
  '[R2] (a) PLAN2 writes no `regenerated` row onto a released visit');

-- (b) Absence on day +4, then a direct PLAN2 run (the per-case step of plan_night) ------------------------------------
select pg_temp.act_as('00000000-0000-4000-a000-000000000906');
set local role authenticated;
select is(public.record_absence('00000000-0000-4000-a000-000000000101', null, pg_temp.today() + 4, null, null, null,
          'a2240000-0000-4000-8000-000000000002') ->> 'result', 'ok', 'the primary nurse records an absence on day +4');
reset role;
select is(pg_temp.gen(4), null, '[guard] the absence releases her day +4 visit');
insert into base values (4, pg_temp.regen(4));
select lives_ok($$ select private.generate_case_plan('00000000-0000-4000-a000-000000000208', private.plan_system_actor()) $$,
  'PLAN2 runs for the case (as plan_night does per case)');
select is(pg_temp.gen(4), null,
  '[R2] (b) after a PLAN2 run the released visit is still open (today: silently given to the deputy)');
select is(pg_temp.regen(4) - (select n from base where d = 4), 0::bigint,
  '[R2] (b) PLAN2 writes no `regenerated` row onto a released visit');

-- Guards that must not change with R2 ---------------------------------------------------------------------------------
select is(pg_temp.gen(3), '00000000-0000-4000-a000-000000000906'::uuid,
  '[guard] a day without absence keeps the primary nurse (no behaviour change for the normal series)');
select is(pg_temp.gen(9), '00000000-0000-4000-a000-000000000906'::uuid,
  '[guard] and so does a later day');
-- Orphan guard: when the series is switched off, a released generated visit is still dropped (drop_generated_visits
-- relies on plan_visit_untouched; adding `released` there would leave this visit behind on a closed series).
update public.cases set auto_planning = false where id = '00000000-0000-4000-a000-000000000208';
select ok(pg_temp.vis(2) is null and pg_temp.vis(4) is null,
  '[guard] series switched off: the released generated visits are dropped, no orphan');

select * from finish();
rollback;
