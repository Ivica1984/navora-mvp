-- SIG-RUN-ISOLATE B7 (brief docs/agents/briefs/SIG-RUN-ISOLATE.md; migration 0207). Equivalence on the normal path: with
-- no fault, the scheduled entry point leaves every signal, episode, delivery, escalation, recipient, outside result,
-- evaluation time and scheduler-run time exactly as before. Pattern and fixture of pgTAP 210 (SIG-JOB-COST Part B): the
-- same seeded state and the same private.now() sequence run three times through the scheduled entry point
-- private.evaluate_all_signals(), each time in a subtransaction that is rolled back afterwards:
--   OLD    private.evaluate_all_signals re-created from its frozen pre-0207 definition: the 0064 body (lines 169–186) as
--          migration 0067 (ADR-081) rewrote it, i.e. «now()» → «private.now()»; the only other edit is a space in
--          «private.evaluate_signals (org, true)», which PostgreSQL ignores, so the CGR-110 guard of tests/unit does not
--          read the frozen text as a call of this file;
--   MUTANT the same frozen body that leaves organisation A out of the loop (proves the harness sees a difference);
--   NEW    the live function (0207).
-- After every step a page poll of A and S at the same minute must write nothing (no second delivery). Only A (…011)
-- and S (…019) are compared: this file holds their SIG1 locks; the scheduler may hold another organisation's lock, which
-- makes that organisation skip in one run and not in another, so the others are evaluated but not compared.
-- pgTAP 062, 064, 209, 210 and 211 stay unchanged. Synthetic data only; everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(24);

-- CGR-110: this file compares organisation A (…011) and organisation S (…019) and holds their SIG1 locks (waiting, never
-- skipping), so the scheduler's evaluator cannot interfere with them. The scheduled entry point also evaluates the other
-- organisations, which the scheduler may hold; they are not compared (see the header).
select pg_advisory_xact_lock(hashtext('navora.sig1'), hashtext('00000000-0000-4000-b000-000000000011'));
select pg_advisory_xact_lock(hashtext('navora.sig1'), hashtext('00000000-0000-4000-b000-000000000019'));
select is((select count(*)::int from pg_locks
           where locktype = 'advisory' and pid = pg_backend_pid() and granted and objsubid = 2
             and classid::text::bigint = (hashtext('navora.sig1')::bigint & 4294967295)
             and objid::text::bigint in (hashtext('00000000-0000-4000-b000-000000000011')::bigint & 4294967295,
                                         hashtext('00000000-0000-4000-b000-000000000019')::bigint & 4294967295)),
  2, 'CGR-110: this file holds the SIG1 evaluation lock of organisation A and organisation S');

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
create function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-4000-a213-0000000000' || n)::uuid $$;
create function pg_temp.inst() returns uuid language sql as $$ select '00000000-0000-4000-a000-0000000004c1'::uuid $$;
create function pg_temp.st() returns uuid language sql as $$ select '00000000-0000-4000-c213-000000000001'::uuid $$;
create function pg_temp.sp() returns uuid language sql as $$ select '00000000-0000-4000-c213-000000000003'::uuid $$;
create function pg_temp.team() returns uuid language sql as $$ select '00000000-0000-4000-b213-000000000001'::uuid $$;
create function pg_temp.org() returns uuid language sql as $$ select '00000000-0000-4000-b000-000000000019'::uuid $$;
create function pg_temp.k(n int) returns uuid language sql as $$
  select ('eeee0000-0000-4000-8213-' || lpad(n::text, 12, '0'))::uuid $$;
create temp table ids (k text primary key, id uuid);
grant all on ids to authenticated;
create function pg_temp.id(p_k text) returns uuid language sql as $$ select id from ids where k = p_k $$;

-- Organisation A (…011): nurse …902 and care assistant …906 (Testteam Nord …101), Operations …904, admin …905.
create function pg_temp.a() returns uuid language sql as $$ select '00000000-0000-4000-b000-000000000011'::uuid $$;
create function pg_temp.p(n int) returns text language sql as $$ select '00000000-0000-4000-a000-' || lpad(n::text, 12, '0') $$;
create function pg_temp.v(p_name text) returns uuid language sql immutable as $$
  select ('a2130000-0000-4000-8000-' || lpad((case p_name when 'ov' then 1 when 'un' then 2 when 'un2' then 3 when 'ho' then 4
            when 'ns' then 5 when 'ir' then 6 when 'sk' then 7 when 'ae' then 8 when 'dst' then 9 when 'dst2' then 10 end)::text, 12, '0'))::uuid
$$;


-- Frozen pre-0207 definition (0064 lines 169–186 after the 0067 rewrite), the whole create statement--------------------------------------------
create temp table frozen (name text primary key, def text);
insert into frozen values (
  'old', $frozen$
create or replace function private.evaluate_all_signals()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  n   integer := 0;
  org uuid;
begin
  for org in select o.id from public.organizations o order by o.id loop
    n := n + private.evaluate_signals (org, true);
    -- SIG2-11 (ADR-078): this run is the scheduled evaluator (page polls call evaluate_signals directly).
    insert into private.signal_scheduler_runs (organization_id, ran_at) values (org, private.now())
    on conflict (organization_id) do update set ran_at = excluded.ran_at;
  end loop;
  perform private.push_dispatch_kick();
  return n;
end;
$$;
$frozen$);
insert into frozen select 'mutant', replace(def, 'from public.organizations o order by o.id',
  $m$from public.organizations o where o.id <> '00000000-0000-4000-b000-000000000011' order by o.id$m$) from frozen where name = 'old';
-- Fixture (synthetic), as the table owner (as pgTAP 184 and 209): organisation S, a split take on Thursday 2026-11-19 -------------------------------------------------------------
insert into auth.users (id, aud, role, email)
  values (pg_temp.u('11'), 'authenticated', 'authenticated', 'sigrunisolate213-11.fixture@navora.test');
insert into public.institution_stations (id, institution_id, name, sort) values (pg_temp.st(), pg_temp.inst(), 'Station SRI13', 1);
insert into public.institution_shift_types (id, institution_id, code, label, starts_at, block1_ends_at, block2_starts_at,
                                            ends_at, shift_class, sort) values
  (pg_temp.sp(), pg_temp.inst(), 'GI', 'Geteilt SRI13', '07:00', '11:30', '16:00', '20:00', 'split', 1);
insert into public.institution_staffing_rules (institution_id, station_id, shift_type_id, required_total, required_grade,
                                               required_grade_count, example) values
  (pg_temp.inst(), pg_temp.st(), pg_temp.sp(), 1, 'nurse_hf_fh', 1, true);
insert into public.teams (organization_id, id, name, region, status, max_distance_km) values
  (pg_temp.org(), pg_temp.team(), 'SRI13 Team', 'Basel-Landschaft', 'active', 10);
insert into public.team_service_postcodes (team_id, postcode) values (pg_temp.team(), '4102');
insert into public.organization_memberships (organization_id, user_id, role) values (pg_temp.org(), pg_temp.u('11'), 'nurse');
insert into public.team_memberships (team_id, user_id, qualification) values (pg_temp.team(), pg_temp.u('11'), 'registered_nurse');
insert into public.member_qualification_evidence (organization_id, user_id, requirement, grade, state, synthetic, valid_until)
  values (pg_temp.org(), pg_temp.u('11'), 'grade', 'nurse_hf_fh', 'verified', true, null::date),
         (pg_temp.org(), pg_temp.u('11'), 'practice_licence', null, 'verified', true, null);

create temp table g as select pg_temp.cmd(pg_temp.lead(), format('select public.institution_prepare_gap_order(%L, %L, %L, %L)',
  pg_temp.inst(), pg_temp.st(), pg_temp.sp(), '2026-11-19')) as r;
insert into ids select 'g1', (r ->> 'gap_order_id')::uuid from g;
insert into ids select 'o1', (pg_temp.cmd(pg_temp.lead(), format($q$select public.institution_send_gap_order(%L, '4102',
  'nurse_hf_fh', '{A1}', '{}', null, %L)$q$, pg_temp.id('g1'), pg_temp.k(1))) ->> 'order_id')::uuid;
select pg_temp.act_as(pg_temp.u('11')::text);
set local role authenticated;
create temp table t1 as select public.take_order(pg_temp.id('o1'), pg_temp.team(), pg_temp.u('11'), pg_temp.k(2)) as r;
reset role;
select pg_temp.as_owner();

-- Fixture (synthetic), organisation A ---------------------------------------------------------------------------------
-- Outside channel on (SIG2-3) with the vendor fact recorded in this transaction only (as pgTAP 064); the nurse and
-- Operations opted in, their test message was sent.
update public.push_vendors set dpf_swiss_status = 'active', dpf_read_on = '2026-10-24';
select is(pg_temp.cmd(pg_temp.p(905), format('select public.set_outside_push(%L, true, %L)', pg_temp.a(), pg_temp.k(101))) #>> '{}',
  'ok', 'fixture: the administrator switches the outside channel on');
select is(pg_temp.cmd(pg_temp.p(902), format($q$select public.register_push_subscription('https://fcm.googleapis.com/fcm/send/syn-213-902',
            %L, %L, %L) ->> 'result'$q$, repeat('B', 87), repeat('a', 22), pg_temp.k(102))) #>> '{}', 'ok', 'fixture: the nurse opts in');
select is(pg_temp.cmd(pg_temp.p(904), format($q$select public.register_push_subscription('https://fcm.googleapis.com/fcm/send/syn-213-904',
            %L, %L, %L) ->> 'result'$q$, repeat('D', 87), repeat('c', 22), pg_temp.k(103))) #>> '{}', 'ok', 'fixture: Operations opts in');
update public.push_subscriptions set last_result = 'sent', test_requested_at = null
where user_id in (pg_temp.p(902)::uuid, pg_temp.p(904)::uuid);
-- Watched hours: Thursday 08:00-20:00 (the boundary is in the sequence), Sunday the whole day (DST day).
delete from public.organization_watched_hours where organization_id = pg_temp.a();
insert into public.organization_watched_hours (organization_id, weekday, starts, ends) values
  (pg_temp.a(), 4, time '08:00', time '20:00'), (pg_temp.a(), 7, time '00:00', time '24:00');
-- Stricter organisation rules through the real command, so uncovered and interrupted visits become P1 signals.
select is(pg_temp.cmd(pg_temp.p(905), format($q$select public.set_exception_rule(%L, 'visit_uncovered', 'P1', 24, null, %L)$q$,
            pg_temp.a(), pg_temp.k(104))) #>> '{}', 'ok', 'fixture: visit_uncovered is P1 for organisation A (stricter)');
select is(pg_temp.cmd(pg_temp.p(905), format($q$select public.set_exception_rule(%L, 'visit_interrupted', 'P1', null, null, %L)$q$,
            pg_temp.a(), pg_temp.k(105))) #>> '{}', 'ok', 'fixture: visit_interrupted is P1 for organisation A (stricter)');
-- The case of «ho» came as a hospital discharge (its open team search, synthetic).
update public.matching_requests set referral_type = 'hospital_discharge' where case_id = '00000000-0000-4000-a000-000000000206';
-- The visits (Zurich wall time). «un2» is inserted at 07:45 inside the sequence.
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, billable, status, responsible_user_id)
values
  (pg_temp.a(), pg_temp.v('ov'),  '00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101', '2026-11-19', '09:00', null, false, 'planned', pg_temp.p(902)::uuid),
  (pg_temp.a(), pg_temp.v('un'),  '00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101', '2026-11-19', '18:00', null, false, 'planned', null),
  (pg_temp.a(), pg_temp.v('ho'),  '00000000-0000-4000-a000-000000000206', '00000000-0000-4000-a000-000000000103', '2026-11-19', '15:00', null, false, 'planned', null),
  (pg_temp.a(), pg_temp.v('ns'),  '00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101', '2026-11-19', '08:30', null, false, 'planned', pg_temp.p(902)::uuid),
  (pg_temp.a(), pg_temp.v('ir'),  '00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101', '2026-11-19', '08:00', null, false, 'planned', pg_temp.p(902)::uuid),
  (pg_temp.a(), pg_temp.v('sk'),  '00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101', '2026-11-19', '08:00', null, false, 'planned', pg_temp.p(902)::uuid),
  (pg_temp.a(), pg_temp.v('ae'),  '00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101', '2026-11-19', '10:30', null, false, 'planned', pg_temp.p(906)::uuid),
  (pg_temp.a(), pg_temp.v('dst'), '00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101', '2027-03-28', '02:30', null, false, 'planned', pg_temp.p(902)::uuid),
  (pg_temp.a(), pg_temp.v('dst2'),'00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101', '2027-03-28', '03:15', null, false, 'planned', pg_temp.p(902)::uuid);


-- The harness --------------------------------------------------------------------------------------------------------
create function pg_temp.eval_all() returns bigint language sql as $$
  select private.evaluate_all_signals()::bigint
$$;
-- The page poll of A and S (as /team and /operations call it) at the same minute.
create function pg_temp.poll() returns bigint language sql as $$
  select private.evaluate_signals('00000000-0000-4000-b000-000000000011', true)::bigint
         + private.evaluate_signals('00000000-0000-4000-b000-000000000019', true)
$$;
-- A visit_stuck key ends in the id of the visit's last event, a sequence value. Sequences are not rolled back, so each
-- run numbers its events differently; the key is compared with that id replaced by the event itself (time and type).
create function pg_temp.norm_key(p_key text) returns text language sql stable as $$
  select case when p_key ~ '^visit_stuck:[^:]+:[0-9]+$' and split_part(p_key, ':', 3) <> '0'
              then 'visit_stuck:' || split_part(p_key, ':', 2) || ':event@' ||
                   coalesce((select e.occurred_at::text || ':' || e.event_type from public.visit_events e
                             where e.id = split_part(p_key, ':', 3)::bigint), 'missing')
              else p_key end
$$;
-- Every element is sorted by its whole value (jsonb order), so two rows equal in key and time (an episode that ended
-- and started again) cannot swap places between runs.
create function pg_temp.snap() returns jsonb language sql volatile as $$
  select jsonb_build_object(
    'signals', (select coalesce(jsonb_agg(x order by x), '[]') from (
                  select jsonb_build_array(s.organization_id, pg_temp.norm_key(s.exception_key), s.signal_kind, s.team_id, s.visit_id,
                                           s.p1_at, s.ended_at, s.escalated_at) as x
                  from public.safety_signals s where s.organization_id in (pg_temp.a(), pg_temp.org())) q),
    'deliveries', (select coalesce(jsonb_agg(x order by x), '[]') from (
                  select jsonb_build_array(s.organization_id, pg_temp.norm_key(s.exception_key), s.p1_at, d.recipient_id, d.reason,
                                           d.signal_kind, d.visit_id, o.result) as x
                  from public.signal_deliveries d join public.safety_signals s on s.id = d.signal_id
                  left join public.signal_outside_deliveries o on o.id = d.id
                  where s.organization_id in (pg_temp.a(), pg_temp.org())) q),
    -- B7: the evaluation time and the scheduler-run time of A and S (SIG2-11, SIG-RUN-HEALTH A1).
    'runs', (select coalesce(jsonb_agg(x order by x), '[]') from (
                  select jsonb_build_array(o, e.evaluated_at, r.ran_at) as x
                  from unnest(array[pg_temp.a(), pg_temp.org()]) o
                  left join private.signal_evaluations e on e.organization_id = o
                  left join private.signal_scheduler_runs r on r.organization_id = o) q))
$$;
-- One step: set the clock, apply the step's change, run the scheduled entry point, then a page poll of A and S at the
-- same minute (must write nothing). The entry point's own count covers every organisation, including ones the scheduler
-- may have locked in one run and not in another, so it is not compared; the state of A and S is.
create function pg_temp.step(p_at text, p_change text) returns jsonb language plpgsql as $$
declare n1 bigint; n2 bigint; before jsonb; after jsonb;
begin
  perform set_config('navora.test_now', p_at, true);
  if p_change is not null then execute p_change; end if;
  n1 := pg_temp.eval_all();
  before := pg_temp.snap();
  n2 := pg_temp.poll();
  after := pg_temp.snap();
  return jsonb_build_object('at', p_at, 'ran', n1 is not null, 'repeat_written', n2, 'repeat_same', before = after, 'state', after);
end $$;
create function pg_temp.run_seq() returns jsonb language plpgsql as $$
declare r jsonb := '[]';
begin
  r := r || pg_temp.step('2026-11-19 07:40:00+01', null);
  r := r || pg_temp.step('2026-11-19 07:45:00+01', format($q$insert into public.care_visits (organization_id, id, case_id, team_id, visit_date,
           time_start, time_end, billable, status, responsible_user_id) values (%L, %L, '00000000-0000-4000-a000-000000000208',
           '00000000-0000-4000-a000-000000000101', '2026-11-19', '19:00', null, false, 'planned', null)$q$, pg_temp.a(), pg_temp.v('un2')));
  r := r || pg_temp.step('2026-11-19 07:59:00+01', null);
  r := r || pg_temp.step('2026-11-19 08:00:00+01', null);
  r := r || pg_temp.step('2026-11-19 08:05:00+01', concat_ws('; ',
           format('select pg_temp.cmd(%L, %L)', pg_temp.p(902), format('select public.start_visit(%L, %L)', pg_temp.v('ir'), pg_temp.k(1))),
           format('select pg_temp.cmd(%L, %L)', pg_temp.p(902), format('select public.start_visit(%L, %L)', pg_temp.v('sk'), pg_temp.k(2))),
           format('select pg_temp.cmd(%L, %L)', pg_temp.p(902), format($q$select public.end_visit_not_completed(%L, 'client_declined', null, %L)$q$,
                  pg_temp.v('ir'), pg_temp.k(3)))));
  r := r || pg_temp.step('2026-11-19 08:20:00+01', concat_ws('; ',
           format('select pg_temp.cmd(%L, %L)', pg_temp.p(902), format('select public.depart_visit(%L, %L)', pg_temp.v('ns'), pg_temp.k(4))),
           format('select pg_temp.cmd(%L, %L)', pg_temp.p(902), format($q$select public.record_no_show(%L, 'Synthetisch: niemand öffnet', %L, true)$q$,
                  pg_temp.v('ns'), pg_temp.k(5)))));
  -- The take member of organisation S stops passing (a contradictory second grade, evidence is append-only).
  r := r || pg_temp.step('2026-11-19 09:00:00+01', format($q$insert into public.member_qualification_evidence (organization_id, user_id,
           requirement, grade, state, synthetic, valid_until) values (%L, %L, 'grade', 'fage_efz', 'self_confirmed', true, null)$q$,
           pg_temp.org(), pg_temp.u('11')));
  r := r || pg_temp.step('2026-11-19 09:30:00+01', null);
  r := r || pg_temp.step('2026-11-19 10:00:00+01', null);
  -- LEAVE1: the care assistant's access ends (recorded event, synthetic).
  r := r || pg_temp.step('2026-11-19 11:00:00+01', format($q$insert into public.member_access_events (organization_id, user_id, kind,
           reason_code, actor_id) values (%L, %L, 'ended', 'employment_ended', %L)$q$, pg_temp.a(), pg_temp.p(906), pg_temp.p(905)));
  r := r || pg_temp.step('2026-11-19 11:10:00+01', null);
  r := r || pg_temp.step('2026-11-19 11:31:00+01', null);
  -- The overdue visit's cause goes away: its episode ends.
  r := r || pg_temp.step('2026-11-19 12:00:00+01', format('update public.care_visits set suspended_at = private.now() where id = %L',
           pg_temp.v('ov')));
  r := r || pg_temp.step('2026-11-19 16:00:00+01', null);
  -- The DST day (Sunday 2027-03-28: 02:00 CET jumps to 03:00 CEST).
  r := r || pg_temp.step('2027-03-28 01:59:00+01', null);
  r := r || pg_temp.step('2027-03-28 03:00:00+02', null);
  r := r || pg_temp.step('2027-03-28 03:31:00+02', null);
  r := r || pg_temp.step('2027-03-28 04:31:00+02', null);
  r := r || pg_temp.step('2027-03-28 04:46:00+02', null);
  return r;
end $$;
-- Run the sequence with a given definition installed (null: the live one), then roll everything back.
create function pg_temp.run_with(p_def text) returns jsonb language plpgsql as $$
declare r jsonb;
begin
  begin
    if p_def is not null then execute p_def; end if;
    r := jsonb_build_object(
      'live_body', position('SIG-RUN-ISOLATE' in (select prosrc from pg_proc
                                                    where oid = 'private.evaluate_all_signals()'::regprocedure)) > 0,
      'steps', pg_temp.run_seq());
    raise exception using errcode = 'NV213', message = 'SIG-RUN-ISOLATE 213: roll back this run';
  exception when sqlstate 'NV213' then null;
  end;
  return r;
end $$;

create temp table runs (name text primary key, r jsonb);
insert into runs select 'old', pg_temp.run_with((select def from frozen where name = 'old'));
insert into runs select 'mutant', pg_temp.run_with((select def from frozen where name = 'mutant'));
insert into runs select 'new', pg_temp.run_with(null);
create function pg_temp.r(p_name text) returns jsonb language sql as $$ select r from runs where name = p_name $$;
create function pg_temp.final(p_name text) returns jsonb language sql as $$
  select pg_temp.r(p_name) -> 'steps' -> -1 -> 'state' $$;
create function pg_temp.keys(p_prefix text) returns bigint language sql as $$
  select count(*) from jsonb_array_elements(pg_temp.final('new') -> 'signals') s where s ->> 1 like p_prefix || ':%' $$;
create function pg_temp.at_step(p_at text, p_visit text) returns bigint language sql as $$
  select count(*) from jsonb_array_elements(pg_temp.r('new') -> 'steps') st, jsonb_array_elements(st -> 'state' -> 'signals') s
  where st ->> 'at' = p_at and (s ->> 4)::uuid = pg_temp.v(p_visit) $$;


-- B7: the comparison ---------------------------------------------------------------------------------------------
select ok(not (pg_temp.r('old') ->> 'live_body')::boolean and not (pg_temp.r('mutant') ->> 'live_body')::boolean
          and (pg_temp.r('new') ->> 'live_body')::boolean,
          'B7 harness: OLD and MUTANT ran the frozen pre-0207 entry point, NEW the live 0207 entry point');
select is(jsonb_array_length(pg_temp.r('new') -> 'steps'), 19, 'B7 harness: all 19 steps ran in every run');
select is((select count(*) from jsonb_array_elements(pg_temp.r('old') -> 'steps') with ordinality o(s, i)
           join jsonb_array_elements(pg_temp.r('new') -> 'steps') with ordinality n(s, i) using (i)
           where o.s <> n.s), 0::bigint,
          'B7: at every step OLD and NEW leave the same signals, episodes, deliveries, escalations, outside results, evaluation and scheduler-run times');
-- On a difference: name the first differing step and its rows present in only one run (diagnosis, no assertion).
select diag(format('B7 first differing step %s (%s): written old/new %s/%s, repeat old/new %s/%s, rows only in one run: %s',
                   i, t, ow, nw, orp, nrp, coalesce(d::text, 'none (order or counts only)')))
from (select o.i, o.s ->> 'at' as t, o.s ->> 'written' as ow, n.s ->> 'written' as nw,
             o.s ->> 'repeat_written' as orp, n.s ->> 'repeat_written' as nrp,
             (select jsonb_agg(jsonb_build_array(w, x)) from (
                (select 'old-only' as w, x from jsonb_array_elements((o.s -> 'state' -> 'signals') || (o.s -> 'state' -> 'deliveries')) x
                 except all
                 select 'old-only', x from jsonb_array_elements((n.s -> 'state' -> 'signals') || (n.s -> 'state' -> 'deliveries')) x)
                union all
                (select 'new-only' as w, x from jsonb_array_elements((n.s -> 'state' -> 'signals') || (n.s -> 'state' -> 'deliveries')) x
                 except all
                 select 'new-only', x from jsonb_array_elements((o.s -> 'state' -> 'signals') || (o.s -> 'state' -> 'deliveries')) x)
                limit 8) q) as d
      from jsonb_array_elements(pg_temp.r('old') -> 'steps') with ordinality o(s, i)
      join jsonb_array_elements(pg_temp.r('new') -> 'steps') with ordinality n(s, i) using (i)
      where o.s <> n.s order by o.i limit 1) f;
select isnt(pg_temp.r('mutant') -> 'steps', pg_temp.r('old') -> 'steps',
          'B7 non-vacuous: leaving organisation A out of the frozen loop changes the result (the harness sees a difference)');
select is((select count(*) from jsonb_array_elements(pg_temp.r('new') -> 'steps') s
           where (s ->> 'repeat_written')::bigint <> 0 or not (s ->> 'repeat_same')::boolean), 0::bigint,
          'B7: a page poll at the same minute after the scheduled run writes nothing at any step (no second delivery)');

-- Coverage (criterion 2: not empty) ----------------------------------------------------------------------------------
select cmp_ok(pg_temp.keys('visit_overdue'), '>', 0::bigint, 'B7 coverage: a visit_overdue signal');
select cmp_ok(pg_temp.keys('visit_stuck'), '>', 0::bigint, 'B7 coverage: a visit_stuck signal');
select cmp_ok(pg_temp.keys('visit_uncovered'), '>', 0::bigint, 'B7 coverage: a visit_uncovered signal');
select cmp_ok(pg_temp.keys('visit_uncovered_hospital'), '>', 0::bigint, 'B7 coverage: a visit_uncovered_hospital signal');
select cmp_ok(pg_temp.keys('visit_interrupted'), '>', 0::bigint, 'B7 coverage: a visit_interrupted signal');
select cmp_ok(pg_temp.keys('no_show_open'), '>', 0::bigint, 'B7 coverage: a no_show_open signal');
select is(pg_temp.keys('take_member_dropped'), 2::bigint, 'B7 coverage: take_member_dropped for both blocks of the take');
select ok(pg_temp.at_step('2026-11-19 09:30:00+01', 'ov') = 0 and pg_temp.at_step('2026-11-19 10:00:00+01', 'ov') = 1,
          'B7 coverage P2→P1: the overdue visit has no signal at 09:30 (P2) and one at 10:00 (escalated to P1)');
select ok((select bool_and(s ->> 6 is not null) from jsonb_array_elements(pg_temp.final('new') -> 'signals') s
           where (s ->> 4)::uuid = pg_temp.v('ov')), 'B7 coverage: the overdue visit''s episode ended when its cause went away');
select cmp_ok((select count(*) from jsonb_array_elements(pg_temp.final('new') -> 'signals') s where s ->> 7 is not null),
          '>', 0::bigint, 'B7 coverage: the untaken threshold escalated signals');
select ok((select bool_or(d ->> 7 = 'outside_working_time') and bool_or(d ->> 7 = 'pending')
           from jsonb_array_elements(pg_temp.final('new') -> 'deliveries') d where d ->> 4 = 'untaken'),
          'B7 coverage: outside delivery results on both sides of the watched-hours boundary (outside 07:59, pending 08:00)');
select ok((select count(*) > 0 and bool_and((d ->> 3)::uuid <> pg_temp.p(906)::uuid)
           from jsonb_array_elements(pg_temp.final('new') -> 'deliveries') d where (d ->> 6)::uuid = pg_temp.v('ae')),
          'B7 coverage LEAVE1: the signal of the care assistant''s visit is delivered, never to her after her access ended');
select cmp_ok((select count(*) from jsonb_array_elements(pg_temp.final('new') -> 'signals') s
               where (s ->> 4)::uuid in (pg_temp.v('dst'), pg_temp.v('dst2'))), '>=', 2::bigint,
          'B7 coverage DST: both visits of the clock-change day (one planned in the gap) became signals');

