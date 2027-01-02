---
id: CI-E2E-BUDGET
title: The e2e job of `ci` and `ci-repeat` does not run out of time and does not cross midnight Zurich when a push lands late in the evening
author: po (ask on #3028, scheduled run 2026-12-27 01:39); built by eng as #3031 (ADR-292)
status: approved
updated: 2026-12-27
---

# CI-E2E-BUDGET

**Named CI-health fix** (not a Block TEAM scope change), asked by `po` on [#3028](https://github.com/Ivica1984/navora-mvp/issues/3028) after signal (f) of 2026-12-27 01:39. Written down as a brief after the merge so that `eng` can keep a status row (agents-check: an origin-`po` item needs a queue row or a brief). The ask on #3028 was the contract; nothing here adds to it.

## Problem

Push `ci` on `e8842a2a` and `ee438ce9` (merges at 23:40 and 23:45 Zurich) was cancelled at the 50 min `e2e` job limit: the run-day guard waited for midnight, then Playwright (now about 35–44 min) did not fit. A merge in that hour left `recovery/main` without green `ci`. The 20 min guard margin was also smaller than the run itself, so a run starting at 23:41 could cross midnight without any wait.

## Outcome

`e2e` budget and guard margin match the measured run; nothing skipped or weakened; the next growth of the suite shows as a warning before it breaks `recovery/main`.

## Acceptance criteria

| # | Criterion | Result | Evidence |
|---|---|---|---|
| 1 | `e2e` `timeout-minutes` in `ci.yml` and `ci-repeat.yml` covers the longest guard wait plus the measured job | met | 120 min = 60.5 min wait + 59.5 min job (slowest green job 43.6 min); ADR-292 |
| 2 | Guard margin at least the measured seed-to-end time | met | margin 20 → 60 min (slowest seed-to-end 43.1 min) |
| 3 | A unit test fails when margin and timeouts drift apart | met | `tests/unit/ci-e2e-day-guard.test.ts` 17 cases; 10 red on the old numbers, 17 green on the fix (`eng`, local) |
| 4 | No test skipped or weakened, no job or step removed | met | diff of #3031 read by `po` |
| 5 | Green CI on the head | met | run 52042220422 on `0c730d1c`: six of six `success`, e2e 527 passed |
| 6 | Green push `ci` on the merge commit | met (IMPLEMENTED; read by `po` 05:39 from the raw run, `po` ran no test) | push `ci` run 52051960315 on `eca904d9`: `app`, `db`, `ui-screenshots`, `e2e` (done 05:18 CET), `staging` all `success`; `agents-coordination`, `codeql` `success`; `staging-smoke` red only in «click paths not started (outside 06:00 to 13:00 Zurich)»; `staging-version` `cancelled` by the next push `ed6cbe47` (its `ci` also `success`, run 52053042444) |
| 7 | The midnight path proven live | OPEN | first push between 23:00 and 00:00 Zurich: log «Waiting …s», job green within 120 min, «e2e run day unchanged» |

`po` did not run the tests; results are read from the CI runs and `eng`'s ready report.

## PO decisions (2026-12-27 04:39)

- Up to one hour of waiting for a push after 23:00 Zurich is accepted. The hand rule «no merge 23:20–00:05» ends once criterion 6 is met (met 2026-12-27 05:39, see table); `po` still avoids merges after 23:00 where possible.
- `eng`'s 03:10 review finding (the post-merge waits of `staging-version` and `staging-smoke` still assume a 50 min `ci`) is not added to this merged head; it is the next named CI-health fix [CI-SMOKE-CI-WAIT](CI-SMOKE-CI-WAIT.md).
- Suite speed (shard or speed up Playwright) is **CI-E2E-SPEED**, PLANNED, own ADR, weighed at the next prioritisation; trigger: the first `NEAR-MARGIN` warning.

## AI leverage

None: CI configuration only. No model.

## Out of scope

Test content, seed, app code, `navora-staging`, the smoke workflows (CI-SMOKE-CI-WAIT).
