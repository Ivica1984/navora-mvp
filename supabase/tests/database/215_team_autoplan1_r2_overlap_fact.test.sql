-- TEAM-AUTOPLAN-1 R2 (brief docs/agents/briefs/TEAM-AUTOPLAN-1.md, ADR-249; CGR-144 / PS-129). Synthetic data only.
-- PLAN2 (private.generate_case_plan) names the primary nurse on every generated visit. Two cases with the same primary nurse
-- and the same daily window give one nurse two visits at the same time (probe #2239 file 215, reproduced here in section 1).
-- R2: PLAN2 takes the same per-member-and-day lock as every other assignment path (section 2, probe test 5), the overlap is a
-- yes/no fact for the team (section 3, public.team_visit_overlaps), and NAVORA never refuses or re-assigns (section 4).
-- Own fixture, no simulation organisation (QUAL1 does not decide here). No rule is invented: whether an overlap is allowed is
-- not decided by NAVORA (CR-173).
begin;
create extension if not exists pgtap with schema extensions;

select plan(24);

create function pg_temp.u(n int) returns uuid language sql immutable as $$
  select ('a2150000-0000-4000-a000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.org() returns uuid language sql immutable as $$ select 'a2150000-0000-4000-b000-000000000001'::uuid $$;
create function pg_temp.org2() returns uuid language sql immutable as $$ select 'a2150000-0000-4000-b000-000000000002'::uuid $$;
create function pg_temp.ta() returns uuid language sql immutable as $$ select 'a2150000-0000-4000-a000-000000000011'::uuid $$;
create function pg_temp.tb() returns uuid language sql immutable as $$ select 'a2150000-0000-4000-a000-000000000012'::uuid $$;
create function pg_temp.c(n int) returns uuid language sql immutable as $$
  select ('a2150000-0000-4000-c000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.today() returns date language sql stable as $$ select (private.at_zurich(private.now()))::date $$;
create function pg_temp.add_item(p_case int, p_team uuid, p_from time, p_to time) returns text language plpgsql as $$
declare st text; msg text;
begin
  insert into public.care_plan_items (organization_id, case_id, team_id, service, category, planned_minutes, frequency,
                                      review_date, created_by, freq_times, freq_period, window_start, window_end)
  values (pg_temp.org(), pg_temp.c(p_case), p_team, 'Synth Leistung C', 'C', 30, 'täglich',
          current_date + 90, pg_temp.u(1), 1, 'day', p_from, p_to);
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
    and a.responsible_user_id = pg_temp.u(1) $$;
-- Whether this transaction holds the advisory xact lock of a hashtextextended key (classid/objid are its two halves).
create function pg_temp.holds(k text) returns boolean language sql volatile as $$
  select exists (select 1 from pg_locks l
                 where l.locktype = 'advisory' and l.pid = pg_backend_pid() and l.objsubid = 1 and l.granted
                   and ((l.classid::bigint << 32) | l.objid::bigint) = hashtextextended(k, 0)) $$;
create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid::text, true);
$$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('request.jwt.claims', '', true);
  select set_config('request.jwt.claim.sub', '', true);
$$;
-- The reader as a signed-in person (role authenticated, so the grant is checked too): number of rows, or the SQLSTATE.
create function pg_temp.read_as(uid uuid, p_from date, p_to date, p_team uuid default null) returns text language plpgsql as $$
declare n int; st text;
begin
  perform pg_temp.act_as(uid);
  execute 'set local role authenticated';
  begin
    select count(*)::int into n from public.team_visit_overlaps(coalesce(p_team, pg_temp.ta()), p_from, p_to);
  exception when others then
    get stacked diagnostics st = returned_sqlstate;
  end;
  execute 'reset role';
  perform pg_temp.as_owner();
  return coalesce(st, n::text);
end $$;

-- Rows of the reader for team A that are not K1/K2 visits of team A (as n1).
create function pg_temp.foreign_rows() returns int language plpgsql as $$
declare n int;
begin
  perform pg_temp.act_as(pg_temp.u(1));
  select count(*)::int into n from public.team_visit_overlaps(pg_temp.ta(), pg_temp.today(), pg_temp.today() + 13) r
  where r.visit_id in (select id from public.care_visits where team_id <> pg_temp.ta() or case_id = pg_temp.c(4));
  perform pg_temp.as_owner();
  return n;
end $$;

-- Fixture (as the table owner) ------------------------------------------------------------------------------------------------
-- n1: primary nurse in teams A and B; n2: member of A whose access ended (LEAVE1); n3: org member outside team A;
-- n4: member of another organisation.
insert into public.organizations (id, name) values (pg_temp.org(), 'Synthetische Organisation R2 CGR-144'),
                                                   (pg_temp.org2(), 'Synthetische Organisation R2 andere');
insert into auth.users (id, email) select pg_temp.u(n), 'r2-cgr144-n' || n || '@navora.test' from generate_series(1, 4) n;
insert into public.organization_memberships (organization_id, user_id, role) values
  (pg_temp.org(), pg_temp.u(1), 'nurse'), (pg_temp.org(), pg_temp.u(2), 'nurse'), (pg_temp.org(), pg_temp.u(3), 'nurse'),
  (pg_temp.org2(), pg_temp.u(4), 'nurse');
insert into public.teams (organization_id, id, name, region, status) values
  (pg_temp.org(), pg_temp.ta(), 'Synth Team R2 A', 'Basel', 'active'),
  (pg_temp.org(), pg_temp.tb(), 'Synth Team R2 B', 'Basel', 'active');
insert into public.team_memberships (team_id, user_id, qualification) values
  (pg_temp.ta(), pg_temp.u(1), 'registered_nurse'), (pg_temp.tb(), pg_temp.u(1), 'registered_nurse'),
  (pg_temp.ta(), pg_temp.u(2), 'registered_nurse');
insert into public.member_access_events (organization_id, user_id, kind, reason_code, actor_id)
values (pg_temp.org(), pg_temp.u(2), 'ended', 'employment_ended', pg_temp.u(1));
-- K1, K2 (team A, 08:00–09:00), K3 (team B, 08:00–09:00), K4 (team A, 14:00–15:00: no overlap).
insert into public.cases (organization_id, id, name, first_name, last_name, region, status, urgency, assigned_team_id,
                          primary_nurse_id, deputy_nurse_id, needs_assessment_done_at, medical_order_status)
select pg_temp.org(), pg_temp.c(n), 'Synth P' || n, 'Synth', 'P' || n, 'Basel', 'laufend', 'mittel',
       case when n = 3 then pg_temp.tb() else pg_temp.ta() end, pg_temp.u(1), null, now(), 'present'
from generate_series(1, 4) n;

-- 1. Reproduction: PLAN2 still names the primary nurse on both series ----------------------------------------------------------
select is(pg_temp.add_item(1, pg_temp.ta(), '08:00', '09:00'), null, 'K1: a daily 08:00–09:00 item is saved, the PLAN2 series generated');

-- 2. PS-129: PLAN2 takes the per-member-and-day lock (probe #2239 file 215 test 5) --------------------------------------------
select ok(pg_temp.holds('plan3_busy:' || pg_temp.u(1)::text || ':' || (pg_temp.today() + 1)::text)
          and pg_temp.holds('plan3_busy:' || pg_temp.u(1)::text || ':' || (pg_temp.today() + 28)::text)
          and pg_temp.holds('order_take_member:' || pg_temp.u(1)::text),
  'PS-129: generating K1 holds the plan3_busy lock of the nurse for the first and the last generated day, and her take lock');
select is(pg_temp.add_item(2, pg_temp.ta(), '08:00', '09:00'), null, 'K2: the same window for a second case with the same nurse is saved');
select is(pg_temp.add_item(3, pg_temp.tb(), '08:00', '09:00'), null, 'K3 (team B): the same window again is saved');
select is(pg_temp.add_item(4, pg_temp.ta(), '14:00', '15:00'), null, 'K4: an afternoon window for the same nurse is saved');
select ok(pg_temp.pairs() > 0,
  'CGR-144 reproduced: PLAN2 gives the same member overlapping visits of K1 and K2 (' || pg_temp.pairs() || ' pairs)');
select ok((select p.prosrc ~ '(plan3_busy|member_visit_overlap)'
           from pg_proc p where p.oid = 'private.generate_case_plan(uuid, uuid)'::regprocedure),
  'probe #2239 file 215 test 5: PLAN2 takes the plan3_busy lock per member and day (through member_visit_overlap)');
select ok((select p.prosrc !~ 'team_day_proposal_settings'
           from pg_proc p where p.oid = 'private.generate_case_plan(uuid, uuid)'::regprocedure),
  'lock order (ADR-249, eng finding on #2259): PLAN2 holds the case row and never takes the team row lock');
select ok((select strpos(p.prosrc, 'from public.cases where id = p_case_id for update') > 0
                  and strpos(p.prosrc, 'from public.cases where id = p_case_id for update')
                      < strpos(p.prosrc, 'order by x.visit_date, x.time_start, x.id')
                  and strpos(p.prosrc, 'order by x.visit_date, x.time_start, x.id')
                      < strpos(p.prosrc, '''order_take_member:''')
                  and strpos(p.prosrc, '''order_take_member:''')
                      < strpos(p.prosrc, 'for d in select')
                  and strpos(p.prosrc, 'for d in select')
                      < strpos(p.prosrc, 'perform private.member_visit_overlap(')
           from pg_proc p where p.oid = 'private.generate_case_plan(uuid, uuid)'::regprocedure),
  'R2-L1 lock order (0210): case row, then the future generated visit rows, then the person locks, all before the first visit write (scripts/db-concurrency/plan2-member-lock-order.sh)');

-- 3. The fact: one rule source, the same answer as the locking function ------------------------------------------------------
select is((select count(*)::int from public.care_visits x
           where x.case_id in (pg_temp.c(1), pg_temp.c(2), pg_temp.c(3), pg_temp.c(4)) and x.plan_generated
             and private.visit_overlap_fact(x.id, x.responsible_user_id)
                 is distinct from private.member_visit_overlap(x.id, x.responsible_user_id)), 0,
  'private.visit_overlap_fact answers exactly as private.member_visit_overlap on every generated visit of K1–K4');
select ok((select bool_and(private.visit_overlap_fact(x.id, x.responsible_user_id)) from public.care_visits x
           where x.case_id = pg_temp.c(2) and x.plan_generated),
  'fact true: every K2 visit overlaps a K1 visit of the same nurse');
select ok((select not bool_or(private.visit_overlap_fact(x.id, x.responsible_user_id)) from public.care_visits x
           where x.case_id = pg_temp.c(4) and x.plan_generated),
  'fact false: no K4 visit (14:00–15:00) overlaps');
select is((select p.provolatile::text from pg_proc p where p.oid = 'private.visit_overlap_fact(uuid, uuid)'::regprocedure), 's',
  'the fact is a stable read (no lock, no write)');
select ok((select p.prosrc !~ 'advisory' from pg_proc p where p.oid = 'private.visit_overlap_fact(uuid, uuid)'::regprocedure),
  'the fact takes no advisory lock (a 7-day read never queues behind takes and confirms)');

-- The team's reader --------------------------------------------------------------------------------------------------------------
select is(pg_temp.read_as(pg_temp.u(1), pg_temp.today(), pg_temp.today() + 13),
          (select count(*)::text from public.care_visits x
           where x.case_id in (pg_temp.c(1), pg_temp.c(2)) and x.visit_date between pg_temp.today() and pg_temp.today() + 13),
  'a member of team A sees every K1 and K2 visit of the next 14 days as overlapping');
select is(pg_temp.foreign_rows(), 0,
  'the asking team sees only its own overlapping visits: none of team B (K3) and none of K4');
select is(pg_temp.read_as(pg_temp.u(1), pg_temp.today(), pg_temp.today() + 14), '0',
  'bounded read: a range of more than 14 days returns nothing');
select is(pg_temp.read_as(pg_temp.u(1), pg_temp.today() - 3, pg_temp.today() - 1), '0',
  'only future and today: a past range returns nothing');
select is(pg_temp.read_as(pg_temp.u(2), pg_temp.today(), pg_temp.today() + 13), '0',
  'LEAVE1-3: a team member whose access ended reads nothing');
select is(pg_temp.read_as(pg_temp.u(3), pg_temp.today(), pg_temp.today() + 13), '0',
  'PLAN3-8: an organisation member outside the team reads nothing');
select is(pg_temp.read_as(pg_temp.u(4), pg_temp.today(), pg_temp.today() + 13), '0',
  'a member of another organisation reads nothing');
select ok(not has_function_privilege('anon', 'public.team_visit_overlaps(uuid, date, date)', 'execute')
          and not has_function_privilege('anon', 'private.visit_overlap_fact(uuid, uuid)', 'execute')
          and not has_function_privilege('authenticated', 'private.visit_overlap_fact(uuid, uuid)', 'execute'),
  'grants: anon may not run the reader; nobody outside the owner runs the private fact');

-- 4. Never a refusal or automatic re-assignment (PS-129 remedy text), no churn -----------------------------------------------
select is((select count(*)::int from public.care_visits
           where case_id in (pg_temp.c(1), pg_temp.c(2), pg_temp.c(3)) and plan_generated and status = 'planned'
             and responsible_user_id is distinct from pg_temp.u(1)), 0,
  'PS-129: the overlap never re-assigns or opens a generated visit (every series keeps the primary nurse)');
select is((private.generate_case_plan(pg_temp.c(2), private.plan_system_actor()) ->> 'regenerated')::int, 0,
  'PS-129: a second run neither refuses nor churns the overlapping series');

select * from finish();
rollback;
