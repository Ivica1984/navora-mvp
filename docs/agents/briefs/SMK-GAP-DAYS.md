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

## PO evidence table, merge 2026-12-28 14:39 CET (#3053, head `1b7b0ed3`, merge commit `3751b559`)

`po` did not run tests. Results come from the CI runs and comments named here.

| Criterion | Result | Evidence |
|---|---|---|
| Red probe first, cases green in the package | met | probe #3051 (`3444ef60`) merged into the branch unchanged; 7 of 7 red on `7640fd52`, 8 of 8 green on the head (`eng` ready report); `app` job 161742548516 `success` |
| Day loops count only live takes, one shared helper | met | `liveTakeOnDay` in `tests/staging-smoke/target.ts`, used by paths 24 and 26 through `takeCardsOn` (diff read by `po`) |
| A live take still makes the day busy (live + ended = busy) | met | unit file `tests/unit/smk-gap-days-ended-take.test.ts`; an unknown status reads as live |
| Named failures stay (no skip, no green) | met | both `throw` lines and R3 unchanged in the diff (second `eng` session, `po` read) |
| Steps, limits, window rule, verdicts, R6 unchanged; comment matches | met | diff changes only the two day checks and their comments |
| Only test files change, no staging write | met | 5 files: `tests/` and `eng` docs; no `src/`, `supabase/`, migration or secret |
| Push `ci` on the merge commit | met | run [52306995664](https://github.com/Ivica1984/navora-mvp/actions/runs/52306995664) on `3751b559`: `db`, `app`, `e2e`, `ui-screenshots`, `staging` `success` (job list read by `po`, 2026-12-28 15:39); `staging-version` 52308447687 on `ede696cf` (contains `3751b559`): «navora-staging serves commit ede696cf…», «app and database match (migration 20261021000248)»; no migration in this package |
| Evidence after the merge on `navora-staging` | OPEN | next daily `staging-smoke` window run on a commit that contains `3751b559` |

PO status: **merged, not accepted.** Acceptance goes into the one Block TEAM acceptance record (FE-171) after `ci` green and `ci-repeat` 10/10 on an integrated commit.

## PO amendment 2026-12-28 14:39 CET: step 1b (path 2, AUT-466)

Approved by `po`. Source: `aia` review 244 (#3055), AUT-466. Path 2 (spec about line 611) expects exactly one «22:00 – 07:00» article on `/field?datum=+1`, and it would also count an ended take card «Nicht mehr deine Schicht». Whether the 31.12.–09.01. `withdrawn` rows include 22:00 night slots is UNKNOWN.

- Path 2 counts only live take cards, with the same rule as `liveTakeOnDay` (exact compare with `TAKE_ENDED_STATUS`; an unknown status reads as live).
- A red unit case comes first: one ended night card and no live card means no live night article. One live card and one ended card means exactly one live article.
- The named failures, steps, limits and verdicts of path 2 stay as they are.
- Test code only: no `src/`, no `supabase/`, no write to staging data. No gate (as in step 1). It may start now and is its own small PR with its own `Paket prüfbereit:`.
- Optional, read-only: `eng` may show with the same SELECT as on 11:12 whether such night rows exist. It is not a condition.

## PO evidence table, merge 2026-12-28 16:39 CET (step 1b, #3057, head `82e81130`, merge commit `cfc6101a`)

`po` did not run tests. Results come from the CI runs and comments named here.

| Criterion | Result | Evidence |
|---|---|---|
| Path 2 counts only live take cards, same rule as `liveTakeOnDay` | met | `path2NightCards` in `tests/staging-smoke/target.ts`: leaves out only a take card whose status is exactly `TAKE_ENDED_STATUS`; unknown or empty status reads as live; a non-take card always counts (diff read by `po`) |
| Red unit case first | met | `tests/unit/smk-gap-days-path2-night.test.ts` committed alone as `511438ef`, 7 of 7 red on `ede696cf` (`eng` ready report); `app` job 161789345968 `success` on the head |
| Named failures, steps, limits, verdicts of path 2 unchanged | met | one `expect.poll` on the counted headings `[TAKE_HEADING]` replaces `toHaveCount(1)` + `toHaveText`; a second live card, a client visit at that time or a wrong heading still fails; 390 px overflow check unchanged (`po` answer on #3057) |
| Test code only, no staging write | met | 5 files: `tests/` and `eng` docs; no `src/`, `supabase/`, migration or secret |
| All checks green on the head | met | `ci` run 52313332497: `app`, `db` («Files=250, Tests=11120», «Result: PASS»), `e2e` («527 passed»), `ui-screenshots`, `staging` `success`; `codeql` `success` |
| Push `ci` on the merge commit | OPEN | push `ci` on `cfc6101a` started after this run's merge |
| Evidence after the merge on `navora-staging` | OPEN | next daily `staging-smoke` window run (Tuesday 29 December, 06:00–13:00) on a commit that contains `cfc6101a`: path 2 green, plus the `[smoke-action] path 2: … not counted` line if ended night cards exist |

PO status: **merged, not accepted.** Acceptance goes into the one Block TEAM acceptance record (FE-171).

## PO evidence, window run 2026-12-29 08:39 CET (run 52462184038 on `a2698ce2`, contains `3751b559` and `cfc6101a`)

`po` read the raw log of job 162293921773; `po` did not run tests.

| Criterion | Result | Evidence |
|---|---|---|
| Step 1: paths 24 and 26 beyond the day choice, or a named later step classified by `eng` | met | path 24: «17 /field cards of 2026-12-29, 4 busy for her», assessment 07:45–08:30 planned, fails at «Abklärungsbesuch Einsatz starten: guard reload /field» (`route-error`, 57014 burst, `eng` CONFIRMED from Render logs); path 26: day chosen, assessment and care-assistant visit done, fails at «the proposal ran» (`absence-proposal` `not_run` after `command.failed op=propose_after_absence code=57014`, `eng` CONFIRMED) |
| Step 1b: path 2 green | met | path 2 ✓ (40.5 s), «night 2026-12-30 22:00–07:00 created … offset 1 of at most 7»; no `not counted` line (no ended night card present; filter not exercised on staging, covered by unit case) |

PO status: **merged, window evidence met, not accepted.** Acceptance goes into the one Block TEAM acceptance record (FE-171). Follow-up READ-COST-PAA (PLANNED, not approved) is not a condition of this item.

