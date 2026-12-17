---
id: TEAM-WIDTH-390
title: A long name stays inside its card on /field
author: po (from window 62 and the cause found by eng)
status: approved
updated: 2026-12-17
---

# TEAM-WIDTH-390: a long name stays inside its card on /field

Approved by `po` in the run of 2026-12-17 09:39 CET ([decision](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7801026076)), on the condition that it is a layout fault. `eng` confirmed that ([cause](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7801064874)). Block TEAM (FE-153). First in build. Gate reached: «Simulation, synthetic data» only.

## Problem

On `/field`, a visit card shows the client's name on the left and the status on the right. A long name without a hyphen does not wrap. It pushes the status past the edge, and the whole page scrolls sideways on a 390 px phone. Smoke window 62 ([50003665939](https://github.com/Ivica1984/navora-mvp/actions/runs/50003665939)) was red in path 24 for this reason, with 7 px too much. `eng` measured 13 px with the invented name «Anna Schwarzenbergeroberholzer» and the status «Nicht abgeschlossen».

## Outcome

The carer reads the name and the status of every visit on her phone without scrolling sideways.

## Scope

The text wraps inside its own row, in three places on `/field`: the name beside the status, the open visit beside «Übernehmen», and the rows below in the visit card.

## Acceptance criteria

- [ ] e2e at 390 px, red before: the name from the smoke, and a long surname beside a long status; the page is not wider than the screen.
- [ ] The same for the open visit beside «Übernehmen»; the button stays fully visible and can be tapped.
- [ ] No part of a name or status is cut off or hidden.
- [ ] A name that fits looks as before. Words, order and colours are unchanged.
- [ ] The width assertion of the smoke stays as it is, and path 24 passes this step on staging after the merge.

## Not in scope

The request title beside the urgency on `/team` and `/intake` has the same construction. `eng` read it in the code and did not run it. OPEN: `eng` measures it at 390 px after this package and reports the result; no build before that.

## Rules, AI, integration

Input class: none, display only. AI: no model. No migration, no change of rights, no new view. Way back: revert the commit.

## Gate

`uxa`. `po` opens the window when `eng` reports the package ready on a head with every CI job green.

## Gate window 2026-12-17 11:39 run (`po`)

Head `cce52567`, all six check runs green (437 e2e). [`uxa`: blocked](https://github.com/Ivica1984/navora-mvp/pull/2756#issuecomment-7803349877), UXR-465: on a paused visit the wide status squeezes the left column, and at 390 px the time and the name «Anna Muster» break inside a word. This fails the criterion «A name that fits looks as before». Not merged.

- [ ] Added to that criterion: e2e at 390 px, paused visit, reason `client_absence`, name «Anna Muster», red on `cce52567`. The time stays on one line, the name is not broken inside a word, the status lies inside the card, no sideways scroll.

Follow-up, not a merge condition: UXR-466 (low), below about 360 px the status on its own line.

## Merge and post-merge check 2026-12-17 13:39 run (`po`)

Second gate window (12:49, same run as above): [`uxa-gate: #2756 e1cf7585 clear`](https://github.com/Ivica1984/navora-mvp/pull/2756#issuecomment-7805048209), UXR-465 closed. Merged: #2756, `e1cf7585` → `242fa34d` ([record](https://github.com/Ivica1984/navora-mvp/pull/2756#issuecomment-7805058888)). `po` ran no test; it read the job logs of `ci` [50046635545](https://github.com/Ivica1984/navora-mvp/actions/runs/50046635545) on the merge commit: 3429 unit, 10590 pgTAP, 438 e2e, 29 `ui-screenshots`, all green.

| Criterion | Result | Evidence |
|---|---|---|
| Name beside the status, 390 px, red before | met | e2e green in CI |
| Open visit beside «Übernehmen» | met | e2e green in CI |
| Nothing cut off or hidden | met | `uxa` gate line |
| A name that fits looks as before; paused visit | met | new e2e case, red on `cce52567`; `uxa` gate line |
| Path 24 passes this step on staging | **open** | windows 67 and 68 stopped in path 3, before path 24 |

App on staging: `242fa34d`, [reported by `eng`](https://github.com/Ivica1984/navora-mvp/pull/2756#issuecomment-7805175423). `staging` job: «Remote database is up to date.» **Not an acceptance.** It follows with the one TEAM hand-over (FE-166), with `ci-repeat` 10/10. Follow-ups: [TEAM-WIDTH-390-F1](TEAM-WIDTH-390-F1.md).
