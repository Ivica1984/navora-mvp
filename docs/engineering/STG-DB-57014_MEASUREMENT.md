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
1. **Measure (no product change).** (a) `staging-smoke` writes, per path, the `query.failed` codes and `op` names that the Render app log shows inside the path's time window into its job summary, so a red path names its cause without a manual log search. (b) A read-only `eng` probe script (`scripts/staging-db-health.mjs`, service-role key only from the existing CI secret, never committed) records per smoke run: cron runs over 4 s, `job startup timeout` count, top `pg_stat_statements` deltas. (c) The founder is asked once for the compute size of `navora-staging` (dashboard → Settings → Compute), because only he can see and change it; no upgrade is proposed before (a)/(b) show whether the stalls follow CPU or I/O. (d) **Team-level measure (added 2026-12-02 15:11 after `aia` AUT-305, #2110):** plan-load failures per week = count of `query.failed` with `op` `institution_plan` in the Render app log, split by `code` (e.g. `57014`); target 0, no threshold set (UNKNOWN, `eng`/`cra`). **Per home is not measurable today:** the log allowlist (`src/lib/log.ts`, TD-17/SR-25) has only `code`, `status`, `op`, `count`, `durationMs`, and `getPlan` logs no institution. A per-home split needs a new allowlisted key (e.g. an opaque institution id); that widens what the log host stores, so it is a proposal for `po` with a `lca` privacy read, not part of this package. In Phase A (synthetic homes only) the weekly total plus the smoke path names from (a) is enough.
2. **Set-based plan read (behaviour-preserving).** `public.institution_plan` computes the breach codes for all assignments of the window in one set-based query (the home and shift types read once, the person's neighbouring assignments joined once), instead of one `institution_rule_breaches` call per assignment. `institution_rule_breaches` stays the one reading for the hand assignment command. **Equality proof:** a pgTAP test compares, on the synthetic fixtures (incl. split shifts, absences, inactive persons, `hours_unknown`, month target), the new codes per assignment with `institution_rule_breaches` row for row (order of codes included); an `explain` test or a timed pgTAP bound on a seeded 900-assignment month (bound labelled as estimate, set from CI measurements, never loosened to pass). Kept unchanged and proved by catalogue tests: `security definer`, `search_path ''`, revoke/grant lines, the LEAVE1 access-end call `private.is_institution_member`, the 42-day limit. Change only by complete `create or replace` from `supabase/schema/functions/public.institution_plan.sql` (TESTS 6, STAB1).
3. **`/heim` message (needs `uxa`):** «Der Plan konnte nicht geladen werden.» gets a «Neu laden» button; no automatic silent retry, no stale plan shown as current.
4. **Not proposed:** a higher statement timeout; caching the plan; skipping rule codes under load (a missing rule note would be a silent safety omission).

**Rejected.** Raising the timeout (hides the cause, holds connections). Materialising breaches in a table (second source of truth, needs triggers on five tables, stale-value risk). Moving the rule check to the app (the database is the one reading, ADR-232).

**Way back.** (2) is one migration with the whole previous file of `public.institution_plan`; (1) is test and tooling only; (3) one component.

**Dependencies and order.** After the HEIM-DP closure and the founder's choice of the next block; fits with #2052 (platform inventory) as the operating basis. Estimate (labelled estimate): (1) 1 run, (2) 2–3 runs incl. pgTAP equality, (3) under 1 run.

**FE-096 questions (short).** Steps that disappear: the lead's reload after a stall. Double input: none. Mobile: a smaller plan read helps the phone view at 390 px. Growth and operation: the plan read stays near-constant per assignment as homes grow; red smoke paths name their cause automatically. Distinction: a ward plan that loads reliably with all rule notes, never a plan without them.

## 4. Open (for `po`)

- Release of the package above as a later-list item (STG-DB-57014), after the founder's walk-through.
- AUT-305 (`aia`): weekly plan-load failure count taken into (1)(d); the per-home split needs a new log key (privacy read by `lca`, decision by `po`), not proposed for this package. AUT-304 (set-based read as a precondition for «exceptions-only review») noted; no build.
- Founder question already open on #2073: compute size of `navora-staging`; smoke-residue cleanup.

## 5. Addendum 2026-12-03 07:10 (`eng`, scheduled run; docs and one probe only, nothing built)

- **Red probe [#2144](https://github.com/Ivica1984/navora-mvp/pull/2144)** (`probe/stg-db-57014-plan-per-row-red`, do not merge): pgTAP 205 counts, deterministically (`pg_stat_xact_user_functions`, no wall clock), the `private.institution_rule_breaches` calls of one 42-day `institution_plan` read on a synthetic ward of ~600 assignments (red: one call per assignment; target 0) and keeps a green equality guard (plan `rules` = the per-row reading, code order included, all six codes present). Gap named for the package: split shifts, absences and assignments just outside the window are not in that fixture yet. **Result** (CI 47048312580, `db` job 144053528627, head `228e93b7`): only test 7 failed, «have: 624, want: 0» (624 assignments, 624 calls); equality guard, code coverage and kept guards green; whole run `Files=201, Tests=8553`, no other failure. Diagnostic only: 729 ms for that read on the GitHub runner (≈ 1.2 ms per assignment, close to the 1.8 ms measured at rest on `navora-staging`).
- **New data point (input, not a finding against #2141):** HEIM-VIEWS-F2 criterion 3 (PO decision AUT-308) reads «Zu erledigen» in its own `institution_plan` call (today + 13 days) next to the week read, so the overview A1 now reads up to 21 days of assignments per page load instead of 7 (estimate: about 3× the per-assignment rule reads on A1). Fail closed when unreadable is implemented there. This makes ADR-243 (2) more relevant, not less.
- **Design refinement for ADR-243 (2) (PROPOSED): keep one reading of the rules (ADR-232) instead of a second, set-based copy.** One private set-based function computes the codes for a set of candidates (staff, shift type, work date, self); `institution_plan` calls it once for the window, and `private.institution_rule_breaches` (same signature, same answer) becomes a thin wrapper that passes its one candidate, so the hand command and the plan still share one rule text. Consequence for the tests: the probe's equality guard would then compare the new code with itself, so the package needs a **frozen copy of today's `private.institution_rule_breaches`** as the reference (the pattern of pgTAP 180 (4)).
- **Edge cases the set-based read must keep (from the current body):** rest looks at other assignments within ±3 days, days in a row walk up to `max_consecutive_days` beyond the window, R-h sums the whole ISO week and R-m the whole calendar month of each work date, both possibly outside `p_from..p_to`; the set query must read that wider neighbourhood, never only the window. `month_target_full` replaces `pensum_full`/`hours_unknown` (never two of them) and the code order is fixed. The read stays STABLE under one snapshot, so no new race with the hand assignment (that one keeps its row lock in `institution_assign_staff`).

## 6. Package STG-DB-57014 (#2158): cost bound and weekly count (2026-12-03 13:20, `eng`)

### 6.1 Criterion 5: cost bound of a ward month (ESTIMATE, set from measurements, never loosened to pass)

pgTAP 207 (`supabase/tests/database/207_stg_db_57014_month_bound.test.sql`) seeds one station with 36 synthetic persons, three classified shift types and one split shift, seven monthly targets, and **900 assignments in 30 days** (each person 25 of 30 days). It reads that month three times through `public.institution_plan` as the home lead.

- **Deterministic (asserted):** 900 assignments returned by each read; 0 calls of `private.institution_rule_breaches`; exactly 1 set-based reading per read; `institution_plan` carries `SET jit TO 'off'` (catalogue).
- **Bound (asserted, ESTIMATE):** median of the three reads ≤ **3000 ms**. Reason for the value: below half of the 8 s statement timeout of `authenticated` (unchanged), so a stall that doubles the cost still stays under the timeout; and ≥ 2.5× the CI measurement of the 760-assignment window in pgTAP 206 (946.5 ms and 979.5 ms, CI 47090853062 and 47093935546). The CI value for the 900-month is read from the `db` job log of the next CI run and recorded in the PR; the bound is only ever tightened from those values.
- **Diagnostic only:** the same 900 assignments read the way the plan read did before this package (a frozen copy of the per-shift reading, one call per assignment).

**Local measurement** (PostgreSQL 16 harness `scripts/local-pg16-db.sh`, not the test environment of record):

| Reading of the 900-assignment month | Median of 3 |
|---|---|
| per-shift reading before the package (frozen copy) | 1.18–1.43 s |
| set-based read, JIT off | 0.38 s |
| set-based read, JIT **on**, no guard | **1.86 s** (first read 3.4 s) |
| set-based read, session JIT on, function `SET jit TO 'off'` | 0.38–0.58 s |

**Finding (IMPLEMENTED in #2158):** the set-based query has a planner cost above `jit_above_cost`. With JIT on, compiling it costs more than the whole read, and the new read is then *slower* than the old per-shift one. `navora-staging` has JIT off (read-only check 2026-12-03), so staging never paid it; the CI database and any other server may differ. `public.institution_plan` therefore carries `SET jit TO 'off'` (function-level, results unchanged), and pgTAP 207 measures with JIT **on** in the session to prove the guard. Whether the CI database has JIT available is UNKNOWN; the guard makes it irrelevant.

**CI measurement** (`ci` 47104869849, `db` job 144247883686, head `e61af170`, GitHub runner; diagnostic line of pgTAP 207): 900-assignment month, session JIT on, function JIT off: **845.6 / 844.4 / 846.9 ms (median 845.6 ms)**; the frozen per-shift reading of the same month **2437.9 ms** (≈ 2.9× slower). Same run, pgTAP 206: 760 assignments 963.3 ms (the 206 fixture has two stations, 42 days and a denser neighbourhood per person). Bound 3000 ms = 3.5× the CI median; kept until `ci-repeat` gives ten more values, then tightened if the spread allows (never loosened).

### 6.2 Criterion 8: plan-load failures per week (ADR-243 (1)(d), AUT-305)

**What:** the number of app log lines `"event":"query.failed"` with `"op":"institution_plan"` per calendar week (Monday–Sunday, Europe/Zurich), split by `code` (e.g. `57014` statement timeout, `42501` no permission), **total over all homes**. Target 0; no threshold set (UNKNOWN, `eng`/`cra`). Per home is not measurable (the log allowlist has no institution key; a new key needs a `lca` privacy read and a `po` decision, out of scope).

**Where the line comes from:** `getPlan` in `src/features/home-plan/queries.ts` logs `logEvent("warn", "query.failed", { op: "institution_plan", code })` on every failed read, through the allowlist of `src/lib/log.ts` (keys `code`, `status`, `op`, `count`, `durationMs` only; no person, no home, no free text). One failed page read = one line (the overview A1 may read twice: the week and «Zu erledigen»; each failed read counts).

**How to read it (read-only):**
- Render dashboard → service `navora-staging` → Logs → search `institution_plan` with level `warning`, range «last 7 days»; count the lines per `code`. The Render log retention of this plan limits the range to the recent days (exact retention UNKNOWN to `eng`).
- Or the Render API / MCP `list_logs` with `resource` = the service id, `type` = `app`, `text` = `*institution_plan*`, `startTime`/`endTime` = the week; each `message` is one JSON line with `code` and `op`.

**First reading (2026-12-03, `eng`, read-only, Render MCP, range 2026-11-26 12:00 UTC to now):** 3 lines, all `code` `57014`: 2026-12-01 20:02:53 and 20:15:08 UTC, 2026-12-02 07:12:56 UTC (the path-18 red of §1 F1). ISO week 49 (from 2026-11-30) so far: **3 × `57014`**, 0 other codes. Baseline before #2158 is on staging.

**Not automated in this package:** a scheduled weekly count needs a read-only Render API key as a repository secret (founder setting; same need as criterion 7, named on #2144). Until then the count is read by hand (or by an `eng` session with Render access) and reported in the weekly status.

## 7. F1 check: the gap-order cover is not the cost (`eng`, 2026-12-03 17:10 Europe/Zurich)

Correction of the `eng` root cause of 2026-12-03 16:30 (#2158). The 57014 at 15:23:49 UTC was cancelled inside `private.order_member_step`, which `private.order_cover` calls. That context line is **one stack sample taken at cancellation**, not a measured cost. Measured in this run (synthetic data; staging reads read-only and rolled back):

| Reading on `navora-staging` | Time |
|---|---|
| `private.order_client_state`, 40 sent gap orders with a take | 2–4 ms each (first cold call 19 ms) |
| `public.institution_plan`, 1 week, home lead | 0.25–0.43 s |
| `public.institution_plan`, 42 days in 2028-02…06 (≈ 10 covers per window) | 0.23–0.44 s |
| Local PG16, 900-assignment fixture of pgTAP 207, 12 week reads plus 8 reads of 42 days in **one** session | 260–280 ms per week, 364–475 ms per 42 days; flat, so no generic-plan slowdown |

**Consequence (PROPOSED, decision `po`):** a set-based cover saves at most about 30 ms per read. It would also copy the eligibility logic (qualification, LEAVE1, availability), so F1 is not built. See #2158 comment 7384688557.

**`pg_stat_statements` on `navora-staging` (read 2026-12-03 ~16:20 UTC, cumulative):**
- `private.evaluate_all_signals()` (pg_cron, every minute): 21 683 calls, mean 1167 ms, max 12 920 ms, ≈ 7.0 h in total.
- All scalar RPCs: 23 996 calls, mean 364 ms, max 7774 ms, ≈ 2.4 h.
- `team_visit_alerts()`: mean 743 ms, ≈ 1.3 h.
- `my_signals()` (runs `evaluate_signals` inline): mean 500 ms, ≈ 0.9 h.
- The path-7 cancel at 15:23:41–49 did not overlap the cron run (15:23:00–01.6). Its cause is **UNKNOWN**.

**Incident caused by `eng`:** a ten-call read test against staging (16:13–16:15 UTC) left trivial reads without CPU. `my_signals()` was cancelled with 57014 in the startup of `access_ended`, and `staging-smoke` 47142973267 turned red in path 3. Rule from now on: no load or repeat tests against `navora-staging`. Measure locally (`scripts/local-pg16-db.sh`) or in CI only.
