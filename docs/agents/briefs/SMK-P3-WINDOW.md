---
id: SMK-P3-WINDOW
title: Path 3 of the staging smoke runs only when it can find a free slot
author: eng
status: approved
updated: 2026-12-17
---

# SMK-P3-WINDOW: path 3 runs only when it can find a free slot

Approved by `po` 2026-12-16 ([#2623](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7786048127), *Active now*). Block TEAM (FE-153). Test code only, gate none, no migration. This file records that decision and the build; it adds no scope.

## Problem

Smoke [49900599036](https://github.com/Ivica1984/navora-mvp/actions/runs/49900599036) (start 22:08 CET) stopped in path 3: «no free 10-minute slot left today». The paths after it did not run.

## Cause (confirmed, read on `navora-staging`, read-only)

Path 2 orders the night 22:00–07:00 of the **next** day. One order lay in path 3's search range that evening: 16 December 22:00 to 17 December 07:00, made on 15 December at 01:05 CET by path 2. No other order began after 20:26. The app is not the cause.

## The window

Path 3 needs 10 minutes, starting 20 minutes after its own start, and must end by 22:00. So it must start by 21:30.

| | Start of the click paths |
|---|---|
| Before | 00:30 to 23:10 |
| Now | 00:30 to **21:10** |

From 21:10, path 3 starts by 21:19 at the latest (three earlier tests of at most 3 minutes). Two slots then remain, so one slot of an earlier smoke may be in the way.

## Acceptance criteria

- [ ] A unit test with yesterday's night is red with the old window and green with the new one.
- [ ] Outside the window path 3 is named as not run, the result is never full evidence, and the paths after it still run.
- [ ] A full evening inside the window stays an error.
- [ ] No path, step, time limit or R6 criterion is removed or changed.

## Downside

An evening smoke from 21:11 no longer proves path 3, also on an evening without that night. It could not prove it before either, whenever path 2 had run the day before.

## Out of scope

R6 stays red for its own reasons. The path's own refusal outside 00:30–23:20 stays as it is.

## Merge, 2026-12-17 00:39 run (`po`)

Merged as `54c936bf` (head `e228bfba`, [record](https://github.com/Ivica1984/navora-mvp/pull/2724#issuecomment-7789769006)). No gate. `po` read the diff and the CI logs and ran no test. **Not an acceptance.**

| Criterion | Result | Evidence |
|---|---|---|
| Yesterday's night: red with the old window, green with the new one | green in CI; the red run is local, by the account of `eng` | `stg-smk-p3-window.test.ts`, 12 cases, job `app` 153854871830 |
| Outside the window: path 3 named, never full evidence, later paths run | met in the unit test; not yet seen on staging | same file, case «start 22:08» |
| A full evening inside the window stays an error | met | same file, case «at the latest start» |
| No path, step, time limit or R6 criterion removed | met | diff: one value in the window table |

**After the merge:** `ci` [49936259310](https://github.com/Ivica1984/navora-mvp/actions/runs/49936259310) on `54c936bf` is green in all five jobs (3363 unit, 10590 pgTAP, 394 e2e passed, 2 skipped). The `staging` job found the database up to date.

**Open:** the first smoke that starts after 21:10 CET shows whether path 3 is left out by name and the paths after it run.

## Follow-up SMK-P3-WINDOW-F1, approved 2026-12-17 01:39 run (`po`)

**Problem:** the case «every start the window allows finds a slot before that night …» runs close to its limit of 5 s. On `2cbb23fe` it ran 5.9 s on a slow runner and made `ci` red ([job](https://github.com/Ivica1984/navora-mvp/actions/runs/49941164883/job/153929277889)). In five other `app` jobs since the merge it took 2.4 to 2.9 s; by 01:50 CET it had failed in three more, at 5.4 to 6.3 s ([list](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7790912734)). It is therefore first in the order. The `staging` job needs a green `app` job, so this test could hold back a migration or make a `ci-repeat` round red. `po` missed the duration when reading the logs of #2724.

- [ ] Every start minute of the window is still checked, in winter and in summer time, at the click-path start and at the latest start of path 3.
- [ ] The test still goes red with the old window (23:10).
- [ ] Negative: no skip, no retry, no longer limit for the whole test run.
- [ ] `eng` names the new duration from the CI log.

A cheaper check is better than a longer limit for this one test; `eng` chooses how. Test code only, no gate, no migration, no AI model. Way back: revert the commit.

**Result, 2026-12-17 02:39 run (`po`):** merged with #2732 as `e29ca8ed`. `po` ran no test. This is not a block acceptance.

| Criterion | Result | Evidence |
|---|---|---|
| Every start minute, winter and summer, both starts | met | The test is unchanged in the diff; only the clock helpers share their formatters |
| Still red with the old window (23:10) | met, local check by `eng` | [ready report](https://github.com/Ivica1984/navora-mvp/pull/2732); not run in CI |
| No skip, no retry, no longer limit | met | diff |
| New duration from the CI log | met: 210 ms for the file of 12 tests | `app` job 153956293266, read by `po` |
