---
id: PAUSE-MOVE
title: A visit can no longer be moved into a pause, and a pause can be extended in one act
author: po (from CGR-385 and CGR-386 of cra, AUT-403 of aia, probe of eng)
status: approved
updated: 2026-12-17
---

# PAUSE-MOVE: a visit can no longer be moved into a pause, and a pause can be extended in one act

Approved by `po`: [decision of 2026-12-17 08:47 CET](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7799060223), written down in the 09:39 run. Input: [`cra`](https://github.com/Ivica1984/navora-mvp/pull/2740#issuecomment-7796499918) (CGR-385, CGR-386), [`eng`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7798349992) with the red probe [#2747](https://github.com/Ivica1984/navora-mvp/pull/2747), [`aia`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7798504273) (AUT-403). Block TEAM (FE-153). **Build starts after OPS-AGE-HYDRATE is merged and the TEAM hand-over is made.** Required before real persons. Gate reached: «Simulation, synthetic data» only.

## Problem

A case is paused, for example for a hospital stay, with an expected end. Visits after that day stay planned (0024).

| # | What happens today | Evidence |
|---|---|---|
| 1 | A later visit can be moved into the pause and stays planned. A nurse could travel to a client who is in hospital (CGR-386) | probe P1 to P5, red in CI |
| 2 | A suspended visit that is moved out of the pause stays suspended, although the app answers «ok». The nurse cannot start it, and Operations gets no alert | probe Q1 to Q4, red in CI |
| 3 | The expected end has passed and the case is still paused. Visits can be moved to today again | `aia` and `eng`, from the rule of the first draft |
| 4 | A longer stay cannot be recorded in one act. «Fortsetzen» and «Pausieren» again records a return that did not happen | local run of `aia` |
| 5 | The form does not say why it refuses (CGR-385, open part Δ16 of B1-6) | `cra` |

`eng` counted on `navora-staging`, read-only: no visit is in state 1 or 2 today.

## Users and journey step

Team members who plan; the nurse who travels. Planning, and visit.

## Rules

| Case | Rule |
|---|---|
| Move to a day inside the pause, its last day and «Heute machen» included | refused; nothing moves, and the refusal is recorded |
| Pause without an expected end | every day from today is refused |
| Expected end has passed, case still paused | the same as without an end, until somebody resumes the case or enters a new end. Nobody has confirmed that the client is back |
| Successful move to a day outside the pause, or the case is active again | the suspension ends, and the visit is planned |
| New, later expected end | one act. Visits from today up to the new end are suspended, later ones stay planned. No «Fortsetzen» is recorded |
| Visits that are already planned after a passed end | stay planned, as today |

- Nothing is resumed or suspended by itself. A client who did come home must not be left alone.
- The move is refused, not silently suspended: she learns it while she can still choose another day.
- The database decides, in one place. Only `reschedule_visit` changes the date of a visit (`eng`).
- The move and the new end lock the case before the visit.
- **PROPOSED until `cra` confirms it at the gate:** the row «Expected end has passed» (H-08, O-5). If `cra` refuses it, only that row comes out.

## Acceptance criteria

- [ ] The nine red cases of #2747 are green, and its ten controls stay green.
- [ ] Move into the pause: a day inside it, its last day, «Heute machen», and a pause without an end. Refused, nothing moves, one refusal is recorded. The day after the end is allowed.
- [ ] Expected end passed, case still paused: today and later days are refused; after «Fortsetzen» or a new end, the days outside the pause are allowed.
- [ ] Suspended visit moved out of the pause: it is planned, the nurse can start it, and a missing responsible person is alerted as for every other visit.
- [ ] New, later end in one act: the visits up to it are suspended, later ones stay planned, no «resume» is recorded, the audit trail names the old and the new end.
- [ ] An earlier end is refused, and nothing changes.
- [ ] Somebody without the right to pause the case cannot enter a new end either.
- [ ] Two sessions, both orders: pause against move, new end against move. No planned visit stays inside the pause, and no deadlock loses an act.
- [ ] The form says which case it is: paused, closed, or not ready after reopening (unit). Case P7 of `team-degrade-2.spec.ts` checks the sentence for paused (e2e).
- [ ] At 390 px: entering the new end, with buttons of at least 44 px and no sideways scroll.
- [ ] A case that is not paused: unchanged. No existing assertion is removed or loosened.

## Rules, AI, integration

- **Input class:** planning fact. No tariff, qualification or signal rule changes.
- **AI:** no model; a fixed rule is enough. Removed work: one false «Fortsetzen» per longer stay, and the trip for nothing. How often that happens is UNKNOWN.
- **Migration:** yes. Audit for the new end and for the end of the suspension.
- **Staging path:** pause a synthetic case, try to move a visit into the pause, enter a later end, resume, close. To be named in the ready report.
- **Way back:** a migration that restores the earlier functions.

## Gate

After `Paket prüfbereit:` on a stable green head (FE-089 (2)), one window: `cra` (rules and words, above all the passed end) and `uxa` (the sentences, and how a new end is entered). `lca`: no gate; no new personal field.

## Out of scope

- An earlier end: whoever comes home earlier is resumed, as today.
- A first end for a pause that was recorded without one. Which visits would then be released is not decided.
- **PAUSE-ASK** (before real persons, not in build): the question «Ist sie wieder zu Hause?» before the first visit after the expected end, and the note on the nurse's card that the case is still paused. Replaces the line of Δ18. `cra` sets the rule first.

## Open questions

- `cra`: must visits that already lie inside a pause be found once, before real persons?
- `cra`: is «expected end has passed» rightly treated like a pause without an end (H-08, O-5)?

## Vision check (FE-070 (7), short)

The team decides by itself and at once. No approval, no new role. One act replaces two.
