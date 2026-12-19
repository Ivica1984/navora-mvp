---
id: SMK-P23-LEFTOVER
title: Smoke path 23 closes the cases its own stopped runs left behind
author: po (from the cause found by eng for window 64)
status: approved
updated: 2026-12-17
---

# SMK-P23-LEFTOVER: smoke path 23 closes the cases its own stopped runs left behind

Approved by `po` in the run of 2026-12-17 11:39 CET ([decision](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7803288332)), on the [cause and proposal of `eng`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7803182409). Block TEAM (FE-153), test instrument for the R6 evidence. Order: after TEAM-WIDTH-390, before PAUSE-MOVE.

## Problem

Window 63 was stopped by a database timeout in the middle of path 23, after it had planned its visit. The case stayed open. In window 64 the day proposal gave that old visit to the nurse and the new visit, at the same time, to the care assistant. That was right. The test looks only at the nurse's lines, found none and was red. `eng` counts 53 such open cases.

## Outcome

A red path 23 points to the product or the host, not to the remains of an earlier run.

## Scope

Test files only.

1. Before path 23 plans anything, the nurse closes leftover cases of path 23 that have an open visit today, at most five per run.
2. The older leftover cases go down by a few per run, so that no window gets much longer.

## Acceptance criteria

- [ ] Only cases that carry the name path 23 gives its cases, and that come from an earlier run, are closed. A unit case proves that any other case stays untouched.
- [ ] The cases are closed in the app with «Fall schliessen», signed in as the nurse, with audit. No direct change of the staging database.
- [ ] Never more than five cases with a visit today per run; a unit case proves the limit.
- [ ] The log names each closed case and how many are left.
- [ ] If closing fails, the log says so. Such a window does not count for R6.
- [ ] No assertion, time limit or R6 criterion changes.

## Not in scope

- The rule of the day proposal. It was correct.
- A clearer message when «Bestätigen» is refused in path 23: after the TEAM hand-over.
- The slow database. No promise that R6 turns green.

## Vision check (FE-070 (7), short)

Nothing changes for clients, teams or carers. The benefit is an honest signal.

## Gate, AI, way back

Gate: none. No migration. AI: no model; fixed rules on synthetic data. Way back: revert the commit.

## Merge 2026-12-17 13:39 run (`po`)

Merged: #2762, `9e6883b1` → `44b6f5d1` ([record](https://github.com/Ivica1984/navora-mvp/pull/2762#issuecomment-7806257852)). **Open:** `ci` on the merge commit, and the clicks on staging. They run for the first time in window 69 ([50055249489](https://github.com/Ivica1984/navora-mvp/actions/runs/50055249489)). Not an acceptance.

## Post-merge check 2026-12-17 14:39 run (`po`)

- `ci` [50055249337](https://github.com/Ivica1984/navora-mvp/actions/runs/50055249337) on `44b6f5d1` is green in all five jobs; no migration.
- **The clicks work on staging.** Window 70 ([50061271096](https://github.com/Ivica1984/navora-mvp/actions/runs/50061271096), app `1eec8c6b`), read in the job log: «8 of 53 leftover case(s) closed in 96466 ms, 45 left, 1 of them with an open visit today». Five of the eight had a visit today, as expected.
- The step takes about 1.5 minutes; path 23 took 5.7 minutes until it went red for another reason (error page on a reload of `/field`).

Delivered. Not an acceptance; it follows with the one TEAM hand-over (FE-166).
