---
id: SMK-P23-FINISHED
title: Smoke path 23 keeps its care visit clear of visits the nurse has already finished
author: po (from eng analysis on #2623)
status: approved
updated: 2026-12-16
---

# SMK-P23-FINISHED: smoke path 23 keeps its care visit clear of finished visits

Approved by `po` 2026-12-16 09:39 CET run, on the [analysis of `eng`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7763183545). Block TEAM (FE-153), test instrument for the R6 evidence. Gate: none. `eng` built it before this brief existed and said so; `po` approved it together with the merge.

## Problem

R6 window 36 (smoke 49738717140) was red at «the care visit is proposed to her», on a calm host. The test had planned the care visit at 12:10 to 12:40, where an earlier run of the same morning had left the nurse a finished visit. The day proposal counts finished visits as busy (`private.plan3_lines`, read by `po`) and gave the visit to the care assistant. The proposal was right, the test was wrong. It can come back on any day with several runs.

## Acceptance criteria

- [ ] The care visit of path 23 avoids every visit of hers that is not cancelled, finished ones included.
- [ ] Red unit case first, with the recorded day of window 36.
- [ ] No free slot left today: a named failure, never a skip, never green.
- [ ] On a day without finished visits, the slots are the same as before.
- [ ] Steps, durations, assertions, time limits and the R6 criterion stay as they are. Test files only.

## Out of scope

- The rule of the day proposal. It was correct and stays.
- Clearing old test visits on staging.
- The slow host. No promise that R6 turns green.

## Vision check (FE-070 (7), short)

Nothing changes for clients, teams or carers. The benefit is an honest signal: a red smoke points to the product or the host, not to the test's own timetable.

AI label: no model; a fixed rule on synthetic data. Way back: revert the commit.

## Merge 2026-12-16 09:39 run (`po`)

Merged: #2682, `7afb8075` → `5f748477` ([record](https://github.com/Ivica1984/navora-mvp/pull/2682#issuecomment-7764424722)). Not an acceptance. Open: `ci` on the merge commit, and path 23 in the next smoke that reaches it.
