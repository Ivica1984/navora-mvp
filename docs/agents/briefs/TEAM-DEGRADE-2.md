---
id: TEAM-DEGRADE-2
title: A missing amount or case detail no longer takes the whole /team page away
author: po (from findings of eng, cra and uxa on #2623)
status: approved
updated: 2026-12-17
---

# TEAM-DEGRADE-2: a missing amount or case detail no longer takes the whole page away

Approved by `po` in the run of 2026-12-17 03:39 CET. Input: [`eng`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7780471391), [`cra`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7782969083), [`uxa`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7782938143), [decision of `po`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7783213227). Block TEAM (FE-153). Build may start now: TEAM-DEGRADE 1 is merged (`4e0460ac`). Gate reached by this package: «Simulation, synthetic data» only.

## Problem

Eight reads on `/team` replace the whole page with the error page when one of them fails: monthly estimate, invoice drafts, prices, assessments, instruments, continuity, case status and doctor notices. A price that does not load then hides overdue visits and open shifts from the team.

Counted by `eng` on `navora-staging`, 16 December, 15:53 to 17:56 CET: 20 failed reads of this kind, 14 of them amounts, assessments or instruments. Several often failed in the same load, so this is not a number of error pages.

`/operations` uses two of these reads (continuity, monthly estimate) and is lost in the same way (read in the code by `po`).

## Users and journey step

Team members on `/team` (cover, planning, billing); Operations on `/operations` (two sections).

## Outcome

She loses only what could not be read. Overdue visits, open shifts and planned visits stay usable. No missing fact looks like «nothing recorded», «active» or «0».

## Scope and decisions

| Read that fails | What she sees | Not offered then | Stays usable |
|---|---|---|---|
| Monthly estimate (`/team`, `/operations`) | «Die Schätzung für diesen Monat konnte nicht geladen werden.» No «0», no «–», not «Keine Teams.» | «Abrechnungsfakten erzeugen»: she could not see its result | the rest |
| Invoice drafts | «Die Rechnungsentwürfe konnten nicht geladen werden.» Never «Noch kein Rechnungsentwurf.» | sending, «Neu prüfen» | setting the price |
| Prices | «Die Stundenpreise konnten nicht geladen werden.» Never «noch keiner» | the price form | the drafts and their sending: a draft carries its own price (0156) |
| Assessments | In the section and in the care plan of the case: could not be loaded. Never «Noch keine Bedarfsabklärung erfasst.» | record, replace, confirm, void, and the review command of the care plan | the care plan items |
| Instruments | The records, and why recording and replacing are not available | record, replace | confirm, void |
| Continuity (`/team`, `/operations`) | The missing monthly figure is named. On `/operations` never «Keine laufenden Fälle.» | nothing | choosing the primary nurse |
| Case status | On **every** case card: the status is unknown. The list of closed cases says that it was not loaded | pause, resume, close, reopen | planning: the database refuses a paused or closed case (0024, `guard_visit_planning`) |
| Doctor notices | The card says that they could not be loaded | nothing | the open task |

**One button (lesson of UXR-457).** These reads concern every case at once. So the case cards carry the line without a button. One box above the list of cases names what is missing for the cases and has the one «Erneut laden». The billing sections keep one button each. If she has no case, there is no box for the cases.

**Error page unchanged:** cases, offers and plan status. Without them `/team` is not safe to use. On `/operations` every other read stays as it is.

**A save stays visible.** If she has just saved and only the read after it fails, the line that confirms the save stays. A failed read never looks like a failed save.

**Guard (AUT-399):** every changed read gets its entry with a reason. The list of READ-HONEST-REST does not grow for these eight reads.

## Acceptance criteria

- [ ] For each of the eight reads: it fails alone, `/team` opens, the safety signals, overdue visits, open shifts and planned visits are there, and the missing part is named.
- [ ] All eight fail in one load: `/team` still opens; exactly one box for the cases with one button of at least 44 px; at 390 px no sideways scroll.
- [ ] Assessments fail: no «Noch keine Bedarfsabklärung erfasst.», none of the five commands, and the care plan names it. The link from `/field` to a record lands on a section that says so.
- [ ] Instruments fail: records are shown; an unconfirmed record can still be confirmed.
- [ ] Case status fails: a paused case never looks active; the card of every case says that the status is unknown; no button to pause, resume, close or reopen. A visit planned for a paused case is refused with the existing words, and nothing is stored.
- [ ] Prices fail: a draft can still be sent, with its own price. Drafts fail: the price form stays.
- [ ] No amount, total or count is shown that leaves something out.
- [ ] `/operations`: the estimate fails, then continuity fails: the page opens and the exception list is there.
- [ ] A save that worked, followed by a failed read: the saved line stays.
- [ ] Cases, offers or plan status fail: error page as today (control).
- [ ] Really empty lists look as today. Without any failure the page is unchanged.
- [ ] The failure is still logged as today, without a name. The words name no cause the app does not know.
- [ ] A red probe first: at least one amount, the assessments and the case status, each red on the base.
- [ ] No existing assertion is removed or loosened; a test that expects the error page for one of the eight reads is changed openly and named in the ready report.

## Rules, AI, integration

- **Input class:** visit/schedule fact, care-context fact recorded by a person, billing fact. Display only. No clinical, planning, access, billing or signal rule is added or changed.
- **AI:** no model; a fixed rule is enough. Removed work: no reload of a whole page, no phone call to ask what is open. Baseline: 20 failed reads in about two hours on staging (`eng`, 16 December); the number of lost pages is UNKNOWN.
- **Views:** `/team`, `/operations`. Day, week, month, staff and order views: unchanged.
- **Records, audit, notifications:** none new. **No migration.** No change of rights.
- **Staging path:** open `/team` as a team member and `/operations` as Operations, and see everything as today; change nothing. A failed read is proven in CI, not on staging.
- **Way back:** revert the commit.

## Gate

After `Paket prüfbereit:` on a stable green head (FE-089 (2)), one window:

- `cra`: the words for the case status, the assessments, the instruments and the doctor notices. Is it right that planning stays open while the status is unknown, because the database refuses?
- `uxa`: one box for the cases and the lines on the cards at 390 px; the billing sections; is it clear that «Abrechnungsfakten erzeugen» is missing only because of the failed read?

`lca`: no gate. No amount, rule or invoice text changes.

## Out of scope

- Why reads stall on staging (R6), SIGN-IN-WAIT, EMPTY-404, READ-HONEST-REST.
- Typed text that is lost when «Erneut laden» reads the page and a main read fails (known limit of TEAM-DEGRADE 1).
- UXR-457 and UXR-458.

## Vision check (FE-070 (7), short)

The team works without a dispatcher, so its page must stay open when a side fact is missing. Care comes before amounts. No new step, role or approval.

## Open question for engineering

A form is open (for example «Fall pausieren» with a note) and a later read of the same section fails. Proposed by `po`: what she typed stays, sending is not offered, and the line says why. If that costs a large rebuild, say so before the build and name the alternative.
If the package grows beyond one reviewable PR: amounts and `/operations` first, then the case cards.

## Gate result and merge, 2026-12-17 06:39 run (`po`)

Both gates are `clear` on `83a660d6`, without a merge condition: [`cra`](https://github.com/Ivica1984/navora-mvp/pull/2740#issuecomment-7796499918), [`uxa`](https://github.com/Ivica1984/navora-mvp/pull/2740#issuecomment-7796506280). Level: «Simulation, synthetic data». Merged as `b6b57509` ([record](https://github.com/Ivica1984/navora-mvp/pull/2740#issuecomment-7796518366)). `po` read the source diff and the CI logs of the head (3392 unit, 10590 pgTAP, 429 e2e passed) and ran no test. **Not an acceptance.**

| Criterion | Result | Evidence |
|---|---|---|
| Each of the eight reads fails alone, the page opens and names the part | met; signals, overdue and planned visits are not checked one by one | e2e P8 (eight cases); ready report |
| All eight fail: one box for the cases, one button of 44 px, no sideways scroll at 390 px | met | e2e P9; `uxa` measured it |
| Assessments: no false sentence, no act, the care plan names it, the link from `/field` lands | met | e2e P3, P9 |
| Instruments: records stay, confirming works | met | e2e P4, P4b |
| Case status: never looks active, no act, a visit for a paused case is refused and not stored | met, but not «with the existing words» | e2e P5, P7. The form says «Planung konnte nicht gespeichert werden.»; the contract of `po` assumed a sentence that is not there (CGR-385) |
| Prices fail: a draft can be sent; drafts fail: the price form stays | met | unit test: the button is there; sending is not proven in the browser |
| No incomplete amount, total or count | met | e2e P1, P2 |
| `/operations`: estimate and continuity | met for both in one load | e2e O1; not one after the other |
| A saved act stays visible | met | e2e P7 for pausing; the other places use the same code |
| Cases, offers, plan status: error page as today | met | three browser controls |
| Empty lists and the page without a failure unchanged | met | e2e control |
| Red probe first | met | #2739, seven of seven red on the base (`eng`) |
| Changed test named openly | met | `read-retry-page.spec.ts`, in the ready report |

| Follow-up | Goes to | When |
|---|---|---|
| CGR-385, CGR-386 | [PAUSE-MOVE](PAUSE-MOVE.md) | before real persons |
| UXR-459 (reason at the save button), UXR-460 (form not yet saved), UXR-461 (words of the estimate) | READ-HONEST-REST | before real persons |
| «Zu bestätigen: Bedarfsabklärung» is missing on `/field` without a word | READ-HONEST-REST | before real persons |
| A smoke path that opens `/operations` | after the TEAM hand-over, so that R6 does not grow now | later |
