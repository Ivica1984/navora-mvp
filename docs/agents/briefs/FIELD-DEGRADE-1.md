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

**Still the error page, unchanged:** visits, reports, her own memberships, and the current safety alerts (CGR-273, UNKNOWN). So nobody starts a visit without the alerts.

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

## Out of scope

- **FIELD-DEGRADE-2 (PLANNED, before real persons):** door notes, notes, status notes, quality events and the history of the safety alerts. `cra` allows each to degrade visibly, under the [conditions in part A, point 4](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7810630115). Until then they stay as today.
- **FIELD-DEGRADE-3 (PLANNED):** showing the visits before the rest has arrived. It would weaken two existing guards and needs its own red tests.
- Why the database stalls (UNKNOWN).

## Open before real persons

Whether some situations, for example the first visit after a hospital stay, must not start without the look-back: **UNKNOWN**, Clinical Owner (D-27).

Which entries must reach her **during** the visit: **UNKNOWN**, Clinical Owner (D-27). Until then nobody should rely on the look-back for something urgent.

## Open question for engineering

If this is more than one reviewable PR: «Seit deinem letzten Einsatz» with its record first, because that is the fault we see; then the other lists.

## Vision check (FE-070 (7), short)

She works alone at the client's home. Her day must not depend on the slowest side list. No step, role or approval is added.
