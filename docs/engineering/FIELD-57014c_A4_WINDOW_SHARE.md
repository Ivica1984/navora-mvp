# FIELD-57014c A4: window share of the two red windows and a C4 brief proposal (read-only)

**Owner:** `eng` · **Run:** scheduled run 2026-12-13 03:09–03:50 CET · **Asked by:** `po` 02:39 (brief `FIELD-57014c.md` §PO decision under A4, points 2 and 4) · **Status:** measurement IMPLEMENTED (read-only); C4 section PROPOSED, decision `po`.

Nothing was written on `navora-staging`. `yunelora-prod` was not touched. All figures come from `select` queries and the Supabase log stream.

## 1. Method, and one deviation from the request

`po` asked for a `pg_stat_statements` delta per statement for both red windows. **That delta cannot be rebuilt afterwards.** The counters only add up. A window delta needs a snapshot taken before and after the window. No snapshot was taken at 00:27 UTC or 01:28 UTC.

So this report uses two other sources that do have a time stamp:

1. **API wall time per RPC** (`edge_logs`, `response.origin_time`, summed per request path), in the **5 minutes before each stall began**. This shows the load that led into the stall. It is wall time, not database CPU time. Under load, wall time also counts waiting. So the shares are a **proxy**, not the requested measure.
2. **Which statements were cancelled** (`postgres_logs`, SQL state `57014`) and the **`pg_cron` run times** (`cron.job_run_details`) during the stall.

A real `pg_stat_statements` delta was started for the current push smoke 49053419948 (snapshot S1 at 02:10:26 UTC; S2 in §5).

| window | smoke | stall began (UTC) | 5-min lead-in measured |
|---|---|---|---|
| W1 | 49043786950, path 3 red | 00:32:00 | 00:27:00–00:32:00 |
| W2 | 49051418378, path 2 red | 01:33:40 | 01:28:30–01:33:30 |

## 2. Share by group (proxy: API wall time in the lead-in)

Groups as in the brief: **lever E** (FIELD-57014d, order cover readers) = `order_take_candidates`, `client_orders`, `team_order_offers`, `institution_plan`, `client_order_counts`. **C4 core** (D2) = the `/field` reads (`field_*`, `take_visit_place`) and the team read models named in D2 (`my_signals`, `team_case_assessments`, `team_visit_alerts`, `team_open_visits`, `my_team_invoice_drafts`, `propose_after_absence`).

| group | W1 s | W1 share | W2 s | W2 share |
|---|---|---|---|---|
| all API calls | 546.0 | 100 % | 236.8 | 100 % |
| **lever E** | **209.1** | **38.3 %** | **70.9** | **29.9 %** |
| of it `order_take_candidates` | 140.5 | 25.7 % | 11.0 | 4.6 % |
| of it `client_orders()` | 51.6 | 9.4 % | 45.3 | 19.1 % |
| **C4 core** | **100.1** | **18.3 %** | **51.8** | **21.9 %** |
| of it `/field` reads | 20.2 | 3.7 % | 14.3 | 6.0 % |
| of it team read models (D2) | 79.9 | 14.6 % | 37.5 | 15.8 % |
| all other `/team` reads (not in D2) | ≈142 | ≈26 % | ≈46 | ≈19 % |

Top single paths W1: `order_take_candidates` 140.5 s (130 calls), `client_orders` 51.6 s (19), `my_signals` 25.3 s (18), `team_case_assessments` 23.5 s (17), `team_visit_alerts` 22.7 s (17), `billing_preview` 21.3 s (9), `team_offers` 18.5 s (17), `my_signal_run_state` 18.0 s (8).
Top single paths W2: `client_orders` 45.3 s (16), `my_signals` 12.6 s (11), `order_take_candidates` 11.0 s (65), `team_case_assessments` 9.8 s (10), `team_visit_alerts` 9.4 s (10), `team_memberships` 9.4 s (73).

**Reading against the A4 rule:** by this proxy, lever E carries the larger share in both windows (38.3 % vs 18.3 %; 29.9 % vs 21.9 %). Under the rule in point 2, C4 and FIELD-57014d would swap. Because the measure is a proxy and not the requested delta, I name the numbers and leave the swap to `po`'s confirmation (see §6).

`client_orders()` is in both the C4 contract (the inlined `IN`) and lever E. Its cost is mostly `order_client_state` → `order_cover` → `order_member_step` (design note C3 §6.3: ended taken order 2.5–5.2 ms each). So I count it under E. If it were counted under C4, C4 would lead in W2 (97.1 s vs 25.6 s) and E would lead narrowly in W1 (157.5 s vs 151.7 s).

## 3. New finding: `/team` fans out about 22 parallel `order_take_candidates` calls per load (IMPLEMENTED fact, from code and logs)

- `src/features/orders/team-queries.ts` line 29–37: `getTeamShiftOffers()` calls `team_order_offers()` and then, in `Promise.all`, **one `order_take_candidates` RPC per open offer**. There is no limit on how many run at once.
- In the log, these calls come in bursts of **21–22 calls within 10 s**. That fits one `/team` load with about 21 open offers. The open offers are mostly smoke residue (STG-SMK-GROWTH).
- Bursts right before the stalls: **00:29:40** (22 calls, average 3.3 s each), **00:31:30** (22 calls, average 2.45 s) → stall from **00:32:00**. **01:33:10** (22 calls) → stall from **01:33:40**. Calm bursts take 75–130 ms per call. Under load the same burst takes 2.5–3.3 s per call.
- Classification: **PLAUSIBLE** as a trigger (the timing fits in both windows; there is no causal proof). It is not the only load: `client_orders()` and the team read models stay large.
- Why it matters for the order of work: this cost grows with the number of open offers, not with the work of one person. C3 (bounded smoke orders) slows its growth. A set-based read (one RPC for all open offers of the caller's teams, output-identical) or limited parallelism would remove the burst. **Neither is in C3, C4 or FIELD-57014d as written.** I propose it as an addition to FIELD-57014d (§6, proposal 2), not as a new package.

## 4. What the stall looks like (IMPLEMENTED facts)

- The cancelled statements are not only expensive ones. In W2 they include `SET client_encoding` (PostgREST connection start), `my_access_state()`, `my_client_accounts()`, and the monitoring queries of `postgres_exporter`. Most were cancelled «during startup» of a small SQL function.
- `pg_cron` could not even start its jobs: «job startup timeout» after **10–12 s** (W1, 00:32 and 00:33) and after **154 s** (W2, 01:34). `evaluate_all_signals()` then ran **45.8 s** at 01:36:43 (normally 0.3–0.7 s; `auto_explain` logged 43.0 s).
- Reading: during the stall the whole instance is starved, not one slow plan. Which statement causes the starvation cannot be read from the cancelled list, because the cancelled statements are victims. That is why §2 measures the lead-in. Connections are not the limit (`max_connections` 60; 16 in use at 02:10 UTC).
- Checkpoints in the windows were small (0.7–0.9 % of buffers, sync ≤ 0.04 s). There is no sign of a disk sync problem.

## 5. `pg_stat_statements` delta for the current push smoke (49053419948 on `3f0edf5a`)

S1 at 02:10:26 UTC. The job had started at 01:52:58 UTC, but it was still installing Playwright until 02:15. S2 at 02:21:13 UTC (10.8 min).

**The smoke itself went red at its first step.** «staging is up and each demo account can sign in»: `page.waitForURL` timed out after 90 s (02:15:15–02:16:47 UTC, job 150891100679, verdict `full=no`, `rerun=none`, no deploy change). The one API request in that minute was `/auth/v1/token`. It took **41.6 s** and ended with a 5xx (edge log).

Delta S1 → S2 (statements of the baseline top list):

| statement | calls | ms | ms per call |
|---|---|---|---|
| `insert into cron.job_run_details` (one row) | 23 | 36 092 | **1 569** |
| `private.evaluate_all_signals()` | 7 | 33 615 | 4 802 |
| `private.lapse_unacknowledged_takes()` | 7 | 7 813 | 1 116 |
| every API read model (`institution_plan`, `client_orders`, `team_*`, `order_take_candidates`, `my_institutions`) | **0** | 0 | — |

## 5a. Finding: the database also stalls **without any API load** (IMPLEMENTED facts; cause PLAUSIBLE, not proven)

- `cron.job_run_details` 02:00–02:20 UTC: `pg_cron` failed with «job startup timeout» at 02:00, 02:04–02:06, 02:12 and 02:15–02:17. `evaluate_all_signals()` took 23.9 s (02:01) and 50.3 s (02:07); normally it takes 0.3–0.7 s.
- In the same 20 minutes the edge log shows **2 requests in total**: one at 02:00 and the sign-in at 02:15. No smoke path was running; the earlier push smoke had been cancelled at 01:52.
- A one-row insert into `cron.job_run_details` took 1.6 s on average. My own read-only query on `cron.job_run_details` (started about 02:11) was cancelled at 02:13:00. It was a victim, not the trigger: the 02:00–02:07 stall came before it, and the stall went on after it was cancelled.
- Ruled out with data: connections (`max_connections` 60, 16 used); autovacuum (only tables under 1 MB in the last 3 h); checkpoints (≤ 0.9 % of buffers, sync ≤ 0.09 s); memory and fork errors (no `FATAL`, `PANIC` or `WARNING` in the postgres log over the last 24 h apart from one lost client).
- **Reading (PLAUSIBLE):** the instance runs short of a resource at the compute level, for example CPU or disk-IO burst budget used up by the smoke and cron load before. It then stays slow even when idle. I cannot read those metrics from this session. They are on the Supabase dashboard of `navora-staging` (database reports for CPU and disk IO). Reading them is read-only and costs nothing. **UNKNOWN** until someone reads them.
- **Consequence for the plan:** C3, C4 and FIELD-57014d lower the query cost. That shortens the time before a budget runs out and lets it recover faster. But if the instance stalls with no API load, query work alone cannot promise a `full=yes` smoke without `57014`. TEAM R6 then depends on the budget state as well.

## 6. Proposals for `po` (decision `po`; nothing is built)

0. **Before more query work is ordered, read the instance metrics (§5a).** Someone with dashboard access reads CPU and disk-IO budget of `navora-staging` for 2026-12-13 00:00–02:30 UTC. This is a founder-only setting area (FE-056: `eng` does not ask for access). It is read-only and costs nothing. If the budget was used up, the evidence rule for TEAM R6 (`full=yes` without `57014`) needs a `po` decision, and the founder sees the trade-off of FE-165 with numbers. If it was not used up, the query plan below stands as it is.
1. **Order of C4 and FIELD-57014d.** By the proxy in §2, FIELD-57014d (lever E) has the larger share in both red windows. Proposal: swap, so FIELD-57014d comes before C4, unless `po` wants the requested `pg_stat_statements` measure first. That measure needs one more red window with S1/S2 snapshots around it (§5 starts that).
2. **Add the `/team` fan-out to FIELD-57014d** (§3): one set-based read of the take candidates for all open offers of the caller's teams, output-identical, with an equality pgTAP against today's per-offer function. `order_take_candidates(p_order_id, p_team_id)` stays for the take step. The app replaces the `Promise.all` with one call. The rules are unchanged: candidates at step 4 only (AUT-132), LEAVE1 and RLS inside. Gate `cra`. It touches `src/` and `supabase/`.
3. **C4 brief section:** drafted in §7, for `po` to approve before any code.

## 7. Proposed brief section FIELD-57014c-C4 (PROPOSED by `eng`; `po` approves before code)

**User flow and benefit.** A nurse opens `/field`, and a team member opens `/team`, while other teams work on the same staging database. The pages load without a `57014` error page. Nothing visible changes: same rows, same order, same words. Benefit: fewer fail-closed error pages during care delivery.

**Scope.**
1. The membership pattern of C2, one membership check per call instead of one per row, in these security-definer read models. Each gets a complete `create or replace` from the definition the CI database holds after all migrations (TESTS 6):
   - `/field`: `field_visits`, `field_since_last` (incl. `handover_entries`), `field_quality`, `field_safety_alerts`, `field_safety_alert_history`, `field_countersign_queue`, `field_door_notes`, `field_visit_status_notes`, `take_visit_place`, `reads_visit` where it is called per row;
   - team: `team_visit_alerts`, `team_case_assessments`, `team_open_visits`, `my_signals`, `my_team_invoice_drafts`, `propose_after_absence` where it applies.
2. `client_orders()`: replace the inlined `IN` with a membership set read once per call. No change to `order_client_state`, which is lever E.
3. CGR-355 guard gaps (a)–(c): the A5 catalogue guard also scans non-`public` policies, matches without regard to case, and scans `pg_rules`. (d) runtime-built names stays a named limit.

**Non-goals.** No change of a rule, threshold, status word or sort order. No change to `order_member_step` / `order_cover` (FIELD-57014d). No signal cadence change (CRON-CADENCE). No plan or cost change (FE-165 (b)). No new table.

**Data and views.** Views: `/field` (carer), `/team` (team), `/order` (client) through `client_orders()`. Data flows unchanged. Migration: one file, idempotent `create or replace` only, grants and revokes repeated, `security definer` and `search_path` kept.

**Tests (red first).**
- Positive: an equality pgTAP per function against a frozen copy of today's definition. Fixtures: a nurse in two teams, a covering nurse, a member whose access has ended, a member of another organisation, a day with ≥ 30 rows. The result must be identical as a set and in order.
- Negative and permission: an ended member (LEAVE1) gets no rows and the same refusals as today; another organisation sees nothing; the A5 guard and the CGR-355 cases fail on a planted bad policy or rule.
- Cost: a deterministic count with `pg_stat_xact_user_functions`. Calls of `is_org_member` / `is_team_member` / `access_ended` per `/field` load must not grow with the row count. Red today: 196 calls each for 38 rows (A3 re-measure).
- Catalogue: each kept guard (`security definer`, `search_path`, grants, LEAVE1 call) is proved by a catalogue test. The PR shows the diff against the previous definition.
- `staging-smoke`: no new path (no new user flow). The evidence is a `full=yes` run without `57014` on `/field` and `/team` (TEAM R6), plus S1/S2 snapshots around it.

**Gate.** `cra` (RLS and LEAVE1 surface). No clinical rule is touched.

**Way back.** Re-apply the frozen previous definitions from the equality test as one `create or replace` migration. No data change.

**Estimate (labelled as estimate).** 3–5 hourly runs of build and CI, plus the gate. The largest risk is `field_since_last` / `handover_entries`.

**Dependency.** Merges after C3 (one package in build). Order against FIELD-57014d per §6 (1).

AI label: no model; fixed rules (RLS, LEAVE1, AUT-132) and measurement on synthetic data.
