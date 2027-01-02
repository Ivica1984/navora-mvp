---
id: SMK-MORNING
title: After a merge, the click paths on staging start only in the morning (trial of three days)
author: po (from the measurement of eng of 2026-12-17)
status: approved
updated: 2026-12-18
---

# SMK-MORNING: after a merge, the click paths start only in the morning

Approved by `po` in the run of 2026-12-17 23:39 CET, as a **trial of three days**. Input: [measurement of `eng`](../../engineering/R6_STALL_ONSET_2026-12-17.md). Block TEAM (FE-153). Test instrument only; no product code. It costs no money (FE-165, FE-169).

## Problem

The staging database stands still for hours, again and again. All 18 long stalls since 12 December began while our own click paths were running, although these ran in only 37 % of the other minutes. `po` ran the script of `eng` again and got the same numbers.

| Click paths started (CET) | Runs | Met the start of a long stall |
|---|---|---|
| 06:00 to 13:00 | 41 | 1 |
| at other times | 59 | 17 |

This is a strong hint, **not a proof**. A merge also starts a new version of the app, and merges are more frequent in the evening.

## Outcome

Staging stays usable for whoever tries it in the afternoon or evening, and we learn whether our own test causes the stalls.

## Acceptance criteria

- [ ] After a merge, the click paths start by themselves only if the start lies between 06:00 and 13:00, Europe/Zurich. Unit tests for 05:59, 06:00, 12:59 and 13:00, and for summer time.
- [ ] Outside these hours no path starts. The result says so in its own words, is never green, is no R6 window and no proof of delivery.
- [ ] The next morning, one run covers everything merged since the last green run. `eng` names the mechanism in the ready report; no agent creates a scheduled task. If no run has started by 13:00, that is visible and not silent.
- [ ] Starts by hand work as today.
- [ ] No path, assertion, time limit or rule of R6 changes. `ci`, its `staging` job and `ci-repeat` stay as they are.

## Rules of the trial

- It begins with the merge of this package and lasts three full days. In this time a start by hand outside the hours needs a reason in the comment, because it disturbs the count.
- **Exception:** for a safety fix `po` may order one selected path at once.
- `eng` then counts with the same script, and adds the number of merges per day.

| Long stalls in three days (before: 18 in 5 days, so about 11) | What follows |
|---|---|
| 0 to 3 | the rule stays |
| 4 to 8 | unclear; `po` decides on one more measurement |
| 9 or more | the rule is taken back |

The limits are set by `po` before the count; they are no clinical or statistical standard.

## What this does not solve

- **The stall stays a finding.** Care also happens in the evening. A green run in the morning says nothing about the evening, and every acceptance that rests on one must say so.
- Short stalls also happen in the morning. R6 may stay unmet.
- Why the database stands still for hours is UNKNOWN.
- Price: a merge in the afternoon gets its staging evidence the next morning. A fault that only shows on staging is seen later.

## Rules, AI, integration

Input class: none. AI: no model. Views, records, rights: unchanged. No migration. Way back: revert the commit.

## Gate

None (test instrument). `po` checks in the diff that no check becomes weaker.

## Vision check (FE-070 (7), short)

No step, role or approval is added for a team.
