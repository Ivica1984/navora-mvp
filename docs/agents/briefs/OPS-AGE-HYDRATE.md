---
id: OPS-AGE-HYDRATE
title: «seit N min» on /operations no longer differs between server and browser
author: po (from the proposal of eng)
status: approved
updated: 2026-12-17
---

# OPS-AGE-HYDRATE: «seit N min» on /operations no longer differs between server and browser

Approved by `po` in the run of 2026-12-17 08:39 CET ([decision](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7799060223), [proposal of `eng`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7798349992)). Block TEAM (FE-153). Next in build, before PAUSE-MOVE. Gate reached: «Simulation, synthetic data» only.

## Problem

The exception cards on `/operations` say how old an exception is. The browser reads the clock a second time (`formatAge(e.since)` in `exception-center.tsx`). If the minute turns in between, the two texts differ, React reports error 418 and builds the page again. On 17 December this turned `ci` [49993269366](https://github.com/Ivica1984/navora-mvp/actions/runs/49993269366) red on a commit that changed only documents. `eng` reproduced the difference in a unit case; that it was the cause in that run is an inference. No wrong data is shown.

## Outcome

The page is built once, and `ui-screenshots` no longer turns red by chance for this reason.

## Scope

The same fix as TEAM-HOURS-HYDRATE on `/team`: server and first browser render use the same time. Afterwards the age goes on as today.

## Acceptance criteria

- [ ] A case that is red before: server and browser render in two different minutes give the same first text, without error 418.
- [ ] The age still moves on while the page is open, if it does so today.
- [ ] Words, order, priority and count of the exceptions are unchanged.
- [ ] `eng` searches the whole `src` for further texts that read the clock while rendering, and names each one in the PR: fixed or open.
- [ ] No existing assertion is removed or loosened.

## Rules, AI, integration

Input class: none, display only. AI: no model. No migration, no change of rights, no new view. Way back: revert the commit.

## Review of the ready head, 2026-12-17 09:39 run (`po`)

[`Paket prüfbereit:`](https://github.com/Ivica1984/navora-mvp/pull/2752#issuecomment-7800374291) on `23d96a07`. `po` read the whole diff: the server passes its time, the browser uses it for the first render and its own clock afterwards; words and order are unchanged; `formatAge` no longer reads a clock by itself. All six check runs are `success`. `po` merges it after smoke window 62 has ended; the merge record stands on #2752. Not an acceptance.

The same fault in «Antwort in N min» on the offer card of `/team` becomes **TEAM-DUE-HYDRATE**: one line, one test that is red before, no gate, no migration ([decision](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7800407990)). Dates that can differ only at midnight stay out.

## After the merge, 2026-12-17 10:39 run (`po`)

Merged as `2c2a8915`. `po` ran no test; it read the job logs of `ci` [50017758768](https://github.com/Ivica1984/navora-mvp/actions/runs/50017758768) on the merge commit.

| Criterion | Result | Evidence |
|---|---|---|
| Red before, same first text in two different minutes | met | `app` green, 3425 unit tests; four of the seven new cases were red on the base (stated by `eng`) |
| The age still moves on | met | diff: after the first render the browser uses its own clock |
| Words, order, priority, count unchanged | met | diff; `e2e` green, 434 |
| Other texts that read the clock are named | met | [report of `eng`](https://github.com/Ivica1984/navora-mvp/pull/2752#issuecomment-7800374291): the offer card of `/team` is TEAM-DUE-HYDRATE (#2757); dates that differ only at midnight stay open |
| No assertion removed or loosened | met | diff |

`db` 10590 and `ui-screenshots` 29 are green as well; `staging`: no migration, database up to date. **Open:** nobody opened «Ausnahmen» on staging, and no smoke path does. The acceptance follows with the one TEAM hand-over (FE-166), with `ci-repeat` 10/10.

## Gate

None: no word, rule or order changes. `po` reads the diff. If a word or the order has to change, `uxa` and `cra` are needed first.
