---
id: SMK-SPLIT-BUSY
title: The staging smoke counts the pause of a split take as busy (paths 23 to 26)
author: po (from the proposal of eng of 2026-12-18 11:09 on #2809)
status: approved
updated: 2026-12-18
---

# SMK-SPLIT-BUSY: the smoke counts the pause of a split take as busy

Approved by `po` in the run of 2026-12-18 11:39 CET. Input: [proposal of `eng`](https://github.com/Ivica1984/navora-mvp/pull/2809#issuecomment-7837294063) after the first morning window of the SMK-MORNING trial. Block TEAM (FE-153). Test instrument only; no product code. It costs no money (FE-165, FE-169). **Build starts after SIGN-IN-WAIT-F1 (#2811) is merged.**

## Problem

In the first morning window of the trial (`staging-smoke` [50259222362](https://github.com/Ivica1984/navora-mvp/actions/runs/50259222362) on `346a1610`), path 23 was red although the product answered correctly. `plan_visit` refused an assessment 11:30–12:15 because the nurse had a split take 07:00–11:30 and 16:00–20:00, and the product counts the pause between the blocks as busy (`src/features/team/take-window.ts`, IMPLEMENTED since HD-3s). The smoke reads her busy time card by card from `/field` (`nurseBusyFromFieldCards`, `path23BusyFromFieldCards` in `tests/staging-smoke/target.ts`), so to the smoke the pause looks free. Paths 24 to 26 choose their slot the same way (`assessmentSlot`). The trial puts every run between 06:00 and 13:00, so whenever such a take exists, a red window says nothing about the database and spoils the count of the trial.

Where today's split take came from (most likely path 9 of an earlier run) is UNKNOWN; it was not read from the database.

## Outcome

A red window of paths 23 to 26 again means a fault of the product or of staging, not of the smoke. The trial counts what it should count.

## Acceptance criteria

- [ ] For paths 23 to 26 the smoke also reads the block line of a take card («Teil 1 von 2 · Geteilter Dienst 07:00–11:30 und 16:00–20:00», `src/features/field/heading.ts`) and treats the span from the start of the first block to the end of the last block as busy.
- [ ] The busy time only grows (superset of today's rule): a slot can only move later, as the existing rule already does; no slot moves earlier.
- [ ] Unit cases: (1) one split take, now before the pause → the slot comes after the end of the last block, or the path names its window refusal in its own words; (2) a take with one block → unchanged; (3) a card without a block line → unchanged.
- [ ] No path is removed or skipped, no assertion, time limit, R6 rule or the SMK-MORNING hours change. `ci`, its `staging` job and `ci-repeat` stay as they are.
- [ ] The ready report names the first staging window after the merge in which paths 23 to 26 ran, or says that none has run yet.

## What this does not solve

- Why the staging database stands still for hours stays UNKNOWN and a finding.
- Split takes left on staging by path 9 stay; cleaning staging data is not part of this package.
- Windows of the trial before this merge that were red only by path 23 are counted as such by `eng` and named in the trial count; they are not rewritten.

## Rules, AI, integration

Input class: none. AI: no model; a fixed rule in test code. Views, records, rights: unchanged. No migration. Way back: revert the commit.

## Gate

None (test instrument). `po` checks in the diff that no check becomes weaker.

## Vision check (FE-070 (7), short)

No step, role or approval is added for a team. It protects the evidence that the team flow on staging works.
