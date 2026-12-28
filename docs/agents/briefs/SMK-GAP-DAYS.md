---
id: SMK-GAP-DAYS
title: Smoke paths 24 and 26 count only her live takes when they look for a free day
author: po (from eng proposal (B′) on #3012, red probe #3051)
status: approved
updated: 2026-12-28
---

# SMK-GAP-DAYS: smoke paths 24 and 26 count only her live takes when they look for a free day

Step 1 (B′) approved by `po` on 2026-12-28 at 12:39 CET. It follows `eng`'s read-only count and cause reading on [#3012](https://github.com/Ivica1984/navora-mvp/pull/3012) (11:12) and the red probe [#3051](https://github.com/Ivica1984/navora-mvp/pull/3051) (`3444ef60`, 12:09). It belongs to Block TEAM (FE-153, FE-171, FE-174) and is a test instrument for the TEAM-FOLLOWUPS staging verification. Gate: none, because only test code changes (as for SMK-P24-BUSY). `aia` may review after the merge. `eng` estimates one hourly run.

## Problem

Since about 26.12. the daily staging smoke has been red at paths 24 and 26 before any action is taken. The day loops ask for a day in +2..+12 (path 24) or +2..+7 (path 26) on which the Basel smoke nurse holds no take.

`po` read the code in `tests/staging-smoke/founder-click-paths.spec.ts` on `recovery/main`:
- Both day loops count every `/field` article that has the heading `TAKE_HEADING`. Path 24 does this at about line 2347, path 26 at about line 2912.
- By design (CGR-242), `/field` keeps the card of a released take on her day, with the status «Nicht mehr deine Schicht» (`TAKE_ENDED_STATUS`).
- The same spec already filters these ended cards out at about line 1297 (`hasNot visit-status TAKE_ENDED_STATUS`).
- The comment on the loop says «(member_take_window)», and that rule counts live takes only. So the test checks something different from what its comment says.

`eng` counted `navora-staging` with read-only SELECTs on the synthetic accounts only. Every day from 31.12. to 09.01. has one cancelled visit whose take was released with reason `withdrawn` (a batch on 01.12.2026). The nurse holds no live take on +3..+14 (`eng` 11:12; `po` did not run the query).

## Acceptance criteria

- [ ] The red probe from #3051 comes first: an ended take card («Nicht mehr deine Schicht») does not make her day busy, and a live take card still does. The cases go into the package PR and turn green there.
- [ ] The day loops of paths 24 and 26 count only cards that do not have the status `TAKE_ENDED_STATUS`, the same filter as at about line 1297. One shared helper, such as `liveTakeOnDay(cards)`, is used in both loops.
- [ ] A live take on a day still makes that day busy. Negative case: a day with one live and one ended card counts as busy.
- [ ] No day free in the window: the named failure stays as it is («the nurse holds a take on every day …», and path 26's residue message R3). It is never a skip and never green.
- [ ] Steps, assertions, time limits, window rule, verdicts and the R6 criterion do not change. The loop comment then matches what it checks.
- [ ] Only test files change: no `src/`, no `supabase/`, no migration, no new secret, and no write to and no delete from any staging data.
- [ ] Evidence after the merge: the next daily window run on `navora-staging` passes paths 24 and 26 beyond the day choice, or fails at a named later step that `eng` classifies.

## Out of scope (named follow-ups, not conditions)

- **Option (A), retiring smoke rows on staging:** dropped. The rows are already retired (withdrawn or released), and deleting them would go against FE-173 (2) «nichts wird gelöscht». `eng` withdrew the recommendation, so there is no founder decision on (A).
- **Paths 5 and 9** (withdrawn client orders counted as used days by `client_order_days()`): they stay with R1, the founder secret `STAGING_SMOKE_PW_KUNDE2BS`. `eng`'s alternative is that the smoke reads only non-withdrawn orders. That would be a function change with its own contract and the open `cra` question «may a client order again on the day of a withdrawn order?» (UNKNOWN). It is **not approved**, and no rule is invented here.
- **SMK-GAP-DAYS step 2:** the per-day diagnostic failure line (part (a), `po` 2026-12-28 08:39) and AUT-465 (`simulateC3` model). These stay PLANNED.

## Vision check (FE-070 (7), short)

Nothing changes for clients, teams or carers. The benefit is an honest staging signal: the TEAM-FOLLOWUPS click paths can be verified on staging again, and a red smoke points to the product or the host, not to the test's own counting.

AI label: a fixed, checkable test rule, with no model connected. Synthetic data only. Way back: revert the commit.
