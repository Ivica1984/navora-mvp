# READ-COST-2: first window after the merge (P6) and the step-2 quiet re-measure (N2), 2026-12-23 (`eng`)

Record of the first `staging-smoke` window after READ-COST-2 (`0b54887d`, [brief](../agents/briefs/READ-COST-2.md) P6) and of the HOMECARE-READ-COST step-2 re-measure ([brief](../agents/briefs/HOMECARE-READ-COST.md) N2, N6). Scheduled `eng` run of 13:09. Read-only on `navora-staging` (Supabase `execute_sql` inside `begin read only`, Render logs and deploy list, GitHub job logs). Nothing written, nothing reset; `yunelora-prod` not touched. Times Europe/Zurich (CET).

## Window

- Run [51312935184](https://github.com/Ivica1984/navora-mvp/actions/runs/51312935184) on `0b54887d`; click-paths job 158541204745, 12:24:22 to 13:23:42, verdict **red** (`full=no`).
- **Two Render deploys went live during the click paths**, both from docs-only merges: `fe9e7760` (#2946, PO journal) live 12:30:17, and `0c7804fb` (#2947, `eng` journal) live 12:42:06 (`dep-dclr6ah42hec73992bpg`). The job itself warns «a deploy went live during the run». So this window is **not a clean P6 window**: two app restarts fall inside it.
- Database `20261021000243` throughout (no migration in READ-COST-2).

## Paths

| Pass | Passed | Failed | Note |
|---|---:|---:|---|
| first (12:24 to 13:05) | 23 | 4: paths 6, 23, 25, 26 | path 6 red at 12:30:45 (deploy of 12:30:17); path 23 red at 12:42:58 (STG-SMK-GUARD «plan assessment» stored after 35,520 ms, deploy of 12:42:06); **path 24 green** (red in the baseline 51296192416) |
| rerun of 6, 23, 25, 26 (13:05 to 13:23) | 2: paths 6, 25 | 2: paths 23, 26 | path 23: «the month preview counts the three visits» not within 20 s (billable facts 7,320 ms); path 26: «a colleague is named (not «kein Vorschlag»)» |

Path 26 failed with the **same assertion in both passes and in the baseline** (10:38 run): the proposal after the absence names no colleague. That is a result assertion, not a time-out; its cause is UNKNOWN (synthetic residue: «8 busy for her», 26 to 34 `/field` cards today, against 21 in the morning baseline, or a product fault). Not caused by READ-COST-2 (red before it).

## `57014` (Render app log, 12:40 to 13:24): 18 lines

| Event | Lines | When |
|---|---:|---|
| `signals.load_failed` | 9 | 12:42:33, 12:52:50, 12:53:53, 12:54:09, 13:11:22, 13:12:06, 13:12:54, 13:13:35, 13:21:59 |
| `team.visit_alerts_unavailable` | 4 | 12:42:30, 12:42:33, 12:42:57, 13:12:54 |
| `orders.team_offers_failed` | 3 | 12:42:53 to 12:42:54 |
| `assessment.load_failed` | 1 | 12:43:14 |
| `field.since_last_load_failed` | 1 | 13:13:45 |

- 8 of 18 fall in 12:42:30 to 12:43:14, the minute after the deploy of 12:42:06.
- The step-1 window (06:32 to 06:46) had 18 home-care lines too, among them `field.load_failed` 2, `field.reports_load_failed` 2, `field.countersign_queue_failed` 1, `absence.load_failed` 1. In this window none of these `/field` list reads failed; `my_signals` is now half of all lines.
- **«`57014` gone» is not claimed** (P6).

## Signal job beside the failures

`cron.job_run_details` for `navora-sig1-signals`, 12:24 to 13:24: 60 runs, p50 0.89 s, max **23.28 s** (12:43:06, the deploy minute). Runs over 6 s at 12:54:08 (6.1 s), 13:12:04 (7.4 s), 13:13:03 (10.1 s). Three of the nine `signals.load_failed` (12:54:09, 13:12:06, 13:13:35 within 25 s) sit next to a long run. Statement timeout of `authenticated` and `authenticator`: 8 s. Hypothesis, UNKNOWN: the per-call evaluation inside `my_signals` and the minute job slow each other down (AUT-431).

## `/field` server times (Render request log, path `/field`, 12:40 to 13:24)

| | n | p50 | p95 | max | 5xx |
|---|---:|---:|---:|---:|---:|
| GET (document and RSC) | 30 | 2.5 s | 14.4 s | 16.9 s | 0 |
| POST (server actions) | 58 | 2.3 s | 12.2 s | 32.5 s | 0 |

Step-1 window (06:29 to 06:48, method of the step-1 record): document GETs n = 18, p50 2.6 s, p95 20.9 s, max 24.4 s, two HTTP 500; server actions n = 32, p50 2.2 s, p95 12.7 s. Not the same split (this reading does not separate document and RSC GETs), so the comparison is indicative only. Server time, not time to first render in the browser (CGR-415 not measured).

## Step-2 quiet re-measure (N2), about 13:28 to 13:32

Method as in the 09:12 reading on #2923: whole call `explain (analyze, buffers) select * from public.<read>(…)`, `begin read only`, `set local role authenticated`, claims of `pflegebs.test@navora.test`; no smoke running (job ended 13:23:42), 0 active PostgREST backends at the start. All buffers cache hits, `dirtied` 0.

| Read | Quiet whole call (ms) | Rows | 09:12 reading (ms) | Step-1 window mean (ms) | Quiet ÷ window |
|---|---:|---:|---:|---:|---:|
| `my_team_invoice_drafts` | 661 | 330 | 684, 610 | 1,304 | ~0.51 |
| `team_case_assessments` | 390 | 178 | 439, 325 | 1,654 | ~0.24 |
| `field_since_last` (today) | 283 | 63 | 153, 66 | 1,324 | ~0.21 |
| `team_order_offers` | 273 | 996 | 263 | 1,341 | ~0.20 |
| `team_visit_alerts` | 190 | 79 | 172, 201, 127 | 1,767 | ~0.11 |
| `my_signals` | 190 | 84 | 160 | 1,259 | ~0.15 |
| `field_visits` (today, comparison) | 85 | 35 | 64, 32 | 1,119 | ~0.08 |

`field_since_last` and `field_visits` grew with the day's smoke residue (9 → 63 and 8 → 35 rows), so their quiet cost grew too. No window mean after READ-COST-2 per read exists (see limits), so the ratio is against the step-1 window.

**Final list under N2 and N6: still empty.** No read is slow in a quiet minute by AUT-430 (1); `my_team_invoice_drafts` stays at about 0.5, borderline as before. Step 2 does not enter build.

## Limits of this reading (what was not measured)

- No per-read window deltas (`pg_stat_statements` before and after) and no pool samples during the paths: the earlier `eng` run ended at 12:25, before the home-care paths started at 12:40, and this run started after them.
- Requests per open (AUT-437 (a)) not counted in the window.
- Time to first render and `NOT_REPEATED` page reads (CGR-415) not measured.

## Reading for `po`

1. The window is confounded by two Render deploys from docs-only merges; it cannot carry a P6 claim either way. A clean window needs a morning without a deploy during the click paths (Render build filter, founder option FE-165 (e), or no merge to `recovery/main` while the click paths run; SMK-SCOPE-DOCS alone does not stop Render).
2. Within that limit: path 24 green, no `/field` list read hit `57014`, `/field` GET p95 14.4 s against 20.9 s, no 5xx. Nothing points to READ-COST-3 by the Step E rule (p95 not worse; a held safety alert not observed, though not measured).
3. `57014` is not gone; `my_signals` is now half the lines, three of them next to a long signal-job run. That points at AUT-431 (the per-call evaluation) more than at the read order of READ-COST-2-F1.
4. Path 26 is red on «kein Vorschlag» before and after READ-COST-2; it needs its own red probe and cause (UNKNOWN), and it blocks `full=yes` for the TEAM hand-over whatever `57014` does.

AI label: no model; fixed rules on synthetic data.
