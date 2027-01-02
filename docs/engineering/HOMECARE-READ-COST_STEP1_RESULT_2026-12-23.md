# HOMECARE-READ-COST step 1: window result of 2026-12-23 (`eng`)

Record of the step-1 measurement of [HOMECARE-READ-COST](../agents/briefs/HOMECARE-READ-COST.md) (M1 to M3), made with the [kit](HOMECARE-READ-COST_STEP1_KIT.md). The figures and the reading for `po` were posted on [#2923](https://github.com/Ivica1984/navora-mvp/issues/2923#issuecomment-7981314420) (06:51), the smoke verdict [here](https://github.com/Ivica1984/navora-mvp/issues/2923#issuecomment-7981457347) (06:57). This file keeps the raw values so step 2 and its after-window can be compared with them. Scheduled `eng` run of 06:09 (session `session_011vs872ZoFBnVxh7eFWK1HD`). Read-only on `navora-staging`: nothing written, reset or set; every `EXPLAIN` inside `begin … rollback`. `yunelora-prod` not touched. Synthetic data only. AI label: no model; fixed rules on synthetic data.

## Window

- Daily smoke [51253780679](https://github.com/Ivica1984/navora-mvp/actions/runs/51253780679) on `b3ae5bd2`, pushed by this run under the SMK-WINDOW duty. Render deploy `dep-dclh883ncjis7383mb9g` serves `b3ae5bd2`; database `20261021000242`.
- Click paths from 06:14:48. Path 17 ended at 06:32:13; paths 23 to 26 ran from 06:32:13 to 06:46:14; path 18 started at 06:46:14 (smoke log).
- Snapshots of kit §1: **before 06:29:31**, **after 06:47:53**. The running call count of `field_visits`, `team_visit_alerts`, `my_signals` and `team_order_offers` stood still from 06:28 to 06:31 and from 06:44:56, so the bracket holds only the home-care paths.
- Verdict: red, `full=no`, 22 passed, 5 failed (paths 4, 24, 25, 26, 18), no rerun (deploy unchanged).

## Window figures (after − before)

Total home-care database time in the window: 1,051 s.

| Read | Calls | Total ms | Mean ms | Share |
|---|---:|---:|---:|---:|
| `team_visit_alerts` | 91 | 160,789 | 1,767 | 15.3 % |
| `my_signals` | 98 | 123,364 | 1,259 | 11.7 % |
| `field_since_last` | 61 | 80,790 | 1,324 | 7.7 % |
| `field_visits` | 62 | 69,369 | 1,119 | 6.6 % |
| `team_case_assessments` | 29 | 47,968 | 1,654 | 4.6 % |
| `billing_preview` | 32 | 43,313 | 1,354 | 4.1 % |
| `field_countersign_queue` | 63 | 38,045 | 604 | 3.6 % |
| `my_team_invoice_drafts` | 29 | 37,807 | 1,304 | 3.6 % |
| `team_order_offers` | 28 | 37,539 | 1,341 | 3.6 % |
| `field_reports` | 62 | 36,261 | 585 | 3.4 % |
| `sync_cover_offers` | 64 | 34,911 | 545 | 3.3 % |
| `team_offers` | 93 | 34,898 | 375 | 3.3 % |
| `team_open_reports` | 64 | 31,935 | 499 | 3.0 % |
| `field_notes` | 64 | 31,160 | 487 | 3.0 % |
| `field_safety_alerts` | 64 | 29,499 | 461 | 2.8 % |
| `field_quality` | 64 | 24,875 | 389 | 2.4 % |
| `team_open_visits` | 63 | 24,270 | 385 | 2.3 % |
| `field_door_notes` | 64 | 21,674 | 339 | 2.1 % |
| `field_safety_alert_history` | 64 | 20,947 | 327 | 2.0 % |
| `field_visit_status_notes` | 64 | 20,733 | 324 | 2.0 % |
| `field_look_back_seen` | 64 | 20,155 | 315 | 1.9 % |
| `field_returned_reports` | 64 | 16,150 | 252 | 1.5 % |
| `cover_offers` | 64 | 16,037 | 251 | 1.5 % |
| `team_absences` | 64 | 14,447 | 226 | 1.4 % |
| `team_plan_status` | 29 | 12,134 | 418 | 1.2 % |
| `my_assessments_to_confirm` | 64 | 11,337 | 177 | 1.1 % |
| `my_covers` | 64 | 8,562 | 134 | 0.8 % |
| `refresh_team_plans` | 29 | 2,279 | 79 | 0.2 % |

## `57014` (Render app log, 06:12 to 06:50): 20 lines

18 between 06:38:59 and 06:46:21 (home-care paths): `signals.load_failed` 7, `field.since_last_load_failed` 3, `team.visit_alerts_unavailable` 2, `field.load_failed` 2, `field.reports_load_failed` 2, `orders.team_offers_failed` 1, `field.countersign_queue_failed` 1, `absence.load_failed` 1. Two `institution_plan` at 06:46:54 and 06:46:56 (path 18, host still busy). None during the nursing-home paths before 06:32.

## Concurrency and lock-wait samples (kit §2, §2a), as taken

`act` = `active` backends of `authenticator`/`authenticated`; the pool holds 11 connections in every sample. `blocked` = backends with `pg_blocking_pids` not empty (0 in every sample). `c4` = summed calls of the four reads named above.

```
06:24:59 act=1 idle=10 blocked=0 c4=62151
06:25:59 act=0 idle=11 blocked=0
06:26:59 act=0 idle=11 blocked=0 c4=62151
06:27:59 act=0 idle=11 c4=62169
06:28:06..06:31:04 (7 samples) act=0 idle=11 blocked=0 c4=62169
06:31:31 act=1 (pgrst call 0.12s) idle=10 c4=62169
06:32:01 act=1 (1.44s) c4=62169
06:32:23 act=0 c4=62175
06:32:55 act=1 (1.96s) c4=62186
06:33:11 act=1 (0.19s) c4=62191
06:33:30 act=1 (1.52s) c4=62191
06:34:00 act=0 c4=62206
06:34:14 act=1 my_team_invoice_drafts 0.65s c4=62212
06:34:27 act=0 c4=62218
06:34:59 act=0 idle=11 c4=62240
06:35:13 act=0 c4=62246
06:35:26 act=0 idle-in-tx=1 c4=62252
06:36:04 act=3 (my_access_state 0.04s, field_visits, field_visit_status_notes just started) idle=8 c4=62259
06:36:29 act=0 c4=62277
06:36:51 act=0 c4=62289
06:37:40 act=1 my_signals 2.6s c4=62315
06:38:09 act=2 c4=62323
06:38:37 act=10 idle=1 (/team burst: team_case_lifecycle, my_signals, continuity_by_case, team_admissions, billing_preview, my_signal_run_state, team_visit_alerts, team_case_assessments, visits_outside_watched_hours, team_cases; all <0.1s old) blocked=0 c4=62332
06:38:53 act=4 (team_visit_alerts running 6.73s, my_signals 5.66s, 2 BEGIN) no wait_event, blocked=0 c4=62335
06:39:01 act=5 (three «BEGIN ISOLATION LEVEL READ COMMITTED READ ONLY…» statements active 5.2/5.8/5.8 s, one 2.2 s, my_client_accounts) idle=3 idle-in-tx=3 blocked=0
06:39:02 act=5 (BEGIN… 6.39s, BEGIN… 3.37s, my_signals 0.71, team_plan_status 0.69, my_institutions) blocked=0
06:39:28..06:39:56 (3) act=0 idle=11 c4=62344..62354
06:40:20 act=0 c4=62366; 06:40:34 act=1 my_signals 1.33s c4=62374; 06:40:48 act=0 c4=62381
06:41:15 act=6 (field_visits 3.42s, field_reports 1.88s, my_signals 1.52s, team_visit_alerts, field_door_notes, team_open_visits) idle=1 idle-in-tx=4 (pool 11 of 11 busy) blocked=0 c4=62384
06:41:34 act=3 (my_access_state, field_since_last, team_visit_alerts) idle=7 idle-in-tx=1 blocked=0 c4=62391
06:41:52 act=0 idle=11 c4=62393
06:42:19 act=0 c4=62400; 06:42:33 act=0 c4=62403; 06:42:47 act=1 depart_visit c4=62409
06:43:18 act=2 (field_since_last 0.58, field_safety_alert_history) idle-in-tx=1 c4=62425; 06:43:37 act=2 (team_visit_alerts 3.86s, team_case_assessments 2.79s) c4=62435; 06:43:59 act=2 (BEGIN…) c4=62437
06:44:32 act=2 (my_signals) c4=62445; 06:44:56 act=0 c4=62446; 06:45:21 act=2 (two «BEGIN ISOLATION LEVEL READ COMMITTED READ ONLY…» active 9.84 s and 9.66 s) idle=1 idle-in-tx=8 (ClientRead) blocked=0 c4=62446
06:45:49 act=0 c4=62448; 06:46:50 act=2 institution_plan 6.64s/4.69s (nursing-home path) c4=62448; 06:47:19 act=0; 06:47:43 act=1 institution_plan
```

`cron.job_run_details` in the window: `job startup timeout` for `navora-sig1-signals` and `navora-bk-c2-lapse` at 06:41 and 06:46; the signal job grew from about 1 s to 3 to 6 s during the paths (p50 953 ms since 06:11); `navora-cover1-events` ran 3 times, p50 226 ms (answers `aia`'s UNKNOWN «whether `navora-cover1-events` runs on `navora-staging`»: yes, with cover switched off).

## Inner cost in a quiet minute (M2), about 06:50

Seeded home-care member `pflegebs.test@navora.test`; definer bodies run as owner with the claims set, the invoker body `field_visits` with `set local role authenticated`. All buffers were cache hits.

| Read | Execution | Planning | Where |
|---|---:|---:|---|
| `team_visit_alerts` (STAB-1 body) | 755 ms | 13 ms | `Function Scan on derived_exceptions_of`: 522 ms, 77 rows, 3,519 buffers; the per-row `team_alert_detail` / `visit_responsible_absent` about 220 ms for 77 rows |
| `field_since_last` (body, variables inlined) | 345 ms | 18 ms | `handover_entries` 56 ms per visit (5 loops, 2,709 buffers); `handover_rule` 8.5 ms per visit |
| `my_signals`, final read only | 284 ms | 105 ms | `signal_deliveries` index scan with per-row `private.is_org_member`: 194 ms for 132 rows; `watched_inside` / `signal_step_outside_app` about 75 ms for 81 rows. `private.evaluate_signals` (run per organisation on every call) **not measured**: it writes. |
| `field_visits` (comparison) | 49 ms | 11 ms | cheap; window mean 1,119 ms |

## `/field` per load (M3, platform level)

- Requests per load: 26 from the page (about 23 at once) plus the frame's access reads (kit §4, static count; unchanged on `b3ae5bd2`).
- Server response of `/field` (Render request log, 06:29 to 06:48): document GETs n = 18, p50 2.6 s, p95 20.9 s, max 24.4 s (two HTTP 500 after 17.3 s and 24.4 s, the `57014` error page); full-page RSC navigations > 5 KB n = 17, p50 2.6 s, p95 16.3 s; server actions n = 32, p50 2.2 s, p95 12.7 s. Server time, not browser paint.

## Reading (for `po`, M1, AUT-430)

Two causes at once:
- **Heavy bodies.** `team_visit_alerts`, `field_since_last` and `my_signals` are slow in a quiet minute, take 35 % of the window time and carry 12 of the 18 home-care `57014`. They meet `aia`'s criterion (1).
- **A queue.** The pool of 11 fills on one `/team` or `/field` load, and cheap reads wait about 20 times their own time.

The home-care reads are the cause (18 of 20 `57014` in their minutes), so M1 does not stop step 2.

Proposed step-2 reads, with the plan before as above:
1. `team_visit_alerts`: the cost inside `derived_exceptions_of` and the two per-row helpers.
2. `field_since_last`: the handover helpers once per call instead of per visit.
3. `my_signals`, read part only: `is_org_member` once per call, plus the two per-row helpers.

The per-call signal evaluation in `my_signals` is named for `po` and `cra` as a READ-COST-2 candidate. It is not in step 2 (FE-165 (d): it changes how fresh a signal is when the page opens).

UNKNOWN: whether step 2 alone clears `57014`; the queue needs fewer requests per load (READ-COST-2, M4).
