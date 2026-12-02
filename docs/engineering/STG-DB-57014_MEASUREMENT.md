# STG-DB-57014: measurement and ADR draft (2026-12-02)

Author: `eng` (scheduled run 2026-12-02 10:10 Europe/Zurich). Preparation for the later list, as proposed by `po` in *Active now* 2026-12-02 09:39 (D (1): «#2052 … together with STG-DB-57014 measurement and ADR»). **Docs only: no code, no migration, no setting changed, no build started.** HEIM-DP stays the active block until the founder reports his walk-through (#1994).

All numbers were read **read-only** on Supabase `navora-staging` (`qpmdryxkktbqqkqpsnkj`, region `eu-central-2`, Postgres 17) between 10:10 and 10:25 Zurich: `pg_stat_statements`, `cron.job_run_details`, `pg_settings`, `pg_stat_activity`, the Postgres log stream, and one `explain analyze` inside `begin read only` on a STABLE function. Synthetic data only. Nothing was written.

## 1. Facts (measured)

| # | Measure | Value |
|---|---|---|
| F1 | The 07:12:55 UTC cancel that turned path 18 red (journal 08:10) | Postgres log: «canceling statement due to statement timeout», client `PostgREST 14.18`, context **`private.institution_rule_breaches` line 28 (`select * from public.institutions …`), called from `public.institution_plan`**. No other cancel or long statement in the minute 07:12:30–07:13:30; a checkpoint completed at 07:12:42 (write phase 14.6 s, 134 buffers). |
| F2 | Cost of `institution_rule_breaches` at rest | The busiest month on staging (2032-06, **128 assignments**, Testheim Rhein): **229 ms** for all 128 calls = **1.8 ms per assignment**, 5 388 buffer hits, 0 reads (all cache). The week page at 07:12 had about a dozen assignments (≈ 25 ms expected). |
| F3 | Same week, timed out at 8 s | ≈ **300× slower** than its measured cost; the function does not lock (STABLE, plain reads). |
| F4 | Minute evaluator `navora-sig1-signals` (`private.evaluate_all_signals()`), last 30 h | Hourly mean 0.27–1.31 s (no growth trend since PERF1); **16 runs over 4 s** (max 11.7 s); **2 failed with «job startup timeout»** (2026-12-01 21:01 UTC, 2026-12-02 03:05 UTC); several runs started 4–8 s after their minute. At 07:12:00 and 07:13:00 it ran normally (848 / 1 181 ms). |
| F5 | `pg_stat_statements` since reset, top total time | `evaluate_all_signals` 19 821 calls, mean 1 220 ms, max 12.9 s, **24 189 s** total; `client_orders()` 3 557 calls, mean 1 557 ms, max 7.99 s; `team_visit_alerts()` mean 832 ms, max 7.99 s; `my_signals()` mean 542 ms, max 7.96 s; `team_order_offers()` mean 1 114 ms; `institution_plan` (scalar call) 11 857 calls, mean 368 ms, max 7.77 s. Several maxima sit just under 8 s: the same calls hit the limit at other times. |
| F6 | Instance settings | `max_connections` 60, `shared_buffers` 224 MB, `effective_cache_size` 384 MB, `work_mem` 2.1 MB, `max_worker_processes` 6, `cron.use_background_workers` off; `authenticated` statement timeout 8 s (unchanged). Compute size as shown in the Supabase dashboard: **UNKNOWN** to `eng` (not exposed to the tools of this session; the settings fit a small tier). |
| F7 | Connections at 10:20 | 15 backends, 1 PostgREST idle; no connection pressure at that moment. |

## 2. Reading (labelled)

- **IMPLEMENTED fact:** the path-18 red of 07:12 was a statement timeout inside the plan read, not a product defect and not a lock wait (F1, F3).
- **Hypothesis H1 (most likely, not proved):** short **instance-wide stalls** of the staging database: work that costs milliseconds at rest takes seconds for a few seconds. Evidence: F3 (×300 on a lock-free read), F4 (`job startup timeout` means pg_cron could not even open a local connection within its startup limit; delayed starts), F5 (many different reads with maxima at 7.8–8.0 s). Cause of the stalls UNKNOWN: CPU or I/O limits of the staging compute (shared CPU, disk throughput burst budget; the 07:12 cancel follows a checkpoint write phase, coincidence not proved). The minute evaluator alone is not the trigger at 07:12 (F4).
- **Hypothesis H2 (true but not the trigger today):** `institution_plan` costs grow **linearly with assignments**: 1.8 ms each on staging at rest (F2). Estimate for one real ward month (≈ 25 people, 3 shifts, 30 days, ≈ 750–900 assignments): **≈ 1.4–1.6 s** per month read at rest, every stall multiplies it. `institution_rule_breaches` reads the person, the shift type and the home again for **every** assignment, then runs its rest, days-in-a-row (two loops up to `max_consecutive_days`) and hours queries over the person's other assignments (source lines 32–107); the home row is the same for all of them.
- **Consequence for users (why it matters):** on a timeout `/heim` shows «Der Plan konnte nicht geladen werden.» (visible, fail-closed; `src/app/(protected)/heim/page.tsx` 199, 1284), so nothing wrong is shown, but a ward lead who cannot see her plan is a continuity risk (`po`, *Active now* 09:39).

## 3. ADR-243 (DRAFT, PROPOSED; number confirmed on merge) — STG-DB-57014: measure first, then make the plan read set-based; no timeout raised

**Context.** §1–2. Two causes overlap: instance stalls of unknown cause (H1) and a per-row plan read (H2). Raising the 8 s `authenticated` timeout would hide both and lets a stalled request hold a connection longer; rejected.

**Decision (proposal, needs a `po` release as its own package after HEIM-DP):**
1. **Measure (no product change).** (a) `staging-smoke` writes, per path, the `query.failed` codes and `op` names that the Render app log shows inside the path's time window into its job summary, so a red path names its cause without a manual log search. (b) A read-only `eng` probe script (`scripts/staging-db-health.mjs`, service-role key only from the existing CI secret, never committed) records per smoke run: cron runs over 4 s, `job startup timeout` count, top `pg_stat_statements` deltas. (c) The founder is asked once for the compute size of `navora-staging` (dashboard → Settings → Compute), because only he can see and change it; no upgrade is proposed before (a)/(b) show whether the stalls follow CPU or I/O.
2. **Set-based plan read (behaviour-preserving).** `public.institution_plan` computes the breach codes for all assignments of the window in one set-based query (the home and shift types read once, the person's neighbouring assignments joined once), instead of one `institution_rule_breaches` call per assignment. `institution_rule_breaches` stays the one reading for the hand assignment command. **Equality proof:** a pgTAP test compares, on the synthetic fixtures (incl. split shifts, absences, inactive persons, `hours_unknown`, month target), the new codes per assignment with `institution_rule_breaches` row for row (order of codes included); an `explain` test or a timed pgTAP bound on a seeded 900-assignment month (bound labelled as estimate, set from CI measurements, never loosened to pass). Kept unchanged and proved by catalogue tests: `security definer`, `search_path ''`, revoke/grant lines, the LEAVE1 access-end call `private.is_institution_member`, the 42-day limit. Change only by complete `create or replace` from `supabase/schema/functions/public.institution_plan.sql` (TESTS 6, STAB1).
3. **`/heim` message (needs `uxa`):** «Der Plan konnte nicht geladen werden.» gets a «Neu laden» button; no automatic silent retry, no stale plan shown as current.
4. **Not proposed:** a higher statement timeout; caching the plan; skipping rule codes under load (a missing rule note would be a silent safety omission).

**Rejected.** Raising the timeout (hides the cause, holds connections). Materialising breaches in a table (second source of truth, needs triggers on five tables, stale-value risk). Moving the rule check to the app (the database is the one reading, ADR-232).

**Way back.** (2) is one migration with the whole previous file of `public.institution_plan`; (1) is test and tooling only; (3) one component.

**Dependencies and order.** After the HEIM-DP closure and the founder's choice of the next block; fits with #2052 (platform inventory) as the operating basis. Estimate (labelled estimate): (1) 1 run, (2) 2–3 runs incl. pgTAP equality, (3) under 1 run.

**FE-096 questions (short).** Steps that disappear: the lead's reload after a stall. Double input: none. Mobile: a smaller plan read helps the phone view at 390 px. Growth and operation: the plan read stays near-constant per assignment as homes grow; red smoke paths name their cause automatically. Distinction: a ward plan that loads reliably with all rule notes, never a plan without them.

## 4. Open (for `po`)

- Release of the package above as a later-list item (STG-DB-57014), after the founder's walk-through.
- Founder question already open on #2073: compute size of `navora-staging`; smoke-residue cleanup.
