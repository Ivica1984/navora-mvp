-- PROBE, do not merge (WORKING MODE 7: one red reproduction probe for a later package). Named later item SIG-RUN-ISOLATE
-- (CGR-327, PS-272; brief SIG-RUN-HEALTH «Out of scope (added)»; `eng` SIG-RUN-HEALTH_ENG_ANSWER.md §6).
--
-- Claim reproduced: today private.evaluate_all_signals() (0064, unchanged since) evaluates every organisation in one
-- transaction and one PL/pgSQL block. An error while evaluating ONE organisation aborts the whole run, so every other
-- organisation loses its scheduled evaluation for that minute, and the run leaves no trace of which organisation failed.
--
-- Fault injection (test fixture only, rolled back): a BEFORE INSERT OR UPDATE trigger on private.signal_evaluations that
-- raises for org A (…011) only. private.evaluate_signals(p_org, true) writes that row unconditionally (line 25 of
-- supabase/schema/functions/private.evaluate_signals.sql), so the fault fires inside org A's evaluation, before any
-- signal is written. Org A sorts first (order by o.id), so orgs B (…012) and C (…013) come after it in the same run.
--
-- Expected on recovery/main 92252b54: tests 1-2 green (lock held, the fault fires), tests 3-5 RED (the run dies with org A; B and C
-- are not evaluated). Expected after SIG-RUN-ISOLATE: all green. The probe fixes no design: it does not assert how the
-- failure of org A is recorded (design question for `cra`/`po`, see docs/engineering/probes/SIG-RUN-ISOLATE_ADR_DRAFT.md).
-- Synthetic seed organisations only. No product code, no migration.
begin;
create extension if not exists pgtap with schema extensions;

select plan(5);

-- Hold the SIG1 lock of every organisation (waiting, never skipping), as 064 does for org A (CGR-110): the local stack's
-- pg_cron job could otherwise hold an organisation's lock and make evaluate_signals return 0 without writing, which
-- would turn tests 4-5 red for the wrong reason. Advisory xact locks are re-entrant in this session, so the evaluator
-- called below still gets each lock. The cron job takes locks with pg_try_* and never waits, so no deadlock.
-- A, B and C by literal id (the CGR-110 guard in tests/unit reads them), then every other seed organisation.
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

-- Baseline: B and C last evaluated long ago, so a fresh evaluation in this run is visible.
insert into private.signal_evaluations (organization_id, evaluated_at) values
  ('00000000-0000-4000-b000-000000000012', timestamptz '2000-01-01 00:00+00'),
  ('00000000-0000-4000-b000-000000000013', timestamptz '2000-01-01 00:00+00')
on conflict (organization_id) do update set evaluated_at = excluded.evaluated_at;

create function pg_temp.cgr327_fault() returns trigger language plpgsql as $$
begin
  if new.organization_id = '00000000-0000-4000-b000-000000000011' then
    raise exception 'probe CGR-327: injected fault in the evaluation of org A';
  end if;
  return new;
end;
$$;
create trigger zz_probe_cgr327_fault before insert or update on private.signal_evaluations
  for each row execute function pg_temp.cgr327_fault();

-- 2 (green today): the injected fault fires in org A's own evaluation.
select throws_ok($$select private.evaluate_signals('00000000-0000-4000-b000-000000000011', true)$$,
  'P0001', 'probe CGR-327: injected fault in the evaluation of org A',
  'CGR-327 probe 2: the injected fault fires inside the evaluation of org A');

-- 3 (RED today): the scheduled run survives an error confined to one organisation.
select lives_ok($$select private.evaluate_all_signals()$$,
  'CGR-327 probe 3: one organisation''s error does not abort the scheduled run of all organisations');

-- lives_ok runs the call in a subtransaction; on success its writes stay visible here.
-- 4 (RED today): org B, after A in the run, was evaluated in this run.
select ok((select evaluated_at > timestamptz '2001-01-01 00:00+00' from private.signal_evaluations
           where organization_id = '00000000-0000-4000-b000-000000000012'),
  'CGR-327 probe 4: org B is evaluated in the same run although org A failed');

-- 5 (RED today): org C, too.
select ok((select evaluated_at > timestamptz '2001-01-01 00:00+00' from private.signal_evaluations
           where organization_id = '00000000-0000-4000-b000-000000000013'),
  'CGR-327 probe 5: org C is evaluated in the same run although org A failed');

select * from finish();
rollback;
