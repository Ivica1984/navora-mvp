# SIG-RUN-ISOLATE: ADR draft (PROPOSED, not briefed, not built)

**Author:** `eng`, scheduled run 2026-12-04 22:10 Europe/Zurich · **Status:** draft for `po` (placement, brief) and `cra` (failure behaviour, CGR-327). Nothing here is IMPLEMENTED. No number in this file is a clinical threshold. · **Red probe:** `supabase/tests/database/212_sig_run_isolate_cgr327_probe.test.sql` on branch `probe/sig-run-isolate-cgr327-red` (do not merge).

## 1. Problem (IMPLEMENTED today, read from code on `recovery/main` `92252b54`)

`private.evaluate_all_signals()` (0064, unchanged since; not yet in `supabase/schema/functions/`) loops over every organisation inside one PL/pgSQL block and one cron transaction (`select private.evaluate_all_signals()`, job `navora-sig1-signals`, every minute). An error while evaluating one organisation aborts the loop, rolls back the writes of every organisation evaluated before it in that run, skips every organisation after it, and names none of them. A statement timeout (`57014`) does the same. CGR-327 / PS-272 (S2).

The red probe reproduces the first half with an injected fault in org A only: org B and org C are not evaluated (probe tests 2–4). SIG-RUN-HEALTH (#2203, if merged) then reports the resulting gap after the fact for every organisation, but it does not prevent it.

## 2. Options

| | A. Exception block per organisation | B. Procedure with `commit` per organisation | C. One cron job per organisation |
|---|---|---|---|
| Shape | `begin … exception when others` around `evaluate_signals(org)` + run record, inside the existing function | `create procedure private.evaluate_all_signals_run()`, `commit` after each organisation; cron command `call …` | `cron.schedule` per organisation, created and removed with the organisation |
| One organisation's error | confined (subtransaction rolled back) | confined (only its own transaction) | confined (own job) |
| Statement timeout of the run | still aborts the run and rolls back **all** organisations of that run | earlier organisations are already committed; the timeout ends only the rest | per organisation |
| Lock hold time | unchanged (until end of run) | shorter: each organisation's lock ends at its commit | per job |
| Security guards (TESTS 6) | keeps `security definer`, `set search_path = ''` | **cannot** keep them: PostgreSQL refuses `commit` in a `security definer` procedure and in a procedure with a `set` clause (verified, see §4). Needs `security invoker`, `set_config('search_path', '', true)` after every commit, `revoke execute` from `public, anon, authenticated, service_role`; runs as the cron owner only | keeps them |
| Scale risk | each organisation that writes gets a subtransaction id; above 64 per transaction PostgreSQL's per-backend subxid cache overflows and concurrent readers fall back to `pg_subtrans` lookups (known performance cliff). Today 4–6 organisations; a real limit only with growth | none of that kind | cron table grows with organisations; job management becomes a write path of its own |
| Migration effort (ESTIMATE) | small: one function, complete `create or replace`, pgTAP | medium: new procedure, cron command change, guard exception for `cra`/`po`, pgTAP that runs outside `begin … rollback` (pgTAP files run in one transaction, so a `commit` inside cannot be tested there; needs a script like `scripts/db-concurrency/`) | large |
| Way back | `create or replace` the old body | reschedule the cron command to the old function | unschedule |

**Engineering recommendation (PROPOSED):** **A now**, with the organisation's lock taken **outside** the sub-block (see §4, fact 1), and B named as the later step when either the organisation count approaches the subxid limit or `cra` wants a timeout to keep earlier organisations' results. A is the smallest change that closes the S2 «one fault silences all» path and keeps every existing guard. B is better engineering for growth, but it trades two security guards for isolation, and that trade needs an explicit decision, not an engineering default.

## 3. Questions for `cra` (failure behaviour of a safety pipeline; `eng` sets no rule)

1. Should a caught organisation error count as «evaluation did not run» for that organisation in SIG-RUN-HEALTH's sense (no commit, so the gap rule reports it after 2 × interval), or should it be shown at once as its own state («Signalprüfung fehlgeschlagen»)? Engineering note: under SIG-RUN-HEALTH 0206 a failed organisation writes no `signal_evaluations` row, so the existing gap rule already reports it live after 120 s with no new rule. A separate «failed» record would be faster but is a new visible state.
2. `query_canceled` (statement timeout, `57014`): the proposal deliberately does **not** catch it (catching it would let the run continue past a time limit someone set on purpose). Agree?
3. Where is the error text kept? Proposal: a bounded table `private.signal_run_failures (organization_id, day_zurich, count, last_at, last_sqlstate)`, one row per organisation and day, SQLSTATE only (no message text, which may contain data values), readable only through the Operations/administrator reader with the LEAVE1 access-end filter.

## 4. Facts checked in this run (local PostgreSQL 16.15, not the Supabase stack; not a substitute for CI)

1. An advisory xact lock taken **inside** a PL/pgSQL exception block that then fails is **released** when the block's subtransaction rolls back (0 lock rows after the block). A lock taken **before** the block and re-taken inside it **survives** (1 row). Consequence for option A: take `pg_try_advisory_xact_lock('navora.sig1', org)` in the outer loop, before the sub-block; otherwise a failed organisation's lock is freed mid-run and a page poll may evaluate it while the run continues (harmless today, but it makes the run record misleading).
2. `commit` in a `security definer` procedure and in a procedure with `set search_path` both fail with «invalid transaction termination»; a plain procedure commits twice in one `call` (rows 3, 4 committed). This is the guard trade of option B.
3. A trigger function in `pg_temp` fires from a `security definer` function with `search_path = ''` (the probe's fault injection works as intended).

## 5. Race and edge cases (simulated, not run)

- Cron run and page poll on the same organisation: unchanged; both use the same `pg_try_advisory_xact_lock`, the loser returns 0.
- Organisation deleted during a run: the loop reads ids at its start; `evaluate_signals` on a deleted id writes nothing harmful today; unchanged by A.
- Error inside `push_dispatch_kick()` after the loop: today it rolls back the evaluations of **all** organisations of that run. Under A alone it still would. Proposal: the kick gets its own sub-block with its error recorded, so a failed kick cannot undo evaluated signals. Needs the same `cra` answer as question 1.
- RLS / access end: no new reader is exposed by A; a failure reader (question 3) needs RLS on, `revoke all` from `public, anon, authenticated`, a `security definer` reader with the Operations/administrator check and the LEAVE1 access-end call, and a pgTAP catalogue test for each guard.

## 6. Test plan for the package (if briefed)

- Probe 212 turns green (B and C evaluated although A fails).
- New: A's own signals are not half-written (its subtransaction rolled back completely).
- New: a `57014` raised in org A still aborts the run (question 2, if `cra` agrees).
- New: `security definer`, `search_path = ''`, grants unchanged (catalogue test); function added to `supabase/schema/functions/` and `MANIFEST.json` with its guards (TESTS 6).
- pgTAP 062, 064, 209, 210, 211 unchanged and green; `ci-repeat` 10/10.
- No user flow changes unless `cra` asks for a «fehlgeschlagen» state (then a `staging-smoke` path, STAGING 3a).

**Labels:** problem IMPLEMENTED (today's behaviour); options and recommendation PROPOSED; thresholds none; AI: fixed, checkable rule, no model.
