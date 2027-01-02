-- AUT-431 option B (po 2026-12-24 03:39; contract docs/engineering/contract-drafts/AUT-431.md; migration 0245).
-- private.evaluate_signals: a non-forced call (public.my_signals, i.e. a page open or a 30 s poll) evaluates only when
-- the organisation's last evaluation is at least 30 s old (was 15 s). A forced call (the minute job) always evaluates.
-- One server log line `signals.page_evaluated ms=<n>` per non-forced evaluation, no other field. Every guard kept.
--
-- Red first: P1 and P2 below are red on the definition before 0245 (a 20 s and a 29 s old evaluation were re-run).
-- Fixture: seed organisation A (…011) only, its evaluation row moved by hand; each case runs in a block that is rolled
-- back afterwards, so every case starts from the same state. This file holds A's SIG1 lock (CGR-110 pattern, re-entrant
-- in this session), so the local stack's pg_cron job cannot write evaluated_at under it. Synthetic data only.
begin;
create extension if not exists pgtap with schema extensions;

select plan(17);

select pg_advisory_xact_lock(hashtext('navora.sig1'), hashtext('00000000-0000-4000-b000-000000000011'));
select is((select count(*)::int from pg_locks
           where locktype = 'advisory' and pid = pg_backend_pid() and granted and objsubid = 2
             and classid::text::bigint = (hashtext('navora.sig1')::bigint & 4294967295)
             and objid::text::bigint = (hashtext('00000000-0000-4000-b000-000000000011')::bigint & 4294967295)),
  1, 'CGR-110: this file holds the SIG1 evaluation lock of org A');

create function pg_temp.a() returns uuid language sql as $$ select '00000000-0000-4000-b000-000000000011'::uuid $$;

-- One call on a state whose last evaluation of A lies p_age back. Returns whether the call evaluated (evaluated_at
-- moved to private.now()); everything the call wrote is rolled back.
create function pg_temp.evaluated(p_age interval, p_force boolean) returns boolean language plpgsql as $$
declare moved boolean; d text;
begin
  begin
    insert into private.signal_evaluations (organization_id, evaluated_at) values (pg_temp.a(), private.now() - p_age)
    on conflict (organization_id) do update set evaluated_at = excluded.evaluated_at;
    perform private.evaluate_signals('00000000-0000-4000-b000-000000000011', p_force);
    select e.evaluated_at = private.now() into moved from private.signal_evaluations e where e.organization_id = pg_temp.a();
    raise exception using errcode = 'P0001', message = 'aut431_rollback', detail = moved::text;
  exception when raise_exception then
    get stacked diagnostics d = pg_exception_detail;
    return d::boolean;
  end;
end $$;

-- A. Page path (p_force = false)
select is(pg_temp.evaluated(interval '20 seconds', false), false,
  'P1: an evaluation 20 s old is not repeated by a page call (red before 0245: the 15 s throttle re-ran it)');
select is(pg_temp.evaluated(interval '29 seconds', false), false,
  'P2: 29 s old: still skipped (inside one poll interval)');
select is(pg_temp.evaluated(interval '30 seconds', false), true,
  'P3: exactly 30 s old: the page evaluates (the throttle is «younger than 30 s», strict)');
select is(pg_temp.evaluated(interval '31 seconds', false), true,
  'P4: 31 s old: the page evaluates (fallback when the minute job is late or stopped)');
select is(pg_temp.evaluated(interval '5 minutes', false), true,
  'P5: 5 min old (job stopped): the page still evaluates (no single point of failure)');

-- B. Forced path (minute job) unchanged
select is(pg_temp.evaluated(interval '1 second', true), true, 'N1: a forced call evaluates also 1 s after the last one');
select is(pg_temp.evaluated(interval '20 seconds', true), true, 'N2: a forced call evaluates 20 s after the last one');

-- C. Catalogue: the one changed constant, the measure line, the kept guards
select ok((select p.prosrc like '%e.evaluated_at > private.now() - interval ''30 seconds''%'
                  and p.prosrc not like '%15 seconds%'
           from pg_proc p where p.oid = 'private.evaluate_signals(uuid, boolean)'::regprocedure),
  'C1: the page throttle is 30 s, no 15 s throttle left');
select is((select (length(p.prosrc) - length(replace(p.prosrc, 'raise ', ''))) / length('raise ')
           from pg_proc p where p.oid = 'private.evaluate_signals(uuid, boolean)'::regprocedure),
  1, 'C2: exactly one raise statement in the function (the measure line)');
select ok((select p.prosrc like '%if not p_force then%raise log ''signals.page_evaluated ms=%'', floor(extract(epoch from clock_timestamp() - t0) * 1000)::bigint;%end if;%'
           from pg_proc p where p.oid = 'private.evaluate_signals(uuid, boolean)'::regprocedure),
  'C3: the measure line is LOG level, page path only, one field: whole ms (no person, team, organisation or signal)');
select ok((select p.prosrc like '%if not pg_try_advisory_xact_lock(hashtext(''navora.sig1''), hashtext(p_org::text)) then return 0; end if;%if not p_force and exists%'
           from pg_proc p where p.oid = 'private.evaluate_signals(uuid, boolean)'::regprocedure),
  'C4: the non-blocking per-organisation try-lock stays first, before the throttle');
select ok((select p.prosecdef and coalesce('search_path=""' = any(p.proconfig), false)
           from pg_proc p where p.oid = 'private.evaluate_signals(uuid, boolean)'::regprocedure),
  'C5: security definer and search_path '''' kept');
select ok(not exists (select 1 from pg_proc p, aclexplode(p.proacl) a
                      where p.oid = 'private.evaluate_signals(uuid, boolean)'::regprocedure
                        and a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner),
  'C6: execute stays with the owner only (no public, anon, authenticated or service_role)');
select ok((select p.prosrc like '%insert into private.signal_evaluations (organization_id, evaluated_at) values (p_org, private.now())%'
                  and p.prosrc like '%perform set_config(''navora.command'', ''evaluate_signals'', true);%'
                  and p.prosrc like '%private.outside_after_evaluate(p_org)%'
           from pg_proc p where p.oid = 'private.evaluate_signals(uuid, boolean)'::regprocedure),
  'C7: evaluated_at write, audit command setting and SIG2 step kept');

-- D. The page reader is not touched: still one non-forced evaluation per organisation, LEAVE1-3 first.
select ok((select p.prosrc like '%if private.access_ended((select auth.uid())) then return; end if;%perform ' || 'private.evaluate_signals(org, false);%'
           from pg_proc p where p.oid = 'public.my_signals()'::regprocedure),
  'D1: my_signals keeps LEAVE1-3 first and evaluates each organisation non-forced (unchanged)');
select ok((select p.prosrc like '%k := ' || 'private.evaluate_signals(org, true);%'
           from pg_proc p where p.oid = 'private.evaluate_all_signals()'::regprocedure),
  'D2: the minute job still forces its evaluation (unchanged)');

select * from finish();
rollback;
