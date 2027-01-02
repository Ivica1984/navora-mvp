-- VISIT-STEP-RECHECK (migration 0230; po 2026-12-15 07:42, issue #2623; red first as probe #2622 on c024409f).
-- Every status step of a visit (Losfahren, Starten, Pausieren, Fortsetzen, Abschliessen) fired bk_c1_recheck_takes, which
-- ran private.order_member_step for every live, not yet started take of the visit's person.
-- Proves (call counts, no wall clock; track_functions = all from the db job):
-- (1) each of the five status steps, and a step of a visit she covers, re-checks 0 takes (before 0230: one
--     order_member_step call per not yet started take) and releases nothing.
-- (2) the positive list is narrow: a new visit, a person newly assigned, a visit active again, and a status step that
--     also changes the date, a time, the planned minutes or the person still re-check every take.
-- (3) CGR-244: a take whose own visit is under way survives an overlapping absence; when the visit then goes to
--     cancelled (a) or back to planned (b), the take is released as before 0230. Red against a general skip of status
--     steps. No command reaches these two transitions for a take visit (cancel_visit refuses it, 0141; a signed-in user
--     may not step back, 0038), so the test uses the direct update of the table owner.
-- (4) an absence still releases exactly the overlapping take. The kept person lock (CGR-255) is proven with two real
--     sessions in scripts/db-concurrency/visit-step-absence.sh.
-- The fixture is the one of pgTAP 179 with its own ids. Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(31);

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('request.jwt.claims', '', true);
  select set_config('request.jwt.claim.sub', '', true);
$$;
create function pg_temp.clock(ts text) returns void language sql as $$ select set_config('navora.test_now', ts, true) $$;
create function pg_temp.m1() returns uuid language sql immutable as $$ select '00000000-0000-4000-a239-000000000001'::uuid $$;
create function pg_temp.t1() returns uuid language sql immutable as $$ select '00000000-0000-4000-b239-000000000001'::uuid $$;
create function pg_temp.tv() returns uuid language sql immutable as $$ select '00000000-0000-4000-b239-000000000002'::uuid $$;
create function pg_temp.cv() returns uuid language sql immutable as $$ select '00000000-0000-4000-c239-000000000001'::uuid $$;
create function pg_temp.po(i int) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-e239-' || lpad(i::text, 12, '0'))::uuid $$;
create function pg_temp.calls(f text) returns bigint language sql volatile as $$
  select coalesce((select s.calls from pg_stat_xact_user_functions s where s.schemaname = 'private' and s.funcname = f), 0)
$$;

select is(current_setting('track_functions'), 'all', 'the db job sets track_functions = all, so the call counts below measure');

-- Fixture (synthetic), as the table owner ------------------------------------------------------------------------------------
select pg_temp.clock('2026-10-20 10:00:00+02');
insert into public.client_accounts (id, organization_id, display_name, client_kind) values
  ('00000000-0000-4000-a000-0000000023e0', '00000000-0000-4000-b000-000000000019', 'Haushalt VISIT-STEP (synthetisch)', 'household');
insert into public.client_account_members (client_account_id, user_id) values
  ('00000000-0000-4000-a000-0000000023e0', '00000000-0000-4000-a000-0000000009e8');
insert into auth.users (id, aud, role, email) values (pg_temp.m1(), 'authenticated', 'authenticated', 'visit-step-m1.fixture@navora.test');
insert into public.organization_memberships (organization_id, user_id, role) values
  ('00000000-0000-4000-b000-000000000019', pg_temp.m1(), 'nurse'), ('00000000-0000-4000-b000-000000000011', pg_temp.m1(), 'nurse');
insert into public.member_profiles (organization_id, user_id, display_name) values
  ('00000000-0000-4000-b000-000000000011', pg_temp.m1(), 'Synth VISIT-STEP M1');
insert into public.teams (organization_id, id, name, region, status, max_distance_km) values
  ('00000000-0000-4000-b000-000000000019', pg_temp.t1(), 'VISIT-STEP Fixture T1', 'Basel-Landschaft', 'active', 10);
insert into public.teams (organization_id, id, name, region, status) values
  ('00000000-0000-4000-b000-000000000011', pg_temp.tv(), 'VISIT-STEP Fixture TV', 'Bern Nord', 'active');
insert into public.team_service_postcodes (team_id, postcode) values (pg_temp.t1(), '4102');
insert into public.team_memberships (team_id, user_id, qualification) values
  (pg_temp.t1(), pg_temp.m1(), 'care_assistant'), (pg_temp.tv(), pg_temp.m1(), 'registered_nurse');
insert into public.member_qualification_evidence (organization_id, user_id, requirement, grade, state, synthetic, valid_until)
  values ('00000000-0000-4000-b000-000000000019', pg_temp.m1(), 'grade', 'fage_efz', 'verified', true, null);
create temp table kc as select * from public.cases where id = '00000000-0000-4000-a000-000000000208';
insert into public.cases
select (jsonb_populate_record(k, jsonb_build_object('id', pg_temp.cv(), 'assigned_team_id', pg_temp.tv(),
          'auto_planning', false, 'primary_nurse_id', null, 'deputy_nurse_id', null, 'proposed_primary_nurse_id', null))).*
from kc k;

create temp table made (k text primary key, r jsonb);
grant all on made to authenticated;
create function pg_temp.co(k text, d date, s time, e time, key text) returns void language sql as $$
  insert into made select k, public.confirm_client_order('00000000-0000-4000-a000-0000000023e0'::uuid, d, s, e, '4102',
                                                         'fage_efz', array['C1'], array['C1'], null, key::uuid)
$$;
create function pg_temp.oid(k text) returns uuid language sql as $$ select (r ->> 'order_id')::uuid from made where made.k = $1 $$;
create function pg_temp.take(k text, key text) returns jsonb language plpgsql as $$
declare res jsonb;
begin
  perform pg_temp.act_as(pg_temp.m1()::text);
  set local role authenticated;
  res := public.take_order(pg_temp.oid(k), pg_temp.t1(), pg_temp.m1(), key::uuid);
  reset role;
  perform pg_temp.as_owner();
  return res;
end $$;
create function pg_temp.confirm(k text, d date, key text) returns void language plpgsql as $$
begin
  perform pg_temp.act_as('00000000-0000-4000-a000-0000000009e8');
  set local role authenticated;
  perform pg_temp.co(k, d, time '08:00', time '12:00', key);
  reset role;
  perform pg_temp.as_owner();
end $$;

select pg_temp.clock('2026-11-25 10:00:00+01');
select pg_temp.confirm('f', date '2026-12-01', 'dddd0000-0000-4000-8239-000000000002');
select is(pg_temp.take('f', 'ffff0000-0000-4000-8239-000000000002') ->> 'result', 'ok', 'M1 takes order F before its start');
-- 29 more orders not yet started with a live take of hers (copies of F a day apart).
create temp table ft as select * from public.partner_requests where id = pg_temp.oid('f');
insert into public.partner_requests
select (jsonb_populate_record(b, jsonb_build_object('id', pg_temp.po(i),
          'starts_at', b.starts_at + make_interval(days => i), 'ends_at', b.ends_at + make_interval(days => i)))).*
from ft b, generate_series(1, 29) i;
create temp table kt as select * from public.order_takes where order_id = pg_temp.oid('f') and released_at is null;
insert into public.order_takes
select (jsonb_populate_record(k, jsonb_build_object('id', gen_random_uuid(), 'order_id', pg_temp.po(i)))).*
from kt k, generate_series(1, 29) i;
select pg_temp.clock('2026-11-30 10:00:00+01');
create function pg_temp.live() returns int language sql as $$
  select count(*)::int from public.order_takes t join public.partner_requests p on p.id = t.order_id
  where t.member_id = pg_temp.m1() and t.released_at is null and p.starts_at > private.now()
$$;
select is(pg_temp.live(), 30, 'M1 holds 30 live takes of orders not yet started');

create function pg_temp.vid(i int) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-d239-' || lpad(i::text, 12, '0'))::uuid $$;
create function pg_temp.visit(i int, s time, who uuid) returns void language sql as $$
  insert into public.care_visits (id, organization_id, case_id, team_id, visit_date, time_start, time_end, services_provided,
                                  billable, status, planned_minutes_a, planned_minutes_b, responsible_user_id)
  values (pg_temp.vid(i), '00000000-0000-4000-b000-000000000011', pg_temp.cv(), pg_temp.tv(), date '2026-11-30', s,
          s + interval '30 minutes', array['Grundpflege'], false, 'planned', 30, 0, who)
$$;
-- The number of takes re-checked by one statement.
create function pg_temp.rechecked(p_sql text) returns int language plpgsql as $$
declare n bigint;
begin
  n := pg_temp.calls('order_member_step');
  execute p_sql;
  return (pg_temp.calls('order_member_step') - n)::int;
end $$;
create function pg_temp.step(i int, p_to text) returns int language sql as $$
  select pg_temp.rechecked(format('update public.care_visits set status = %L where id = %L', p_to, pg_temp.vid(i)))
$$;

-- (2) control: a new visit of hers makes her busy, so every take is re-checked ---------------------------------------------
select is(pg_temp.rechecked('select pg_temp.visit(1, time ''14:00'', pg_temp.m1())'), 30,
          'control: a new visit re-checks each of her 30 takes');

-- (1) the five status steps of that visit: person and time unchanged -------------------------------------------------------
select is(pg_temp.step(1, 'on_the_way'), 0, 'VISIT-STEP-RECHECK: Losfahren re-checks no take');
select is(pg_temp.step(1, 'started'), 0, 'VISIT-STEP-RECHECK: Starten re-checks no take');
select is(pg_temp.step(1, 'paused'), 0, 'VISIT-STEP-RECHECK: Pausieren re-checks no take');
select is(pg_temp.step(1, 'started'), 0, 'VISIT-STEP-RECHECK: Fortsetzen re-checks no take');
select is(pg_temp.step(1, 'completed'), 0, 'VISIT-STEP-RECHECK: Abschliessen re-checks no take');
select is(pg_temp.live(), 30, 'the five steps release nothing: all 30 takes stay live');

-- The same for a visit of another person's plan that she covers -------------------------------------------------------------
select pg_temp.visit(3, time '15:00', null);
set local session_replication_role = replica;  -- fixture only: the cover is written without the COVER1 request
update public.care_visits set covered_by = pg_temp.m1() where id = pg_temp.vid(3);
set local session_replication_role = origin;
select is(pg_temp.step(3, 'on_the_way'), 0, 'VISIT-STEP-RECHECK: a step of a visit she covers re-checks no take');
select is(pg_temp.live(), 30, 'the step of the covered visit releases nothing');

-- (2) controls: person newly assigned; visit active again; a step together with another change -------------------------------
select pg_temp.visit(2, time '16:00', null);
select is(pg_temp.rechecked(format('update public.care_visits set responsible_user_id = %L where id = %L', pg_temp.m1(), pg_temp.vid(2))),
          30, 'control: a person newly assigned to a visit is re-checked for each of her takes');
select is(pg_temp.step(2, 'cancelled'), 30, 'a step to cancelled still re-checks each of her takes');
select is(pg_temp.step(2, 'planned'), 30, 'control: a visit that becomes active again re-checks each of her takes');
create function pg_temp.step_with(p_to text, p_set text) returns int language sql as $$
  select pg_temp.rechecked(format('update public.care_visits set status = %L, %s where id = %L', p_to, p_set, pg_temp.vid(2)))
$$;
select is(pg_temp.step_with('on_the_way', 'time_start = time ''16:05'''), 30, 'a step that also moves the start re-checks');
select is(pg_temp.step_with('started', 'time_end = time ''16:40'''), 30, 'a step that also moves the end re-checks');
select is(pg_temp.step_with('paused', 'visit_date = date ''2026-11-29'''), 30, 'a step that also moves the date re-checks');
select is(pg_temp.step_with('started', 'planned_minutes_a = 45'), 30, 'a step that also changes the planned minutes re-checks');
select is(pg_temp.step_with('paused', 'responsible_user_id = null'), 0, 'control: a visit without a person has nobody to re-check');
select is(pg_temp.step_with('started', format('responsible_user_id = %L', pg_temp.m1())), 30, 'a step that also names her re-checks');
select is(pg_temp.step(2, 'completed'), 0, 'VISIT-STEP-RECHECK: completing that visit re-checks no take');
select is(pg_temp.step(2, 'started'), 30, 'a completed visit that is opened again re-checks each of her takes');
select is(pg_temp.live(), 30, 'none of these steps released a take');

-- (3) CGR-244: the take's own visit is under way, then the protection ends ---------------------------------------------------
create function pg_temp.own(p_order uuid) returns uuid language sql as $$
  select v.id from public.care_visits v join public.order_takes t on t.id = v.order_take_id
  where t.order_id = p_order and t.member_id = pg_temp.m1()
$$;
create function pg_temp.absent(p_order uuid) returns void language sql as $$
  insert into public.member_absences (organization_id, team_id, user_id, starts_at, ends_at, recorded_by)
  select '00000000-0000-4000-b000-000000000019', pg_temp.t1(), pg_temp.m1(), o.starts_at - interval '1 hour',
         o.ends_at + interval '1 hour', pg_temp.m1()
  from public.partner_requests o where o.id = p_order
$$;
create function pg_temp.reason(p_order uuid) returns text language sql as $$
  select coalesce((select t.release_reason from public.order_takes t
                   where t.order_id = p_order and t.member_id = pg_temp.m1()), 'live')
$$;
update public.care_visits set status = 'on_the_way' where id in (pg_temp.own(pg_temp.po(3)), pg_temp.own(pg_temp.po(6)));
select is((select count(*)::int from public.care_visits where id in (pg_temp.own(pg_temp.po(3)), pg_temp.own(pg_temp.po(6)))
             and status = 'on_the_way'), 2, 'two takes of hers have their own visit under way');
select pg_temp.absent(pg_temp.po(3));
select pg_temp.absent(pg_temp.po(6));
select is(array[pg_temp.reason(pg_temp.po(3)), pg_temp.reason(pg_temp.po(6))], array['live', 'live'],
          'CGR-244: an overlapping absence does not release a take whose visit is under way');
update public.care_visits set status = 'cancelled' where id = pg_temp.own(pg_temp.po(3));
select is(pg_temp.reason(pg_temp.po(3)), 'step_3', '(a) under way -> cancelled: the overlap recorded meanwhile releases the take');
update public.care_visits set status = 'planned' where id = pg_temp.own(pg_temp.po(6));
select is(pg_temp.reason(pg_temp.po(6)), 'step_3', '(b) under way -> planned: the overlap recorded meanwhile releases the take');
select is((select v.status || ' ' || v.system_end_reason from public.care_visits v where v.id = pg_temp.own(pg_temp.po(6))),
          'cancelled take_released_absence', '(b) the visit ends with its take, with the stored reason');

-- (4) the absence rule is unchanged -----------------------------------------------------------------------------------------
select pg_temp.absent(pg_temp.oid('f'));
select is(pg_temp.reason(pg_temp.oid('f')), 'step_3', 'control: an absence over the slot still releases that take (CGR-223 (c))');
select is(pg_temp.live(), 27, 'control: only the three overlapping takes are released');

select * from finish();
rollback;
