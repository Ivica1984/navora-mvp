---
id: PAUSE-MOVE
title: A visit can no longer be moved into a pause, and a refusal says why
author: po (from CGR-385 and CGR-386 of cra, AUT-403 of aia, probe #2747 of eng)
status: approved
updated: 2026-12-17
---

# PAUSE-MOVE: a visit can no longer be moved into a pause, and a refusal says why

Approved by `po` in the run of 2026-12-17 08:39 CET ([decision](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7799060223)). Input: [`cra`](https://github.com/Ivica1984/navora-mvp/pull/2740#issuecomment-7796499918) (CGR-385, CGR-386), [`eng`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7798349992) with the red probe [#2747](https://github.com/Ivica1984/navora-mvp/pull/2747), [`aia`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7798504273) (AUT-403). Block TEAM (FE-153), before real persons. Build starts after TEAM-DUE-HYDRATE; it no longer waits for the TEAM hand-over, because R6 is still open (FE-169, [09:39 run](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7800407990)). If the hand-over comes first, it goes ahead. Gate reached by this package: «Simulation, synthetic data» only.

## Problem

1. **A visit can be moved into a pause (CGR-386).** A case is paused, for example for a hospital stay, with an expected end. Visits after that day stay planned (0024). If somebody moves such a visit into the pause, it stays a normal planned visit. A nurse could travel to a client who is not at home. Confirmed by a run of `eng` (#2747).
2. **A replanned visit stays suspended (found by `eng`).** If a suspended visit is moved to a day outside the pause, the app answers «ok». But the nurse cannot start it, and Operations gets no alert if nobody is responsible.
3. **A stay that lasts longer than expected (AUT-403).** The pause cannot be extended (`wrong_state`). The only way is «Fortsetzen» and «Pausieren» again, which records a return that did not happen.
4. **The refusal does not say why (CGR-385).** The form says only «Planung konnte nicht gespeichert werden.» This is the open part Δ16 of B1-6.

`eng` counted on staging: no visit is in state 1 or 2 today. How often stays last longer than entered is UNKNOWN.

## Users and journey step

Team members who plan, and the nurse on her way. Step: planning and visit.

## Decisions of `po`

| Case | Rule |
|---|---|
| Move to a day inside the pause: from today to the expected end, that day included; every day from today if no end is recorded. «Heute machen» included | refused; nothing moves. Not «moved and suspended»: that looks saved and would not take place |
| Successful move to a day outside the pause, or on a case that is active again | the suspension ends; the visit counts like the visits beside it |
| The expected end has passed and the case is still paused | like a pause without an end: every day from today is refused until somebody resumes the case or enters a new end. PROPOSED until `cra` confirms it (H-08, O-5) |
| New, later expected end | one act for the people who may pause today. Planned visits from today to the new end are suspended, later ones stay planned. Recorded with person, time and both dates; no «resume» |
| Case not paused | unchanged |

- Visits already planned after a passed end stay planned, as today. Nothing is resumed or suspended by itself: a client who did come home must not be left alone.
- The refusal names the case: paused, closed or not ready after reopening. While an expected end has passed, it also names the two ways on: resume, or a new end. `cra` confirms the words.
- The database decides; the page only shows the answer. Only `reschedule_visit` changes the date of a visit (`eng`), so the rule stands in one place.

## Acceptance criteria

- [ ] The nine red cases of #2747 are green, and its ten controls stay green.
- [ ] Pause without an end: every move from today is refused. The last day of the pause is refused, the day after it is allowed.
- [ ] Expected end passed, case still paused: a move to today and to a later day is refused; after «Fortsetzen» it works.
- [ ] New end: visits up to it are suspended, the later ones stay planned; no «resume» in the record; the same end, an earlier one or one in the past is refused; a repeated tap changes nothing.
- [ ] New end by somebody without the right to pause: refused.
- [ ] Two sessions each: pause and move; new end and move. No planned visit remains inside the pause, and no deadlock.
- [ ] A refused move is recorded once.
- [ ] At the form: the sentences for paused, closed and not ready (unit), and case P7 of `team-degrade-2.spec.ts` checks the sentence for paused (e2e).
- [ ] 390 px: the new end is entered on the case card without sideways scroll, controls at least 44 px.
- [ ] No existing assertion is removed or loosened.

## Rules, AI, integration

- **Input class:** visit/schedule fact (the dates of a visit and of a pause recorded by a person). No clinical content, no threshold.
- **AI:** no model; a fixed rule is enough. Removed work: a trip for nothing, and two acts for a longer stay.
- **Views:** case card and planning form on `/team`. `/field` changes only in that a replanned visit can be started.
- **Migration:** one. It refuses more moves and adds one command with the rights of `pause_case`. Ending the suspension after a successful move is the one point that loosens something; the ADR says why. Audit as for the other case commands.
- **Staging path:** pause a synthetic case, try to move a later visit into the pause, read the sentence, enter a later end, resume. `eng` cleans up the case afterwards.
- **Way back:** a migration that restores the earlier functions.

## Gate

After `Paket prüfbereit:` on a stable green head: `cra` (the rules, above all the passed end, and the words) and `uxa` (the sentences at the form, the new end at 390 px). `lca`: no gate; no new personal data.

## Out of scope

- **PAUSE-ASK**, before real persons: the question «Ist sie wieder zu Hause?» before the first visit after the expected end, and the note on the nurse's card that the case is still paused. It replaces the line of Δ18. `cra` gives the rule first.
- An earlier expected end. Who comes home earlier is resumed, as today.
- Whether a new needs assessment is due before care resumes (H-08; Clinical Owner).

## Vision check (FE-070 (7), short)

The team decides itself and hears at once why something does not work. No approval and no role is added; two acts become one.

## Gate window 2026-12-17 13:39 run (`po`)

Head `7e894dd8`, all six check runs green ([50047351121](https://github.com/Ivica1984/navora-mvp/actions/runs/50047351121): 3441 unit, 10712 pgTAP, 439 e2e, 29 `ui-screenshots`, read in the job logs). [`cra`: clear](https://github.com/Ivica1984/navora-mvp/pull/2759#issuecomment-7806326918), [`uxa`: clear](https://github.com/Ivica1984/navora-mvp/pull/2759#issuecomment-7806321910). The rule for a passed end stays PROPOSED (H-08, O-5). Not merged in this run: one Engineering PR per run, and #2762 came first.

Follow-ups, not merge conditions: CGR-390, CGR-391, UXR-468, UXR-469, UXR-470 → [PAUSE-MOVE-F1](PAUSE-MOVE-F1.md). CGR-389 (a first end for a pause without one) → PAUSE-ASK.

## Merge 2026-12-17 14:39 run (`po`)

Merged: #2759, `7e894dd8` → `b1487425` ([record](https://github.com/Ivica1984/navora-mvp/pull/2759#issuecomment-7808644567)). `po` read the migration, the functions and the app diff and ran no test.

| Criterion | Result | Evidence on `7e894dd8` |
|---|---|---|
| Nine red cases of #2747 green, ten controls green | met | pgTAP 245 in the `db` job |
| Pause without an end; last day refused, the day after allowed | met | pgTAP 245 (N2, N3, P2, C4) |
| Passed end: refused until «Fortsetzen» | met, rule PROPOSED | pgTAP 245 (E3, E4, E8, E9); `cra` gate |
| New end: suspends up to it, later ones stay, no «resume», repeated tap | met | pgTAP 245 (X3 to X10, X18) |
| New end without the right to pause: refused | met | pgTAP 245 (R1, R2, R4, R7) |
| Two sessions, no deadlock between move and pause or new end | met | `pause-move.sh` in the `db` job |
| Sentences at the form, 390 px | met | unit, e2e `pause-move.spec.ts`, `uxa` gate |
| Runs on staging (end of smoke path 25) | **open** | window 70 stopped in path 23, and it ran before this merge |

Open: `ci` on the merge commit, migration 0236 on `navora-staging`, path 25. **Not an acceptance.** Follow-ups: [PAUSE-MOVE-F1](PAUSE-MOVE-F1.md), [PAUSE-ASK](PAUSE-ASK.md) (draft).
