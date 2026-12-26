-- SIG-RUN-HEALTH (brief docs/agents/briefs/SIG-RUN-HEALTH.md, approved 2026-12-04 15:39, criteria A1–A3, A5, A8, A9;
-- migration 0206). The gap since an organisation's last COMMITTED evaluation (its commit time, kept in
-- private.signal_evaluation_commits by the deferred trigger private.record_signal_gap) is reported live
-- (> 2 × private.signal_evaluator_interval() at read time) and, once the next evaluation commits, for the rest of the
-- Zurich day (private.signal_run_delays).
-- The recorder is DEFERRED (it runs at commit). pgTAP runs this file in one transaction that is rolled back, so the file
-- sets the trigger IMMEDIATE: it then runs at the end of each statement, which stands for the commit of that statement's
-- evaluation. Section D switches it back to deferred to show that the commit clock, not the start, is measured (#2203
-- finding 1); the real commit path in two sessions is step (d) of scripts/db-concurrency/sig-run-health.sh.
-- Every scenario runs at a PINNED clock (private.now() honours navora.test_now; the seed enables the test clock).
-- Sections: C catalogue and guards · P positive · N negative · R recorder never blocks an evaluation · E equivalence of
-- signals, deliveries and escalations with and without the recorder.
-- The lock-held skip of the scheduled run is NOT faked here (the advisory lock is re-entrant in one session): it is
-- proven with two real sessions by the `db` job step concurrency-sig-run-health (scripts/db-concurrency/sig-run-health.sh).
-- Users (seed): Operations …904 and admin …905 of organisation A (…011), admin …903 of organisation B (…012), nurse …902
-- (A, Testteam Nord), nurse …907 (A, access ended). Synthetic data only; everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(54);

-- CGR-110: this file evaluates organisations A and B and holds their SIG1 locks (waiting, never skipping), so the
-- scheduler's evaluator skips them until the rollback and cannot move their evaluated_at under this file.
select pg_advisory_xact_lock(hashtext('navora.sig1'), hashtext('00000000-0000-4000-b000-000000000011'));
select pg_advisory_xact_lock(hashtext('navora.sig1'), hashtext('00000000-0000-4000-b000-000000000012'));
select is((select count(*)::int from pg_locks
           where locktype = 'advisory' and pid = pg_backend_pid() and granted and objsubid = 2
             and classid::text::bigint = (hashtext('navora.sig1')::bigint & 4294967295)
             and objid::text::bigint in (hashtext('00000000-0000-4000-b000-000000000011')::bigint & 4294967295,
                                         hashtext('00000000-0000-4000-b000-000000000012')::bigint & 4294967295)),
  2, 'CGR-110: this file holds the SIG1 evaluation lock of organisation A and organisation B');

-- Each statement's evaluation stands for one committed evaluation (see the header); section D defers it again.
set constraints private.signal_evaluations_record_gap immediate;

create function pg_temp.a() returns uuid language sql as $$ select '00000000-0000-4000-b000-000000000011'::uuid $$;
create function pg_temp.b() returns uuid language sql as $$ select '00000000-0000-4000-b000-000000000012'::uuid $$;
create function pg_temp.p(n int) returns text language sql as $$ select '00000000-0000-4000-a000-' || lpad(n::text, 12, '0') $$;
create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('request.jwt.claims', '', true);
  select set_config('request.jwt.claim.sub', '', true);
$$;
create function pg_temp.pin(p_at text) returns void language sql as $$
  select set_config('navora.test_now', p_at, true);
$$;
-- One evaluation of organisation A or B at a pinned instant, as the scheduled run calls it (force). Literal ids: the
-- CGR-110 guard (tests/unit/cgr110-sig1-lock-every-evaluator-file.test.ts) checks the lock of each evaluated org.
create function pg_temp.ev_a(p_at text) returns integer language sql as $$
  select set_config('navora.test_now', p_at, true);
  select private.evaluate_signals('00000000-0000-4000-b000-000000000011', true);
$$;
create function pg_temp.ev_b(p_at text) returns integer language sql as $$
  select set_config('navora.test_now', p_at, true);
  select private.evaluate_signals('00000000-0000-4000-b000-000000000012', true);
$$;
-- The Operations/admin reader as a user: «org:late_live/late_today/delays_today» per row.
create function pg_temp.ops(uid int) returns text language plpgsql as $$
declare r text;
begin
  perform pg_temp.act_as(pg_temp.p(uid));
  execute 'set local role authenticated';
  select string_agg(right(d.organization_id::text, 3) || ':' || d.late_live || '/' || d.late_today || '/' || d.delays_today,
                    ',' order by d.organization_id)
    into r from public.signal_run_delay() d;
  execute 'reset role';
  perform pg_temp.as_owner();
  return coalesce(r, '');
end $$;
-- The span the Operations/admin reader shows for organisation A: «HH:MI:SS–HH:MI:SS» Zurich wall time.
create function pg_temp.ops_span(uid int) returns text language plpgsql as $$
declare r text;
begin
  perform pg_temp.act_as(pg_temp.p(uid));
  execute 'set local role authenticated';
  select to_char(private.at_zurich(d.last_late_from), 'HH24:MI:SS') || '–' || to_char(private.at_zurich(d.last_late_to), 'HH24:MI:SS')
    into r from public.signal_run_delay() d where d.organization_id = pg_temp.a();
  execute 'reset role';
  perform pg_temp.as_owner();
  return r;
end $$;
-- The team reader as a user: «org:late_live/late_today» per row.
create function pg_temp.team(uid int) returns text language plpgsql as $$
declare r text;
begin
  perform pg_temp.act_as(pg_temp.p(uid));
  execute 'set local role authenticated';
  select string_agg(right(s.organization_id::text, 3) || ':' || s.late_live || '/' || s.late_today, ',' order by s.organization_id)
    into r from public.my_signal_run_state() s;
  execute 'reset role';
  perform pg_temp.as_owner();
  return coalesce(r, '');
end $$;
create function pg_temp.rows_of(p_org uuid) returns text language sql as $$
  select coalesce(string_agg(d.day_zurich || '=' || d.delay_count || '/' || d.longest_gap_s, ',' order by d.day_zurich), '')
  from private.signal_run_delays d where d.organization_id = p_org
$$;

-- C. Catalogue and guards ------------------------------------------------------------------------------------------------
select ok((select c.relrowsecurity from pg_class c where c.oid = 'private.signal_run_delays'::regclass),
  'C1 A9: private.signal_run_delays has row level security on');
select ok(not has_table_privilege('anon', 'private.signal_run_delays', 'select, insert, update, delete')
          and not has_table_privilege('authenticated', 'private.signal_run_delays', 'select, insert, update, delete'),
  'C2 A9: anon and authenticated hold no privilege on private.signal_run_delays');
select ok((select c.relrowsecurity from pg_class c where c.oid = 'private.signal_evaluation_commits'::regclass)
          and not has_table_privilege('anon', 'private.signal_evaluation_commits', 'select, insert, update, delete')
          and not has_table_privilege('authenticated', 'private.signal_evaluation_commits', 'select, insert, update, delete'),
  'C13 A9: private.signal_evaluation_commits has row level security on and no privilege for anon or authenticated');
select is((select string_agg(t.tgname || ' ' || t.tgenabled::text || ' ' || t.tgfoid::regproc::text, ',')
           from pg_trigger t where t.tgrelid = 'private.signal_evaluations'::regclass and not t.tgisinternal),
  'signal_evaluations_record_gap O private.record_signal_gap',
  'C3 A1: one recorder trigger on private.signal_evaluations, enabled, calling private.record_signal_gap');
select ok((select pg_get_triggerdef(t.oid) like 'CREATE CONSTRAINT TRIGGER signal_evaluations_record_gap AFTER INSERT OR UPDATE OF evaluated_at ON private.signal_evaluations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW %'
           from pg_trigger t where t.tgname = 'signal_evaluations_record_gap'),
  'C4 A1: the recorder is a deferred constraint trigger: it runs per row at COMMIT of the evaluation (#2203 finding 1)');
select is((select string_agg(p.oid::regprocedure::text || '=' || p.prosecdef || '/' || coalesce('search_path=""' = any (p.proconfig), false),
                             ',' order by p.oid::regprocedure::text)
           from pg_proc p where p.oid in ('private.record_signal_gap()'::regprocedure, 'private.signal_run_state(uuid)'::regprocedure,
                                          'private.signal_commit_clock()'::regprocedure,
                                          'public.signal_run_delay()'::regprocedure, 'public.my_signal_run_state()'::regprocedure)),
  'my_signal_run_state()=true/true,private.record_signal_gap()=true/true,private.signal_commit_clock()=true/true,private.signal_run_state(uuid)=true/true,signal_run_delay()=true/true',
  'C5 A9: the five new functions are security definer with search_path = ''''');
select ok(not has_function_privilege('anon', 'public.signal_run_delay()', 'execute')
          and not has_function_privilege('anon', 'public.my_signal_run_state()', 'execute')
          and not has_function_privilege('anon', 'private.signal_run_state(uuid)', 'execute')
          and not has_function_privilege('anon', 'private.record_signal_gap()', 'execute')
          and not has_function_privilege('anon', 'private.signal_commit_clock()', 'execute'),
  'C6 A9: anon can execute none of the new functions');
select ok(has_function_privilege('authenticated', 'public.signal_run_delay()', 'execute')
          and has_function_privilege('authenticated', 'public.my_signal_run_state()', 'execute')
          and not has_function_privilege('authenticated', 'private.signal_run_state(uuid)', 'execute')
          and not has_function_privilege('authenticated', 'private.record_signal_gap()', 'execute')
          and not has_function_privilege('authenticated', 'private.signal_commit_clock()', 'execute'),
  'C7 A5: authenticated reaches only the two readers, not the internal state, the commit clock or the recorder');
select is(pg_get_function_result('public.my_signal_run_state()'::regprocedure),
  'TABLE(organization_id uuid, running boolean, late_live boolean, late_today boolean)',
  'C8 A5/A9: the team reader returns booleans only per organisation (no time stamp, count or person field)');
select is(pg_get_function_result('public.signal_evaluator_health()'::regprocedure),
  'TABLE(organization_id uuid, last_run_at timestamp with time zone, running boolean)',
  'C9 A5: public.signal_evaluator_health is not widened');
select ok((select p.prosecdef and 'search_path=""' = any (p.proconfig) and p.prosrc like '%private.push_dispatch_kick()%'
                  and p.prosrc like '%' || 'private.evaluate_signals' || '(org, true)%' and p.prosrc like '%private.signal_scheduler_runs%'
           from pg_proc p where p.oid = 'private.evaluate_all_signals()'::regprocedure)
          and not has_function_privilege('anon', 'private.evaluate_all_signals()', 'execute')
          and not has_function_privilege('authenticated', 'private.evaluate_all_signals()', 'execute'),
  'C10 A9: evaluate_all_signals keeps security definer, search_path '''', the push kick, the scheduler record, no execute for anon/authenticated');
select ok((select p.prosecdef and 'search_path=""' = any (p.proconfig)
                  and p.prosrc like '%pg_try_advisory_xact_lock(hashtext(''navora.sig1''), hashtext(p_org::text))%'
                  and p.prosrc like '%insert into private.signal_evaluations (organization_id, evaluated_at) values (p_org, private.now())%'
           from pg_proc p where p.oid = 'private.evaluate_signals(uuid, boolean)'::regprocedure)
          and not has_function_privilege('authenticated', 'private.evaluate_signals(uuid, boolean)', 'execute'),
  'C11 A1: evaluate_signals keeps its lock skip and writes evaluated_at in the evaluating transaction (unchanged)');
select ok((select bool_and(p.prosrc like '%2 * private.signal_evaluator_interval()%' and p.prosrc !~ '\m120\M')
           from pg_proc p where p.oid in ('private.record_signal_gap()'::regprocedure, 'private.signal_run_state(uuid)'::regprocedure)),
  'C12 A2: the limit is 2 × private.signal_evaluator_interval() in the recorder and the reader, never a literal');

-- Baseline: A and B evaluated at 09:00 Zurich on Thursday 2026-11-19; no earlier delay row of A or B in this transaction.
select pg_temp.ev_a('2026-11-19 09:00:00+01');
select pg_temp.ev_b('2026-11-19 09:00:00+01');
delete from private.signal_run_delays where organization_id in (pg_temp.a(), pg_temp.b());

-- P/N. Exactly two intervals is on time; one second more is late --------------------------------------------------------
select pg_temp.ev_a('2026-11-19 09:02:00+01');
select pg_temp.ev_b('2026-11-19 09:02:00+01');
select is(pg_temp.rows_of(pg_temp.a()), '', 'N1 A9: an on-time evaluation (gap exactly 2 intervals) records nothing');
select pg_temp.pin('2026-11-19 09:04:00+01');
select is(pg_temp.ops(904), '011:false/false/0', 'N2 A2: at exactly 2 intervals since the last evaluation the line is normal');
select pg_temp.pin('2026-11-19 09:04:01+01');
select is(pg_temp.ops(904), '011:true/false/0', 'P1 A3: one second later Operations of A sees «verzögert» live (no write)');
select is(pg_temp.rows_of(pg_temp.a()), '', 'P2 A3: the live state writes nothing');
select is(pg_temp.ops(905), '011:true/false/0', 'P3 A5: the administrator of A sees the same live state');
select pg_temp.ev_b('2026-11-19 09:04:01+01');
select is(pg_temp.ops(903), '012:false/true/1', 'P4 A9: B''s administrator sees only B''s own gap (09:02–09:04:01), never A''s live state');
select is(pg_temp.rows_of(pg_temp.b()), '2026-11-19=1/121', 'P5: B''s evaluation after the gap records B''s delay');

-- A comes back: one record for A, live cleared.
select pg_temp.ev_a('2026-11-19 09:04:01+01');
select is(pg_temp.rows_of(pg_temp.a()), '2026-11-19=1/121', 'P6 A8: the next committed evaluation records exactly one delay of 121 s for A');
select is(pg_temp.ops(904), '011:false/true/1', 'P7 A3: live cleared by itself; «heute verzögert» stays with the count');
select is(pg_temp.ops_span(904), '09:02:00–09:04:01', 'P8 A3: the reader names the span in Zurich wall time');

-- N3: A's delay never appears on B's line, B's never on A's (B evaluates on time from here).
select pg_temp.ev_b('2026-11-19 09:05:00+01');
select pg_temp.ev_b('2026-11-19 09:06:00+01');
select is(pg_temp.ops(903), '012:false/true/1', 'N3 A9: B''s administrator sees only B (one row, B''s own count)');
select is(pg_temp.ops(904), '011:false/true/1', 'N4 A9: A''s Operations sees only A (one row, A''s own count)');

-- P9: a failed (rolled back) run of A writes nothing; the gap stays open and is reported live and afterwards (CGR-326).
savepoint failed_run;
select pg_temp.ev_a('2026-11-19 09:05:01+01');
rollback to savepoint failed_run;
select pg_temp.pin('2026-11-19 09:06:02+01');
select is(pg_temp.ops(904), '011:true/true/1', 'P9 A8: after a rolled-back run the evaluation is still reported late live');
select pg_temp.ev_a('2026-11-19 09:06:02+01');
select is(pg_temp.rows_of(pg_temp.a()), '2026-11-19=2/121', 'P10 A8: the next successful run records the failed run''s gap (count 2)');
select is(pg_temp.ops_span(904), '09:04:01–09:06:02', 'P11 A3: the span is the last gap');

-- Team reader (A5): booleans only, own organisation only.
select is(pg_temp.team(902), '011:false/true', 'P12 A5: a nurse of A sees «heute verzögert» on /team (booleans)');
select pg_temp.pin('2026-11-19 09:08:03+01');
select is(pg_temp.team(902), '011:true/true', 'P13 A5: a nurse of A sees «verzögert» live');
select is(pg_temp.team(903), '012:true/true', 'N5 A9: B''s member reads only B (B last evaluated 09:06:00)');
select pg_temp.act_as(pg_temp.p(902));
select is((select string_agg(right(s.organization_id::text, 3) || '=' || (s.running = private.signal_evaluator_live(s.organization_id)), ',')
           from public.my_signal_run_state() s),
  '011=true', 'P14 A4: the team reader''s «running» is the unchanged CR-077 liveness of the scheduler');
select pg_temp.as_owner();

-- N: who reads nothing.
select is(pg_temp.ops(902), '', 'N6 A9: a nurse reads no Operations delay line (no span, no count)');
insert into public.member_access_events (organization_id, user_id, kind, reason_code, actor_id)
values (pg_temp.a(), pg_temp.p(905)::uuid, 'ended', 'employment_ended', pg_temp.p(904)::uuid);
select is(pg_temp.ops(905), '', 'N7 LEAVE1-3: an administrator whose access ended reads no Operations line (synthetic end event)');
select is(pg_temp.team(907), '', 'N8 LEAVE1-3: a member whose access ended reads no team line');
set local role anon;
select throws_ok($$ select * from public.signal_run_delay() $$, '42501', null, 'N9 A9: anon cannot execute the Operations reader');
select throws_ok($$ select * from public.my_signal_run_state() $$, '42501', null, 'N10 A9: anon cannot execute the team reader');
reset role;

-- W = the current Zurich day.
select pg_temp.pin('2026-11-20 09:00:00+01');
select is(pg_temp.ops(904), '011:true/false/0', 'N11 A2/A3: the next Zurich day «heute verzögert» is gone by itself (live still late)');
-- A gap across midnight counts on the day the evaluation came back.
select pg_temp.ev_a('2026-11-19 23:59:30+01');
select pg_temp.ev_a('2026-11-20 00:02:00+01');
select is(pg_temp.rows_of(pg_temp.a()), '2026-11-19=3/53608,2026-11-20=1/150',
  'P15 A2: 23:59:30 → 00:02:00 (150 s) counts on 2026-11-20; the long gap before it on 2026-11-19');
select pg_temp.pin('2026-11-20 00:02:30+01');
select is(pg_temp.ops(904), '011:false/true/1', 'P16 A3: on the new day the line shows that day''s delay only');

-- A poll's committed evaluation is an evaluation (A1): a skipped scheduled run covered by a poll is no gap.
select pg_temp.pin('2026-11-20 00:03:30+01');
select private.evaluate_signals('00000000-0000-4000-b000-000000000011', false);
select pg_temp.pin('2026-11-20 00:05:00+01');
select private.evaluate_signals('00000000-0000-4000-b000-000000000011', false);
select is(pg_temp.rows_of(pg_temp.a()), '2026-11-19=3/53608,2026-11-20=1/150',
  'N12 A1: poll evaluations 90 s apart (no scheduled run between) record no delay');
select pg_temp.pin('2026-11-20 00:06:30+01');
select is(pg_temp.ops(904), '011:false/true/1', 'N13 A1: 90 s after the poll''s evaluation the line is not late');
-- A clock that moved backwards is no delay.
select pg_temp.ev_a('2026-11-20 00:01:00+01');
select is(pg_temp.rows_of(pg_temp.a()), '2026-11-19=3/53608,2026-11-20=1/150', 'N14: an earlier evaluated_at records nothing');

-- R. The recorder never blocks an evaluation: with the delay table refusing every write, the evaluation still commits.
create function pg_temp.recorder_broken() returns jsonb language plpgsql as $$
declare r jsonb;
begin
  begin
    alter table private.signal_run_delays add constraint sig_run_health_211_refuse check (delay_count < 0) not valid;
    -- Deferred as in production: the failing recorder runs at «commit» (set constraints immediate), which must not raise.
    execute 'set constraints private.signal_evaluations_record_gap deferred';
    perform pg_temp.ev_a('2026-11-20 00:10:00+01');
    execute 'set constraints private.signal_evaluations_record_gap immediate';
    r := jsonb_build_object(
      'evaluated_at', (select e.evaluated_at = timestamptz '2026-11-20 00:10:00+01' from private.signal_evaluations e
                       where e.organization_id = pg_temp.a()),
      'rows', pg_temp.rows_of(pg_temp.a()));
    raise exception using errcode = 'NV211', message = 'SIG-RUN-HEALTH 211: roll back the broken recorder';
  exception when sqlstate 'NV211' then null;
  end;
  return r;
end $$;
select is(pg_temp.recorder_broken(),
  jsonb_build_object('evaluated_at', true, 'rows', '2026-11-19=3/53608,2026-11-20=1/150'),
  'R1: a failing recorder at commit (warning only) does not abort the evaluation: evaluated_at is written, no delay row');
set constraints private.signal_evaluations_record_gap immediate;

-- E. Equivalence (A1, A9, CGR-326 (8)): the same state and clock sequence through the unchanged evaluator, once with
-- the live recorder and once with the recorder replaced by a no-op, each in a rolled-back subtransaction. Collected
-- into a plpgsql variable (survives the rollback): organisation A's safety_signals (key, kind, team, visit, p1_at,
-- ended_at, escalated_at) and signal_deliveries (key, recipient, reason, kind, visit, outside result). Ids not compared.
-- Fixture: one planned visit of nurse …902 (case …208, Testteam Nord) on Thursday 2026-11-26 08:00, never started:
-- overdue P2 at 08:00, P1 one hour later (CR-038), untaken threshold to Operations (SIG1-5); gaps of 180 s and 240 s.
create function pg_temp.snap() returns jsonb language sql volatile as $$
  select jsonb_build_object(
    'signals', (select coalesce(jsonb_agg(x order by x), '[]') from (
                  select jsonb_build_array(s.exception_key, s.signal_kind, s.team_id, s.visit_id, s.p1_at, s.ended_at, s.escalated_at) as x
                  from public.safety_signals s where s.organization_id = pg_temp.a()) q),
    'deliveries', (select coalesce(jsonb_agg(x order by x), '[]') from (
                  select jsonb_build_array(s.exception_key, s.p1_at, d.recipient_id, d.reason, d.signal_kind, d.visit_id, o.result) as x
                  from public.signal_deliveries d join public.safety_signals s on s.id = d.signal_id
                  left join public.signal_outside_deliveries o on o.id = d.id
                  where s.organization_id = pg_temp.a()) q))
$$;
create function pg_temp.run_with(p_noop boolean) returns jsonb language plpgsql as $$
declare r jsonb := '[]'; t text;
begin
  begin
    if p_noop then
      execute $f$create or replace function private.record_signal_gap() returns trigger language plpgsql security definer
                 set search_path = '' as $b$ begin return null; end; $b$ $f$;
    end if;
    perform pg_temp.ev_a('2026-11-26 07:30:00+01');
    insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, billable, status, responsible_user_id)
    values (pg_temp.a(), 'a2110000-0000-4000-8000-000000000001', '00000000-0000-4000-a000-000000000208',
            '00000000-0000-4000-a000-000000000101', '2026-11-26', '08:00', null, false, 'planned', pg_temp.p(902)::uuid);
    foreach t in array array['2026-11-26 08:30:00+01', '2026-11-26 09:00:00+01', '2026-11-26 09:03:00+01',
                             '2026-11-26 09:20:00+01', '2026-11-26 09:24:00+01', '2026-11-26 09:25:00+01'] loop
      perform pg_temp.ev_a(t);
      r := r || jsonb_build_array(jsonb_build_object('at', t, 'state', pg_temp.snap()));
    end loop;
    r := jsonb_build_object('steps', r,
                            'delays', (select coalesce(sum(d.delay_count), 0) from private.signal_run_delays d
                                       where d.organization_id = pg_temp.a() and d.day_zurich = '2026-11-26'));
    raise exception using errcode = 'NV211', message = 'SIG-RUN-HEALTH 211: roll back this run';
  exception when sqlstate 'NV211' then null;
  end;
  return r;
end $$;
create temp table runs (name text primary key, r jsonb);
insert into runs select 'with', pg_temp.run_with(false);
insert into runs select 'without', pg_temp.run_with(true);
create function pg_temp.r(p_name text) returns jsonb language sql as $$ select r from runs where name = p_name $$;

select ok((pg_temp.r('with') ->> 'delays')::int >= 3 and (pg_temp.r('without') ->> 'delays')::int = 0,
  'E1 harness: the live recorder recorded the gaps (≥ 3), the no-op recorder none (the comparison is not vacuous)');
select ok((select count(*) from jsonb_array_elements(pg_temp.r('with') -> 'steps' -> -1 -> 'state' -> 'signals') s
           where s ->> 3 = 'a2110000-0000-4000-8000-000000000001') = 1
          and (select count(*) from jsonb_array_elements(pg_temp.r('with') -> 'steps' -> -1 -> 'state' -> 'deliveries') d
               where d ->> 5 = 'a2110000-0000-4000-8000-000000000001') >= 1,
  'E2 harness: the fixture visit became a P1 signal with at least one delivery');
select is(pg_temp.r('with') -> 'steps', pg_temp.r('without') -> 'steps',
  'E3 A1/A9: at every step the same signals, episodes, deliveries, escalations and outside results with and without the recorder');
select is((select prosrc like '%signal_run_delays%' from pg_proc where oid = 'private.record_signal_gap()'::regprocedure), true,
  'E4 harness: the live recorder is back after the no-op run (the run was rolled back)');

-- D. At commit, not at start (#2203 finding 1; A1 «last committed evaluation»). evaluated_at is the start of the
-- evaluating transaction; the job evaluates every organisation in one transaction, so its signals become visible only at
-- its commit. Here: A committed at 10:00:00; the next run starts on time at 10:01:00 and commits at 10:02:40.
create function pg_temp.commit_of_a() returns text language sql as $$
  select to_char(private.at_zurich(c.committed_at), 'HH24:MI:SS') from private.signal_evaluation_commits c
  where c.organization_id = pg_temp.a()
$$;
select pg_temp.ev_a('2026-11-21 10:00:00+01');
delete from private.signal_run_delays where organization_id = pg_temp.a() and day_zurich = '2026-11-21';
set constraints private.signal_evaluations_record_gap deferred;
select pg_temp.ev_a('2026-11-21 10:01:00+01');
select is(pg_temp.commit_of_a() || ' ' || pg_temp.rows_of(pg_temp.a()), '10:00:00 2026-11-19=3/53608,2026-11-20=1/150',
  'D1 A1: before the commit the recorder has not run (deferred): commit time and delay rows unchanged');
select pg_temp.pin('2026-11-21 10:02:40+01');
set constraints private.signal_evaluations_record_gap immediate;  -- the commit of the 10:01:00 run, at 10:02:40
select is(pg_temp.rows_of(pg_temp.a()), '2026-11-19=3/53608,2026-11-20=1/150,2026-11-21=1/160',
  'D2 A1: a run that started on time but committed 160 s after the previous commit records one delay of 160 s (start to start: 60 s)');
select is(pg_temp.ops_span(904) || ' ' || pg_temp.commit_of_a(), '10:00:00–10:02:40 10:02:40',
  'D3 A3: the span runs from commit to commit; the new commit time is kept');
select pg_temp.pin('2026-11-21 10:04:10+01');
select is(pg_temp.ops(904), '011:false/true/1',
  'D4 A3: 90 s after the commit the line is not late live, although that run started 190 s ago (live measures from the commit too)');
-- The first commit after the migration has no commit row: the previous evaluation's start is the lower bound.
delete from private.signal_evaluation_commits where organization_id = pg_temp.a();
select pg_temp.ev_a('2026-11-21 10:05:30+01');
select is(pg_temp.rows_of(pg_temp.a()) || ' ' || pg_temp.commit_of_a(),
  '2026-11-19=3/53608,2026-11-20=1/150,2026-11-21=2/270 10:05:30',
  'D5: without a commit row the gap is measured from the previous start (10:01:00 → 10:05:30, 270 s), and the commit is kept');

select * from finish();
rollback;
