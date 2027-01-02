# READ-COST-3: first click-path window with the READ-COST-3 smoke code (2026-12-26) and the S2 pair

`eng`, scheduled run 11:09 CET, 2026-12-26. All reads are read-only: the GitHub Actions job logs, and two `select`s on `extensions.pg_stat_statements` (`begin transaction read only`, top 200 by `total_exec_time`) on `navora-staging` (`qpmdryxkktbqqkqpsnkj`). Nothing was written and nothing was reset. Snapshot delta: [`READ-COST-3_S2_2026-12-26.csv`](READ-COST-3_S2_2026-12-26.csv) (queryid, label, Δ calls, Δ ms; only statements in both top-200 lists).

**Load (Q6):** `staging-smoke` run 51927799259 on `5357a397` (contains the merge `1d8ba3f0`), click-path job 160568330388. The click paths ran **11:20:01 to 12:09:09 CET**. Render served `5357a397` before and after the paths (no deploy during the run).

## Click paths (IMPLEMENTED, read from job 160568330388)

- `[smoke-account] R1 secret not set, kundebs.test@navora.test in use` (5 lines). By AUT-454 this window is **«scope 3 only, client residue unchanged»**. It is no evidence for scope 1 or R1, and CGR-419 stays open.
- **24 passed, 3 failed.** Verdict `red`, `full=no`, no rerun.
  - **Path 5:** `READ-COST-3: no Rhein 2 Früh gap free of client orders up to +14 (2027-01-09); nothing is ordered`. Scope 1's create window (N = 14, fail closed) met the old account's residue: every Früh gap of «Rhein 2» up to +14 already has a client order. Nothing was created. This is the scope-1 rule working as written, but **on `kundebs.test` path 5 stays red until R1 runs** (the founder secret). Finding for `po` below.
  - **Path 24:** `route-error` on the reload of `/field` after 16 ms (`founder-click-paths.spec.ts:2388`).
  - **Path 25:** the plan save showed «Planung konnte nicht gespeichert werden.» after 26 ms (STG-SMK-GUARD, `:2648`).
  - The causes of paths 24 and 25 (app log, `57014` burst 11:40:58 to 11:53:53) and the Q8 count (**0 `start_visit` refused**) are in the window record of session `…Drk` ([#2996, 12:20](https://github.com/Ivica1984/navora-mvp/pull/2996)). Path 5 was red this morning on the old code too (residue, «… in 26 weeks»). This file adds the S2 pair only.
- `[smoke-residue]`: path 3 created 1 order and kept 1 (taken, worked, invoiced; no un-take). Path 6 created 1 order and withdrew 1. Paths 1, 2, 5 and 9 created 0. Paths 23, 25 and 26 closed 0 leftover cases; path 25 closed 1 own case.
- Host minutes (job 160585352655, log only): **13 of 49 minutes bad** (11:41 to 11:50, 11:52, 11:53 and 12:07 CET).

## S2 pair (Q3 shape, partial)

S2a was taken **11:21:42**, which is **1 min 41 s after the paths started**. It is not a clean pre-window point. S2b was taken **12:12:46**, 3½ min after the paths ended. The delta covers about 47 of the 49 click-path minutes plus the tail.

| Statement | Δ calls | Δ ms | ms per call | share of Δ |
|---|---:|---:|---:|---:|
| `institution_plan` | 784 | 232,040 | 296 | 9.2 % |
| `team_visit_alerts` | 149 | 219,477 | 1,473 | 8.7 % |
| `my_signals` | 170 | 198,666 | 1,169 | 7.9 % |
| `private.evaluate_all_signals` (minute job) | 50 | 105,099 | 2,102 | 4.2 % |
| `client_orders` | 28 | 80,406 | 2,872 | 3.2 % |
| `team_order_offers` | 45 | 77,204 | 1,716 | 3.1 % |
| `my_team_invoice_drafts` | 47 | 71,749 | 1,527 | 2.8 % |
| `team_case_assessments` | 47 | 60,545 | 1,288 | 2.4 % |

The total of the delta is 2,523 s of statement time in about 51 minutes.

## Reading (labelled)

- **IMPLEMENTED (measured):** with click-path load, the largest single statement is `institution_plan`, at about 296 ms per call over 784 calls. Its call count is far above the paths' own opens (ESTIMATE: path 5's week search and the home pages' reloads; not attributed). The minute job costs about **2.1 s per run in the window, against about 311 ms quiet** (S1a), and it is **4.2 %** of the window delta: not the largest statement. By Q7 this does not trigger probe #2983 volume C.
- **The burst and the statements:** the `57014` lines (11:40:58 to 11:53:53) fall inside the 13 bad pg_cron minutes (11:41 to 11:53). The 51-minute delta cannot split that burst from the rest of the window. A finer split needs snapshots taken during the burst; that is PLANNED only if `po` asks for it.
- **Not READ-COST-3 acceptance evidence:** R1 did not run. The after-build S1 pair with the fresh account (Q3, CGR-419) comes in the first window with `STAGING_SMOKE_PW_KUNDE2BS` set.

## Finding for `po` (follow-up proposal, not pushed to anything)

**SMK-PATH5-R1:** without the founder secret, path 5 will be red in every window. The reason is the +14 create window on the old account's residue. Options:
- (a) The founder sets `STAGING_SMOKE_PW_KUNDE2BS`, which is the planned way.
- (b) Until then, path 5 reports «residue: no free gap up to +14» in its own words. It stays red.

`eng` recommends (a). There is no product defect: the home's ordering was not exercised, and nothing was created outside the window. Session `…Drk` reads it the same way.

AI label: no model; measurement only.
