---
id: CI-SMOKE-CI-WAIT
title: The post-merge staging checks wait as long as the real `ci` run takes, so a green `ci` is never followed by a red «precondition» check
author: po (scheduled run 2026-12-27 04:39), from eng's review of #3031 (2026-12-27 03:10) and ADR-292
status: approved
updated: 2026-12-27
---

# CI-SMOKE-CI-WAIT

**Named CI-health fix** (not a Block TEAM scope change), placed by `po` after CI-E2E-BUDGET (#3031, `eca904d9`). It may start now: it touches no app code, no database and no product screen, so it does not compete with the TEAM packages (README rule 12 applies to feature packages). At most one Engineering PR per PO run still holds.

## Problem (IMPLEMENTED facts from `eng`'s review of 03:10 and ADR-292; `po` did not re-run them)

`scripts/staging-smoke-after-merge.mjs` waits `WAIT_CI_MINUTES` (default 50) for the whole `ci` run; `staging-version.yml` has `timeout-minutes: 75`, `staging-smoke.yml` 95, both budgeted for «50 min of `ci`». Since #3031 a push between 23:00 and 00:00 Zurich may make `ci` take about 60 min of guard wait plus about 45 min of `e2e` plus the `staging` job. `staging-version` runs on every push, at night too, and would end red («precondition … after 50 min») while `ci` turns green. In daytime the margin is already thin: `staging-version` on `aacb50d0` needed 40.8 of its 50 minutes.

## Outcome

A red post-merge staging check means something is wrong with staging or `ci`, never only that it stopped waiting too early.

## Acceptance criteria

1. The `ci` wait of `staging-version` covers the `e2e` budget of `ci.yml` including the guard wait plus the `staging` job; its job limit covers that wait plus its own Render path (`eng` proposed ≥ 125 min wait and ≥ 150 min job limit; `eng` decides the numbers from the measured runs).
2. `staging-smoke.yml` gets the same rule (its click paths only start 06:00–13:00, so the daytime margin governs; `eng` states the numbers).
3. The unit test that reads the `e2e` budget from the workflows (`tests/unit/ci-e2e-day-guard.test.ts` or its own) also reads these waits and limits and fails when they fall below the `ci` budget.
4. Positive test: the unit case with the current numbers is green. Negative test: with the old 50 min wait the case is red.
5. No check, job or step removed or weakened; the «outside 06:00 to 13:00» stop of `staging-smoke` stays as it is.
6. Green CI on the head; ready report in the FE-105 format with the measured `ci` durations used.

## AI leverage

None: CI configuration only. No model.

## Integration (FE-136)

No product flow. Reviews: none of `cra`, `uxa`, `lca`; `aia` may comment in its own run (AUT-461 touches the same constants), not a gate.

## Out of scope

Speeding up the suite (CI-E2E-SPEED, PLANNED); any change to the click paths themselves; `navora-staging` or `yunelora-prod` settings.

## Open questions for engineering

Whether `WAIT_CI_MINUTES` should be derived from `ci.yml` at run time instead of a second constant (preferred by `po` if it is simple; `eng` decides HOW).

## Evidence table (PO, 2026-12-27 07:39; merge of #3034 as `45222256`, head `b98d788a`)

| # | Criterion | Result | Evidence |
|---|---|---|---|
| 1 | `staging-version` `ci` wait covers `e2e` incl. guard + `staging`; job limit covers wait + Render path | met | wait read from `ci.yml`: e2e 120 + `staging` 15 + one queued `staging` 15 + slack 10 = 160 min; `timeout-minutes` 75 → 205 (diff read by `po`) |
| 2 | `staging-smoke` same rule | met | `host-ready` 95 → 210; click-path job stays 90 (needs `host-ready`) |
| 3 | Unit test reads waits and limits, red below the `ci` budget | met | `tests/unit/ci-smoke-ci-wait.test.ts` (ready report; `app` job `success`) |
| 4 | Positive green, negative red with the old 50 min | met | writer's red proof in the ready report; `app` job 160972215356 `success` |
| 5 | No check, job or step removed; 06:00–13:00 stop unchanged | met | `.github/` diff read by `po`: only two `timeout-minutes` raised and one comment reworded |
| 6 | Green CI on the head; ready report with measured durations | met | run 52060513211: `app`, `db`, `e2e`, `ui-screenshots`, `staging`, `codeql` `success`; durations 34.9–44.6 min (last 40 push runs) |
| post | Push `ci` on the merge commit; first push `staging-version` log «waiting at most 160 min», `success` | met (PO 2026-12-27 08:39) | push `ci` run 52070206937 on `45222256`: `db`, `app`, `e2e`, `ui-screenshots`, `staging` `success`; push `staging-version` on `45222256` cancelled by concurrency (superseded), run 52070843971 on `6becf3f4` `success`: log «ci: waiting at most 160 min (ci.yml: e2e 120 + staging 15 + one queued staging 15 + slack 10)», «navora-staging serves commit 6becf3f4…, 0 commit(s) behind», «app and database match (migration 20261021000248)»; waited 06:47 → 07:30 (43 min) |

`po` did not run the tests; results are read from the CI runs and `eng`'s ready report.

## PO decisions (2026-12-27 07:39)

- `eng`'s 06:10 review point 2 (`ciBudgetMinutes` takes the maximum of the direct `needs` of `staging`; a later chain of jobs would make the budget too short, ending early red, never false green) is not added to the merged head: follow-up **CI-SMOKE-CI-WAIT-F1**, PLANNED, fail closed with one unit case (writer's recommendation); a small CI-health PR, may start when `eng` has capacity.
- Review point 3 (a hand-started `staging-smoke/**` run can now queue up to about 210 min behind a waiting merge run) is noted for planning the Monday window; no change.
- `aia`'s optional review questions (one queued `staging` as worst case; 160 min upper bound for a hanging `ci`) stay open for `aia`'s own run; no merge condition.

## PO post-merge (2026-12-27 08:39)

All post-merge duties done (row «post» above). PO status: **merged, post-merge done**. `aia` review 240 answered both optional questions (sound; red, never false green; no change). `staging-smoke` on `45222256` and `6becf3f4` still running at 08:39 (06:00–13:00 window rule; not a duty of this package). Follow-up CI-SMOKE-CI-WAIT-F1 stays PLANNED.
