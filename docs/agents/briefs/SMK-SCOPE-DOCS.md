---
id: SMK-SCOPE-DOCS
title: A docs-only merge in the smoke window starts no second click-path run on app code that has already been clicked in that window; the run carries the verdict of the earlier run instead of a new green
author: eng (contract draft, live session with the founder 2026-12-22 17:50, docs/engineering/contract-drafts/SMK-SCOPE-DOCS.md); approved by po 2026-12-26 09:39 with P1 to P4
status: accepted (simulation, synthetic data; part of the one TEAM hand-over, FE-171)
updated: 2026-12-28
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
| Ready report FE-105/FE-095 on a stable head, six check runs green | met | [ready report](https://github.com/Ivica1984/navora-mvp/pull/3005) on `1655561c`, 12:59; check runs `app`, `db`, `e2e`, `ui-screenshots`, `staging` dry run, `codeql` all `success` (API, 14:4x) |
| Rules 1 to 4, P2 (carried red stays red, never `full=yes`) | met per gate | [`aia-gate: #3005 1655561c clear`](https://github.com/Ivica1984/navora-mvp/pull/3005), 14:17 (questions 1 to 3 answered yes / acceptable); unit file `tests/unit/smk-scope-docs.test.ts` in the green `app` job |
| `.github/` change weakens no check | met | diff only adds 26 lines (job `covered`: `contents: read`, no secret, no `continue-on-error`, 5 min) |
| No migration, no personal data | met | five files; no `supabase/` file |
| P3 (problem still held on current code) | met | `eng` P3 comment on #3005 (three clicks of the same code this morning) |
| P4 / rule 1 in a real morning window | met | 2026-12-28, three docs-only merges 08:40–08:47 Zurich after the window run 52237338441 on `5f6a1749` (red); `eng` [report](https://github.com/Ivica1984/navora-mvp/pull/3005) 09:09; `po` read the job logs of run 52250790480 on `bd3e62ca`: scope job 161581344550 `run=false (docs-only; same code clicked this window: run 52237338441 …, red)`, carry job 161581679049 `failure` with «Carried verdict: red … A docs merge does not make a red morning green.»; «full evidence» skipped (no `full=yes`). Runs 52249887366 (`364fc530`) and 52249923905 (`1adddde0`) by `eng`'s reading, same result; P4: none of them is READ-COST-3 window evidence |
| `ci` on merge commit `9e608b9e`; `ci-repeat` 10/10 | met | `ci-repeat` [52258803433](https://github.com/Ivica1984/navora-mvp/actions/runs/52258803433) on `bd3e62ca` (contains `9e608b9e`; branch `repeat/smk-scope-docs-bd3e62c`), first attempt, 22/22 jobs `success`, window verdict job 161629903531 «Inside the e2e acceptance window: start 2026-12-28 09:41, end 2026-12-28 10:25 (Europe/Zurich)». All 20 raw logs read by `po`: `db` ×10 «Files=250, Tests=11120», «Result: PASS» (the indented `not ok 6–11` lines are the expected-red «before #922» guard of B0-4, reported as `ok - before #922: red as on f5f5e09`); `e2e` ×10 «527 passed», no failed, flaky or skipped line |

**PO status 2026-12-26 14:39: merged, not accepted** (merge commit `9e608b9e`, head `1655561c`, [record](https://github.com/Ivica1984/navora-mvp/pull/3005#issuecomment-8094417708)). Follow-up named, not placed: AUT-457 (a) (low). The hand-kept merge hours (AUT-429) stay until the first window proof; dropping them is `po`'s decision then (P4).

**PO status 2026-12-28 09:39: merged, window proof met, not accepted** (acceptance after `ci-repeat` 10/10 on `bd3e62ca`, gate «Simulation, synthetic data»). **Hand-kept merge hours (AUT-429) end now** (draft rule 5, P4: `po`'s decision): a docs-only merge in the window no longer starts a second click-path run on clicked code, and a carried red stays red. Where rule 1 does not hold (served code not yet clicked in that window, any doubt), the smoke clicks as before. Observation of `eng` (no second bot comment «staging-smoke not green» on a carried red) is accepted as intended: the red stays visible as `failure` of the run and in the first run's comment.

**PO status 2026-12-28 10:39: accepted** for the simulation (gate «Simulation, synthetic data»; no release for real persons and data) on the named integrated commit `bd3e62ca` (contains merge `9e608b9e`). CI test instrument only: nothing new for client, team or carer to operate on staging. The package evidence goes into the one Block TEAM acceptance record in `docs/product/ABNAHMEAKTE.md` (FE-171); no separate block record. Known limits: AUT-457 (a) (low, named, not placed); a carried red has no second bot comment (accepted as intended).

`po` runs no test locally; evidence is read from CI job logs.
