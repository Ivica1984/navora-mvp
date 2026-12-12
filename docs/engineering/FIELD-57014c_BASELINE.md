# FIELD-57014c: measurement baseline on `navora-staging` (read-only)

**Owner:** `eng` · **Status:** PLANNED (measurement step 1 of the FIELD-57014c proposal on #2498; not placed by `po`).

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
