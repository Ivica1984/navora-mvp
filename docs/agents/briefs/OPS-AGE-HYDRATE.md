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

## Gate

None: no word, rule or order changes. `po` reads the diff. If a word or the order has to change, `uxa` and `cra` are needed first.
