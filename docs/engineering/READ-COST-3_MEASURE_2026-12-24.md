# READ-COST-3 step 1: read-only measure of what drives the `57014` burst (2026-12-24)

Author: `eng`, scheduled run 13:09 Europe/Zurich. Approval: `po` 11:39 (*Active now*, READ-COST-3 step 1). Project: Supabase `navora-staging` (`qpmdryxkktbqqkqpsnkj`) only, read-only (`select` on `pg_stat_statements`, `pg_stat_user_tables`, `pg_stat_user_indexes`, `pg_settings`, `cron.job`, `cron.job_run_details`); nothing written, `yunelora-prod` not touched. Synthetic data only; no person, team or organisation field is quoted.

## What can and cannot be measured now

- `pg_stat_statements` 1.11, `track = top`, **last reset 2026-11-11 10:21 UTC** (project creation), `dealloc` 0. The figures are therefore **cumulative over 43 days**, not the 10:42 to 10:51 window. A per-window share needs two snapshots around a window (below).
- Statement logging is off (`log_min_duration_statement = -1`), so the Postgres log has no per-statement durations.
- The Supabase log query (`edge_logs` per minute for the window) answered once (source counts 10:30 to 11:00 CET: 7,268 edge lines, 166 Postgres lines) and then failed three times with `Bad Gateway`. Per-minute request counts for the burst: **UNKNOWN** (not retried further in this run).
- Host CPU of the database: not readable from here (no Supabase metrics tool for CPU in this session). **UNKNOWN.**

## Findings (IMPLEMENTED = measured; hypotheses are marked)

**F1. The minute jobs slow down in the burst; they do not start it** (measured, `cron.job_run_details`, Europe/Zurich):

| minute | `navora-sig1-signals` s | `navora-bk-c2-lapse` s | `navora-cover1-events` s |
|---|---|---|---|
| 10:36 to 10:42 | 0.6 to 1.4 | 0.0 to 0.2 | 0.1 (10:40) |
| 10:43, 10:44 | 3.9, 3.6 | 0.6, 0.9 | |
| 10:45, 10:46 | 10.5, **18.0** | 0.8, 1.6 | |
| 10:47 to 10:49 | 2.9, 5.2, 3.1 | 0.6 to 0.8 | |
| 10:50 | **24.7** | 3.1 | 3.7 |
| 10:51 to 10:54 | 1.0 to 4.4 | 0.2 to 0.9 | |

The cover job at 10:40 took 0.1 s, before the burst; the signal job is normal at 10:42 and grows with the burst. Reading: the jobs suffer from the burst and then add to it (the signal job at 18 to 25 s overlaps the next minute's run); the cover job is not the trigger. Over 09:22 to 10:03 UTC no job run failed.

**F2. Where the database time goes, cumulative since 11 November** (top 60 statements = 343,310 s; snapshot S0 in [`READ-COST-3_S0_2026-12-24.csv`](READ-COST-3_S0_2026-12-24.csv)):

| statement | calls | total s | share of top 60 | mean ms | block hits per call |
|---|---|---|---|---|---|
| `institution_plan` (/heim) | 137,638 | 59,473 | 17.3 % | 432 | about 8,800 |
| `private.evaluate_all_signals` (minute job) | 50,293 | 57,948 | 16.9 % | 1,152 (max 116,547) | about 12,300 |
| `client_orders` (/order, `/api/order/state`) | 12,083 | 28,191 | 8.2 % | 2,333 | about 73,700 |
| `team_visit_alerts` | 21,742 | 17,267 | 5.0 % | 794 | about 1,100 |
| `my_signals` (two call shapes) | 22,760 | 14,562 | 4.2 % | 640 | |
| `team_order_offers` | 7,888 | 10,435 | 3.0 % | 1,323 | about 36,700 |
| `field_visits`, `field_since_last`, `field_reports`, `field_notes` | 53,397 | 29,466 | 8.6 % | 350 to 855 | |
| smoke host query on `cron.job_run_details` (`postgres`) | 834 | 7,004 | 2.0 % | 8,398 (max 109,987) | |

Many `authenticated` maxima sit just under 8,000 ms: `authenticated` has `statement_timeout = 8s`, so those are the `57014` cancels.

**F3. The cost is per row, not data volume** (measured): the database is 116 MB, `shared_buffers` 224 MB (everything is cached; the block counts are hits, i.e. CPU), and the hot tables are small (`care_visits` about 2,000 rows, `order_takes` 1,365, `partner_requests` 1,887). Yet `order_takes` was sequentially scanned **18.1 million times** (about 24.8 billion row visits), `qual_matrix_versions` (1 row) 80.8 million times, `organization_memberships` (31 rows) 53.8 million times, `institution_staff` (10 rows) 15.6 million times. Hypothesis: correlated per-row access or rule checks inside the read functions (`client_orders` about 74,000 block hits per call on about 2,000 orders); which function issues the `order_takes` scans is **UNKNOWN** (needs a plan reading, step 2).

**F4. `client_orders` is read whole for one order.** `/api/order/state` calls `rpc("client_orders").eq("id", id)`: the function computes every order of the client, then PostgREST filters to one (measured in code, `src/app/api/order/state/route.ts:28`). With smoke orders accumulating (known: FIELD-57014c-C3, probe #2520), each call grows. Hypothesis: one of the burst contributors when the click paths reach the order paths.

**F5. `cron.job_run_details` has no retention**: 108,719 rows since 17 November (19 MB), about 2,900 new rows a day; the smoke host query reads it with mean 8.4 s. Small today, grows without end.

## What this means for the READ-COST-3 design (proposal for `po`, not decided)

1. A read-order or page change alone does not reach the cause (agrees with `po` 11:39). The leading costs are **per-row work inside three read functions** (`institution_plan`, `client_orders`, `team_order_offers`) and the **minute job** (`evaluate_all_signals`), all on a small CPU-bound host.
2. Step 2 (still read-only, next run): `explain` (no `analyze`, no execution) of the inner statements of `client_orders` and `institution_plan` from their STAB-1 source files against `navora-staging`, to name the `order_takes` and `qual_matrix_versions` scans; plus snapshot S1 after the next click-path window, so the burst window gets its own per-statement delta (S1 minus S0, by `queryid`).
3. Candidate designs (to choose after step 2, each a complete `create or replace` from its source file per TESTS 6, guards kept): (a) a one-order read for `/api/order/state` instead of the whole list; (b) set-based access checks (one join per call instead of per row) in the three read functions; (c) a missing index if the plan shows one (`order_takes` by a column that has none). Protection of her own write («Einsatz starten», `po` 11:39): to be measured in S1 whether `start_visit` itself is slow or only waits for CPU.
4. `aia` n2 (per-organisation field on the measure line): not needed for this step; I propose to leave it out of READ-COST-3.
5. Follow-up, not part of READ-COST-3: a retention rule for `cron.job_run_details` (needs its own small contract; touches a Supabase-managed schema).

## Status labels

- IMPLEMENTED: this read-only measure and snapshot S0.
- PLANNED: step 2 (plans, S1 delta), then the contract draft.
- OPEN: which function issues the `order_takes` scans; whether `start_visit` is slow itself.
- UNKNOWN: per-minute request counts and host CPU in the burst.

AI label: no model; fixed rules on synthetic data.
