# HEIM-DP-R R6 — why staging-smoke paths turn red at random (diagnosis, `eng` 2026-12-01)

Founder order 2026-12-01 ca. 21:15 CET (live, recorded on #1994 [7324302373](https://github.com/Ivica1984/navora-mvp/issues/1994#issuecomment-7324302373)): R6 first, find the cause and solve it. All checks below were **read-only** on `navora-staging` (Render service `srv-dbu66h68bjmc73aenja0`, Supabase project `qpmdryxkktbqqkqpsnkj`), except the maintenance named in §4, which the founder released.

## 1. Findings (IMPLEMENTED = measured, with source)

| # | Finding | Evidence |
|---|---|---|
| F1 | The app server runs on Render plan **free** with a CPU limit of **0.15**; one instance, `WEB_CONCURRENCY=1`. | Render service details; `cpu_limit` metric 0.15 (2026-12-01 18:50–19:40 UTC). |
| F2 | A month proposal needs **6.1–7.4 s of solver time** on staging (local runner: 0.23–0.37 s for comparable 8–20 person months). The page that follows adds the write and a full month render. The smoke waited a fixed 20 s for the next screen. | App log `draft.proposed` `durationMs` 6909, 6633, 6069, 7440 (19:12:30–19:32:43 UTC, count 135/136); local timing with `tests/bench/planner/fixtures`. |
| F3 | The database runs on Supabase plan **free** (shared Nano). Under load **any** query can take 6–8 s: even `team_offers` (mean 46 ms) peaks at 5.99 s; a checkpoint of 63 buffers took 6.5 s. | `pg_stat_statements` max vs mean; postgres log 19:17:30–19:17:37 UTC. |
| F4 | Postgres cancels app reads at the `authenticated` statement timeout of **8 s** (57014): `team_visit_alerts`, `my_signals` (19:20:40 UTC), `client_orders` (19:21:50 UTC), again 20:02:51 UTC and in earlier runs (16:14, 17:15 UTC). The app then shows an empty list or a load error — e.g. path 5 «Auftragszusammenfassung nicht gefunden», path 8 «element not found». | Supabase postgres logs (`canceling statement due to statement timeout`, context names the function); Render app log `orders.load_failed`, `signals.load_failed`, `team.visit_alerts_unavailable` code 57014. |
| F5 | The smoke **never cleans up its orders**: 441 orders with a live take by the one smoke nurse, 514 visits, 513 orders of the one smoke client. `client_orders` computes `order_member_step` for every live take (≈ 2.5 ms each; 1.1 s of its 1.5 s warm time; mean 1.66 s over 2 972 calls). Each run adds about five. | Counts on staging 20:16–20:20 UTC; timing of `order_cover` and `order_member_step` in a read-only transaction. |
| F6 | No app path can undo those orders: a self-named take is never released (UXR-221, `release_named_take` answers `self_named`), and a covered order is never withdrawn by the client (HD.md §3, `institution_withdraw_gap_order` answers `covered`). | Function sources (migration 0136; `supabase/schema/functions/public.institution_withdraw_gap_order.sql`). |
| F7 | Background load: `evaluate_all_signals` runs every minute, mean 1.25 s, max 12.9 s (19 049 calls). | `pg_stat_statements`. |
| F8 | ~~No Render restart or failure event in the last 7 days; red runs are not crashes.~~ **Corrected 2026-12-16:** Render's event list named no restart or failure in those 7 days. That does not show that there was none: the list leaves out instances Render replaces on the free plan. Whether a restart fell into the runs described here is UNKNOWN. | Render events (`server_failed`, `server_restarted`: none); two replacements without an event on 2026-12-16, read from the start lines of the app log ([note](../R6_RESTARTS_AND_PEAKS_2026-12-16.md)). |

**Cause (H2 answered):** resource starvation on both free tiers (F1, F3), made worse by data the smoke itself piles up (F5, F7). Symptoms: late server-action answers on the app side (F2, paths 16 and 18) and 8 s statement cancellations on the database side (F4, paths 1, 5, 8, 9). Not an app logic defect.

## 2. Founder decisions (2026-12-01 ca. 21:40–21:50 CET, live)
- **No hosting upgrade** (Render and Supabase stay on free). Residual risk: F1/F3 remain; named in every ready report.
- **Smoke waits for the real server answer, at most 60 s, and logs its duration** (instead of a fixed 20 s on the next screen). No assertion is relaxed.
- **One-time documented SQL maintenance** of the smoke residue (F6 rules out app paths).

## 3. Changes in this package (branch `fix/heim-dp-r6-staging-reliability`)
1. `tests/staging-smoke/founder-click-paths.spec.ts`: `submitAndWait` waits for the complete answer (body included) up to `ACTION_BUDGET_MS` = 60 s; new `clickAndSettle` for every other click (if a POST starts within 3 s, its answer is awaited and logged; a link click goes on at once). Every answer is logged as `[smoke-action] <path> <step>: HTTP <status> nach <ms> ms`, with the three slowest per path; a missing answer fails as «keine Antwort des Servers nach X ms», an HTTP 5xx as «Server antwortete HTTP …». A unit test fails if a bare `.click()` (other than sign-in, links, `<details>`) comes back.
2. `scripts/staging/r6-smoke-residue-2026-12-01.sql`: the maintenance (§4).

## 4. Maintenance of the smoke residue
Scope: orders of the smoke client account, not withdrawn, starting more than one hour from now, without a visit under way. Per order: withdrawn (by the smoke client, as the app's withdrawal), live take released with reason `withdrawn` (the take-visit trigger cancels the planned visit), home gap order `sent` → `withdrawn`. Nothing deleted; audit triggers write every row with command `staging_maintenance_r6`. Started orders (≈ 109 live takes, with visits, reports and invoices) stay.
- **Dry run** 2026-12-01 ca. 20:35 UTC (rolled back by design): scope 346 orders, live takes 441 → 109, gap orders 101, open visits 410 → 45, 1 043 audit rows.
- **Real run and the measured effect:** see the PR (filled in after the run).

## 5. Open (not solved here)
- F1/F3 stay as long as both tiers are free (founder decision). The smoke now names a slow answer instead of failing silently.
- F5 recurs: each run adds about five taken orders. Proposal (decision founder/`po`): run the same maintenance after each `staging-smoke` run, or a smoke-only release command. Without it the residue grows back by about 50 per day of runs.
- `client_orders` cost grows linearly with live takes of a client (≈ 2.5 ms per take): a real home with hundreds of covered orders would feel it. Proposal for a later block (`cra` gate: the cover reading of started orders must not change): read the cover of orders that ended long ago from a stored final state instead of recomputing it.
