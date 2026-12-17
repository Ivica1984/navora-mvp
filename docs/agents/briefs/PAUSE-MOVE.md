---
id: PAUSE-MOVE
title: A visit can no longer be moved into a pause, and a refusal says why
author: po (from CGR-385 and CGR-386 of cra)
status: draft
updated: 2026-12-17
---

# PAUSE-MOVE: a visit can no longer be moved into a pause, and a refusal says why

Draft by `po`, 2026-12-17 06:39 run. Input: [`cra`](https://github.com/Ivica1984/navora-mvp/pull/2740#issuecomment-7796499918) (CGR-385, CGR-386). Block TEAM (FE-153), after SIGN-IN-WAIT, before real persons. `eng` may open a red probe; no build before this brief is approved.

## Problem

1. **CGR-386.** A case is paused, for example for a hospital stay, with an expected end. Visits after that day stay planned (0024). If somebody moves such a visit to a day inside the pause, it stays a normal planned visit. A nurse could travel to a client who is not at home. `po` read it in the code: `pause_case` suspends only visits up to the expected end, the guard `care_visits_guard_planning` runs on insert only, and `reschedule_visit` (0185) does not read the case status. Nobody has run it yet.
2. **CGR-385.** If a visit is refused because the case is paused, closed or not ready after reopening, the form says only «Planung konnte nicht gespeichert werden.» This is the open part Δ16 of B1-6.

## Decisions of `po`

- **The move is refused, not suspended.** A visit that is moved and suspended at once looks saved and would not take place. A refusal tells her at the moment she can still act: choose another day, or resume the case.
- **Only days inside the pause are refused:** from today to the expected end, and every day from today if no end is recorded. A move between two days after the expected end works as today.
- **The refusal says which case it is:** paused, closed or not ready after reopening. `cra` confirms the words.
- The database decides; the page only shows the answer.

## Acceptance criteria (first version)

- [ ] pgTAP, red first: pause with an expected end, move a later visit into the pause: refused, nothing moves, one refusal is recorded.
- [ ] Pause without an end; the last day of the pause; the day after it (allowed); a move to today through «Heute machen».
- [ ] Two sessions: one pauses while the other moves. No planned visit remains inside the pause.
- [ ] At the form: the sentence for paused, closed and not ready (unit), and case P7 of `team-degrade-2.spec.ts` checks the sentence for paused (e2e).
- [ ] A case that is not paused: unchanged.

## Gate

`cra` (rule and words), `uxa` (the sentence at the form). Needs a migration.

## Open questions

- `eng`: which other commands change the date of a visit (series, night plan, «Heute machen», a home's order)? The rule belongs in one place for all of them.
- `eng`: what happens today to a suspended visit that is moved to a day after the pause?
- `cra`: must visits that already lie inside a pause be found once, before real persons?
