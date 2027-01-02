---
id: SIG-RUN-ISOLATE
title: One organisation's error no longer stops the safety-signal run of every organisation
author: po
status: approved
updated: 2026-12-04
---

# SIG-RUN-ISOLATE — one organisation's error no longer stops the safety-signal run of every organisation

**Contract by `po`, scheduled run 2026-12-04 22:39 Europe/Zurich; `approved`, synthetic data only, gate «Simulation, synthetic data».** Named safety package (CGR-327, PS-272, S2). Placed first by the founder (FE-153 (2): «SIG-RUN-ISOLATE zuerst», before the team block). Inputs: `cra` CGR-327 and point 7 (`CLINICAL_GOVERNANCE.md` 2026-12-04 15:30), `eng` ADR draft `docs/engineering/probes/SIG-RUN-ISOLATE_ADR_DRAFT.md` and red probe pgTAP 212 on #2213 (both PROPOSED, unmerged). `eng` decides HOW; this contract fixes WHAT and the residual list (FE-089 (3)). FE-138 (6): `eng` confirms this contract by comment; feature code may start now, because SIG-RUN-HEALTH (#2203) is merged (`9269f902`).

## Problem

IMPLEMENTED today (read by `cra` and `eng` from `recovery/main`; migration `20261021000064` lines 169–186): `private.evaluate_all_signals()` evaluates every organisation in one loop inside one cron transaction (job `navora-sig1-signals`, every minute). An error in one organisation's evaluation aborts the loop, rolls back the organisations already evaluated in that run and skips the ones after it; nothing names the failing organisation. A statement timeout does the same. Page polls still evaluate organisations whose pages are open; at night nobody's page is open. `eng` saw 2 statement timeouts on `navora-staging` on 2026-12-03 (#2197 §2). Since SIG-RUN-HEALTH the resulting gap is reported after the fact, but not prevented. The red probe 212 (#2213) reproduces it: with a fault in org A only, orgs B and C are not evaluated.

## Users and journey step

Every team and carer who depends on a P1 safety signal (Visit → Quality, signal SIG1), and Operations, who sees the run line. No screen changes in this package.

## Outcome

A fault in one organisation's evaluation affects only that organisation: every other organisation gets its signals in the same minute as without the fault, and the failing organisation is reported by the existing SIG-RUN-HEALTH gap rule instead of silently.

## Acceptance criteria (fixed residual list B1–B9)

- **B1 Isolation:** Given orgs A, B, C and an error raised only in A's evaluation, when the scheduled run executes, then the signals, deliveries and escalations of B and C are identical to a run without the error (pgTAP; the red probe 212 turns green).
- **B2 Nothing half-written:** A's own writes of that run are rolled back completely; no partial signal, delivery or escalation of A remains (pgTAP).
- **B3 Never silent:** A writes no `signal_evaluations` row for that run, so the SIG-RUN-HEALTH gap rule (0206) shows A as delayed after 2 × `private.signal_evaluator_interval()` with no new threshold (pgTAP with `private.now()`; `cra` point 7). In addition, the caught error is kept in a bounded technical record per organisation and Zurich day (count, last time, SQLSTATE only, never message text), not readable by `anon` or `authenticated` directly; a reader for Operations is a later item (B9 note). A log WARNING alone does not meet B3 (cf. CGR-328).
- **B4 Statement timeout not caught:** a `query_canceled` (57014) still ends the run as today (`cra` point 7; `eng` question 2). pgTAP or concurrency script shows it.
- **B5 Lock stays correct:** an organisation's SIG1 advisory lock is not freed mid-run by a failed sub-step, so a page poll cannot evaluate a failed organisation while the run continues (`eng` ADR §4 fact 1); test in `scripts/db-concurrency/` or pgTAP.
- **B6 Dispatch kick:** an error in `push_dispatch_kick()` after the loop can no longer roll back the evaluations of every organisation; it is recorded like B3 (`eng` ADR §5). If `eng` finds this not possible inside B's scope without a design change, `eng` names it before `Paket prüfbereit:` and `po` decides in the window; it does not become a silent omission.
- **B7 Equivalence on the normal path:** with no fault, every signal, delivery, escalation, recipient and time is identical to today (pattern of pgTAP 209/210/211); pgTAP 062, 064, 209, 210, 211 unchanged and green.
- **B8 Guards unchanged:** `security definer`, `search_path = ''`, grants and revokes unchanged and covered by a catalogue test; the function goes to `supabase/schema/functions/` and `MANIFEST.json` with its guards (TESTS 6). No guard is traded for isolation in this package (ADR option B is not built here).
- **B9 Regression and staging:** all `app`, `db`, `e2e`, `ui-screenshots` green on the head; after the merge, the migration via the `staging` job, a full `staging-smoke` on the merge commit or later, `eng` reports Render commit and database version; `ci-repeat` 10/10 for the acceptance.

Negative cases: no organisation ever sees another organisation's failure record (B3); no role can call the evaluator or the failure record directly (B8).

## Rules and their input class

No new threshold. The «delayed» rule is CR-295 (SIG-RUN-HEALTH, PROVISIONAL technical limit; the clinically tolerable P1 delay stays UNKNOWN, owner `clinical`, D-27). Input class: *visit/schedule fact* (run and commit times). Error handling is a technical rule, not a clinical one.

## AI leverage

No AI leverage, by reason: this is the reliability of a deterministic safety pipeline. 1 Remove: nobody has to notice a silent night-time stop. 2 Rules: per-organisation isolation, fixed. 3 Monitor: the existing gap rule watches every organisation. 4–7: no AI agent, no human decision changes; no signature. Data: synthetic only; D-35 rule A unchanged. AI must never decide whether a safety signal is evaluated.

## Integration (FE-136)

1. Views changed: none (the run line of SIG-RUN-HEALTH shows the failing organisation as delayed by the existing rule).
2. Shared records: `private.signal_evaluations`, `private.signal_scheduler_runs` (unchanged meaning); one new bounded technical failure record (B3).
3. Downstream: deliveries and escalations of the unaffected organisations as today.
4. Notifications and audit: no new notification; the failure record and the gap record are the audit.
5. Deterministic rules and database checks: B1–B8.
6. Staging path: full `staging-smoke` after the merge; no new click path (no screen change).

## Out of scope

ADR option B (procedure with `commit` per organisation) and option C (one cron job per organisation); a visible «Signalprüfung fehlgeschlagen» state; an Operations reader for the failure record; CGR-328 (false delay after a swallowed recorder error) and CGR-329 wording; any change to signal rules, cadence, recipients or watched hours.

## Constraints and references

CGR-326, CGR-327 (`CLINICAL_GOVERNANCE.md` 2026-12-04 15:30), PS-272; SIG-RUN-HEALTH brief and migration 20261021000206; SIG1, CGR-110 (lock); FE-151, FE-153; Handbook V2.2 (signal engine), Blueprint V3.2 §8.

## Reviews

Gate `cra` (B1–B7: nothing lost, delayed or added; failure never silent). `aia` advisory. `uxa` not needed (no screen change), `lca` not needed (no personal data added; SQLSTATE only).

## Vision check (FE-070 (7), short)

Value 1 and 2 protected: a P1 signal reaches the teams of every other organisation on time. No hierarchy, no dispatcher, no money flow, no new data. Estimate: 1–2 `eng` runs (estimate, not measured).

## Open questions for engineering

1. Can B6 be met in the same function change, or does it need its own sub-block with a separate record?
2. Does the subtransaction count stay well below the per-backend cache limit at today's 4–6 organisations, and at 60? Report as a known limit, not a condition.

## PO status

**2026-12-04 22:39 Europe/Zurich:** `approved`; package next in build after SIG-RUN-HEALTH (merged `9269f902`). `eng` confirms by comment and opens the feature PR; probe #2213 stays unmerged.

**2026-12-05 00:39 Europe/Zurich (scheduled PO run; signals (a) `Paket prüfbereit:` and (b) `cra-gate: #2215 eba3f37e clear`):** **merged, not accepted.** #2215 merged on head `eba3f37e` → `25eaac32` ([record](https://github.com/Ivica1984/navora-mvp/pull/2215#issuecomment-7427352245); PO_MERGE_PROCESS §4 conditions 1–7 met, six check runs `success`, `clean`, 0 threads). B1–B8 IMPLEMENTED on the head per `cra` gate and the `eng` review (read by `po`; `po` ran no tests). Open for acceptance (B9): `ci` on the merge commit, `staging` job applying 20261021000207 to `navora-staging`, `eng` report of the Render commit and database version, full `staging-smoke`, `ci-repeat` 10/10 inside the ADR-198 window. **Named follow-ups (no merge condition, FE-089 (3)):** **SIG-RUN-ISOLATE-F1** = CGR-331 (b) (`public.my_signals` evaluates without a handler, so one organisation's fault hides already open signals; return them marked «nicht aktuell»; S2, pre-existing) + CGR-330 (S3, committing concurrency step for B3); **CGR-331 (a)** (a persistent one-organisation failure reaches a named recipient outside the app) is a precondition before real persons, recipient and tolerable delay UNKNOWN (`clinical`, founder), placed on the later list with SIG-RUN-HEALTH-F1.

**2026-12-05 02:39 Europe/Zurich (scheduled PO run; signal (d) post-merge duties, `eng` staging report [#2215 7428293408](https://github.com/Ivica1984/navora-mvp/pull/2215#issuecomment-7428293408)):** **merged, not accepted; staging part of B9 verified.** Read by `po` from raw job logs: `ci` push 47448644394 on `25eaac32` all jobs `success`; `staging` job 145450495085 (ci 47448793951 on `3a3d4c62`) «Applying migration 20261021000207_sig_run_isolate_per_organisation.sql…» and «migrations applied to navora-staging at 3a3d4c62»; full `staging-smoke` 47448644422 on `25eaac32`, job 145444581694: «22 passed (29.8m)», `FAILED_PATHS: 0`, `RERUN_OUTCOME: skipped`. From the `eng` report (not re-read by `po`): Render commit `bed9c3b0` during the run, now `a5c2d6fa` (docs only), database version 20261021000207, `navora-sig1-signals` all runs `succeeded` since 0207, `private.signal_run_failures` 0 rows. The isolation itself was not provoked on staging; it is proven in CI by pgTAP 212/213 only (honest limit, no new condition). **Still open:** `ci-repeat` 10/10 (`db`, `e2e`) on a named commit ≥ `25eaac32` inside the ADR-198 window; `eng` starts it. Gate «Simulation, synthetic data».

**2026-12-05 03:39 Europe/Zurich (scheduled PO run; signal (d): `eng` `ci-repeat` report [#2215 7430374381](https://github.com/Ivica1984/navora-mvp/pull/2215#issuecomment-7430374381)):** **`accepted` for the simulation** (gate «Simulation, synthetic data»; not released for real persons and data) on the named integrated commit **`24e7ead7`** (`recovery/main`, contains merge commit `25eaac32`; checked by `po` with `git merge-base --is-ancestor`). PO did not run tests locally; all evidence read by `po` from GitHub job logs unless marked.

| Criterion | Result | Evidence |
|---|---|---|
| B1 Isolation | met | pgTAP `212_sig_run_isolate` «ok» in all 10 `db` repeat logs of `ci-repeat` 47465934440; `cra-gate: #2215 eba3f37e clear` |
| B2 Nothing half-written | met | pgTAP 212 (as B1); `cra` gate |
| B3 Never silent | met for the simulation | pgTAP 212 (`late_live` A true, B false; failure counted with SQLSTATE only); premise at a real commit untested → CGR-330, contract SIG-RUN-ISOLATE-F1 F6 |
| B4 Statement timeout not caught | met | pgTAP 212 / `sig-run-isolate.sh` per `cra` gate (gate read, script output not re-read by `po`) |
| B5 Lock stays correct | met | `scripts/db-concurrency/sig-run-isolate.sh` in the `db` job per `cra` gate |
| B6 Dispatch kick | met | kick failure recorded without rolling back evaluations (CR-296, `cra` gate) |
| B7 Equivalence | met | pgTAP `213_sig_run_isolate_equivalence` «ok» ×10; 209, 210, 211 «ok» ×10 |
| B8 Guards | met | catalogue test in pgTAP per `cra` gate; `db` ×10 «Result: PASS» |
| B9 Regression and staging | met | `ci` on `25eaac32` and on `24e7ead7` all jobs `success`; `staging` job 145450495085 «migrations applied to navora-staging» (0207); full `staging-smoke` 47448644422 «22 passed», `FAILED_PATHS: 0`, no rerun; Render and database version from the `eng` report (database 20261021000207); **`ci-repeat` [47465934440](https://github.com/Ivica1984/navora-mvp/actions/runs/47465934440) on `24e7ead7`, attempt 1, 22/22 `success`, window verdict «start 2026-12-05 03:10, end 2026-12-05 03:31 (Europe/Zurich)»; all 20 raw logs downloaded by `po`: `db` ×10 «Files=208, Tests=8770», «Result: PASS», 0 «# SKIP», 0 «Dubious» or «Failed n/m» lines (the string «44 failed» is inside an `ok -` description of an older guard test); `e2e` ×10 «302 passed», no failed, flaky or skipped line** |

Honest limits: isolation not provoked on staging (CI only); the failure record has no reader; CGR-331 (a) (outside notice) before real persons on the later list; CGR-331 (b) and CGR-330 → **SIG-RUN-ISOLATE-F1** (contract approved in this run, `briefs/SIG-RUN-ISOLATE-F1.md`). AI label: fixed rules only; no model; no test substitute; synthetic data only; D-35 rule A unchanged.
