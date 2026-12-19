---
id: PAUSE-ASK
title: At the end of a pause somebody is asked, and «Fortsetzen» says what comes next
author: po (from CGR-389 of cra, AUT-403 to AUT-405 of aia, Δ18)
status: draft
updated: 2026-12-17
---

# PAUSE-ASK: at the end of a pause somebody is asked, and «Fortsetzen» says what comes next

**Draft, not approved. No build.** The rules of `cra` are in; `po` writes the full contract when it is next in order. Block TEAM (FE-153), before real persons. Follow-up to [PAUSE-MOVE](PAUSE-MOVE.md). It collects in one place what earlier runs assigned to this package.

## Problem

| # | Gap | Source and evidence |
|---|---|---|
| 1 | The expected end passes and nobody asks whether the client is back. The nurse's card does not say that the case is still paused | AUT-403, Δ18 |
| 2 | After a pause of 28 days or more no visit exists for the day of return. A question that hangs on the next visit would never come | [AUT-404](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7807301425), local run of `aia` on synthetic data |
| 3 | «Fortsetzen» in the afternoon brings back the visit of that morning, at once as a P1 alert «Einsatz nicht begonnen» | AUT-405, same run |
| 4 | A pause without an end takes no first end later. The team can enter a discharge day only by resuming, which records a return that did not happen | [CGR-389](https://github.com/Ivica1984/navora-mvp/pull/2759#issuecomment-7806326918) |

How often each case occurs is **UNKNOWN**.

## Direction of `po` (PROPOSED)

- The question «Ist die Person wieder zu Hause?» hangs on the **date** of the expected end, not on a visit. It goes to the team, once.
- Three answers, one act each: back (resume), not yet (new end), not known yet.
- Nothing is resumed, suspended or planned by itself.
- «Fortsetzen» answers with the next planned visit, and says so when none is planned today.
- A first end for an open pause is its own recorded act, never a «resume».

## Rules of `cra` (2026-12-17, PROPOSED, no clinical approval)

[Answer of `cra`, part B](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7810630115). Decisions of `po` in the run of 2026-12-17 15:39 CET:

| Question | Rule |
|---|---|
| A visit whose planned end has passed, at «Fortsetzen» | If such a visit exists, the form asks once when the client came back. Not back yet at that time: it stays suspended, counts neither as missed nor as done, and is not billed. Already back, or unknown: it stays open with its alert, because care may really have been missed. **`po`: yes, the form asks this, and only in this case** |
| First end for an open pause | Visits up to and including the end stay suspended; later ones that this pause suspended count again. The form says before saving how many, and from which day. Own act, never a «resume». **Not before the question at the end exists** |
| Pause without an end | No interval is built in. Whoever pauses enters an expected end **or** the day on which the team wants to ask again. «Not known yet» also asks for such a day. **`po`: yes** |
| Nobody answers | First the whole team, on the day of the expected end. If it stays open, it is a visible exception for those who already receive the team's unanswered exceptions, at the latest before the first visit planned after the end. No new role. Silence never resumes a case |

**UNKNOWN, Clinical Owner (D-27), before real persons:** the exact time after which the question goes beyond the team; whether missed care must be made up for; whether a new needs assessment is due before care resumes (H-08).

## Criteria so far (the full contract follows)

- [ ] End reached, no visit after it: the team gets the question once. Red today.
- [ ] Resumed with no visit today: the answer says so and names the next one.
- [ ] No «resume» in the record unless somebody said that the client is back.

- [ ] Pauses without an end that are already open at delivery: the team gets the question once, at delivery (proposal of `aia`, review 191; `cra` confirms with the full contract).

## Rules, AI, integration

Input class: dates and the state of the case, recorded by a person. AI: no model; a fixed rule is enough. Gates later: `cra` and `uxa`.

## Vision check (FE-070 (7), short)

The team is asked and decides itself. No dispatcher and no approval is added. If the question becomes one more click without benefit, it is cut again.
