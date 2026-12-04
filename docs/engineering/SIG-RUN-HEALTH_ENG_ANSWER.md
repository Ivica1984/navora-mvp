# SIG-RUN-HEALTH: engineering answer to the draft (feasibility, design proposal, estimate)

**Role:** `eng`, scheduled run 2026-12-04 09:10 Europe/Zurich. **Status:** proposal for the draft brief [`docs/agents/briefs/SIG-RUN-HEALTH.md`](../agents/briefs/SIG-RUN-HEALTH.md) (`po` draft 08:39). The brief is **not approved**; this note builds nothing, adds no migration and changes no order (FE-150 (3), WORKING MODE 7). It answers the brief's two open questions for engineering and names one weakness of the draft before any code exists (WORKING MODE 1).

## 1. Facts (IMPLEMENTED, read from code on `recovery/main` `51b14c5f`)

- `private.evaluate_all_signals()` (newest definition: migration 0064; no later migration redefines it) loops over every organisation, calls `private.evaluate_signals(org, true)` and then **upserts** `private.signal_scheduler_runs (organization_id, ran_at)` with `now()`. One row per organisation, no history.
- The per-organisation lock is inside `private.evaluate_signals` (source `supabase/schema/functions/private.evaluate_signals.sql`, line 20): `pg_try_advisory_xact_lock(...)`; when it is held, the function **returns 0**, the same value as «evaluated, nothing new».
- `public.signal_evaluator_health()` and `private.signal_evaluator_live()` say «live» when `ran_at` is at most 5 minutes old.
- `getSignalEvaluatorHealth()` (`src/features/signals/queries.ts`) returns `[]` on a read error, which renders as nothing (AUT-188, #1679, still open).

## 2. Facts (IMPLEMENTED, read-only check of `navora-staging`, `cron.job_run_details`, job `navora-sig1-signals`, 48 h back from 2026-12-04 ca. 09:20)

| Measure | Value |
|---|---|
| Runs recorded | 2880 |
| Failed runs | 90: 88 «job startup timeout», 2 «canceling statement due to statement timeout» |
| Time of all 90 failures | 2026-12-03 17:14–22:10 Zurich (before 0205) |
| Runs > 60 s / > 30 s | 13 / 27, all before 0205 (max 172.8 s) |
| Median / p99 duration | 0.54 s / 29.5 s (48 h, both periods) |
| Gaps between **successful** runs > 2 min / > 5 min | 29 / 7 |
| Longest gap between successful runs | 815 s (13.6 min), ended 2026-12-03 21:10 Zurich |
| Since 0205 (2026-12-04 ca. 05:35) | 0 failed, 0 runs > 30 s |

Reading: on the evening of 2026-12-03 the P1 evaluator was absent for up to 13.6 minutes. 7 gaps passed the existing 5-minute line (only visible to someone who had `/operations` open at that moment); **22 gaps between 2 and 5 minutes were invisible**. This is exactly CGR-325. 0205 removed the cause on staging for now, but the reporting gap stays.

## 3. Answer to open question 1: is `signal_scheduler_runs` enough?

**No**, for three reasons:

1. **A skipped organisation is recorded as a run.** `evaluate_all_signals` upserts `ran_at` whether `evaluate_signals` evaluated or skipped on the lock, because both return 0.
2. **No duration.** `ran_at` is `now()`, the transaction start, identical for every organisation of one run; the end is not recorded.
3. **No history.** One upserted row per organisation cannot count events «per organisation and day» (criterion 3) or within a window W (criterion 2).

**The weakness the draft does not name (important for the design):** a run that fails or never starts **cannot record itself**. pg_cron runs the job in one transaction; a statement timeout rolls back every write of that run, and a «job startup timeout» never executes the function at all. All 90 failures on staging belong to this class. So a recorder that only writes «this run overran» or «this org was skipped» would have seen **none** of the 2026-12-03 events. Criterion (1) «every run records start, end …» is therefore not achievable for the runs that matter most.

**Proposed design (HOW, `eng`):** detect lateness from the **gap**, written by the next successful run, not from the late run itself.

- New small table `private.signal_run_health (organization_id, day_zurich date, late_count int, skipped_count int, last_late_at timestamptz, last_gap_s int)`, primary key `(organization_id, day_zurich)`: one row per organisation and day, bounded growth, no retention job. RLS on, `revoke all` from `public, anon, authenticated`; read only through a `security definer` reader with the same Operations/administrator check as `signal_evaluator_health()`.
- `signal_scheduler_runs` gets two columns: `finished_at timestamptz` (`clock_timestamp()` after the organisation) and `outcome text check (outcome in ('done','skipped'))`. Existing readers keep working (`ran_at` unchanged in meaning for `done`).
- `evaluate_all_signals` (complete `create or replace` from the CI database definition, TESTS 6; and, since it becomes part of a released package, added to `supabase/schema/functions/MANIFEST.json` with required guards `SECURITY DEFINER`, `SET search_path TO ''`, `push_dispatch_kick`):
  - before the call, takes `pg_try_advisory_xact_lock` on the same key itself. Advisory locks are re-entrant in the same session, so `evaluate_signals` still gets its lock; **`evaluate_signals` stays byte-identical** (no equivalence risk, no new pgTAP 209/210 surface). The outer lock is released at the same moment as today (end of the cron transaction), so lock duration does not change.
  - on `false`: records `outcome = 'skipped'`, increments `skipped_count`, does **not** overwrite `ran_at` (so the 5-minute line stops reporting a skipped organisation as live).
  - on `true`: before the update, reads the previous `ran_at`; if `now() − previous ran_at` exceeds **L + 60 s** (one job period), increments `late_count` with the gap; then writes `ran_at`, `finished_at`, `outcome = 'done'`.
- The health reader returns per organisation `running` (unchanged), `late_today`, `skipped_today`, `last_late_at`; the line shows the delay item while `last_late_at` lies inside W, and clears by itself (criterion 3, no acknowledgement).
- **L and W stay OPEN for `cra`** (CGR-325 names 60 s; `eng` sets no number). Technical note for `cra`: the job period is 60 s, so L below ca. 30 s would report normal pg_cron start jitter.

**What this design does not see (stated, not hidden):** a gap is reported when the evaluator **comes back**, not while it is still absent. While it is absent, the existing 5-minute line (SIG2-11) is the only signal, and it stays unchanged. Seeing a 2–5-minute absence **while it lasts** would need a reader that compares `ran_at` with the clock at read time (cheap: the reader already does that for 5 minutes; a second threshold L_live is the same expression). I propose `cra` decides whether the line also shows «Signalprüfung verzögert» live when `ran_at` is older than L + 60 s; it costs one comparison in the reader, no write.

## 4. Answer to open question 2: a long run in pgTAP without sleeping?

**Yes.** The clock is already injectable: `private.now()` (migration 0067, DST1/ADR-081) returns `navora.test_now` where the test-clock row exists (CI and local only). Proposal: the gap rule uses `private.now()` instead of `now()`; the tests then:

- **Positive (5):** run `evaluate_all_signals()` at test time T, set `navora.test_now` to T + L + 61 s, run again → exactly one `late_count` for that organisation, none for another organisation.
- **Skipped (5):** the existing CI step `concurrency-sig1-lock` already runs two psql sessions; one holds `pg_advisory_lock(hashtext('navora.sig1'), hashtext(org))`, the other runs `evaluate_all_signals()` → `outcome = 'skipped'`, `skipped_count = 1`, `ran_at` unchanged. Inside one pgTAP session this cannot be shown because the lock is re-entrant; I name this rather than fake it.
- **Negative (6):** on-time run → no item; another organisation's row never appears in the reader for this caller (RLS/reader test with two synthetic organisations); `team`/`field` roles get no row; equivalence: the set of signals, deliveries and escalations after the run is identical with and without the recorder (pattern of pgTAP 209/210).
- **Guards:** catalogue test that `evaluate_all_signals` keeps `security definer`, `search_path = ''`, the `push_dispatch_kick` call, and that `anon`/`authenticated` cannot execute it; the new table has RLS on and no grant to `anon`/`authenticated`.
- **Migration idempotency:** `create table if not exists`, `alter table … add column if not exists`, `create or replace function`, grants/revokes repeated; a second apply in CI must be a no-op.

## 5. Race and edge cases checked (simulation, not run)

- **Two runs at once:** pg_cron does not start a second instance of the same job while one runs; the realistic concurrency is a page poll (`evaluate_signals(org, false)`) holding the lock. Then the cron run records `skipped`, although the poll has evaluated the organisation. Proposal: count a skip as harmless when `signal_evaluations.evaluated_at` for that organisation lies inside the current minute (the poll did the work), so `skipped_count` counts only true misses. `cra` to confirm.
- **Upsert row lock:** today a concurrent caller that upserts `signal_scheduler_runs` for the same organisation waits on the row lock until the first transaction commits. With the design above a skipped organisation writes only `outcome` and the day counter; the row lock wait stays as today (no new wait). Named for `cra`, not a change.
- **Day boundary:** `day_zurich` via `private.at_zurich`/Europe/Zurich, so a gap across midnight counts on the day it was reported.
- **Organisation added mid-day:** no previous `ran_at` → no gap counted on its first run.
- **Kill switch:** none needed for a pure recorder; the way back is one migration that restores the previous function body from its source file.

## 6. Further proposal (not in the draft, for `po` to place, never silently in the package)

**SIG-RUN-ISOLATE:** today one organisation's error (or a statement timeout) aborts the whole run, so every organisation loses its evaluation. A per-organisation sub-transaction (`begin … exception when others` around one organisation) would confine an error to that organisation and record it as `failed`; a statement timeout (`query_canceled`) still aborts the run and is deliberately not caught. This changes failure behaviour of a safety pipeline and needs `cra`; therefore a separate later item, not part of SIG-RUN-HEALTH.

## 7. Estimate (estimate, not measured)

2–3 `eng` runs, as the draft says: one migration (table, two columns, function body, reader), pgTAP (positive, skipped via the concurrency step, negative, equivalence, catalogue), the reader change plus AUT-188 in `src/features/signals/` and `EvaluatorHealth.tsx`, one e2e for «Status unbekannt», `ui-screenshots` at 390 px. No new staging path (the full smoke is the regression proof, as in the draft).

## 8. Labels

- Fixed, checkable rule: the gap rule and the skip record. No AI model, no test substitute. Synthetic data only; D-35 rule A unchanged.
- IMPLEMENTED: facts in sections 1 and 2. PLANNED: nothing (draft not approved). OPEN: L, W, L_live, the harmless-skip rule (`cra`); start of the package (founder «Ja», FE-150 (3)). UNKNOWN: production failure rates (no production project).

## 9. Addendum 2026-12-04 15:10: technical answer to `aia` review 137 (AUT-315, AUT-316, AUT-317)

Still a proposal for the unapproved draft; nothing built, no order changed.

**AUT-315 (reader roles), facts (IMPLEMENTED, `recovery/main` `51b14c5f`):**

- `public.signal_evaluator_health()` (0064, lines 189–198) returns `organization_id`, `last_run_at`, `running` only for memberships with role `operations` or `admin`; it renders only on `/admin` and `/operations` (`EvaluatorHealthNotice`).
- A team-side carrier already exists: `public.my_push_state()` (0064, lines 201 ff.; `security definer`, `search_path = ''`, execute for `authenticated`, own rows only) already returns `evaluator_running` (bool over the caller's organisations) and sets `active` false while the evaluator is not live (SIG2-11 (2)). The app reads `active` on `/settings` and `/team`; `evaluator_running` is returned but **not read** by `getMyPushState()` (`src/features/push/queries.ts`).

**Proposal (HOW, if `po` decides the team sees its own line; scope `po`, place `uxa`, safety `cra`):** do **not** widen `signal_evaluator_health()` (it returns the raw run time and serves Operations). Add one small reader `public.my_signal_run_state()` returning per caller organisation only fixed booleans `running`, `late_recent` (from the gap record of section 3, inside W) and `late_live` (L_live, section 3), with no time stamps, counts or per-person fields; same guards as `my_push_state()`; failure → «Status unbekannt» (AUT-188), never silence. A separate reader keeps a push read error from hiding the timeliness line and vice versa. Tests to add to the contract: member of org A sees only A; `anon` cannot execute; a `team`/`field` member gets booleans only (catalogue test on the return type); same fixed words on `/team` and `/operations`. Effort: plus ca. one `eng` run on top of section 7 (estimate).

**AUT-316:** agreed; section 3 already offers the live comparison (`ran_at` older than L_live at read time, no write). It is one expression in the reader and needs no extra pgTAP clock beyond `private.now()`. L, W, L_live stay `cra`'s.

**AUT-317:** noted; STG-SMK-SCOPE-PRE stays a proposal for `po` (diagnosis file `probes/STG-SMK-2026-12-04_DIAGNOSIS.md` §3).
