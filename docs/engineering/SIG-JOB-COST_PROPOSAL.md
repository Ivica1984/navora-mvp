---
id: SIG-JOB-COST
title: Brief proposal (eng) — the per-minute signal job costs less, with the same signals
author: eng
status: proposed (for `po`; no code before `po` approves a brief)
updated: 2026-12-03
---

# SIG-JOB-COST — brief proposal by `eng`

**Status:** PROPOSED by `eng`, scheduled run 2026-12-03 23:10 Europe/Zurich, under FE-151 (2). Not a brief: `po`
decides WHAT, scope and order and writes or approves `docs/agents/briefs/SIG-JOB-COST.md`. Order per *Active now*
(PO 22:39): path-22 run → HEIM-ACL paths 19–21 → HEIM-DP hand-over → SIG-JOB-COST. No code, no probe branch yet.

## 1. Problem (facts, with source)

- IMPLEMENTED (fact, `navora-staging`, read-only `pg_stat_statements` 2026-12-03 ca. 23:12): `select
  private.evaluate_all_signals()` is the largest database consumer: 21 951 calls, 26 366 s in total, **mean 1.2 s**.
  Next: a PostgREST scalar call (9 365 s), `client_orders` (7 083 s), `team_visit_alerts` (4 688 s).
- IMPLEMENTED (fact, same read): the data are tiny — 9 organisations, ca. 770 care visits, 46 safety signals. So the
  cost does not come from data volume but from **how** the evaluation reads: per-row function calls and repeated reads.
- IMPLEMENTED (fact, from the `navora-staging` logs relayed on #1994 7392548337): in throttled hours the job takes a
  median of 3.5–10 s; it is pg_cron `navora-sig1-signals`, `* * * * *` (0060, 0064).
- IMPLEMENTED (code): `private.evaluate_all_signals` loops over **every** organisation and calls
  `private.evaluate_signals(org, true)`. That one reads `private.derived_exceptions_of(org, 7 types)` (a 293-line
  union), joins `private.effective_exception_rules(org)` and calls `private.signal_kind_of` per row, then runs the
  SIG1-5 untaken loop (with `effective_exception_rules` again per signal) and `private.outside_after_evaluate(org)`.
- UNKNOWN: which of these parts dominates. Step 1 of the package measures it in CI before any change.

## 2. Outcome (proposal)

The signal job delivers **exactly the same signals, episodes, deliveries and escalations at the same minute** as
today, at a fraction of the CPU. Cadence (`* * * * *`), thresholds, watched hours, routing and every signal rule stay
unchanged (FE-151 (2); D-28, D-32).

## 3. Lead-engineer challenge to the PO hypothesis («evaluate only what changed»)

The 22:39 challenge (E) proposes evaluating only what an assignment, take or acknowledgment changed. **Purely
event-driven evaluation is unsafe here:** most signals are **time-triggered without any write** — `visit_overdue`,
`visit_stuck`, `visit_uncovered` (24 h window), P2→P1 escalation after `escalate_to_p1_after_hours`, and SIG1-5
«untaken after threshold». A job that runs only on writes would miss a visit that silently becomes overdue at 07:15.
That is a patient-safety regression (value order 1). So the proposal keeps a full, deterministic per-minute pass and
makes that pass cheap. A «next due time» scheduler (compute when each item can next change, skip until then) is a
possible later step, but it needs its own equivalence proof and is **not** proposed for this package.

## 4. Scope (HOW, `eng`; options decided after the step-1 measurement)

1. **Measure first (CI database, synthetic seed):** per-function call counts (`pg_stat_xact_user_functions`) and
   `explain (analyze, buffers)` of one `evaluate_all_signals()` on a seed with ≥ 9 organisations; result in
   `docs/engineering/SIG-JOB-COST_MEASUREMENT.md`. Wall-clock never becomes a test assertion.
2. **Set-based read of the current P1 set** (likely the main gain, to be confirmed by step 1): rules read once per
   organisation into a variable instead of a lateral call per row; `signal_kind_of` as an inlinable SQL expression or
   a join on a constant mapping; the SIG1-5 threshold read once per organisation, not per signal.
3. **Cheap early exit for an organisation with nothing to evaluate** only if step 1 shows it matters and only with a
   proof that the exit condition implies «zero current P1 rows and nothing open» (otherwise not built).
4. **Not in scope:** cadence change; any change to `derived_exceptions` semantics, thresholds, rules, recipients,
   routing or watched hours; materialised exceptions; caching across runs; a compute upgrade (FE-059 stands);
   `lapse_unacknowledged_takes` (also slow in throttled hours, 8.7 s; named follow-up, separate decision);
   STG-LOAD-1 (deferred, FE-150 (2)).

## 5. Safety and architecture checks (thinking mandate)

- **Race conditions:** the per-organisation `pg_try_advisory_xact_lock` stays (a concurrent evaluation skips, same
  result); the untaken loop keeps `for update … skip locked`; the open-key unique index and the delivery key keep
  «exactly once». A pg_cron run that overruns 60 s must still not double-deliver: pgTAP runs two evaluations in a row
  and asserts no second delivery. Page polls (`evaluate_signals(org, false)` with the 15 s guard) keep their path.
- **RLS, grants, access end:** every touched function stays `security definer`, `search_path ''`, `revoke all … from
  public, anon, authenticated(, service_role)` as today; `private.signal_recipients` and the LEAVE1
  `private.access_ended` calls are not touched. A catalogue pgTAP test proves each kept guard (TESTS 6).
- **Migrations:** one migration, only complete `create or replace` from `supabase/schema/functions/*.sql`
  (`node scripts/fn-source.mjs migration …`), no text replacement, no cron re-schedule, no table change. Idempotent
  (a second run changes nothing). Way back: the previous source files in a new migration.
- **Audit:** system writes keep `navora.command = 'evaluate_signals'`, actor null; no new audit kind.

## 6. Acceptance criteria (proposal)

1. **Equivalence (positive):** a frozen copy of today's `evaluate_signals` (test only, pattern pgTAP 180 (4)) and the
   new one, run on the same seeded state and the same `private.now()`, produce the same `safety_signals` (key, kind,
   `p1_at`, `ended_at`), the same `signal_deliveries` (recipient, reason) and the same `escalated_at`, over a time
   sequence that covers: new P1, P2→P1 escalation, episode end, untaken threshold, outside delivery results, a
   recipient whose access ended, watched-hours boundary, DST day. Not empty: each of the 7 mapped types occurs.
2. **Negative:** no signal is missing, delayed by a minute, or added; no second delivery on a repeated run.
3. **Cost (structural, not wall-clock):** per-row calls of `effective_exception_rules` and `signal_kind_of` in one
   run drop from O(rows) to O(organisations) (counted with `pg_stat_xact_user_functions`); the exact bound is set by
   `eng` from the step-1 measurement and never loosened to get green.
4. **Guards unchanged:** catalogue test as in §5.
5. **Staging (measured, labelled):** after the merge, `evaluate_all_signals` mean/median on `navora-staging` read from
   `pg_stat_statements` before/after (reset not used; a delta over a named window). Target «near 0.4 s in throttled
   hours» is the PO's measure; `eng` reports the real value, no promise.
6. **Regression:** all pgTAP, unit, e2e green; `staging-smoke` full run on the merge commit or later.

## 7. Integration (FE-136)

Views unchanged (`/operations`, `/team` signal banners, `/field` P1 hints read the same tables). No new data flow,
notification or audit kind. No user flow changes, so no new `staging-smoke` path; the full smoke is the regression
check. Gate: `cra` (no signal lost or delayed). `uxa`, `aia`, `lca` not needed (no UI, no model, no library).

## 8. AI label

Fixed, checkable rules computed differently with the same answer. No model, no test substitute. Synthetic data only;
D-35 rule A unchanged.

## 9. Estimate (labelled as estimate)

3–5 hourly runs (FE-151): 1 run measurement + red structural test, 1–2 runs rewrite + equivalence test, 1 run CI and
ready report; staging measurement after the merge.
