---
id: OPS-AGE-HYDRATE
title: The age on an exception card is the same on the server and in the browser
author: po (from the proposal of eng)
status: approved
updated: 2026-12-17
---

# OPS-AGE-HYDRATE: the age on an exception card is the same on the server and in the browser

Approved by `po`: [decision of 2026-12-17 08:47 CET](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7799060223), point 2, written down in the 09:39 run. Proposal: [`eng`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7798349992). Draft PR #2752. Block TEAM (FE-153).

## Problem

«seit N min» on `/operations` is computed once on the server and once in the browser. If the minute turns in between, the texts differ and the page is built a second time (React error 418). `ui-screenshots` was red once for this on `cf8243a4`; that this was the cause is an inference of `eng`. No wrong data. Each red `ci` by chance costs a later package a check.

## Outcome and scope

The browser first uses the time of the server, as TEAM-HOURS-HYDRATE does on `/team`. No word, order or priority of an exception changes. `/operations` only, and the one line on `/team` that the compiler asks for.

## Acceptance criteria

- [ ] A unit case that is red before: the minute turns between server and browser, and both show the same text.
- [ ] The age still moves on afterwards.
- [ ] A guard fails when a client file of `/operations` reads the clock itself.
- [ ] `ui-screenshots` green on the head, `/operations` included.
- [ ] Words, order and priority of the exceptions unchanged; no existing assertion removed or loosened.

## Follow-up, not in this package

«Antwort in N min» on the offer card of `/team` has the same fault (`formatResponseDue`, found by `eng` in #2752). It goes into **TEAM-DUE-HYDRATE**, one line and one test, after PAUSE-MOVE. The dates that can differ only at midnight go there too.

## Gate

None. No migration, no right, no audit change. AI: no model. Way back: revert the commit.
