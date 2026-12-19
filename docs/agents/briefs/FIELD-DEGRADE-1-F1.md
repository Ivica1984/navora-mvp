---
id: FIELD-DEGRADE-1-F1
title: When a list on /field is missing, what she typed stays, and the box says plainly what may be missing
author: eng (contract draft, founder order #2830, FE-170); approved by po 2026-12-18 19:39
status: approved
updated: 2026-12-18
---

# FIELD-DEGRADE-1-F1

**Approved by `po` in the scheduled run of 2026-12-18 19:39 CET, with the amendments B1 to B4 below** (founder order FE-170, [#2830](https://github.com/Ivica1984/navora-mvp/issues/2830)). The text below is the draft of `eng` from [`contract-drafts/FIELD-DEGRADE-1-F1.md`](../../engineering/contract-drafts/FIELD-DEGRADE-1-F1.md) (merged as `f1d7d871`), copied word for word; where an amendment and the draft differ, the amendment holds. Scope = the follow-up table «FIELD-DEGRADE-1-F1» of [`FIELD-DEGRADE-1.md`](FIELD-DEGRADE-1.md) plus the red-first cases. **Feature code starts only after SIGNED-OUT-SAID is merged** (one package in build, PO_MERGE_PROCESS §4a (6)); a red reproduction probe (unmerged) may open earlier.

### PO amendments (2026-12-18 19:39)

- **B1 (correction of a source):** the draft says that `cra` confirmed the cover sentence «Auch ein Einsatz, den du übernommen hast, kann fehlen.» on 2026-12-17. `po` found no such confirmation in the record: the brief `FIELD-DEGRADE-1.md` names these as the words of `uxa`, and the `cra` gate of #2791 (CR-315) names CGR-400 to CGR-402 without confirming the words. The words stay as proposed by `uxa`; `cra` confirms them in the gate window of this package. Status: PROPOSED until then.
- **B2 (staging limit accepted for the simulation gate):** a failed side read is not caused on staging; no fault switch is added. The e2e cases are the evidence; the existing `/field` paths of the smoke must stay green; the ready report names the limit. Before real persons this limit is looked at again.
- **B3 (choice of `uxa`):** for UXR-483, `uxa` chooses between dropping «Das steht auch beim Einsatz.» and «Beim Einsatz steht, was du tun kannst.»; `eng` asks in the ready report and builds the drop as the default if no choice is on record. `po` does not choose wording.
- **B4 (gates at merge):** `uxa`, `cra` (as the brief names), in one gate window on one head.

**Why `eng` writes this draft:** founder order of 2026-12-18 (about 18:45, live to `eng`, relayed on [#2830](https://github.com/Ivica1984/navora-mvp/issues/2830)), option «Vertragsentwurf von eng». Second of the six packages, after SIGNED-OUT-SAID. `po` approves, amends or rejects it in its next run and copies the approved text into `docs/agents/briefs/FIELD-DEGRADE-1-F1.md` (PO-owned). Nothing here is a new rule: every point comes from the follow-up table «FIELD-DEGRADE-1-F1» in [`briefs/FIELD-DEGRADE-1.md`](FIELD-DEGRADE-1.md) (section «Follow-ups of part 1b»), from CGR-402 (`cra`, `reports/CLINICAL_GOVERNANCE.md`; PS-332) and from UXR-483 to UXR-487 (`uxa`, `reports/UX_REVIEW.md`, gate of #2791 on `5dff98a9`). All words in quotes are those of `uxa` or `cra` or are marked PROPOSED.

Block TEAM (FE-153). Before real persons (as `po` named it on 2026-12-17 21:39). No migration expected. AI label: no model; fixed rules on synthetic data.

## Problem (IMPLEMENTED code on `recovery/main` `1710a772`, read by `eng`; the first point is to be shown red first)

1. **Typed text goes when its list goes (found by `eng`, read in the code).** FIELD-TEXT-KEEP (`src/lib/ui/unsent-text.tsx`, `src/features/field/unsent-text.ts`) deletes the copy of a form that closes while the page stays (`release`, rule 3: only the error page holds copies). After «Erneut laden», or after any carried reload, a side read can fail where it worked before. Then:
   - the follow-up decision («Entscheid», `InterruptionFollowupForm`, `place="followup-list"`) stands only in the list `#entscheid-offen`, which `field-client.tsx` renders only while `openFollowups` has rows; with `visitAlerts` missing the list is empty, the form closes and her typed decision is deleted without a word;
   - a note on a safety alert (`SafetyAlertForm`, `UnsentForm`) stands in a row that is built from the alert rows of the visit; with the alerts of that visit missing (`alertsMissing`, CGR-363) the row is not built, and the note is deleted the same way.
   The cover section already does it right: `cover-section.tsx` keeps an own cover whose reason she has begun to type (`useLastLoaded`, `typing`), disables «Zurückgeben» and shows `FORM_KEPT` («Deine Eingaben bleiben stehen. Speichern geht wieder, sobald die Angaben geladen sind.»).
2. **CGR-402 (S2, PS-332).** If the covers cannot be read, the box says «Hier können Punkte fehlen, die du noch erledigen musst.» (`FIELD_LISTS_HINT`), not that a visit she took over may be missing. An accepted cover stands only in «Übernahmen im Netzwerk», never among her visits.
3. **UXR-484 (medium).** After a good «Erneut laden» the focus goes to the first part that appeared (`APPEARS_AT` in `src/features/field/not-loaded.ts`), which can be far from her next visit (measured 0 to 3 275 px at 390 px), also when she scrolled on during a slow reload.
4. **UXR-487 (medium).** On a visit card the missing safety alerts are plain text (`PartNotLoaded`), while the missing «Seit deinem letzten Einsatz» below has a box: the more important one looks weaker.
5. **UXR-485 (low).** The line «Um hh:mm erneut versucht: Das fehlt weiterhin.» (`triedAgainText`) stays for every later read, also on another day without a new tap, and calls a list «weiterhin» missing that failed for the first time.
6. **UXR-486 (low).** When only the hint list fails, `HintsUnavailableNotice` shows no line after a failed second try, and the focus falls to `body`.
7. **UXR-483 (low).** The box is long (244 to 862 px at 390 px, the tab bar from 787 px), so «Erneut laden» is not fully in the first view; «Das steht auch beim Einsatz.» (`ON_THE_CARD_HINT`) stands twice and can be read as if the safety notes stood at the visit; «Zurückgegeben» does not say what was returned.

## Users and journey step

Carer on `/field`, phone at 390 px (also 320 px) and keyboard. Step: her day is open, one or more side reads fail at load or at a later reload, and she taps «Erneut laden» or goes on working.

## Outcome

She never loses a decision or a note she began to type because a list could not be read; the place says that it cannot be sent yet and comes back when the list is there. The box tells her that a visit she took over may be missing, is short enough that «Erneut laden» is in view, and after a good reload the page stays at her next visit.

## Acceptance criteria

Typed text (red first, then the fix; the cover pattern, not a new store):
- [ ] e2e (red first on `recovery/main`): she types a decision in `#entscheid-offen`, the next read of the visit alerts fails → the form and her text stay, sending is not possible, the line of `FORM_KEPT` stands at the form; the list comes back → she can send it with one tap; nothing is sent without her tap.
- [ ] e2e (red first): she types a note on a safety alert of a visit, the next read of that visit's alerts fails → the same as above for that row.
- [ ] e2e: she has not typed anything and the list fails → the form goes (no empty kept form), as today for covers.
- [ ] Unit: the rule «keep only the rows she typed in» is one shared helper used by covers, follow-ups and alert notes (no third copy of the pattern).

CGR-402:
- [ ] When `cover` is missing, the box carries the words of `uxa` «Auch ein Einsatz, den du übernommen hast, kann fehlen.» (`cra` confirmed them on 2026-12-17). e2e: `my_covers` fails, the sentence is there; it is not there when only other lists fail.

Box and focus:
- [ ] UXR-483: the sentence «Das steht auch beim Einsatz.» is dropped or replaced by «Beim Einsatz steht, was du tun kannst.» (choice of `uxa`, `cra` confirms); «Zurückgegeben» becomes «Zurückgegebene Berichte» in the box. e2e at 390 px with every list failing: «Erneut laden» is fully above the tab bar.
- [ ] UXR-484 (replaces the focus remedy of UXR-482): after a good «Erneut laden» the focus goes to the link under «Zu erledigen» if there is one, otherwise to the first visit; if she has scrolled since her tap, the page does not move. e2e for the three cases.
- [ ] UXR-485: «erneut versucht» only for what was missing at her tap, with the time of that read; gone on another day. e2e: failed reload, then «Folgetag».
- [ ] UXR-486: the hint list alone gets the same line and button behaviour as the box (failed again: the line with the time; back: focus as in UXR-484). e2e for both.
- [ ] UXR-487: the missing safety alerts on the card get the same box as the missing look-back; the place stays. Component test: both have the same look (same tone and border classes).

Negative and permission cases:
- [ ] A kept form never sends while its list is missing (button disabled and the server action not called).
- [ ] A kept text is only for the same person, the same visit and the same day (FIELD-TEXT-KEEP rule 4 unchanged); another person on the tab sees none of it.
- [ ] No list that failed is shown as empty («keine») anywhere on `/field`.

Staging (STAGING 3a): a failed side read cannot be caused on staging without a fault switch, which this package does not add. The ready report names this limit and the existing `/field` paths must stay green; the e2e cases above are the evidence. `po` may decide otherwise.

## Rules and their input class

- Kept typed text: FIELD-TEXT-KEEP rules unchanged (memory of the tab only, sent only by her tap).
- Words of the box: UX wording from `uxa`, the cover sentence confirmed by `cra`. No rule of the class *clinical content*; the safety alerts stay display only (DOOR1-8).

## AI leverage

No AI. Reason: what may be missing and whether text stays are fixed display and keep rules and must fail closed. Remove: she no longer types a decision or a note twice after a failed read. Monitor: unchanged. Human decides and signs: unchanged.

## Integration (FE-136)

1. Views: `/field` only (box, cover section, follow-up list, safety alerts on the card, hint notice). `/team` and `/operations` unchanged.
2. Shared records: none written; reads unchanged.
3. Downstream: none.
4. Notifications, audit: none new; the follow-up decision and the alert note keep their audit when she sends them.
5. Deterministic rules: no RLS or function change.
6. Staging path: see the limit above.

## Gates and open questions before the build

- **`po`:** approve the scope as the follow-up table of the brief plus the red-first cases; decide whether the staging limit above is accepted for this package.
- **`uxa`:** choose for UXR-483 between dropping the sentence and «Beim Einsatz steht, was du tun kannst.».
- **`cra`:** confirm the UXR-483 change and the box of UXR-487.
- Gates at merge: `uxa`, `cra` (as the brief names).

## Out of scope

- CGR-400 (the language line says «nicht erfasst» although the door note was not read): FIELD-DEGRADE-2.
- News that came in after loading (LOOK-BACK-UNSEEN) and words after a save (SAVED-SAID): own packages.
- Any storage of text outside the tab's memory; `/team` and `/operations` boxes.

## Plan and estimate (estimate)

Order: red e2e for the two forms → shared keep helper (from `cover-section.tsx`) and the two forms → CGR-402 and UXR-483 words → UXR-484, UXR-485, UXR-486 focus and line → UXR-487 box → e2e at 390 and 320 px. 2 to 3 hourly runs after approval. Branch `feature/field-degrade-1-f1`, one draft PR, `Writer:` line. Starts only after SIGNED-OUT-SAID is reported ready (one package in build at a time).

## PO record

- 2026-12-18 19:39 CET (`po`, scheduled run, signal (e) founder order on #2830): approved with B1 to B4. Residual list for the merge: the acceptance criteria above and B1 to B4; findings after the gate window go to named follow-ups. AI label: no model; fixed rules on synthetic data.
- 2026-12-19 14:39 CET (`po`, scheduled run, signals (a) `Paket prüfbereit:` on `7fb5d5e4` and (b) its gate lines): `cra` and `uxa` started by `fire_trigger` at 14:40, both `clear` on `7fb5d5e4` (B1 cover sentence confirmed by `cra`; B3 drop chosen by `uxa`); section 4 holds; **merged** as `51b1214f` ([record](https://github.com/Ivica1984/navora-mvp/pull/2842#issuecomment-7868257876)). Gate «Simulation, synthetic data»; not an acceptance. Follow-ups: KEPT-ROW-GONE (UXR-497, CGR-407), FOLLOWUP-FORM-RESET, CGR-408, UXR-496. CGR-402 closes. Staging limit B2 stands; looked at again before real persons.
