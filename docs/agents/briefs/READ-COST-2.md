---
id: READ-COST-2
title: One page open of /field or /team no longer fills the database pool by itself; the same reads run a bounded number at a time, the safety reads first, with the same rows, words and per-read fallbacks
author: eng (contract draft, scheduled run 2026-12-23 09:09, docs/engineering/contract-drafts/READ-COST-2.md, merged with #2940 as 45e61ce4); approved by po 2026-12-23 09:39 with P1 to P6
status: approved
updated: 2026-12-23
---

# READ-COST-2

**Approved by `po` in the scheduled run of 2026-12-23 09:39 CET, option 2 of the draft (bounded parallelism, safety reads first), with the amendments P1 to P6 below.** Block TEAM (FE-153, FE-171), follow-up of HOMECARE-READ-COST (M4, N4, N6); founder order of 2026-12-22 on [#2923](https://github.com/Ivica1984/navora-mvp/issues/2923) (`eng` drafts each contract, `po` approves before any build). The draft of `eng` is [`docs/engineering/contract-drafts/READ-COST-2.md`](../../engineering/contract-drafts/READ-COST-2.md); its sections «Facts», «Scope (option 2)», «Non-goals», «Tests», «Measures» and «Gates» are the contract. Where an amendment and the draft differ, the amendment holds. AI label: no model; fixed rules on synthetic data.

## Problem and benefit (PO)

`/field` starts about 23 database requests at once, `/team` 17; PostgREST on `navora-staging` keeps 11 connections. In the step-1 window every home-care read was fast in a quiet minute (`eng` 09:10 to 09:12: at most about half its window mean, most a tenth or less), so the stall is a queue, not a slow plan (AUT-430 (1), AUT-436). One page open fills the pool; a second click path in the same minute waits until a read hits 8 s and her page says «konnte nicht geladen werden» (`57014`). Benefit: a carer at the door gets her day, a second carer in the same minute too (value order 1 and 2); no paid plan (FE-169), no central step, nothing she has to do.

## PO amendments (2026-12-23 09:39)

- **P1 (option and K):** option 2 approved: a helper `boundedAll(tasks, K)` in `src/lib/` without a new dependency, used by the `/field` and `/team` loaders; *K* = 4 as a named constant with a unit test. *K* changes only with `po`'s word after a measured window (pool samples, kit §2). Option 1 (one combined «my day» read) stays rejected for the reason in the draft: one failed part would take her whole day away again and undo the per-read fallbacks of FIELD-DEGRADE-1, FIELD-DEGRADE-1-F1, TEAM-DEGRADE 1 and 2 and SIGNAL-READ-LIMIT. The PO challenge of 08:39 (a single «my day» read) is withdrawn for this package; it returns only as a design that keeps a fallback per part. Option 3 (streaming) and option 4 (writes out of the page open, AUT-431, signal evaluation) are not in this package.
- **P2 (no read waits longer than today because of the queue):** a read's own time limit starts when that read starts, not when it is queued; a read never shows «unavailable» only because it waited for a slot. One negative unit test proves it (a slow first wave, a queued read that answers in time, its result is kept). Every read still runs on every open; none is dropped, skipped or cached.
- **P3 (safety-first group):** the first wave as proposed by `eng` (`/field`: `field_visits`, `field_safety_alerts`, `field_door_notes`, `my_signals`, `team_visit_alerts`; `/team`: `team_visit_alerts`, `my_signals`, the case list) is a technical start order, not a clinical rule; today every read starts at once, so no read starts later than its fallback allows under P2. Whether the group is right («what must never wait behind a list of offers») is asked of `cra` at the gate; `po` sets no clinical rule here (D-27).
- **P4 (placement):** READ-COST-2 is the one package in build now (HOMECARE-READ-COST N6). Step 2 is re-measured with the N2 method in the first smoke window after this merge. ADR-290 is drafted with the PR (choice, before and after, way back: `Promise.all` again, one file per page, no data effect).
- **P5 (ready report and gates):** `Paket prüfbereit:` in the FE-105/FE-095 format on a stable head with all six check runs green. Gates **`aia`** (load design: is *K* = 4 right; does the order hold when data grow; extra time on a quiet host from the CI e2e timings; what a read that hangs to its limit does to the other slots) and **`cra`** (P3). No `uxa`: no word, screen or order of what she sees changes; the page renders once, complete, as today.
- **P6 (claims and residual list):** «`57014` gone» is claimed only from the log of the first window after the merge (paths 23 to 26, step-1 snapshot and pool samples); one green window is evidence for this package, not the TEAM hand-over (FE-171). The residual list is fixed at P1 to P6 and the draft's tests; findings go to named follow-ups (BK BUILD PHASE (3)). Named, not placed: `institution_plan`, `client_orders` (STAB1-F5 (a)); AUT-431 with the per-call signal evaluation after the `cra` freshness answer (FE-165 (d)); streaming (option 3, needs `uxa`).

## Vision check (FE-070 (7), short)

More direct care time: her day loads at the door instead of a timeout (shown today only by the smoke, Phase A). Continuity: the same rows, signals and lists, nothing dropped (P2). Income and team autonomy: no paid plan, no central step. Administration: none added. Safety: no rule changed; start order checked by `cra`; every per-read fallback kept. Scalability: the pool load per open is bounded instead of growing with each new read. AI: none; fixed rules on synthetic data. Gate: «Simulation, synthetic data».

## Evidence (filled at review)

| Criterion | Result | Evidence |
|---|---|---|
| Red unit first (in flight > *K* on today's code) | OPEN | |
| Limiter unit tests (order, ≤ *K*, isolation, safety first, *K* = 1, *K* > n) | OPEN | |
| P2 negative test (queued read not «unavailable» for waiting) | OPEN | |
| Regression e2e (FIELD-DEGRADE-1, -F1, TEAM-DEGRADE, SIGNAL-READ-LIMIT, SAVED-SAID) and AUT-415 guard | OPEN | |
| Gates `aia`, `cra` | OPEN | |
| First window after merge (`57014`, pool samples) | OPEN | |

PO did not run tests locally; evidence comes from CI job logs.
