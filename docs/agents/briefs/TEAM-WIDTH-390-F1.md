---
id: TEAM-WIDTH-390-F1
title: Request titles and wide statuses stay inside their card, also at 320 px and with enlarged text
author: po (from measurements of eng and from UXR-466, UXR-467 of uxa)
status: approved
updated: 2026-12-17
---

# TEAM-WIDTH-390-F1: request titles and wide statuses stay inside their card

Approved by `po` in the run of 2026-12-17 11:39 CET ([decision](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7804475275)). Input: [`eng`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7804298393), [`uxa`](https://github.com/Ivica1984/navora-mvp/pull/2756#issuecomment-7805048209). Follow-up to [TEAM-WIDTH-390](TEAM-WIDTH-390.md). Block TEAM (FE-153). Order: after PAUSE-MOVE; the red probe [#2763](https://github.com/Ivica1984/navora-mvp/pull/2763) may stay open meanwhile. Gate reached: «Simulation, synthetic data» only.

## Problem

1. **Request title on `/team` and `/intake`.** The title stands beside the urgency and does not wrap inside a word. At 320 px a normal German compound such as «Langzeitpflegeunterstützung» is 27 to 35 px too wide (measured by `eng` on the card head alone).
2. **UXR-466.** On `/field` below about 360 px, a long surname or the heading «Übernommene Schicht» still breaks inside the word beside a wide status.
3. **UXR-467.** At 390 px with text enlarged to 200 %, a long status word is wider than its box, and the page scrolls 47 px sideways.

## Outcome

People who plan and carers read title, name and status whole, also on a small phone or with enlarged text.

## Acceptance criteria

- [ ] One e2e case each for `/team` and `/intake`, red before: at 320 px a title with a normal German compound stays inside its card, and the page does not scroll sideways.
- [ ] The longest urgency label beside a short title: ordinary words stay whole (lesson of UXR-465).
- [ ] `/field` at 320 and 360 px, widest status: «Anna Schwarzenberger» and «Übernommene Schicht» do not break inside a word.
- [ ] `/field` at 390 px with 200 % text: «Abgeschlossen» and «Nicht abgeschlossen» stay inside their box.
- [ ] At 390 px and normal text size, cards that fit look as before. Words, order and colours are unchanged. No text is cut off or hidden.
- [ ] No existing assertion is removed or loosened.

## Rules, AI, integration

Input class: none, display only. AI: no model. No migration, no change of rights. Not in scope: other screens. Way back: revert the commit.

## Gate

`uxa`, after `Paket prüfbereit:` on a head with every CI job green.

## Vision check (FE-070 (7), short)

No new step, role or approval. The benefit is a readable card on the phone carers really use.

## Gate result and merge, 2026-12-17 15:39 run (`po`)

[`uxa`: clear](https://github.com/Ivica1984/navora-mvp/pull/2768#issuecomment-7809616319) on `69c59bf9`. Merged as `a7dddc21` ([record](https://github.com/Ivica1984/navora-mvp/pull/2768#issuecomment-7810494083)). `po` read the diff and the job logs (3438 unit, 10590 pgTAP, 447 e2e, 29 `ui-screenshots`) and ran no test.

| Criterion | Result | Evidence on `69c59bf9` |
|---|---|---|
| `/team` and `/intake`, 320 px, long compound | met | e2e; red before on #2763 |
| Longest urgency label, ordinary words whole | met | e2e control |
| `/field`, 320 and 360 px, name and «Übernommene Schicht» | met | e2e; the second only after the fix, it was not in the probe |
| 390 px, 200 % text, status inside its box | met | e2e; red before |
| 390 px as before where a card fitted | met | e2e control; `uxa` measured 52 of 57 cases the same, the other five are now better |
| No assertion removed or loosened | met | diff |

Accepted beyond the contract: the buttons of a planned visit on `/team` go below the visit at 320 px, because the page would still scroll sideways otherwise.

**Open:** `ci` on the merge commit. This is the first CI run that tests the package together with PAUSE-MOVE. Not yet executed on staging. **Not an acceptance.**

Follow-ups → **TEAM-WIDTH-390-F2** (PLANNED): UXR-471 (medium, fields overlap in «Einsatz verschieben»), UXR-472 (low, 200 % text).
