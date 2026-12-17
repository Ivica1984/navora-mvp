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
