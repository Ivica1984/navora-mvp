---
id: FIELD-DEGRADE-1
title: A side list that could not be read no longer takes the nurse's day away on /field
author: po (from the contract input of eng, the rules of cra, and windows 66 and 70)
status: approved
updated: 2026-12-17
---

# FIELD-DEGRADE-1: a side list that could not be read no longer takes her day away

Approved by `po` in the run of 2026-12-17 15:39 CET. Block TEAM (FE-153). **Build may start: [OVERLAP-READ](OVERLAP-READ.md) is merged** (`40095927`) ([order](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7809550060)). Input: [contract input of `eng`](../../engineering/probes/FIELD-DEGRADE_CONTRACT_INPUT.md), red probe [#2621](https://github.com/Ivica1984/navora-mvp/pull/2621), [cause of window 70](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7809050517), [rules of `cra`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7810630115) (PROPOSED, simulation, no clinical approval). Gate reached: «Simulation, synthetic data» only.

## Problem

`/field` waits for 20 reads together. If one of the 15 that throw fails, the error page replaces the nurse's whole day, although her visits were read.

Seen on `navora-staging` in windows 66 and 70 (17 December): «Seit deinem letzten Einsatz» could not be loaded, and the page was gone. How often this would happen to a real person is **UNKNOWN**.

## Users and journey step

Carer on `/field`, before and during a visit.

## Outcome

She keeps her visits and can go on working. What is missing is named, and nothing missing looks like «nothing there». News she could not see today comes back at her next visit.

## Scope and decisions

| Read that fails | What she sees |
|---|---|
| Reports to countersign, returned reports, cover offers, absences with open visits, open reports of the team | A line names the missing list, with «Erneut laden» |
| Assessments to confirm, open requests of her team, kinds of quality events (silent today) | Named instead of silently missing |
| «Seit deinem letzten Einsatz» | Where the section stands, before the start button: it could not be loaded, and there may be news she cannot see here. «Erneut laden». Never «Nichts Neues». Starting stays possible, without an extra confirmation |

**Several fail in one load:** one box names them all, with one button (lesson of UXR-457). The line for «Seit deinem letzten Einsatz» stays on its card as well.

**Still the error page, unchanged:** visits, reports, her own memberships, and the current safety alerts (CGR-273, UNKNOWN). So nobody starts a visit after the read of the alerts has failed. Corrected 2026-12-17 21:39 (CGR-401): if the read works but has no row for a visit, the card says «nicht geladen» and she can still start, as before this package. Accepted for the simulation only.

**The record of what she was shown (`handover_shown`, 0033).** The database writes it at the start of a visit. It reads the entries itself and does not know what the screen showed.

| State | The record says |
|---|---|
| Section loaded | only entries that the database lists for her itself **and** that the page names by id (amendment 18:39; CGR-395: later entries are recorded as shown today, although she did not see them) |
| Section failed | «not loaded», no entries, the count empty and not 0 |
| The page does not report its state, for example an old page | «unknown», never «shown» |
| Loaded again after the start | a new row with its own time; the first row never changes, and it never counts as «before the start» |

- **Key figure `handover_shown_before_start`:** «not loaded» and «unknown» do not count as shown. The visit stays in the base, and the number of «not loaded» stands beside the figure.
- **Missed entries come back.** A visit whose look-back was never loaded, before or after its start, does not move the beginning of the next look-back forward.

## Acceptance criteria

- [ ] The six red cases of #2621 are green; its two controls (visits, safety alerts) still lead to the error page.
- [ ] e2e, red before: «Seit deinem letzten Einsatz» fails. Her visits are there, the card says so before the start button and never says «Nichts Neues», and she can start.
- [ ] pgTAP, red before: start in that state → «not loaded», no entries, count empty. State missing → «unknown». Neither counts as shown in the key figure.
- [ ] pgTAP, red before (CGR-395): page loaded, a colleague adds an entry, she starts → that entry is not in the record.
- [ ] pgTAP, red before: not loaded, visit completed → at her next visit the old entries are still there. Control: loaded and completed → they are not shown again.
- [ ] Loaded again after the start: a second row with its own time; the first row is unchanged.
- [ ] pgTAP, red before: a note that carries a time before the page was loaded, but is stored after it, is not in the record.
- [ ] A forged or wrong state from the browser gives no access to anything she may not read. An invented id, or the id of an entry the database does not list for her, is dropped. Known limit: somebody who forges her own request can claim that she saw an entry she may read.
- [ ] All degradable lists fail at once, 390 px: the day stays usable, one box, no sideways scroll, buttons at least 44 px.
- [ ] CGR-363: a visit without any alert row says «not loaded», never «nicht erfasst».
- [ ] Without a failure the page looks as today. No existing assertion is loosened.
- [ ] Every `57014` still counts against R6. The smoke goes on, and names each list that could not be loaded.

## Rules and their input class

Visit/schedule facts and care-context facts recorded by a person, displayed only; one record of what was shown. Nothing is ranked or escalated. No clinical threshold.

## AI leverage

None: no model is needed to say that a list is missing. Removed work: no reload of a whole page and no phone call to ask what is planned. Baseline: two lost windows on staging in one day; the number of lost pages is UNKNOWN.

## Integration (FE-136)

1. **Views:** `/field` only. Day, week, month, staff, management and order views unchanged. The key figure changes where it is shown today.
2. **Records:** `handover_shown` (append-only; new state, no change to old rows). Old rows keep their meaning.
3. **Downstream:** the next look-back of the same nurse. No billing, no planning.
4. **Audit:** the record itself. No notification.
5. **Database:** one migration. Rights and policies unchanged. The database stays the one that reads the entries; the page reports only whether the section was loaded and the ids of the entries it showed.
6. **Staging path:** path 23 as today; a failed read is proven in CI, not on staging.

Way back: a migration with the earlier function; new rows stay readable.

## PO amendment 2026-12-17 18:39

On the [two questions of `eng`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7814231747), with the [answer of `cra`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7815099357). Decided before the build starts.

1. **Ids instead of the load time: yes.** The table and the criteria above are changed. With a load time alone, a note that is stored late would still be recorded as shown.
2. **CGR-397 is in part 1a: an entry that was never recorded as shown to her comes back at her next visit.** Rule of `cra` (PROPOSED, simulation, no clinical approval), with five conditions:
   - Only entries from the period of her earlier look-backs for this client. Old records keep their meaning.
   - It carries on until the entry was shown.
   - Her own entries do not come back through this rule.
   - After the start, an entry counts as shown only once she has opened the section. If the page cannot tell, the entry comes back.
   - The card stays true: an older entry gets its own short line. `uxa` decides the words at the gate.
3. **Two PRs as `eng` proposes:** 1a «Seit deinem letzten Einsatz» with the record and the rule above, 1b the other lists. Each with its own ready report; gates `cra` and `uxa` for both.
4. **`/visits` records «unknown»:** right, nothing more.

Added criteria for 1a (pgTAP, red before):
- [ ] Page loaded 10:00, a colleague writes 10:05, start 10:10, completed 11:00: the note stands at her next visit. Once shown there and completed, it does not stand at the one after.
- [ ] The same with a note that carries 10:59 and is stored only after 11:00.
- [ ] Two look-backs in a row not loaded: the note is still there at the third visit.
- [ ] Controls: her own note does not come back; nothing from before her first look-back appears; the look-back of another nurse is unchanged.

If the rule makes 1a too large for one review, `eng` says so before building on and `po` splits it. It is not dropped in silence.

## Gate

`cra` (the record, the key figure, the words on the card) and `uxa` (the box, the line on the card, 390 px). `lca`: no gate; no new personal data.

## PO amendment 2026-12-17 20:39

**Part 1a is merged** (evidence below). Part 1b ([#2791](https://github.com/Ivica1984/navora-mvp/pull/2791)) goes on with its scope unchanged. One small addition, because the box is being built there now:

- [ ] UXR-482: «Erneut laden» fails again → the box says so, with the time. It works → the focus moves to what appeared. e2e for both.

If 1b is already reported ready when `eng` reads this, UXR-482 goes into LOOK-BACK-UNSEEN. It does not hold 1b back.

**New follow-up LOOK-BACK-UNSEEN (PLANNED, contract by `po` first; before real persons).** News that came in after the page was loaded must not be closed away without a word at «Einsatz starten» (AUT-406 of `aia`). `po` follows the form of [`uxa`](https://github.com/Ivica1984/navora-mvp/pull/2789#issuecomment-7818555716):

- The section closes as today. Under its title stands how many entries were not to be seen before, and that she can tap to read them. No confirmation; the start is never held back.
- Only her own tap counts as shown, otherwise the entry comes back at her next visit (CGR-399). `po` does **not** follow the first proposal to leave the section open: an open section would record entries as shown that she never read.
- In the same package: the arrow at the closed section (UXR-480), the shorter line «Von früher, vielleicht neu für dich» (UXR-481), the number of starts with missing entries beside the key figure (CGR-398), «Anzeige nicht gemeldet: n» instead of «Nicht bekannt: n».
- `cra` confirms the two new sentences at the gate. Gates: `cra`, `uxa`.

## Out of scope

- **FIELD-DEGRADE-2 (PLANNED, before real persons):** door notes, notes, status notes, quality events and the history of the safety alerts. `cra` allows each to degrade visibly, under the [conditions in part A, point 4](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7810630115). Until then they stay as today.
- **FIELD-DEGRADE-3 (PLANNED):** showing the visits before the rest has arrived. It would weaken two existing guards and needs its own red tests.
- Why the database stalls (UNKNOWN).

## Open before real persons

Whether a visit may start while its safety alerts are not loaded (CGR-401, with CGR-273): **UNKNOWN**, Clinical Owner (D-27). If it stays possible, the start must record «alerts not loaded».

Whether some situations, for example the first visit after a hospital stay, must not start without the look-back: **UNKNOWN**, Clinical Owner (D-27).

Which entries must reach her **during** the visit: **UNKNOWN**, Clinical Owner (D-27). Until then nobody should rely on the look-back for something urgent.

## Open question for engineering

If this is more than one reviewable PR: «Seit deinem letzten Einsatz» with its record first, because that is the fault we see; then the other lists.

## Vision check (FE-070 (7), short)

She works alone at the client's home. Her day must not depend on the slowest side list. No step, role or approval is added.

## Merged: part 1a, 2026-12-17 (`po`, run 20:39)

PR #2789, head `67a2de61`, merge commit `e2f44950`, migration 0238. Not an acceptance. `po` ran no tests; the evidence is from the CI logs of [50127414231](https://github.com/Ivica1984/navora-mvp/actions/runs/50127414231), the diff and the gates ([`cra` clear](https://github.com/Ivica1984/navora-mvp/pull/2789#issuecomment-7818517356), [`uxa` clear](https://github.com/Ivica1984/navora-mvp/pull/2789#issuecomment-7818555716)).

| Criterion of part 1a | Result | Evidence |
|---|---|---|
| The look-back fails: her visits are there, the card says so before the start, she can start | met in CI | `field-degrade-look-back.spec.ts`, case 1; red before: #2621 |
| Visits and safety alerts still lead to the error page | met in CI | the same file, two controls |
| «not loaded» and «unknown»: no entries, count empty, not «shown» in the key figure | met in CI | pgTAP 247, parts 1 and 3 |
| CGR-395: what came after loading, or was stored late, is not in the record | met in CI | pgTAP 247, part 2; e2e case 2 |
| CGR-397: what was never recorded as shown comes back; two failed look-backs in a row; once shown it does not return | met in CI | pgTAP 247, parts 5 and 6 |
| Controls: own note, nothing from before the first look-back, another nurse | met in CI | pgTAP 247, parts 5 and 8 |
| Opened after the start: a second row, the first unchanged | met in CI | pgTAP 247, part 6 |
| An invented id or a wrong state gives no access and never stops a start | met in CI | pgTAP 247, parts 4 and 7 |

**Not tested:** a failed read on staging (proven in CI only, as agreed); a real phone; a screen reader; the cost of the extra lookup on staging. A person whose access has ended is checked in the code, not by a test of its own.

**Known limit, accepted by `cra` for the simulation:** an entry that is stored only after the start of her next visit, with a time from before the end of her last one, does not come back (ADR-271).

## Merged: part 1b, 2026-12-17 (`po`, run 21:39)

PR #2791, head `5dff98a9`, merge commit `905c6132`, no migration. Not an acceptance. `po` ran no tests; the evidence is from the CI logs of [50145380169](https://github.com/Ivica1984/navora-mvp/actions/runs/50145380169) (472 e2e, 10856 pgTAP, 3536 unit, 29 `ui-screenshots`), the diff and the gates ([`cra` clear](https://github.com/Ivica1984/navora-mvp/pull/2791#issuecomment-7820333242), [`uxa` clear](https://github.com/Ivica1984/navora-mvp/pull/2791#issuecomment-7820436916)).

| Criterion of part 1b | Result | Evidence |
|---|---|---|
| A side list fails: her visits stay and the box names the list | met in CI | `field-degrade.spec.ts`, one case per list; six of them red before in #2621 |
| Visits, reports, own memberships and a failed read of the alerts still lead to the error page | met in CI for visits and alerts | the two controls in `field-degrade-look-back.spec.ts` |
| All fail at once, 390 px: one box, one button of 44 px, no sideways scroll | met in CI | `field-degrade.spec.ts`; measured by `uxa` at 320 and 390 px |
| CGR-363: no alert row says «nicht geladen», never «nicht erfasst» | met in CI for the safety alerts | `field-degrade.spec.ts`, `field-degrade1b.test.ts`; the language line is open (CGR-400) |
| UXR-482: failed again with the time; worked, focus moves | met in CI | `field-degrade.spec.ts`; `uxa` corrects her own rule with UXR-484 |
| The smoke names what was not loaded and goes on | built, not seen on staging | `founder-click-paths.spec.ts` |

**Not shown red first:** the three lists that failed without a word, CGR-363 and UXR-482. **Not tested:** a failed read on staging, a real phone, a screen reader.

## Follow-ups of part 1b (PLANNED)

**FIELD-DEGRADE-1-F1** (contract by `po` first; before real persons; gates `uxa`, `cra`):

| Point | What changes |
|---|---|
| Typed text (found by `eng`, read in the code) | A note on a safety alert and a follow-up decision («Entscheid») stay when their list is missing after a reload, like the reason for giving a cover back. Red test first |
| CGR-402 | If the covers are missing, the box says that a visit she took over may be missing too. Words of `uxa`: «Auch ein Einsatz, den du übernommen hast, kann fehlen.» |
| UXR-484 | After «Erneut laden» the page does not jump away from her next visit, and not at all if she has scrolled since |
| UXR-487 | The missing safety alerts get the same box on the card as the missing look-back |
| UXR-485, UXR-486 | «Erneut versucht» only for what was missing at her tap; the hint list alone gets the line too |
| UXR-483 | Shorter box, no sentence that can be misread |

**CGR-400** (the language line says «nicht erfasst» although the door note was not read) goes into FIELD-DEGRADE-2.
