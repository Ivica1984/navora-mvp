---
id: SMK-SCOPE-DOCS
title: A docs-only merge in the smoke window starts no second click-path run on app code that has already been clicked in that window; the run carries the verdict of the earlier run instead of a new green
author: eng (contract draft, live session with the founder 2026-12-22 17:50, docs/engineering/contract-drafts/SMK-SCOPE-DOCS.md); approved by po 2026-12-26 09:39 with P1 to P4
status: approved
updated: 2026-12-26
---

# SMK-SCOPE-DOCS

**Approved by `po` in the scheduled run of 2026-12-26 09:39 CET**, after READ-COST-3 was merged (`1d8ba3f0`); next package of Block TEAM (FE-153, FE-171), as ordered on 2026-12-25 13:39. The contract is `eng`'s draft [`docs/engineering/contract-drafts/SMK-SCOPE-DOCS.md`](../../engineering/contract-drafts/SMK-SCOPE-DOCS.md): problem, rule 1 to 5, non-goals, tests and gates as written there, with the PO amendments below. Feature code may start now (PO_MERGE_PROCESS §4a (6), FE-138: the running package is merged); `eng` confirms the contract by comment first.

## Problem and benefit (PO)

A docs-only merge in the morning window today starts a full click-path run on app code that was already clicked that morning. The extra run adds database load in the very window in which READ-COST-3 is measured, and its result says nothing new. `po` has kept merge hours by hand since 2026-12-22 (AUT-429). Benefit: one click-path run per app code per window, cleaner S1 figures for READ-COST-3, and no hand-kept merge hours. No change for carers, clients or homes.

## PO amendments (2026-12-26 09:39)

- **P1 (draft open point 1, place):** next package after READ-COST-3. The draft's «before HOMECARE-READ-COST step 2» is history; it now comes before the rest of the TEAM list.
- **P2 (draft open point 2):** **yes**, a carried red verdict is reported as **red** in its own words, never as «not started» and never as green; a carried run never claims `full=yes`.
- **P3 (current code first):** before the first feature commit, `eng` confirms on the PR that the problem still holds on `recovery/main` after `1d8ba3f0` (base rule of STG-SMOKE-1, SMK-WINDOW `full=no`, SMK-MORNING hours). If it no longer holds, `eng` says so and stops; `po` then withdraws the package.
- **P4 (READ-COST-3 window):** a run covered by this rule is **no** window evidence for READ-COST-3 (S1 pair, Q6, Q8): its figures belong to the run it carries. The hand-kept merge hours stay until this package is merged and its first window has run; dropping them is `po`'s decision afterwards (draft rule 5).

## Ready report, gates and residual list

- `Paket prüfbereit:` in the FE-105/FE-095 format on a stable head with all six check runs green.
- **Gate:** **`aia`** alone (is AUT-429's condition kept as written, rules 1 (c) and 2). No `cra` (no product behaviour), no `uxa` (no screen), no `lca`.
- **Residual list fixed** at the draft's rules 1 to 4, its tests (red first, positive, the six negative cases, verdict carry, wiring) and P2 to P4. Findings go to named follow-ups (BK BUILD PHASE (3)); exception only for a documented substantial safety, privacy or function defect.

## Vision check (FE-070 (7), short)

Direct care time, continuity, income, autonomy: unchanged (no product behaviour). Administration: removes a hand-kept merge rule. Safety: a red morning can never turn green by a docs merge; any doubt clicks as today (fail open to run). Scalability: less load on the shared staging database. AI: none; fixed rules. Gate: «Simulation, synthetic data».

## Evidence (filled at review)

| Criterion | Result | Evidence |
|---|---|---|
| | | |

`po` runs no test locally; evidence is read from CI job logs.
