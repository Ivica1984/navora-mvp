---
id: SIG-RUN-ISOLATE-F1
title: Open safety signals stay visible when one organisation's evaluation fails during the page poll
author: po
status: approved
updated: 2026-12-05
---

# SIG-RUN-ISOLATE-F1 — open safety signals stay visible when one organisation's evaluation fails during the page poll

**Contract by `po`, scheduled run 2026-12-05 03:39 Europe/Zurich; `approved`, synthetic data only, gate «Simulation, synthetic data».** Named safety follow-up of SIG-RUN-ISOLATE (accepted for the simulation in the same run, `ABNAHMEAKTE.md`). Inputs: `cra` CGR-331 (b) (S2, pre-existing) and CGR-330 (S3), `docs/agents/reports/CLINICAL_GOVERNANCE.md` 2026-12-05 00:40, rows CGR-330 and CGR-331; hazard H-73; PS-274. Place in the order of block TEAM set on 2026-12-05 00:39 (D): after TEAM-1; in parallel to TEAM-1 only if `eng` names no shared file. `eng` decides HOW; this contract fixes WHAT and the fixed residual list (FE-089 (3)). FE-138 (6): `eng` confirms this contract by comment before feature code.

## Problem

IMPLEMENTED today (read by `cra` on `recovery/main`, not re-read in the database by `po`): `public.my_signals` (migration 0080) evaluates every organisation of the caller with `perform private.evaluate_signals(org, false)` before it reads, with no exception handler. Since SIG-RUN-ISOLATE (0207) the scheduled run confines a fault to the failing organisation A; the page poll does not. The same deterministic fault makes the poll fail for A's members: the S-1 line shows «nicht geladen», and the signals **already open** for A are not shown either; a member of several organisations loses them in all of them. So the person who must act on an open P1 sees nothing of it exactly when the pipeline is degraded (H-73, PS-274).

Second, the «never silent» property of SIG-RUN-ISOLATE B3 rests on a premise no test shows at a real commit: that A's deferred recorder event (0206) queued inside A's failed subtransaction is discarded and never advances A's committed-evaluation time (CGR-330). pgTAP 212 and `scripts/db-concurrency/sig-run-isolate.sh` both roll back.

## Users and journey step

Team members and carers who read their safety signals on `/team` (and wherever `my_signals` is read), Visit → Quality, signal SIG1. Operations is unchanged.

## Outcome

When one organisation's evaluation fails during the poll, every member still sees every open signal of every organisation they belong to; the signals of the failing organisation are shown as not current, never as current and never as «nothing open». The «never silent» premise of SIG-RUN-ISOLATE is proven at a real commit.

## Acceptance criteria (fixed residual list F1–F8)

- **F1 Open signals stay visible (CGR-331 (b)):** Given organisations A and B and a member of both, and a fault raised only in A's evaluation, when `public.my_signals` is called, then it returns without error the open signals of A and of B; A's rows carry a per-organisation marker «not current» (shape: `eng`), B's do not (pgTAP).
- **F2 Shown as not current, never as current (words `uxa`):** on every screen that renders `my_signals`, A's open signals appear with the not-current marker in the S-1 pattern; the open P1 cards keep their order and colour; the S-1 read-failure line keeps its meaning (a failed read is still «nicht geladen», never an empty list). e2e with a seeded or stubbed fault at 390 × 844 and 1440; `ui-screenshots`.
- **F3 Nothing half-written, others unaffected:** A's writes of the failed poll evaluation are rolled back completely; B's evaluation in the same call is identical to a call without the fault (pgTAP).
- **F4 Statement timeout:** a `query_canceled` (57014) inside the poll is not turned into a silent success. Default: it ends the call as today (S-1 «nicht geladen»). If `eng` proposes another behaviour, `eng` names it before `Paket prüfbereit:` and it needs the `cra` gate line; never a silent omission.
- **F5 Equivalence on the normal path:** with no fault, `my_signals` returns the same rows as today with the marker false; pgTAP 062, 064, 209–213 unchanged and green.
- **F6 «Never silent» at commit (CGR-330):** one committing step in `scripts/db-concurrency/` (run in `ci` and `ci-repeat`): a scheduled run with the fault at the B2 point (after A's evaluation row is written) **commits**; then A's committed-evaluation time is unchanged, no gap record is written for A by that run, B's committed-evaluation time advanced, and afterwards `signal_run_state` for A reads `late_live` true under the test clock.
- **F7 Guards and negative cases:** `security definer`, `search_path = ''`, grants and revokes unchanged and covered by a catalogue test, including the changed return type; `anon` cannot execute `my_signals`; a member never sees another organisation's rows or marker; no new reader of `private.signal_run_failures` in this package; canonical function files and `MANIFEST.json` updated with their guards.
- **F8 Regression and staging:** `app`, `db`, `e2e`, `ui-screenshots` green on the head; after the merge, any migration via the `staging` job, a full `staging-smoke` on the merge commit or later, `eng` reports Render commit and database version; `ci-repeat` 10/10 (`db`, `e2e`) inside the ADR-198 window for the acceptance.

Negative cases: a fault in A never hides B's open signals (F1); A's signals are never shown as current while A's evaluation fails (F2); no role reads the failure record (F7).

## Rules and their input class

No new threshold, no new signal rule. The marker states a technical fact (this organisation's evaluation in this call failed); input class *visit/schedule fact*. The clinically tolerable P1 delay stays UNKNOWN (owner `clinical`, D-27).

## AI leverage

No AI leverage, by reason: reliability of a deterministic safety pipeline. 1 Remove: a member no longer has to notice that her signal list went empty. 2 Rules: per-organisation isolation in the poll, fixed. 3 Monitor: the existing SIG-RUN-HEALTH gap rule. 4–7: no agent, no human decision changes, no signature. Data: synthetic only; D-35 rule A unchanged. AI must never decide whether a safety signal is shown or evaluated.

## Integration (FE-136)

1. Views changed: the safety-signal section wherever `my_signals` is rendered (today `/team`; `eng` names every caller); day, week, month, staff and management views unchanged.
2. Shared records: `private.signal_evaluations`, signals and deliveries (unchanged meaning); no new table expected.
3. Downstream: none new; deliveries and escalations as today.
4. Notifications and audit: no new notification (outside notice is CGR-331 (a), out of scope); the existing failure count and gap record stay the audit.
5. Deterministic rules and database checks: F1–F7.
6. Staging path: full `staging-smoke`; the fault itself is provoked in CI only (honest limit, as SIG-RUN-ISOLATE).

## Out of scope

CGR-331 (a): an outside notice of a persistent one-organisation or kick failure to a named recipient and an Operations state «Signalprüfung fehlgeschlagen» (limit and recipient UNKNOWN, owner `clinical` and founder; on the later list, precondition before real persons). An Operations reader for `private.signal_run_failures`. SIG-RUN-HEALTH-F1 (CGR-328) and SIG-RUN-HEALTH-F2 (wording and place). Any change to signal rules, cadence, recipients or watched hours.

## Constraints and references

CGR-330, CGR-331, H-73, PS-274, CR-296; SIG-RUN-ISOLATE brief and migration 20261021000207; SIG-RUN-HEALTH (0206, CR-295); S-1 read-failure pattern (UXR-277, FE-112); SIG1, CGR-110 (lock); FE-089, FE-153; Handbook V2.2 (signal engine), Blueprint V3.2 §8.

## Reviews

Gate `cra` (F1, F3, F4, F6: nothing hidden, nothing half-written, never silent). Gate `uxa` (F2: marker words, place and weight on 390 and 1440). `aia` advisory. `lca` not needed (no personal data added).

## Vision check (FE-070 (7), short)

Value 1 and 2 protected: the carer keeps seeing the open P1 she must act on, even when her organisation's pipeline is degraded. Value 4: the team sees its own state directly, no relay. No hierarchy, no dispatcher, no money flow, no new data, no AI. Estimate: 1–2 `eng` runs (estimate, not measured).

## Open questions for engineering

1. Which screens and server reads call `my_signals` today, and does any other reader evaluate before reading without a handler?
2. Can F6 reuse the two-session structure of `sig-run-isolate.sh`, or does the committing run need its own script?

## PO status

**2026-12-05 03:39 Europe/Zurich:** `approved`; written after the SIG-RUN-ISOLATE acceptance (no approved unstarted item remained, step G). Not in build; starts after TEAM-1 or in parallel when `eng` names no shared file.

**2026-12-05 05:39 Europe/Zurich:** `Paket prüfbereit:` by `eng` on #2224 head `79c5610625f0b6801706a2a8db261dbd10cf1b0c` ([hand-over](https://github.com/Ivica1984/navora-mvp/pull/2224)); `ci` 47477385198 (`app`, `db`, `e2e`, `ui-screenshots`, `staging` dry run) and `codeql` 47477385200 `success`, `clean`, read by `po`. **Gate window open on `79c5610`:** `cra` (F1, F3, F4, F6) and `uxa` (F2) started ca. 05:41 by `fire_trigger` (FE-091 (bi)); `aia` advisory; `lca` not needed. Fixed residual list F1–F8; no new merge condition (FE-089 (3)). PO status: **in gates, not merged, not accepted**. Merge in the run in which both gate lines name `79c5610` clear and PO_MERGE_PROCESS §4 holds, in the order of *Active now* (after TEAM-1's next merge; if #2219 is still blocked by the founder's secret then, `po` decides in that run whether F1 goes first). `po` ran no tests.

**2026-12-05 06:39 Europe/Zurich (scheduled PO run; signal (b)):** `uxa-gate: #2224 79c5610… clear` ([7432046043](https://github.com/Ivica1984/navora-mvp/pull/2224#issuecomment-7432046043)) and `cra-gate: #2224 79c5610 clear` ([7432068809](https://github.com/Ivica1984/navora-mvp/pull/2224#issuecomment-7432068809)) on the window head. PO_MERGE_PROCESS §4 conditions 1–7 hold (all six check runs `success`, `clean`, 0 review threads). **#2224 merged** on `79c5610` → `431ddf82` ([record](https://github.com/Ivica1984/navora-mvp/pull/2224#issuecomment-7432798250)), before #2219 (still a draft waiting for the founder's `opsbs` secret; no technical dependency). PO status: **merged, not accepted.** Open: `ci` on the merge commit, the `staging` job log for migration 20261021000208 on `navora-staging`, `eng`'s staging report (Render app commit, database version), full `staging-smoke` green, `ci-repeat` 10/10 inside the ADR-198 window.

**2026-12-05 07:39 Europe/Zurich (scheduled PO run; signal (d), post-merge):** evidence (read by `po` from run and job conclusions and the `staging` log; `po` ran no tests):

| criterion | result | evidence |
|---|---|---|
| `ci` on an integrated commit containing `431ddf82` | met | `ci` 47485069766 on `cb7694de`; 47486551889/47486556323 on `4f612116`: all jobs `success` (the merge commit's own run was cancelled by concurrency) |
| migration 0208 on `navora-staging` | met | `staging` job 145568159403: «Applying migration 20261021000208_sig_run_isolate_f1_poll_per_organisation.sql», «migrations applied to navora-staging at cb7694de» |
| `eng` staging report (Render commit, DB version) | met | [7433358088](https://github.com/Ivica1984/navora-mvp/pull/2224#issuecomment-7433358088): Render `4f612116`, DB 20261021000208 |
| full `staging-smoke` green | met | 47485069820 on `cb7694de` `success` (22 passed / `FAILED_PATHS: 0` per `eng`); F1 fault path CI-only (honest limit) |
| `ci-repeat` 10/10 (`db`, `e2e`) | open | requested from `eng` ([7433554459](https://github.com/Ivica1984/navora-mvp/pull/2224#issuecomment-7433554459)) |

PO status: **merged, not accepted.**

Evidence (gate «Simulation, synthetic data»; `po` ran no test locally):

| Criterion | Result | Evidence |
|---|---|---|
| F1 open signals stay visible, marked «nicht aktuell», never «nothing open» | met for the merge | `cra` (1); pgTAP 214 tests 10–15; e2e `sig-run-isolate-f1.spec.ts` in `e2e` 145540058527 |
| F2 words and place of the line | met for the merge | `uxa` (1), (2); captures in `ui-screenshots` 145540058299 (not viewed by `uxa` or `po`) |
| F3 fault after own insert | met | `cra` (2); pgTAP 214 tests 16–19 |
| F4 57014 still ends the call | met | `cra` (3); pgTAP 214 test 20 |
| F6 CGR-330 proven at a real commit | met | `cra` (4); `db` 145540058052 phase (c) |
| F7 no failure row from the poll | accepted | `cra` (5); residual CGR-334 |
| Acceptance | OPEN | merge-commit CI, staging, `ci-repeat` |

**Named follow-ups (not merge conditions, FE-089 (3)):** UXR-405 (medium, accessibility: separator before «nicht aktuell»), UXR-406 (low: name the organisation for members of several), CGR-333 (S3: mark A not current while a failed run holds A's lock and A is late), CGR-334 (S3: app log `signals.partial`). Placed by `po` as one later safety follow-up package SIG-RUN-ISOLATE-F2 after TEAM-2; UXR-405 may ride in any package that touches `SignalBanner.tsx` earlier.


**2026-12-05 08:39 Europe/Zurich (scheduled PO run; signal (d): `eng` `ci-repeat` report [7434182670](https://github.com/Ivica1984/navora-mvp/pull/2224#issuecomment-7434182670)):** evidence read by `po` from the raw job logs (`po` ran no tests):

| criterion | result | evidence |
|---|---|---|
| F8 `ci-repeat` 10/10 (`db`, `e2e`) inside the ADR-198 window | met | run 47492651513 on `f0f2fe4a` (contains `431ddf82`, `4f612116`), attempt 1, 22/22 `success`; verdict job 145593478686 «start 08:10, end 08:28»; `db` ×10 «Files=209, Tests=8814», «Result: PASS», 0 `# SKIP`; `e2e` ×10 «305 passed», 0 failed/flaky/skipped/did-not-run |
| F8 full `staging-smoke` (re-read) | met | job 145568567228 on `cb7694de`: «22 passed (29.5m)», `FAILED_PATHS: 0`, `RERUN_OUTCOME: skipped` |
| Acceptance | **met** | `ABNAHMEAKTE.md` §2 «SIG-RUN-ISOLATE-F1», commit `f0f2fe4a`, gate «Simulation, synthetic data» |

PO status: **accepted** (simulation, synthetic data; not released for real persons and data). Follow-ups unchanged: SIG-RUN-ISOLATE-F2 (UXR-405, UXR-406, CGR-333, CGR-334) after TEAM-2.
