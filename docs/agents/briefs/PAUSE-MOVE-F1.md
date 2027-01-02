---
id: PAUSE-MOVE-F1
title: No visit is moved on a closed case, and the pause sentences say when to resume
author: po (from CGR-390, CGR-391 of cra and UXR-468 to UXR-470 of uxa)
status: approved
updated: 2026-12-17
---

# PAUSE-MOVE-F1: no visit is moved on a closed case, and the pause sentences say when to resume

Approved by `po` in the run of 2026-12-17 13:39 CET. Input: the gates of [PAUSE-MOVE](PAUSE-MOVE.md), [`cra`](https://github.com/Ivica1984/navora-mvp/pull/2759#issuecomment-7806326918) and [`uxa`](https://github.com/Ivica1984/navora-mvp/pull/2759#issuecomment-7806321910). Block TEAM (FE-153), before real persons. Order: after PAUSE-MOVE and TEAM-WIDTH-390-F1. Gate reached: «Simulation, synthetic data» only.

## Problem

1. **CGR-391.** A past open visit of a closed case can be moved to today or later, also after a death. It then counts as a normal planned visit. Found by reading the code, not run; older than PAUSE-MOVE. `/team` lists only running cases, so the likely way is a page that was opened before the closing.
2. **CGR-390.** Two sentences tell her to resume the case without saying when that is right. If the client is still away, one tap makes every suspended visit from today count again.
3. **UXR-468.** At «Heute machen» the sentence says «Wähle einen späteren Tag», but that form has no day field.
4. **UXR-469, UXR-470.** The card writes the end as «2026-12-20», the sentence beside it «20.12.2026». After a refused new end her entry is gone, and after «Abbrechen» the red sentence stays.

## Decisions of `po`

| Case | Rule |
|---|---|
| Move of a visit on a closed case, to today or any later day | refused, with its own reason; nothing moves |
| The same on a reopened case that is not ready | refused too, with the sentence for «not ready». New visits are already refused there (`NV003`); a moved visit must not be a way around it. PROPOSED until `cra` confirms it at the gate |
| Cancelling such a visit | still works |
| Words | the proposals of `cra` (CGR-390) and `uxa` (UXR-468) below; both confirm them at the gate |

- No end: «Nicht verschoben: Der Fall ist pausiert, und es ist kein Ende erfasst. Ist die Person zurück, setze den Fall auf der Teamseite fort. Danach kannst du den Einsatz verschieben.»
- Passed end: «Nicht verschoben: Der Fall ist noch pausiert, obwohl das voraussichtliche Ende (…) vorbei ist. Ist die Person zurück, setze den Fall auf der Teamseite fort. Ist sie noch nicht zurück, trage dort ein neues Ende ein.»
- «Heute machen», end still ahead, last sentence: «Der Einsatz bleibt am geplanten Tag. Ist die Person schon zurück, setze den Fall auf der Teamseite fort.»

## Acceptance criteria

- [ ] pgTAP, red before: past open visit, close the case, move to today and to a later day: both refused, one refusal row each; cancelling it still works.
- [ ] pgTAP, red before: the same on a reopened case that is not ready. Once it is ready, the move works.
- [ ] Two sessions: closing and moving at the same moment. No planned visit remains from today on, and no deadlock.
- [ ] Unit: the call to resume always comes with its condition. The answer at «Heute machen» does not contain «Wähle einen späteren Tag».
- [ ] The card writes the end of the pause and «gültig bis» of the Verordnung as «20.12.2026».
- [ ] 390 px: after a refused new end her entry stays; «Abbrechen» clears the sentence.
- [ ] Active and paused cases behave as after PAUSE-MOVE. No existing assertion is loosened; the e2e case that expects «2026-12-20» changes with UXR-469.

## Rules, AI, integration

Input class: visit/schedule fact and the state of the case. No clinical threshold. AI: no model; a fixed rule. One migration; it only refuses more. Way back: a migration with the earlier function.

## Gate

`cra` (both refusals, the words) and `uxa` (the sentences, the card). `lca`: no gate; no new personal data.

## Out of scope

- **CGR-389**, a first end for a pause without one: goes into PAUSE-ASK, before real persons. `cra` gives the rule for later visits first.
- Whether the start of a visit should check the case as well: **OPEN**, `eng` names the cost in its contract confirmation.

## Vision check (FE-070 (7), short)

Nobody travels to a client whose case is closed. No approval and no role is added.

## Gate result, 2026-12-17 15:39 run (`po`)

Head `ba0f2413` of #2772, all check runs green ([50078743835](https://github.com/Ivica1984/navora-mvp/actions/runs/50078743835)). [`cra`: clear](https://github.com/Ivica1984/navora-mvp/pull/2772#issuecomment-7810617249), [`uxa`: clear](https://github.com/Ivica1984/navora-mvp/pull/2772#issuecomment-7810629561). **Not merged in this run:** one Engineering PR per run, and #2768 came first.

- **Scope:** the lock in `close_case` is accepted. It belongs to the criterion «at the same moment».
- **Starting a visit does not check the case:** decided (`eng`, `cra`, `po` agree). A nurse must be able to record care she gave before the closing.

Follow-ups, not merge conditions → **PAUSE-MOVE-F2** (PLANNED, before real persons): CGR-392 (words after a death), CGR-393 (a case reopened, not ready and then paused still accepts a move), CGR-394 (the card does not say that the case is closed), UXR-473 (refused forms lose the entries), UXR-474 (the team is told to add entries, but has no form for them).

## Merge, 2026-12-17 16:39 run (`po`)

Merged as `84260575` ([record](https://github.com/Ivica1984/navora-mvp/pull/2772#issuecomment-7811348103)), head `ba0f2413` unchanged since the gates. `po` read the diff and the job logs (3453 unit, 10745 pgTAP, 439 e2e) and ran no test.

| Criterion | Result | Evidence on `ba0f2413` |
|---|---|---|
| Closed case: move to today and later refused, one refusal row each, cancelling works | met | pgTAP 246, A1 to A7, C5, D1, D4; red before on #2771 |
| Reopened and not ready: refused; the move works once it is ready | met | pgTAP 246, B1 to B3, C8 to C14, D5 |
| Closing and moving at the same moment | met | `pause-move-f1.sh`, six cases in two sessions; no planned visit stays |
| The call to resume comes with its condition; «Heute machen» never asks for a later day | met | unit `pause-move.test.ts`, e2e |
| Dates as «20.12.2026» | met | e2e for the end of the pause; «gültig bis» by the diff and the check of `uxa`, no own test |
| 390 px: refused new end keeps her entry, «Abbrechen» clears the sentence | met | e2e `pause-move.spec.ts` |
| Active and paused cases as before; nothing loosened | met | only the date form changed in two existing tests |

**After the merge:** `ci` on `84260575` is green ([50091483081](https://github.com/Ivica1984/navora-mvp/actions/runs/50091483081): 3454 unit, 10745 pgTAP, 448 e2e), the first run together with TEAM-WIDTH-390-F1. The `staging` job applied 0237 to `navora-staging` at 17:04 CET.

**Open:** the staging report of `eng` and the click path there. **Not an acceptance.**
