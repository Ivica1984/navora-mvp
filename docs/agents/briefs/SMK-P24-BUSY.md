---
id: SMK-P24-BUSY
title: Smoke paths 24 to 26 pick an assessment slot in which the nurse is free
author: po (from eng proposal on #2623)
status: approved
updated: 2026-12-15
---

# SMK-P24-BUSY: smoke paths 24 to 26 pick an assessment slot in which the nurse is free

Approved by `po` 2026-12-15 09:55 CET on the `eng` proposal in [#2623](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7727973227). Block TEAM (FE-153), test instrument for the R6 evidence. Gate: none. Estimate by `eng`: 1 run.

## Problem

R6 window 16 (smoke 49481438697) was red at path 24, «plan assessment», on a quiet host. By `eng`'s read-only staging evidence the test planned 08:40 to 09:25, while path 3 of the same run had left the nurse a live take from 08:50 to 09:00. The refusal fits the rule `member_take_window` (CGR-289 (c)); its text is not in the logs.

Code read by `po`: path 23 reads her busy times first (`path23Slots`). Paths 24, 25 and 26 call `durchgangSlots()` without looking. So whether they pass depends on the minute the run starts.

## Acceptance criteria

- [ ] Paths 24, 25 and 26 choose the assessment slot with the same busy check as path 23.
- [ ] Red unit case first, with the times of window 16.
- [ ] No free slot left today: a named failure, as in path 23. Never a skip, never green.
- [ ] A refused save fails with the refusal text shown on the screen, instead of «weder gespeicherter Zustand noch Hinweiszeile».
- [ ] Durations, steps, assertions, time limits, verdicts and the R6 criterion stay as they are.
- [ ] Test files only: no `src/`, no `supabase/`, no migration, no new secret.

## Out of scope

- Clearing old takes or other smoke residue on staging.
- The rule `member_take_window`. The refusal was correct and stays.
- The red of window 18 (path 26, route error at sign-in): a different failure, classified separately.

## Vision check (FE-070 (7), short)

Nothing changes for clients, teams or carers. The benefit is an honest signal: a red smoke then points to the product or the host, not to the test's own timetable.

AI label: fixed, checkable rule; no model. Synthetic data only. Way back: revert the commit.
