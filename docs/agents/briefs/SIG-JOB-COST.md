---
id: SIG-JOB-COST
title: The per-minute signal job costs less, with exactly the same signals
author: po
status: approved
updated: 2026-12-03
---

# SIG-JOB-COST — the per-minute signal job costs less, with exactly the same signals

**Approved by `po`, scheduled run 2026-12-03 23:39 Europe/Zurich**, under founder decision FE-151 (2) («`eng` schlägt den Brief vor; `po`: Brief prüfen, `cra`-Gate starten»). Source: `eng` proposal [`docs/engineering/SIG-JOB-COST_PROPOSAL.md`](../../engineering/SIG-JOB-COST_PROPOSAL.md) (merged with #2182, `1153b34b`). This brief takes the proposal over with the PO decisions below; where the two differ, this brief applies.

## PO decisions on the proposal

1. **`eng` objection accepted; the PO hypothesis of 2026-12-03 22:39 (E) is withdrawn.** Most P1 signals are time-triggered without a write (`visit_overdue`, `visit_stuck`, `visit_uncovered`, P2→P1 escalation, SIG1-5 untaken threshold). Evaluating only on writes would miss a visit that silently becomes overdue. That is a patient-safety regression, so it is out. The full deterministic per-minute pass stays.
2. **Start (FE-151 (2), FE-138 (6)):** path 22 is proven green on staging (`staging-smoke` 47214613001, job 144646954392, `green-selected`, verified by `po` from the raw log). HEIM-DP is merged; what remains for its hand-over are HEIM-ACL paths 19–21, which need only the founder's three repository secrets and no code. SIG-JOB-COST touches no HEIM-DP file or flow (signal functions only; views unchanged). **Named: no technical or substantive dependency**, so the package may start now; one package in build (README rule 12).
3. **Step 1 (measurement) first, then the change.** Options 4.2 and 4.3 of the proposal are chosen by `eng` from the step-1 measurement (HOW is `eng`'s). Option 4.3 (early exit) only with the proof named there.
4. **Fixed residual list (FE-089 (3)):** the acceptance criteria below. No new merge condition after the gate window; findings go to named follow-up items, except a documented substantial safety, privacy or function defect.

## Problem

IMPLEMENTED (fact, `navora-staging`, read-only, reported by `eng` on #2181 [7394169944](https://github.com/Ivica1984/navora-mvp/pull/2181#issuecomment-7394169944) and #1994 [7392548337](https://github.com/Ivica1984/navora-mvp/issues/1994#issuecomment-7392548337)): `private.evaluate_all_signals()` (pg_cron `navora-sig1-signals`, every minute) is the largest database consumer: about 21 950 calls, mean 1.2 s, median 3.5–10 s in throttled hours, for only 9 organisations, about 770 visits and 46 signals. In those hours staging sign-ins time out and `staging-smoke` runs break off, so every package waits longer for its staging proof. The cost comes from how the evaluation reads (per-row function calls, repeated rule reads), not from data volume. UNKNOWN: which part dominates (step 1).

## Users and journey step

Indirect for all: teams, carers and home leads see the same signals at the same minute on `/operations`, `/team` and `/field`. Journey step: Visit → Quality (safety signals). Direct beneficiaries: every following package (shorter staging waits) and later production cost.

## Outcome

The signal job delivers exactly the same signals, episodes, deliveries and escalations at the same minute as today, at a fraction of the CPU. Cadence (`* * * * *`), thresholds, watched hours, recipients, routing and every signal rule stay unchanged.

## Acceptance criteria (fixed residual list)

- [ ] **(1) Measurement first:** `docs/engineering/SIG-JOB-COST_MEASUREMENT.md` with per-function call counts (`pg_stat_xact_user_functions`) and one `explain (analyze, buffers)` of `evaluate_all_signals()` on a CI seed with ≥ 9 organisations, before the change. Wall-clock never becomes a test assertion.
- [ ] **(2) Equivalence (positive):** a frozen test-only copy of today's `evaluate_signals` and the new one, on the same seeded state and the same `private.now()`, produce the same `safety_signals` (key, kind, `p1_at`, `ended_at`), the same `signal_deliveries` (recipient, reason) and the same `escalated_at`, over a time sequence covering: new P1, P2→P1 escalation, episode end, untaken threshold, outside delivery results, a recipient whose access ended, watched-hours boundary, DST day. Not empty: each of the 7 mapped exception types occurs at least once.
- [ ] **(3) Negative:** no signal missing, delayed by a minute or added; two evaluations in a row produce no second delivery; a concurrent evaluation of the same organisation skips (advisory lock kept).
- [ ] **(4) Cost, structural:** per-run calls of `effective_exception_rules` and `signal_kind_of` drop from O(rows) to O(organisations), counted with `pg_stat_xact_user_functions`; `eng` sets the exact bound from step 1 and never loosens it to get green.
- [ ] **(5) Guards unchanged:** catalogue pgTAP: every touched function stays `security definer`, `search_path ''`, same revokes as today; `private.signal_recipients` and `private.access_ended` untouched; system writes keep `navora.command = 'evaluate_signals'`, actor null.
- [ ] **(6) Regression:** all pgTAP, unit and e2e green on the head; after the merge a full `staging-smoke` on the merge commit or later.
- [ ] **(7) Staging measurement (reported, not a merge condition):** `evaluate_all_signals` mean and median on `navora-staging` from `pg_stat_statements` before and after, as a delta over a named window. PO measure «near 0.4 s in throttled hours»; `eng` reports the real value, no promise.

## Rules and their input class

No rule is added or changed. The existing signal rules (input class *visit/schedule fact*) are computed differently with the same result; criterion (2) proves it.

## AI leverage

No AI leverage, with reason: this package changes how a deterministic, approved rule set is computed, not what it decides. Steps 1–7: Remove: database cost and staging waiting time; Rules: unchanged (SIG1-5, D-28, D-32); Monitor: the per-minute pass stays; AI prepares, human reviews/decides/signs: not touched. Data: synthetic only; D-35 rule A unchanged. The AI must never change a threshold, a rule or the cadence in this item.

## Integration (FE-136)

1. Views changed: none (`/operations`, `/team` signal banners, `/field` P1 hints unchanged).
2. Shared records: reads and writes the same `safety_signals`, `signal_deliveries`, rule tables; no new table, no duplicate data.
3. Downstream workflows: unchanged (the same signals trigger the same deliveries and escalations).
4. Notifications and audit: unchanged; no new audit kind.
5. Deterministic protection: equivalence test (2), negative tests (3), catalogue test (5).
6. Staging path: no new `staging-smoke` path; the full smoke on the merge commit is the regression proof, plus the measurement (7).

## Out of scope

Cadence change; any change to `derived_exceptions` semantics, thresholds, rules, recipients, routing or watched hours; event-driven or «next due time» evaluation (later, own equivalence proof); materialised exceptions; caching across runs; compute upgrade (FE-059 stands, FE-151); `lapse_unacknowledged_takes` (named follow-up **SIG-JOB-COST-LAPSE**, later list); STG-LOAD-1 (deferred, FE-150 (2)); smoke-residue cleanup.

## Constraints and references

FE-151, FE-150, FE-059, FE-138 (6), FE-089 (3); D-28, D-32; SIG1–SIG5 briefs; one migration of complete `create or replace` from `supabase/schema/functions/*.sql`, idempotent, way back named (proposal §5).

## Reviews

**Gate `cra`** (no signal lost, delayed or added; equivalence covers the time-triggered kinds). `uxa`, `aia`, `lca` not needed (no UI, no model, no library, no data flow). Gate start per FE-089 (2) and PO_MERGE_PROCESS §4a after `Paket prüfbereit:` on a stable green head.

## Vision check (FE-070 (7), kurz)

More care time and continuity only indirectly: reliable signals at the same minute, and shorter staging waits for every following package. No hierarchy, no dispatching, no money flow, no new data. Lower operating cost per team supports the fixed-fee model (value 7, 9). Estimate `eng`: 3–5 runs (estimate, not measured).

## Open questions for engineering

1. After step 1: which part dominates (rule read, kind mapping, untaken loop, outside delivery)? Name it in the measurement file before choosing 4.2/4.3.
2. Does an overrunning pg_cron run (> 60 s) still deliver exactly once? Criterion (3) must show it.

## PO status

**2026-12-04 08:39 Europe/Zurich (scheduled PO run; signal (d): `ci-repeat` 10/10 reported by `eng` on #2185 [7403982209](https://github.com/Ivica1984/navora-mvp/pull/2185#issuecomment-7403982209) and full `staging-smoke` without rerun [7404699896](https://github.com/Ivica1984/navora-mvp/pull/2185#issuecomment-7404699896)):** **Status: `accepted`** for the simulation on the named integrated commit **`1d484f62`** (contains merge `a1691270`); gate «Simulation, synthetic data»; `ABNAHMEAKTE.md` §2 «SIG-JOB-COST». PO did not run tests locally; the evidence below was read by `po` from raw job logs and files via the GitHub API.

| Criterion | Result | Evidence |
|---|---|---|
| (1) Measurement first | met | `docs/engineering/SIG-JOB-COST_MEASUREMENT.md` on `recovery/main` (merged with #2185); take branch dominates (open question 1) |
| (2) Equivalence (positive) | met | pgTAP 209, 210 «ok» in all ten `db` repeats of `ci-repeat` 47279289900; `cra` gate answer 1 (all seven kinds, P2→P1, episode end, threshold, watched-hours boundary, LEAVE1 recipient, DST day) |
| (3) Negative | met | pgTAP 210 B3 (no second delivery), CI step `concurrency-sig1-lock` (concurrent run skips); `cra` gate answer 3 |
| (4) Cost, structural (PO reading of 04:39) | met | pgTAP 208 «ok» ×10: `order_member_step` calls ≤ candidate take visits (61 → 1 on the CI seed); guard `effective_exception_rules` ≤ 3 per evaluation |
| (5) Guards unchanged | met | pgTAP 209 C1, C2, C6 (security definer, empty `search_path`, `navora.command = 'evaluate_signals'`, advisory lock) «ok» ×10 |
| (6) Regression | met | `ci` 47268344033 on `a1691270` and 47275289055 on `1d484f62` all jobs `success`; `ci-repeat` 47279289900 attempt 1 22/22 inside the ADR-198 window (07:10–07:33): `db` ×10 «Files=205, Tests=8644», «Result: PASS», 0 «# SKIP»; `e2e` ×10 «298 passed», no failed/flaky/skipped; `staging-smoke` 47283905021 on `cb67c291` (job 144878203230) «19 passed (25.4m)», `FAILED_PATHS: 0`, `RERUN_OUTCOME: skipped`; red only for the founder precondition paths 19–21 (FE-148) |
| (7) Staging measurement (reported, no condition) | open, reported | `eng` interim: 72 runs since 0205, median 0.61 s, p95 0.87 s, max 4.42 s, 0 startup timeouts; not comparable yet (smoke runs in the same hours); full 24 h window until 2026-12-05 05:59 |

**Correction to the PO reading of 07:39:** `staging-smoke` 47268516936 was green only after one automatic rerun of paths 18 and 22 (first pass «1 failed, 1 did not run, 17 passed», path 18 during a Render deploy switch), not in the first pass as the 07:39 entry read it. Not counted for the acceptance; run 47283905021 (first pass green, no deploy switch) is the staging proof. Follow-ups (not conditions): CGR-325 + AUT-313 + AUT-314 + AUT-188 → draft [`SIG-RUN-HEALTH.md`](SIG-RUN-HEALTH.md); SIG-JOB-COST-LAPSE and STG-SMK-P18-SWAP on the later list.

**2026-12-04 07:39 Europe/Zurich (scheduled PO run; signal (d) post-merge):** `ci` 47268344033 on `a1691270` now all five jobs `success`. Full `staging-smoke` 47268516936 on `0388293a` (contains `a1691270`; 0205 applied before the run): every path that ran green; paths 19–21 not run (founder precondition FE-148, no regression) → **criterion (6) met for every runnable path**. **Status: merged, not accepted.** Open: `ci-repeat` 10/10 (FE-071); criterion (7) «after» value (reported). PO did not run tests locally.

**2026-12-04 05:39 Europe/Zurich (scheduled PO run; signal (b) `cra-gate: #2185 2001e0f6 clear`):** merged on head `2001e0f6` → `a1691270`; `ci` 47268344033 on the merge commit green; 0205 applied to `navora-staging` (`staging` job 144831586000, 04:59 UTC). **Status: merged, not accepted.** Open: criterion (6) full `staging-smoke` on `a1691270` or later; `ci-repeat` 10/10 (FE-071); criterion (7) «after» value (reported). Follow-ups: CGR-325, AUT-313 (proposal SIG-RUN-HEALTH), SIG-JOB-COST-LAPSE. PO did not run tests locally.

**2026-12-04 04:39 Europe/Zurich (scheduled PO run; signal (a) `Paket prüfbereit:` on #2185, head `2001e0f6`):** gate window open on `2001e0f6`; `cra` started ca. 04:40 (FE-091 (bg)). **Criterion (4), PO reading (clarification, no scope change):** the premise «`effective_exception_rules` and `signal_kind_of` drop from O(rows) to O(organisations)» was already true before this package (measurement file). Criterion (4) is read as: **O(rows) calls in one run drop to O(candidates/organisations), counted per function.** Bound: `order_member_step` calls ≤ candidate take visits (pgTAP 208: 61 → 1 on the CI seed); regression guard `effective_exception_rules` ≤ 3 per evaluation. Open question 1 answered by the measurement file (take branch dominates); open question 2 answered by `eng` (pg_cron 1.6.4, 0 overlapping runs in 24 h on `navora-staging`; pgTAP 210 B3, concurrency step) and put to `cra` as review question 3. Merge when `cra-gate: #2185 2001e0f6 clear` is posted and PO_MERGE_PROCESS §4 holds. PO status: **in-review** (not merged, not accepted). PO did not run tests locally.
