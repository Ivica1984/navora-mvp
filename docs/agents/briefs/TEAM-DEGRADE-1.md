---
id: TEAM-DEGRADE-1
title: A list that could not be read says so, on /team, /admin, /work and /intake
author: po (from findings of eng, aia, cra and uxa on #2623)
status: approved
updated: 2026-12-17
---

# TEAM-DEGRADE-1: a list that could not be read says so

Approved by `po` in the run of 2026-12-16 23:39 CET. Input: [`eng`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7780471391), [`aia`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7782894099), [`uxa`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7782938143), [`cra`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7782969083), [decision of `po`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7783213227), [three questions of `eng`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7789705213) with the red probe [#2727](https://github.com/Ivica1984/navora-mvp/pull/2727). Block TEAM (FE-153). **Build starts after SMK-P3-WINDOW (#2724) is merged.** Gate reached by this package: «Simulation, synthetic data» only. The fix is a condition for real persons.

## Problem

When one read fails, `/team` shows nothing where a list should stand, as if there were nothing to do. One sentence is even false: «Niemand in eurem Team kann diese Schicht zurzeit übernehmen.» appears when the list of possible persons could not be read, and the button to take the shift is gone. A shift can stay uncovered because of it (CGR-377, AUT-398).

Seen on `navora-staging` by `eng`, 15 to 16 December: four of these lists failed in 1 to 2 of 350 page views each. The list of possible persons: 12 log lines, none since 13 December.

**Confirmed in the browser:** eight of eight cases of the probe are red in CI (`e2e` 153887890320).

**A third form with the fault of EMPTY-FORM-GUARD (#2712),** found by `eng` and `po` independently and confirmed in the probe (case B2): on `/admin`, a failed read of the contracts (`getAdminContracts`) returns «no contract end for anyone». The member's row then offers «Vertragsende erfassen» with an empty field. `set_member_contract_end` accepts a new date and replaces the recorded one without a hint. The contract of EMPTY-FORM-GUARD did not name it.

**Safety alerts at the intake** (read in the code by `eng`): if the alert categories cannot be read, the section to record a safety alert is missing on `/intake`, without a word.

## Users and journey step

Team members on `/team` (cover, hand-over, admission); organisation administrator on `/admin` (contract end, leavers); carer on `/work` (her own hours, end of her access); the person who records a referral on `/intake`.

## Outcome

Nobody takes a failed read for «nothing to do» or «nobody can». What could be read stays usable.

## Scope and decisions

| Place | Read | After a failed read |
|---|---|---|
| `/team`, side lists | look-back after a stopped agent, cases that still name someone who has left, leavers of the next 14 days, admissions (also when the list of her teams fails) | **One notice** names every missing list and has one «Erneut laden» (UXR-450). It stands where the first of these lists stands today, below the safety signals and the overdue visits |
| `/team`, side list | who receives signals outside the app | Its own sentence of `uxa`, as a further line **in the same box**, so there is still one box and one button. `cra` confirms |
| `/team`, shift offers | list of possible persons | «Wer diese Schicht übernehmen kann, konnte nicht geladen werden.» with «Erneut laden». «Niemand …» only after a successful read. «Ablehnen» stays usable |
| `/admin` | leavers of the next 14 days | The same line as on `/team` |
| `/admin` | contracts | The row says that the contract end could not be loaded, and offers neither «erfassen» nor «ändern» nor «entfernen». One line says that end dates and access state could not be loaded, so nobody is shown as having access only because the read failed (point 1 of `eng`: **yes**) |
| `/intake` | categories of the safety alerts | One line says that safety alerts cannot be recorded at the moment, because the list could not be loaded, with «Erneut laden». What she has already typed must not be lost by that button; if it would be, the line says so first. Words: `cra` (point 2 of `eng`: **yes**) |
| `/team/rueckblick` | look-back values, where the page turns a failed read into «Keine offenen Werte …» | Never that sentence and no count after a failed read |
| `/work` | date her access ends; count of days not yet exported | One line each. A count that is missing because her access has ended is not a failed read and stays as today |

**One guard (AUT-399):** a unit test fails when a read function returns its normal empty value after an error. Allowed exceptions stand in one short list, each with a reason and, if the fault is still open, with the follow-up that fixes it. It also covers the reads of EMPTY-FORM-GUARD (proposal of `eng`).

**Open places that go on the list, not into this package (point 3 of `eng`: later, yes): READ-HONEST-REST, before real persons:** the list of assistants for the coordination, the choices for an order on `/heim`, `/heim` («Ihr Zugang ist keinem Heim zugeordnet.»), `/settings` («nicht aktiv»), the look-back actions on `/visits/[id]`, «Bedarfsabklärung bestätigen» on `/field`. If the guard finds more, `eng` adds them to the list and names them in the ready report.

## Acceptance criteria

- [ ] `/team`, 390 px, three side lists fail in one load: exactly one notice, it names all three, one button of at least 44 px, the safety signals stand above it, the open requests stay usable. One list fails: the same notice with one name. None fails: no notice.
- [ ] Admissions: she is in two teams and one read fails: the other team's admissions stay, and the notice names the list.
- [ ] The list of possible persons fails: no card says «Niemand …», the card names the failed read, «Ablehnen» works. The read succeeds with nobody on it: «Niemand …» as today.
- [ ] `/admin`, contracts fail: no control for the contract end on any row, and the recorded date is unchanged. After «Erneut laden» with the read working again the recorded date stands there.
- [ ] `/intake`, categories fail: the line is there and the referral can still be recorded. Categories read and empty: as today. Text already typed survives «Erneut laden», or she is told first.
- [ ] `/work`: each of the two missing lines is named; a day can still be confirmed.
- [ ] Lists that are really empty look as today.
- [ ] The guard is red on the state before this package, and green after it. Every exception has a reason.
- [ ] No new error page: a failed side list never takes a page away. Reads that replace the page today stay as they are (part 2).
- [ ] The words name no cause the app does not know. The failure is still logged as today, without a name.
- [ ] No existing assertion is removed or loosened.

## Rules, AI, integration

- **Input class:** visit/schedule fact and organisation setting. Display only. No clinical, planning, access or signal rule is added or changed.
- **AI:** no model; a fixed rule is enough. Removed work: nobody has to check by phone whether a list is empty or broken. Baseline: UNKNOWN.
- **Views:** `/team`, `/admin`, `/work`, `/intake`. Day, week, month, staff and order views: unchanged.
- **Records, audit, notifications:** none new. **No migration.**
- **Staging path:** open `/team`, `/admin`, `/work` and `/intake` and see the lists as today; change nothing. A failed read is proven in CI, not on staging.
- **Way back:** revert the commit.

## Gate

After `Paket prüfbereit:` on a stable green head (FE-089 (2)), one window:

- `uxa`: does she see at once what is missing, also when several lists fail?
- `cra`: the sentence «Hier können Punkte fehlen, die ihr noch erledigen müsst.», its place below the safety signals, the line about signals outside the app, the offer card without the list of persons, and the line on `/intake`. One question ahead: the list of quality event types on `/field` is empty until it is approved (D-16). Must a failed read be told apart from that already now?

`lca`: no gate.

## Out of scope

- TEAM-DEGRADE 2: amounts, assessments, instruments, continuity, case status and doctor notices in their own section.
- Why reads stall on staging (R6), and EMPTY-404.
- CHANNEL-OFF-HONEST and EMPTY-FORM-GUARD-F1 (see [`EMPTY-FORM-GUARD.md`](EMPTY-FORM-GUARD.md)).

## Vision check (FE-070 (7), short)

A self-organised team has no dispatcher who notices a missing list. So the page itself must say what it does not know. No new step, role or approval.

## Open question for engineering

If part 1 grows beyond one reviewable PR, deliver `/team`, `/admin` and `/intake` first and the guard with them; `/work` may follow.

## Gate result, 2026-12-17 02:39 run (`po`)

Both gates are `clear` on `de9dd34c`, without a merge condition: [`cra`](https://github.com/Ivica1984/navora-mvp/pull/2729#issuecomment-7792005408), [`uxa`](https://github.com/Ivica1984/navora-mvp/pull/2729#issuecomment-7792013691). `aia` [supports it](https://github.com/Ivica1984/navora-mvp/pull/2729#issuecomment-7791607508). Level: «Simulation, synthetic data». The merge follows in the next PO run.

| Follow-up | Goes to | When |
|---|---|---|
| CGR-384: `/intake` does not say that a completed case leaves the page while the alert list is missing | READ-HONEST-REST | before real persons and before the first clinical category |
| UXR-456: on `/admin`, the row does not say that an access may already have ended (`cra` confirms the words) | READ-HONEST-REST | before real persons |
| AUT-400, AUT-401: start page, menu and sign-in after a failed read | the start page goes into SIGN-IN-WAIT, the rest into READ-HONEST-REST | before real persons |
| The four new places of the guard (`/admin` admissions; three on `/heim`) | READ-HONEST-REST | before real persons |
| UXR-457 (one button for several open shifts), UXR-458 (words on `/work`) | READ-HONEST-REST | with that package |
| CGR-383: quality event types, failed or empty | QG2 | before the first active event type |

Open for `cra`: the sentence of `uxa` that fits `/team` and `/admin` alike, «Hier können Punkte fehlen, die noch zu erledigen sind.» (PROPOSED).

## Merge, 2026-12-17 03:39 run (`po`)

Merged as `4e0460ac` (head `de9dd34c`, [record](https://github.com/Ivica1984/navora-mvp/pull/2729#issuecomment-7793093133)). `po` read the source diff and the CI logs of the head (10590 pgTAP, 405 e2e passed, 1 skipped) and ran no test. **Not an acceptance.**

| Criterion | Result | Evidence |
|---|---|---|
| One notice for the side lists on `/team`, names each, one button | met | e2e T1 to T4; `uxa` measured 222 px at 390 px |
| Admissions: one of two teams fails | met | unit test only, not in the browser |
| No false «Niemand …»; «Ablehnen» works | met | e2e T5; `cra` (CGR-377 closes with this merge) |
| `/admin`: no control without the contracts, date unchanged | met for the simulation; the row needs a clearer line (UXR-456) | e2e B1, B2; `uxa` |
| `/intake`: line, referral can be recorded, typed text survives | met | e2e I1; CGR-384 follows |
| `/work`: two lines, the day can be confirmed | met | e2e W1 for the first line; the count and the confirming in unit tests only |
| `/team/rueckblick`: no false «Keine offenen Werte …» | met | unit test only |
| Guard: red before, green after, every exception with a reason | met | probe #2727; `read-honest-guard.test.ts` |
| No new error page, failure still logged | met | source diff |
| No assertion removed or loosened | met | no existing test file changed |

**After the merge:** `ci` [49961311379](https://github.com/Ivica1984/navora-mvp/actions/runs/49961311379) on `4e0460ac` is green in all five jobs (3383 unit, 10590 pgTAP, 406 e2e passed, all ten browser cases of this package among them). No migration; `navora-staging` was up to date, app and database match at 0235 (`staging-version` [49961311351](https://github.com/Ivica1984/navora-mvp/actions/runs/49961311351)). The demo path on staging is still open (`eng`).
