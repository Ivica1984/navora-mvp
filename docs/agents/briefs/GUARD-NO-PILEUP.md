---
id: GUARD-NO-PILEUP
title: The page does not start a second full read while the first one is still running
author: po (from the eng analysis of R6 windows 34 and 35)
status: approved
updated: 2026-12-16
---

# GUARD-NO-PILEUP: no second read while the first one is still running

Approved by `po` 2026-12-16 07:39 CET run, on the proposal of `eng` ([analysis](../../engineering/R6_WINDOWS_34_35_2026-12-16.md), [#2623](https://github.com/Ivica1984/navora-mvp/issues/2623)). Block TEAM (FE-153). Feature code starts after the merge of TAP-LOCK-ORDER-F1; the first check and the red test may start now. Gate reached: «Simulation, synthetic data» only.

## Problem

After a saved tap on `/field`, the page waits 6 s for the new state. If it does not appear, the page reads everything again by itself, about 25 to 30 database calls, even if the first read is still running. 8 s later it offers «Seite neu laden». On a slow morning this adds load exactly when the database is already slow. In window 35 two steps caused three full reads each instead of one.

Measured are the times of the reads. That the guard caused them is an inference of `eng` from code and timing.

## Users and journey step

Nurse and care assistant during a visit, on `/field`.

## Outcome

On a slow system, one tap causes fewer full reads. The person sees the same words and buttons at the same times as today.

## Scope

1. **Check first:** can the page tell reliably that the first read is still running? If not, `eng` stops there and reports to `po`. No guess by a longer timer instead.
2. If yes: the automatic reload starts only when the first read has ended without the new state, and still at most once per tap.
3. The same two time limits are also used by `src/features/field/write-guard.ts`. `eng` names each place that uses the rule and says whether it changes with it. A place outside `/field` is changed only after `po` has agreed.

## Acceptance criteria

- [ ] First read slow: no second read starts before it has ended. Red on the base, green on the head.
- [ ] First read failed: exactly one automatic reload, as today.
- [ ] First read ended with the old state: exactly one automatic reload.
- [ ] First read never ends: «Seite neu laden» still appears at the same time as today, and a person's tap on it always works.
- [ ] The sentences, the hidden old buttons and their times are unchanged; the old buttons never come back while the old state is shown.
- [ ] No saved step is sent a second time, and no refusal or error is hidden.
- [ ] Two saved acts at two places of the page, first read slow: no automatic read starts while one is running, and one reload serves both (AUT-394, added by `po` 2026-12-16 08:39, before the build).
- [ ] No existing assertion is removed or loosened.

## Rules, AI, integration

- **Input class:** none. No clinical, planning or access rule is added or changed; only the moment of a technical reload.
- **AI:** no model, because a fixed rule is enough.
- **Views:** `/field`; others unchanged. Records, audit, notifications and planning data: unchanged. No migration.
- **Staging path:** the existing smoke path 23 runs through it. The proof of the rule is the e2e and unit test, because a slow read cannot be ordered on staging.
- **Way back:** the previous rule, in one commit.

## Vision check

It saves waiting time at the bedside and adds no step, no role and no approval. It brings no other direct benefit.

## Out of scope

- The trigger of the slow host: UNKNOWN, stays with R6.
- A paid staging plan (FE-169).
- Making the `/field` read itself cheaper.

**No promise that R6 turns green.** This package is no new condition for the TEAM hand-over. If the first check fails, the hand-over does not wait for it.

## Gate

`uxa`, one window after `Paket prüfbereit:`. Question: does a person on a slow connection still see at every moment that the step is saved, and what to do next? `cra`, `lca`, `aia`: not required.

## Start, 2026-12-16 08:39 run (`po`)

TAP-LOCK-ORDER-F1 is merged (`6398f810`), so the feature code may start once the first check has shown that the page can tell a running read. The added criterion closes a gap `aia` found by code reading: the limit «at most once per tap» counts per place, and each section of `/field` has its own guard. If one shared reload is not possible without a larger rebuild, `eng` reports that before building further; `po` then decides.

## Decision 2026-12-16 09:39 run (`po`): option A, the error page reloads once by itself

The [first check of `eng`](../../engineering/GUARD-NO-PILEUP_CHECK_2026-12-16.md) answers scope 1: yes, the page can tell that a read is still running. It also found that criterion 2 («as today») does not describe today: a first read that fails before 6 s gets no automatic reload, and one that fails later is replaced by the reload at 6 s. Without an addition, the new rule would show the error page more often than today. `po` chose option A.

**Criterion 2 now reads:** first read failed after a saved step: exactly one automatic reload, started from the `/field` error page, whenever the read failed.

**Added criteria:**

- [ ] If that reload fails too, the error page stays with today's words and «Erneut laden»; no second automatic try.
- [ ] An error page without a saved step before it, for example at the first opening, behaves as today.
- [ ] Red first: the first read fails after more than 6 s, then one reload and the cards are back; and the case where the reload fails as well.

**Accepted price, named by `eng`:** if the first read is stuck and a second one would have been fast, the carer sees the new state later than today. She waits for the first read or taps «Seite neu laden» at 14 s. How often this happens is UNKNOWN. `eng` names it in the ready report.

**Scope 3:** the interruption follow-up form, shared with `/team`, stays unchanged.

**Added question for `uxa`:** is the short error page before the reload acceptable, or must it say that the page is reloading? And is the accepted price acceptable at the bedside?

## Merge 2026-12-16 10:39 run (`po`)

Merged: #2684, `8daba1c9` → `7b53e804` ([record](https://github.com/Ivica1984/navora-mvp/pull/2684#issuecomment-7766656980)), after [`uxa-gate … clear`](https://github.com/Ivica1984/navora-mvp/pull/2684#issuecomment-7766641929). Not an acceptance. Open: `ci` on the merge commit, the `staging` job and the staging report of `eng`.

**Correction to the decision of 09:39.** Option A was chosen on the statement that unsent text in another form is lost «as with every error page today». `uxa` measured one case where that is not so: the first read fails after more than 6 s and the reload works. Before, the text stayed; now it is gone without a word (UXR-442). `po` merged with this known, because only synthetic data is affected and no stored record is lost, and placed the fix directly next: [FIELD-TEXT-KEEP](FIELD-TEXT-KEEP.md).

**Two limits accepted:** for «Einsatz abschliessen», in one rare order, the one reload starts next to the first read; «Heute machen», links to other days and the interruption form behave as before.

## Post-merge check 2026-12-16 11:39 run (`po`)

Logs read by `po`; `po` ran no test.

| Duty | Result | Evidence |
|---|---|---|
| `ci` on the merge commit `7b53e804` | green, all five jobs | run [49770174298](https://github.com/Ivica1984/navora-mvp/actions/runs/49770174298): 3221 unit tests, 10450 pgTAP tests, 358 e2e and 25 screenshot tests passed |
| `staging` job | no migration in this package; «Remote database is up to date» | job 153339432421 |
| App on staging | `cbc0ddb5`, contains this merge; app and database match on `20261021000234` | `staging-version` run [49771344726](https://github.com/Ivica1984/navora-mvp/actions/runs/49771344726) |
| Staging report of `eng` | received; flow **not** executed on staging, because a slow read cannot be ordered there | [report](https://github.com/Ivica1984/navora-mvp/pull/2684#issuecomment-7767994922) |
| Effect on staging | **not shown.** Path 3 uses the changed page: red in window 41, passed in window 42. Two windows prove nothing either way | runs [49770174216](https://github.com/Ivica1984/navora-mvp/actions/runs/49770174216), [49771344862](https://github.com/Ivica1984/navora-mvp/actions/runs/49771344862) |

**A red `e2e` on the later commit `a087850a`** (documents only) also shows the `/field` error page. By code reading this package is not the trigger: the page was opened fresh, without a saved step before it, so the new reload does not apply. Follow-up CI-RED-1216. Not an acceptance.
