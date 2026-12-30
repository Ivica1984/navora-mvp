---
id: SMK-P1-BAND
title: Smoke path 1 counts only its own 10-minute order as its own, and fails with a name on a card it does not know
author: po (from eng's window report of 30.12. on #3066 and the red probe #3091)
status: merged
updated: 2026-12-30
---

# SMK-P1-BAND: smoke path 1 counts only its own order and fails with a name on an unknown card

Approved by `po` on 2026-12-30 at 07:39 CET (scheduled PO run). It follows `eng`'s [window report of 30.12.](https://github.com/Ivica1984/navora-mvp/pull/3066#issuecomment-8211875632) (run [52684627234](https://github.com/Ivica1984/navora-mvp/actions/runs/52684627234)) and the red probe [#3091](https://github.com/Ivica1984/navora-mvp/pull/3091) (`dd26f2c7`). It belongs to Block TEAM (FE-153, FE-171, FE-174) and fixes a regression of a founder click path (STAGING 3a). Gate: none, because only test code changes (as for SMK-GAP-DAYS). `aia` may review after the merge.

## Problem

Path 1 was green on 29.12. and red on 30.12. `po` read the raw job log 163047064050: path 1 logged «re-read 2026-12-31 07:00 (order 36dd6ac0…; ordered by an earlier run today, nothing ordered)», although it was the first run of the day, then failed with «locator.textContent: Test timeout of 180000ms exceeded» at `tests/staging-smoke/founder-click-paths.spec.ts:466`.

`po` read the code on `recovery/main`:
- `path1BandRows` (`tests/staging-smoke/target.ts`, about line 832) takes every day-+1 row that *starts* between 07:00 and 21:50 and ends before 22:00, whatever its length. Its comment says «paths 5 and 9 start at +4 or later, so on day +1 only path 1 lies there». That only holds on the day the order is placed: an older path-5 Rhein 2 «Früh» gap order of the same client (07:00 to 15:30) moves onto day +1 as the days pass (`eng`, CONFIRMED from the code; the origin of this one order PLAUSIBLE).
- `reReadOwnTake` (spec about line 462) reads `shift-offer-tag` without a limit. A card in the `released` state has no tag (`eng`: `shift-offers-section.tsx:143`), so the read waits until the 180 s test timeout instead of failing with a name.
- Why that take was released is UNKNOWN (`eng` made no database read). It is not needed for this fix.

The client flow itself is not affected: paths 3, 6, 7, 8 and 22 of the same client were green in the same run.

## Acceptance criteria

- [ ] The red probe from #3091 comes first: a `07:00 – 15:00` day-+1 row is no band hit; with that row and path 1's own 10-minute row, `path1Mode` reads path 1's row («re-read»), not «2 orders». The guard case (path 1's own row is still read) stays green. The cases go into the package PR and turn green there.
- [ ] `path1BandRows` counts a row only when its end is its start plus `SLOT_MINUTES`, read from the row text (start and end). A row whose end cannot be read is not silently counted as path 1's: it fails with a named message, as a row without `data-order-id` does today.
- [ ] The PO condition of 2026-12-13 01:39 stays: zero rows while the probe reads the day, a row while the probe is empty, or two path-1 rows still fail with a named message. Never a second order placed silently.
- [ ] `reReadOwnTake` fails at once with a named message when the card has no `shift-offer-tag`, and the message names the card's state line (for example the release line) as far as the card shows it. No new waiting time; no skip; never green.
- [ ] The row shape in the unit cases is checked against a real /order row of a gap order on staging (the probe names its shape UNKNOWN). `eng` reports which row text was used.
- [ ] Steps, assertions, time limits, window rule, verdicts and the R6 criterion do not change otherwise. The comment above `path1BandRows` then matches what it checks.
- [ ] Only test files change: no `src/`, no `supabase/`, no migration, no new secret, and no write to and no delete from any staging data.
- [ ] Evidence after the merge: the next daily window run passes path 1, or fails at a named later step that `eng` classifies.

## Out of scope (named, not conditions)

- Why the path-5 take on 31.12. was released: UNKNOWN; a read-only read only if a later path needs it.
- Paths 5 and 9: stay with READ-COST-3 R1 (founder secret `STAGING_SMOKE_PW_KUNDE2BS`).
- SMK-STMT-DELTA-F1 and the function name of JSON-payload RPCs in the top list: PLANNED, weighed at the next prioritisation.

## Vision check (FE-070 (7), short)

Nothing changes for clients, teams or carers. The benefit is an honest staging signal: path 1, the founder's first click path (client orders, the Basel nurse takes it, the client reads «Gedeckt»), is read again, and a red smoke points to the product or the host, not to the test's own counting.

AI label: a fixed, checkable test rule, with no model connected. Synthetic data only. Way back: revert the commit.

## PO review 2026-12-30 10:39 CET (merge; acceptance pending)

Merged by `po` as `e4ce70ec` from head `6d8ae81b` ([merge record](https://github.com/Ivica1984/navora-mvp/pull/3094#issuecomment-8216749879)). `po` did not run tests; results are from the check runs on the head and `eng`'s ready report.

| Criterion | Result | Evidence |
|---|---|---|
| Red probe #3091 first, cases green in the package | met | `tests/unit/smk-p1-band.test.ts` in the diff; `app` 163147541989 success (unit 4130) |
| Count only rows ending at start + `SLOT_MINUTES`; unreadable end fails named | met | `path1BandRead` in `tests/staging-smoke/target.ts`, read by `po` |
| PO condition of 2026-12-13 01:39 | met with the accepted deviation | question 1 accepted by `po`: a visible foreign row explains the probe and is named in the log; zero rows of any kind, a row with an empty probe, two path-1 rows still fail named |
| `reReadOwnTake` fails at once on a card without tag | met | spec diff: `count()` without wait, `untaggedOfferCardError` |
| Row shape checked against a real staging row | met (from `eng`) | `eng`: read-only SELECT of synthetic order `36dd6ac0…`; not read by `po` |
| Nothing else changes | met | diff read by `po`; no assertion, limit or verdict changed; C3 fixtures moved to the real shape, assertions unchanged |
| Only test files | met | files list: `tests/` and `eng` docs only; no migration |
| Evidence after the merge (next window run) | OPEN | PLANNED: next daily `staging-smoke` window run |

PO status: **merged, evidence pending, not accepted.**

## PO review 2026-12-30 12:39 CET (evidence; acceptance pending)

`po` did not run tests. Source: raw log of `staging-smoke` run [52723311870](https://github.com/Ivica1984/navora-mvp/actions/runs/52723311870), click-path job 163194480877 on the merge commit `e4ce70ec`, read by `po`; staging reports of `eng` on #3094 (11:13 and 11:16 UTC).

| Criterion | Result | Evidence |
|---|---|---|
| Evidence after the merge: path 1 passes, or fails at a named later step | **met** | log 10:19:57 UTC: «path 1: other orders in the band of 2026-12-31, not path 1's: 07:00 – 15:30» (foreign rows named, decision 1); 10:21:13 UTC: «path 1 (taken) … «Gedeckt · Person benannt, geprüft für HF»»; path 1 not in the failed set of the first pass (20 passed, 7 failed) and needed no rerun |

The run was not the daily window run but the run started by the merge itself, inside the window (smoke code changed). `po` counts it: the criterion asks for path 1's behaviour on staging, and that behaviour is the same in any run with the band rule. The run as a whole was red (paths 3, 5, 9, 23, 24, 25, 26 in the first pass; 5, 9, 23, 26 after the rerun); none of them is path 1 and none is a condition of this brief.

PO status: **merged, evidence met, not accepted** (acceptance with the Block TEAM record).

