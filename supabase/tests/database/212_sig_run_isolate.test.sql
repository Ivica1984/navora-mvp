-- SIG-RUN-ISOLATE (brief docs/agents/briefs/SIG-RUN-ISOLATE.md, criteria B1–B4, B6, B8; migration 0207; CGR-327, PS-272).
-- Tests 1–5 are the red probe of #2213 (red on recovery/main 92252b54: tests 3–5), now expected green.
--
-- Fault injection (test fixtures only, rolled back): triggers whose function lives in pg_temp raise for organisation A
-- (…011) only, (i) before its private.signal_evaluations row is written (B1, B3), (ii) after its evaluation has ended an
-- open safety signal (B2: a write of A's own that must not survive), (iii) with SQLSTATE 57014 (B4). For B6 the dispatch
-- kick is re-created in this transaction with a body that raises (DDL is transactional). A sorts first (order by o.id),
-- so B (…012) and C (…013) come after it in the same run.
-- B5 (a failed organisation's lock stays held during the run) needs a second session: scripts/db-concurrency/sig-run-isolate.sh.
-- B7 (equivalence without a fault): pgTAP 213. Synthetic seed organisations only; everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(22);

-- CGR-110: hold the SIG1 lock of every organisation (waiting, never skipping), so the local stack's pg_cron job cannot
-- hold one of them and make an evaluation skip for the wrong reason. Advisory xact locks are re-entrant in this session.
select pg_advisory_xact_lock(hashtext('navora.sig1'), hashtext('00000000-0000-4000-b000-000000000011'));
select pg_advisory_xact_lock(hashtext('navora.sig1'), hashtext('00000000-0000-4000-b000-000000000012'));
select pg_advisory_xact_lock(hashtext('navora.sig1'), hashtext('00000000-0000-4000-b000-000000000013'));
select pg_advisory_xact_lock(hashtext('navora.sig1'), hashtext(o.id::text)) from public.organizations o order by o.id;
select is((select count(*)::int from pg_locks
           where locktype = 'advisory' and pid = pg_backend_pid() and granted and objsubid = 2
             and classid::text::bigint = (hashtext('navora.sig1')::bigint & 4294967295)
             and objid::text::bigint in ((hashtext('00000000-0000-4000-b000-000000000011')::bigint & 4294967295),
                                         (hashtext('00000000-0000-4000-b000-000000000012')::bigint & 4294967295),
                                         (hashtext('00000000-0000-4000-b000-000000000013')::bigint & 4294967295))),
  3, 'CGR-110: this file holds the SIG1 evaluation lock of orgs A, B and C, so no concurrent evaluator takes it');

create function pg_temp.a() returns uuid language sql as $$ select '00000000-0000-4000-b000-000000000011'::uuid $$;
create function pg_temp.b() returns uuid language sql as $$ select '00000000-0000-4000-b000-000000000012'::uuid $$;
create function pg_temp.c() returns uuid language sql as $$ select '00000000-0000-4000-b000-000000000013'::uuid $$;
create function pg_temp.old() returns timestamptz language sql as $$ select timestamptz '2000-01-01 00:00+00' $$;
create function pg_temp.eval_at(p_org uuid) returns timestamptz language sql as $$
  select e.evaluated_at from private.signal_evaluations e where e.organization_id = p_org $$;
-- Baseline: A, B and C last evaluated, committed and scheduled long ago, no failure recorded today.
create function pg_temp.baseline() returns void language sql as $$
  insert into private.signal_evaluations (organization_id, evaluated_at)
  select x, pg_temp.old() from unnest(array[pg_temp.a(), pg_temp.b(), pg_temp.c()]) x
  on conflict (organization_id) do update set evaluated_at = excluded.evaluated_at;
  insert into private.signal_evaluation_commits (organization_id, committed_at)
  select x, pg_temp.old() from unnest(array[pg_temp.a(), pg_temp.b(), pg_temp.c()]) x
  on conflict (organization_id) do update set committed_at = excluded.committed_at;
  insert into private.signal_scheduler_runs (organization_id, ran_at)
  select x, pg_temp.old() from unnest(array[pg_temp.a(), pg_temp.b(), pg_temp.c()]) x
  on conflict (organization_id) do update set ran_at = excluded.ran_at;
$$;
select pg_temp.baseline();
delete from private.signal_run_failures;

-- (i) Fault before A's evaluation row is written.
create function pg_temp.fault_eval() returns trigger language plpgsql as $$
begin
  if new.organization_id = '00000000-0000-4000-b000-000000000011' then
    raise exception 'SIG-RUN-ISOLATE 212: injected fault in the evaluation of org A';
  end if;
  return new;
end;
$$;
create trigger zz_sri212_fault before insert or update on private.signal_evaluations
  for each row execute function pg_temp.fault_eval();

-- 2: the injected fault fires in org A's own evaluation (green before and after the change).
select throws_ok($$select private.evaluate_signals('00000000-0000-4000-b000-000000000011', true)$$,
  'P0001', 'SIG-RUN-ISOLATE 212: injected fault in the evaluation of org A',
  'probe 2: the injected fault fires inside the evaluation of org A');

-- B1 ---------------------------------------------------------------------------------------------------------------
select lives_ok($$select private.evaluate_all_signals()$$,
  'B1 (probe 3): one organisation''s error does not abort the scheduled run of all organisations');
select ok(pg_temp.eval_at(pg_temp.b()) > pg_temp.old(), 'B1 (probe 4): org B is evaluated in the same run although org A failed');
select ok(pg_temp.eval_at(pg_temp.c()) > pg_temp.old(), 'B1 (probe 5): org C is evaluated in the same run although org A failed');

-- B3 ---------------------------------------------------------------------------------------------------------------
select is(pg_temp.eval_at(pg_temp.a()), pg_temp.old(),
  'B3: org A commits no evaluation row for the failed run (its last evaluation stays the old one)');
select is((select array[step, failure_count::text, last_sqlstate, (day_zurich = (private.at_zurich(private.now()))::date)::text]
           from private.signal_run_failures where organization_id = pg_temp.a()),
          array['evaluate', '1', 'P0001', 'true'],
  'B3: the caught failure of org A is counted once for today''s Zurich day with its SQLSTATE only');
select is((select count(*)::int from private.signal_run_failures where organization_id in (pg_temp.b(), pg_temp.c())), 0,
  'B3: no failure is recorded for orgs B and C');
select is((select array_agg(r.ran_at = pg_temp.old() order by r.organization_id) from private.signal_scheduler_runs r
           where r.organization_id in (pg_temp.a(), pg_temp.b())), array[true, false],
  'B3: the scheduler run is recorded for org B, not for the failed org A (CR-077 «läuft nicht» still applies to A)');
select is((select array_agg(s.late_live order by o) from unnest(array[pg_temp.a(), pg_temp.b()]) with ordinality u(x, o),
           private.signal_run_state(x) s), array[true, false],
  'B3: the SIG-RUN-HEALTH gap rule (0206) reports org A as delayed and org B as on time, with no new threshold');

-- B2: A's own writes of the failed run do not survive ------------------------------------------------------------------
drop trigger zz_sri212_fault on private.signal_evaluations;
-- An open safety signal of A whose key is no current P1 exception: A's evaluation ends it (a write), then the fault.
-- (Any seed visit of A carries the signal; the visit itself is not changed.)
insert into public.safety_signals (organization_id, id, team_id, visit_id, signal_kind, exception_key, p1_at, created_at)
select pg_temp.a(), 'a2120000-0000-4000-8000-0000000000f1', v.team_id, v.id, 'no_show', 'sri212:b2', pg_temp.old(), pg_temp.old()
from public.care_visits v where v.organization_id = pg_temp.a() and v.team_id is not null order by v.id limit 1;
create function pg_temp.fault_after_write() returns trigger language plpgsql as $$
begin
  if new.organization_id = '00000000-0000-4000-b000-000000000011' and new.ended_at is not null then
    raise exception 'SIG-RUN-ISOLATE 212: injected fault after org A ended a signal';
  end if;
  return new;
end;
$$;
create trigger zz_sri212_after_write after update on public.safety_signals
  for each row execute function pg_temp.fault_after_write();
select is((select count(*)::int from public.safety_signals where id = 'a2120000-0000-4000-8000-0000000000f1' and ended_at is null), 1,
  'B2 fixture: org A has one open signal whose key is no current P1 exception');
select lives_ok($$select private.evaluate_all_signals()$$, 'B2: the run survives a fault after org A has written');
select ok((select ended_at is null from public.safety_signals where id = 'a2120000-0000-4000-8000-0000000000f1')
          and pg_temp.eval_at(pg_temp.a()) = pg_temp.old(),
  'B2: nothing of org A''s failed run remains (the signal it ended is open again, its evaluation row is the old one)');
select is((select failure_count from private.signal_run_failures where organization_id = pg_temp.a() and step = 'evaluate'), 2,
  'B2: the second failure of org A on the same Zurich day increments its count');
drop trigger zz_sri212_after_write on public.safety_signals;

-- B4: a statement timeout (57014) is not caught --------------------------------------------------------------------
create function pg_temp.fault_cancel() returns trigger language plpgsql as $$
begin
  if new.organization_id = '00000000-0000-4000-b000-000000000011' then
    raise exception using errcode = 'query_canceled', message = 'SIG-RUN-ISOLATE 212: injected 57014 in org A';
  end if;
  return new;
end;
$$;
create trigger zz_sri212_cancel before insert or update on private.signal_evaluations
  for each row execute function pg_temp.fault_cancel();
-- throws_ok catches with OTHERS, which never matches query_canceled; this helper names it explicitly.
create function pg_temp.run_reports() returns text language plpgsql as $$
begin
  perform private.evaluate_all_signals();
  return 'run completed';
exception when query_canceled then
  return 'run ended: ' || sqlstate;
end;
$$;
select is(pg_temp.run_reports(), 'run ended: 57014',
  'B4: a query_canceled (statement timeout) in one organisation still ends the whole run, as before');
drop trigger zz_sri212_cancel on private.signal_evaluations;

-- B6: a failed dispatch kick no longer rolls back the evaluations -------------------------------------------------------
select pg_temp.baseline();
create or replace function private.push_dispatch_kick() returns boolean language plpgsql security definer set search_path = ''
as $$ begin raise exception 'SIG-RUN-ISOLATE 212: injected fault in the dispatch kick'; end; $$;
select lives_ok($$select private.evaluate_all_signals()$$, 'B6: the run survives a failed dispatch kick');
select ok(pg_temp.eval_at(pg_temp.a()) > pg_temp.old() and pg_temp.eval_at(pg_temp.b()) > pg_temp.old()
          and (select ended_at is not null from public.safety_signals where id = 'a2120000-0000-4000-8000-0000000000f1'),
  'B6: the evaluations of the run before the failed kick are kept (and B2 is not vacuous: without a fault org A ends the signal)');
select is((select array[failure_count::text, last_sqlstate, (organization_id is null)::text] from private.signal_run_failures
           where step = 'dispatch_kick'), array['1', 'P0001', 'true'],
  'B6: the failed kick is counted as step dispatch_kick (no organisation), SQLSTATE only');

-- B8 negative cases: no role reads the failure record directly ------------------------------------------------------------
select is(has_table_privilege('anon', 'private.signal_run_failures', 'select'), false, 'B8: anon cannot read the failure record');
select is(has_table_privilege('authenticated', 'private.signal_run_failures', 'select'), false,
  'B8: authenticated cannot read the failure record (no organisation sees another''s failure)');
select is(has_table_privilege('service_role', 'private.signal_run_failures', 'select'), false,
  'B8: service_role cannot read the failure record');
select ok((select c.relrowsecurity from pg_class c where c.oid = 'private.signal_run_failures'::regclass)
          and not exists (select 1 from pg_policies p where p.schemaname = 'private' and p.tablename = 'signal_run_failures'),
  'B8: row security is on and no policy opens the failure record');

select * from finish();
rollback;
