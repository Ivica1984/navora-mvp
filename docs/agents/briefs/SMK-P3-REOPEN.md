---
id: SMK-P3-REOPEN
title: The smoke opens the time line again after the page recovered, and names the real reason
author: po (from the proposal of eng on window 69)
status: approved
updated: 2026-12-17
---

# SMK-P3-REOPEN: the smoke opens the time line again after the page recovered

Approved by `po` in the run of 2026-12-17 14:39 CET. Input: [`eng` on window 69](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7807278340). Block TEAM (FE-153). Order: after PAUSE-MOVE-F1. Test code only.

## Problem

In window 69 the database stood still for about 45 seconds. `/field` showed its error page and loaded again by itself. After that the time line was closed. The smoke waited for a row it could not see, without a limit of its own, until path 3 reached 4 minutes. So the result line hides the real reason. `eng` read this in the code and did not reproduce it.

## Outcome

`eng` sees at once what stopped a window. A page that recovered without a `57014` no longer costs a whole window.

## Acceptance criteria

- [ ] The check of a time correction has its own limit per attempt, and opens the time line again when it is closed, as it already does after «Seite neu laden».
- [ ] If the row still does not appear, the path is red and the line says which step failed.
- [ ] A correction that was not stored stays red. The smoke never enters it a second time.
- [ ] Every `57014` still counts against R6. No R6 criterion, time limit of a path or existing assertion is loosened.
- [ ] Red before, if it can be shown without staging; otherwise the ready report says that window 69 is the red case.

## Rules, AI, integration

Input class: none. AI: no model. No migration, no product code. Gate: none. Way back: revert the commit.

## Vision check (FE-070 (7), short)

No step for a carer changes. The benefit is less lost engineering time.

## Merged 2026-12-17 (`po`, run 17:39)

PR #2779, head `93b52346`, merge commit `d722c56b`. Not an acceptance. `po` ran no tests; the evidence is from the CI logs of [50095903040](https://github.com/Ivica1984/navora-mvp/actions/runs/50095903040), the diff and the report of `eng`.

| Criterion | Result | Evidence |
|---|---|---|
| Own limit per attempt; a closed time line is opened again | met in CI | `smk-p3-reopen.test.ts`; both places that correct a time use it |
| Row does not appear: red, and the line says which step | met in CI | unit cases; the message also names the error page |
| A correction that was not stored stays red and is never entered twice | met in CI | unit cases |
| Every `57014` counts; nothing loosened | met | diff: no R6 rule, assertion or verdict script changed |
| Red before | met | #2777, job [154422326374](https://github.com/Ivica1984/navora-mvp/actions/runs/50086897272/job/154422326374); window 71 |
| Clean-up before path 23 has its own time, at most 120 s (added 16:14) | met in CI | unit case |

**Open:** the first run of the changed smoke on staging. **Note for later, no condition:** a page that recovers after 20 to 30 s without the F1-GUARD line is red with the text «Produktfehler: späte Anzeige ohne F1-GUARD-Zeile», also when the error page was the cause.
