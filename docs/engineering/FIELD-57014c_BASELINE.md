# FIELD-57014c: measurement baseline on `navora-staging` (read-only)

**Owner:** `eng` · **Status:** step 1 placed by `po` (2026-12-12 18:39, *Active now*); interim window measurement IMPLEMENTED in §1 below, full-window delta IMPLEMENTED (§1.4).

**Founder frame (live to `eng`, 2026-12-12 ca. 18:25 Europe/Zurich):** «Lösen erst ohne zusätzliche Kosten». The `57014` saturation is solved first without a larger staging plan or other extra cost. This was relayed to `po` for recording.

## How the measurement works
- The baseline below is a snapshot of `extensions.pg_stat_statements` taken on 2026-12-12 at 17:23:37 UTC. The counters are cumulative since 2026-11-11 10:21 UTC.
- After the next complete `staging-smoke` run, `eng` takes the same query again. The difference per `queryid` (calls and total time) is the load of that window: the smoke run plus the cron jobs plus any other use. `cron.job_run_details` for the same window is read alongside it.
- Nothing is reset and nothing is written on staging (`select` only).

## Baseline (top 25 by total time)

| queryid | statement (shortened) | calls | total ms |
|---|---|---|---|
| -5492699867608500038 | `institution_plan(p_institution_id, p_from, p_to)` | 86471 | 42008168 |
| -7909400173729628112 | `private.evaluate_all_signals()` (cron, every minute) | 34318 | 35320438 |
| -4058851763844936314 | `client_orders()` | 8723 | 19455443 |
| 6675634791933773915 | `team_visit_alerts()` | 13979 | 9664307 |
| 3313080526679579880 | `team_order_offers()` | 5375 | 7064262 |
| -1259149579962845755 | `p_date` RPC (a) | 7206 | 6735852 |
| -8011534293426134680 | `team_case_assessments()` | 14168 | 4324295 |
| -5515646405694840370 | `client_order_counts()` | 2508 | 4318216 |
| -2015647772997313483 | `p_date` RPC (b) | 8715 | 4218754 |
| 2393490783837315427 | `my_signals()` (variant 1) | 7317 | 3814354 |
| 6917436005408515654 | `p_date` RPC (c) | 8758 | 3420302 |
| -7530907181779844127 | `my_signals()` (variant 2) | 7148 | 3396368 |
| 8558956257804533729 | `p_order_id, p_team_id` RPC | 30287 | 3232654 |
| -5760495366174748663 | `p_date` RPC (d) | 8756 | 3045254 |
| 2494782140974483006 | `my_team_invoice_drafts()` | 5382 | 2915595 |
| -1533960763531585736 | `private.lapse_unacknowledged_takes()` (cron, every minute) | 34309 | 2099323 |
| -1396395121907001929 | `insert into cron.job_run_details` | 73074 | 2015378 |
| 1132097066403027774 | `my_institutions()` | 161503 | 1931522 |
| 7849107451934506051 | `p_date` RPC (e) | 8760 | 1917789 |
| -5945856867575651966 | `p_date` RPC (f) | 8762 | 1883444 |
| -5118221479680771070 | `my_client_accounts()` | 97435 | 1801554 |
| -3295936032475595004 | `p_mo…` RPC | 5551 | 1745382 |
| -6103741403935061317 | `p_date` RPC (g) | 8763 | 1654894 |
| 6179473817448855973 | `my_access_state()` | 83693 | 1574510 |
| -8593775411996742165 | `p_date` RPC (h) | 8762 | 1491797 |

The `p_date` RPCs are not yet mapped to function names. Mapping them by `queryid` and full query text is part of the delta step.

## Cost-free levers to check (OPEN; each needs placement by `po`, and the clinical or `cra` gates where named)
1. **`institution_plan`:** query plan and indexes. Whole-file `create or replace` (TESTS 6), with an equality pgTAP against the frozen copy.
2. **`evaluate_all_signals()`:** cost per run, and only work that is due. The cadence of a care signal is a clinical and timing question; changing it is not decided by `eng` (CRON-CADENCE, `cra` classification and, where relevant, clinical).
3. **`/field` day reads** (`field_visits()` and side loads).
4. **Synthetic test-data growth from aborted smoke paths** (STG-SMK-GROWTH): cleanup within the existing rules.
5. **Render build filter for docs-only merges** (founder option, OPEN since 2026-11-27): a settings change with no plan cost; it avoids instance swaps during a smoke run.

## Step 1: window measurement (2026-12-12, `eng` scheduled run 19:09; read-only)

**Status:** IMPLEMENTED. Interim snapshot in 1.2; the full-window delta over the whole of `staging-smoke` 49005213215 is in 1.4.

Everything below is `select` only, or `explain analyze` inside `begin read only … rollback` as a synthetic smoke user. Nothing was written on `navora-staging`. `yunelora-prod` was not touched.

### 1.1 The `p_date` RPCs, mapped by `queryid`

| queryid | function | mean ms (cumulative) |
|---|---|---|
| -1259149579962845755 | `field_visits(p_date)` | 935 |
| -2015647772997313483 | `field_since_last(p_date)` | 485 |
| 6917436005408515654 | `field_notes(p_date)` | 391 |
| -5760495366174748663 | `field_reports(p_date)` | 348 |
| 7849107451934506051 | `field_door_notes(p_date)` | 219 |
| -5945856867575651966 | `field_quality(p_date)` | 215 |
| -6103741403935061317 | `field_safety_alerts(p_date)` | 189 |
| -8593775411996742165 | `field_visit_status_notes(p_date)` | 171 |
| 8558956257804533729 | `order_take_candidates(p_order_id, p_team_id)` | 106 |
| -3295936032475595004 | `billing_preview(p_month)` | 315 |

All eight `p_date` reads belong to one `/field` page load. Together they cost about **2.9 s of database time per load** (cumulative means).

### 1.2 Interim delta: baseline 17:23:37 UTC → 18:10:08 UTC (46.5 min; smoke running from 17:41)

| statement | calls | ms in window | ms per call |
|---|---|---|---|
| `client_orders()` | 25 | 86 133 | 3 445 |
| `institution_plan(…)` | 183 | 79 708 | 436 |
| **8 `/field` day reads together** | 8 × 20 | 84 001 | 525 avg |
| `client_order_counts()` | 25 | 52 475 | 2 099 |
| `team_visit_alerts()` | 33 | 23 496 | 712 |
| `team_case_assessments()` | 33 | 22 833 | 692 |
| `team_order_offers()` | 13 | 22 200 | 1 708 |
| `my_signals()` (variant 1) | 34 | 22 140 | 651 |
| `private.evaluate_all_signals()` (cron) | 47 | 21 024 | 447 |
| `order_take_candidates(…)` | 257 | 11 509 | 45 |
| `my_team_invoice_drafts()` | 13 | 9 685 | 745 |
| `billing_preview(p_month)` | 13 | 7 137 | 549 |
| `my_institutions()` | 337 | 5 783 | 17 |
| `my_client_accounts()` | 211 | 5 030 | 24 |
| `my_access_state()` | 174 | 3 652 | 21 |
| `private.lapse_unacknowledged_takes()` (cron) | 47 | 2 788 | 59 |

`cron.job_run_details` in the same window: `navora-sig1-signals` 47 × succeeded (avg 0.46 s, max 3.48 s); `navora-bk-c2-lapse` 47 × succeeded (avg 0.07 s); `navora-cover1-events` 5 × succeeded. **No «job startup timeout» in this window.**

Reading (interim, not yet the whole smoke): the client order reads (`client_orders()` and `client_order_counts()`, 139 s) and the `/field` day reads (84 s) lead, before `institution_plan` (80 s). The signal job is **not** a leading cost in this daytime window (21 s). The cumulative ranking of the baseline (since 2026-11-11, nights included) therefore does not describe the smoke window.

### 1.3 Root cause measured per call (deterministic counts with `pg_stat_xact_user_functions`, synthetic users)

**(A) The LEAVE1 access check is re-run for every row, inside each row helper.**
- `private.is_org_member(org)`, `private.is_team_member(team)` and `private.is_client_member(acc)` each end with `not private.access_ended(auth.uid())`. In the RLS policies (`scoped_read`, `team_scoped_read`, `team_members_read`, …) these helpers take a row column as argument. They are `security definer` SQL functions, so the planner cannot inline them or hoist the access check. `access_ended` therefore runs once per row and per helper.
- The same check already runs **once per query** through the restrictive policy `leave1_access_open` (`not (select private.access_ended((select auth.uid())))`, an InitPlan). It is on 74 tables. Inside RLS the helper's own check adds nothing to the answer on those tables; it only adds cost.
- Measured, nurse `pflegebs.test` (synthetic), the 8 `/field` reads for today in one transaction: about 930 ms, of which **`private.access_ended` 745 calls = 604 ms (about 65 %)**. `private.now()` alone was called 2 852 times.
- `field_visits(today)` alone, 21 rows: 757 ms; `access_ended` 408 calls = 355 ms; `is_org_member` 190 calls, `is_team_member` 190 calls.
- Policies that use a row helper: 53 policies on 51 tables; 4 of these tables have **no** `leave1_access_open` policy (they must keep the checking helper).

**(B) `client_order_counts()` still checks membership per order.** It calls `private.is_client_member(p.client_account_id)` for every order row (1 408 calls = 1 004 ms of 1 044 ms, client `…09e8`, synthetic). `client_orders()` was changed to read the caller's accounts once in FIELD-57014b R2 (1); the counts function was not.

**(C) `client_orders()` cost grows with the synthetic order count.** One call evaluates `private.order_client_state` for 1 407 orders (2 083 ms; `order_member_step` 854 calls). The smoke client account `…03c1` holds **1 406 orders, 1 134 of them upcoming**. The smoke creates about 40–150 orders a day with start dates spread up to 2030, so «upcoming» never ages out. This is STG-SMK-GROWTH. It is a test-data effect; with real use, a client account would not grow this way.

**(D) `institution_plan` and `evaluate_all_signals()`:** not yet analysed per call in this run. Their window share is in 1.2.

### 1.4 Full-window delta: baseline 17:23:37 UTC → 18:35:19 UTC (71.7 min; contains the whole smoke 49005213215, 17:41–18:33)

Smoke 49005213215 on `f274b117` (job 150731198884): **red**, 22 passed, path 23 ✘ at «Assistenzeinsatz: the planned visit is in her day» (spec line 1925, card not found within 20 s), paths 24–26 not run, `full=no`, `rerun=none`. Render app log (`navora-staging`, instance `…-php98`): `team.visit_alerts_unavailable` `57014` at 18:32:32.520 UTC and `field.since_last_load_failed` `57014` at 18:32:33.155 UTC, inside the 20 s wait of the failed step. **STG-DB-57014 class, CONFIRMED by the log.** This is the fourth path-23 red in a row on 2026-12-12.

Share of the 25 baseline statements (total 1 128 s of database time in the window; statements outside the baseline top 25 are not counted):

| statement | calls | ms in window | ms per call | share |
|---|---|---|---|---|
| `institution_plan(…)` | 757 | 237 423 | 314 | 21.0 % |
| `client_orders()` | 48 | 151 876 | 3 164 | 13.5 % |
| `client_order_counts()` | 48 | 93 024 | 1 938 | 8.2 % |
| `order_take_candidates(…)` | 617 | 71 983 | 117 | 6.4 % |
| `team_order_offers()` | 32 | 60 874 | 1 902 | 5.4 % |
| `my_signals()` (v1) | 81 | 56 243 | 694 | 5.0 % |
| `team_visit_alerts()` | 75 | 54 835 | 731 | 4.9 % |
| `team_case_assessments()` | 76 | 52 859 | 696 | 4.7 % |
| `private.evaluate_all_signals()` (cron) | 72 | 50 936 | 707 | 4.5 % |
| `field_visits(p_date)` | 44 | 50 401 | 1 145 | 4.5 % |
| `field_since_last(p_date)` | 43 | 36 172 | 841 | 3.2 % |
| `my_team_invoice_drafts()` | 32 | 24 130 | 754 | 2.1 % |
| `my_institutions()` | 1 348 | 23 304 | 17 | 2.1 % |
| other 6 `/field` day reads | 6 × 44 | 101 728 | 385 avg | 9.0 % |
| `billing_preview`, `my_access_state`, `my_client_accounts`, `lapse_unacknowledged_takes` (cron), cron insert | — | 62 526 | — | 5.5 % |

Grouped: **8 `/field` day reads 188 s (16.7 %)**; **client order reads 245 s (21.7 %)**; **team reads (alerts, assessments, offers, signals) 225 s (19.9 %)**; `institution_plan` 237 s (21.0 %); signal job 51 s (4.5 %).

### 1.5 Per-call root cause of the two largest groups (read-only, synthetic users)

**(E) Order cover state per order.** `private.order_client_state` → `private.order_cover` → `private.order_member_step` runs once per order (and per candidate member). It is shared by `institution_plan`, `client_orders()` and `team_order_offers()`:
- `institution_plan` (home `c04ccf7e…`, 14 days, lead `…09e8`): 4 316 ms; `order_client_state` 271 calls = 3 890 ms; `order_member_step` 253 calls = 3 595 ms (about 14 ms each; `qual_evidence_state`, `qual_cell_for_client`, `visit_interval` below it).
- `team_order_offers()` (nurse `…09e6`): 2 254 ms; `order_member_step` 632 calls = 1 996 ms.
- `client_orders()`: 2 083 ms for 1 407 orders (§1.3 C).

These three are about **40 % of the window**. The cost grows with the number of synthetic smoke orders (§1.3 C). The step computes qualification and activity facts, so changing it touches the hard qualification limits; any rewrite must be output-identical and has its own gate.

**(A) LEAVE1 check per row** (§1.3 A) is confirmed in the team reads too: the four team reads (alerts, assessments, offers, signals) in one transaction: `access_ended` 822 calls = 700 ms.
