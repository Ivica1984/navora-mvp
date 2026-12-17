---
id: PAUSE-ASK
title: At the end of a pause somebody is asked, and «Fortsetzen» says what comes next
author: po (from CGR-389 of cra, AUT-403 to AUT-405 of aia, Δ18)
status: draft
updated: 2026-12-17
---

# PAUSE-ASK: at the end of a pause somebody is asked, and «Fortsetzen» says what comes next

**Draft, not approved. No build.** `cra` gives the rules marked OPEN first. Block TEAM (FE-153), before real persons. Follow-up to [PAUSE-MOVE](PAUSE-MOVE.md). It collects in one place what earlier runs assigned to this package.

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

## OPEN, for `cra`

1. May a visit whose planned end has passed stay suspended at «Fortsetzen» (point 3), if the answer says what is left for today?
2. What happens to later suspended visits when an open pause gets its first end (point 4)?
3. How often is a team asked about a pause without an end? No interval is assumed here.
4. Who is told if nobody answers the question, and when?

Not decided here: whether a new needs assessment is due before care resumes (H-08; Clinical Owner, D-27).

## Criteria so far (the rest follows the rules of `cra`)

- [ ] End reached, no visit after it: the team gets the question once. Red today.
- [ ] Resumed with no visit today: the answer says so and names the next one.
- [ ] No «resume» in the record unless somebody said that the client is back.

## Rules, AI, integration

Input class: dates and the state of the case, recorded by a person. AI: no model; a fixed rule is enough. Gates later: `cra` and `uxa`.

## Vision check (FE-070 (7), short)

The team is asked and decides itself. No dispatcher and no approval is added. If the question becomes one more click without benefit, it is cut again.
