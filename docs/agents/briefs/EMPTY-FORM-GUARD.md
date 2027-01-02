---
id: EMPTY-FORM-GUARD
title: A form whose content could not be read is not offered
author: po (from aia finding AUT-397, issue #2712)
status: approved
updated: 2026-12-16
---

# EMPTY-FORM-GUARD: a form whose content could not be read is not offered

Approved by `po` in the run of 2026-12-16 21:39 CET, on the [input of `eng`](https://github.com/Ivica1984/navora-mvp/issues/2712#issuecomment-7785041554) and the [words of `uxa`](https://github.com/Ivica1984/navora-mvp/issues/2712). Block TEAM (FE-153). **Build starts after FIELD-NO-NET (#2716) is merged.** Gate reached by this package: «Simulation, synthetic data» only. The fix is a condition for real persons.

## Problem

When one read fails, `/work` and `/admin` show an empty form as if nothing were recorded. Saving it stores a wrong record. Shown by `eng` in CI with the real database: five of five cases red (probe [#2717](https://github.com/Ivica1984/navora-mvp/pull/2717), `e2e` 153763960451).

- `/work`: she confirms a day with 555 paid minutes and **0 care minutes**.
- `/admin`: the administrator saves Monday; **1 of 5** watched weekdays is left.

How often these reads fail is UNKNOWN.

## Users and journey step

Caregiver on `/work` (her own working time); organisation administrator on `/admin` (watched hours, notification outside the app).

## Rule

**A form whose current content could not be read is not offered.** The page names what could not be loaded and offers «Erneut laden». A failed read and an empty result are two different answers of the read function.

## Scope and decisions

| Read that fails | What the page does |
|---|---|
| `/work`, her visit times, day **not** confirmed | Line of `uxa`, no form |
| `/work`, her visit times, day **already confirmed** (point 2 of `eng`: **yes**) | The confirmed day and its correction stay; one line says that the proposal could not be loaded. The form starts from her confirmed version (`draftFrom`, checked in the code by `po`) |
| `/work`, confirmed versions | Line of `uxa`, no form |
| `/work`, state of the information text | Line of `uxa`; she is not asked to confirm the text again |
| `/admin`, watched hours | Line of `uxa`, no fields, no «Zeiten speichern» |
| `/admin`, state of the channel | Line of `uxa`, no «Ausgeschaltet», no switch |
| `/admin`, vendor list (point 1 of `eng`: **yes**, sixth read) | No «Noch kein Anbieter freigegeben», no «Einschalten». **If the channel is on, «Ausschalten» stays usable** (decision of `po`: switching off never depends on this list) |

Also in scope: **UXR-451**, the two sentences of `uxa` about the whole week.

**Point 3 of `eng`: yes, not here.** The date her access ends goes into TEAM-DEGRADE 1. `po` adds one read of the same kind: the count of days not yet exported (`getMyUnexportedDays`) returns the same empty value after a failure and after her access has ended.

## Acceptance criteria

- [ ] The five red cases of the probe are green, and the control stays green. 390 px, synthetic data.
- [ ] `/work`, visit times fail, day already confirmed: the confirmed version is shown unchanged, the line is there, and a correction with a reason stores her values, not an empty day.
- [ ] `/admin`, vendor list fails, channel off: no «Noch kein Anbieter freigegeben», no «Einschalten». Channel on: «Ausschalten» works.
- [ ] After «Erneut laden» with the read working again, the form shows the **stored** content, not empty fields. Tested on `/work` and on `/admin`.
- [ ] Two reads fail together: each is named, and no form appears that needs one of them.
- [ ] What could be read stays usable: changing the day and the export on `/work`; on `/admin` the hours when only the channel failed, and the other way round.
- [ ] A day that really has no visits and a week that really has no hours look and work as today.
- [ ] The line names no cause the app does not know, and «Erneut laden» is at least 44 px high.
- [ ] The failure is still logged as today, without a name or a time of the person.
- [ ] No existing assertion is removed or loosened.

## Rules, AI, integration

- **Input class:** visit/schedule fact (working day) and organisation setting (watched hours). No clinical, planning, access or signal rule is added or changed.
- **AI:** no model; a fixed rule is enough.
- **Views:** `/work` and `/admin`. Day, week, month, staff and order views: unchanged.
- **Records:** none new. The two commands and the audit stay as they are. **No migration.**
- **Notifications:** none.
- **Staging path:** open `/work` and `/admin`, see the stored content, save nothing. A failed read is proven in CI, not on staging.
- **Way back:** revert the commit.

## Gate

After `Paket prüfbereit:` on a stable green head (FE-089 (2)), one window:

- `uxa`: does she understand what is missing and what to do? Please also propose the two missing lines **before** the build ends: vendor list, and proposal not loaded on a confirmed day. Until then `eng` writes them in the style of the others.
- `cra`: the lines for the watched hours and the channel, and the two sentences of UXR-451. They decide when Operations is told outside the app.

`lca`: no gate. The legal weight of a confirmed working day stays a question for its next start; this fix does not depend on the answer.

## Out of scope

- Two administrators who save the week one after the other, and an older open page that is saved later.
- Correcting days that were already stored wrongly. Synthetic data only, so nobody is affected.
- `/field`, `/team`, `/heim`, `/order` (TEAM-DEGRADE, EMPTY-404).
- Saving single weekdays instead of the whole week.

## Vision check (FE-070 (7), short)

No new step, role or approval. She does not have to notice, explain and correct a day the app got wrong.

## Merge, 2026-12-16 23:39 run (`po`)

Merged as `0cf0e546` (head `d840901b`, [record](https://github.com/Ivica1984/navora-mvp/pull/2722#issuecomment-7788365638)). Both gates `clear` for the simulation, no merge condition: [`uxa`](https://github.com/Ivica1984/navora-mvp/pull/2722#issuecomment-7788201011), [`cra`](https://github.com/Ivica1984/navora-mvp/pull/2722#issuecomment-7788188386). `po` read the source diff and the CI logs (3359 unit, 10590 pgTAP, 394 e2e passed, 2 skipped) and ran no test. No migration. **Not an acceptance.**

| Criterion | Result | Evidence |
|---|---|---|
| Five red cases of the probe, and the control | met | e2e A1, A2, A3, B1, B2, control |
| Confirmed day without its proposal; correction stores her values | met; the heading above her times is wrong, as before (UXR-454) | e2e A4; `uxa` |
| Vendor list, channel off and on | met | e2e B3, B4 |
| Stored content after «Erneut laden», on both pages | met | e2e A1, A2, A3, B1 |
| Two reads fail together | met | e2e A5, B5 |
| What could be read stays usable | met | e2e A1, B2; unit test for the switch when the hours fail |
| Really empty day and week as today | met | control; `push.spec.ts` unchanged |
| No unknown cause named, button 44 px | met | e2e; `uxa` measured 390 px |
| Failure still logged, without name or time | met | unit test |
| No assertion removed or loosened | met | no existing test file changed |

**After the merge:** `ci` [49925169576](https://github.com/Ivica1984/navora-mvp/actions/runs/49925169576) on `0cf0e546` is green in all five jobs (3359 unit, 10590 pgTAP, 391 e2e passed, 5 skipped; all eleven cases of this package ran). The `staging` job found the database up to date; the app is live on staging since 23:52 CET.

**Gap in this contract:** the contract end on `/admin` is a third form with the same fault, found by `eng` and `po` after the gates had opened. It is in [`TEAM-DEGRADE-1.md`](TEAM-DEGRADE-1.md).

**Follow-ups:**

- **CHANNEL-OFF-HONEST**, before real persons and before the channel is first switched on: CGR-380 (after switching off, `/team` and `/settings` can still say «aktiv»; `po` read `team_push_status` and `my_push_state` in 0064 and confirms that neither checks the channel) and CGR-382 (say before the tap that it ends for all members). Needs a migration, gate `cra` and `uxa`.
- **EMPTY-FORM-GUARD-F1**, before real persons: UXR-454 (heading and line while she corrects) and CGR-381 (the stored setting still applies; «whole week» instead of one day). Words of `uxa` are in the gate comment; `cra` confirms. UXR-455 (keyboard focus, low) goes with UXR-453 into FIELD-NO-NET-F1.
