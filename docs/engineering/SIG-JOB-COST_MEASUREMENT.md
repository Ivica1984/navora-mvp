---
id: SIG-JOB-COST
title: Step 1 measurement — where the per-minute signal job spends its time
author: eng
status: measured (step 1, before any change)
updated: 2026-12-04
---

# SIG-JOB-COST — step 1 measurement (criterion 1)

Run: scheduled `eng` run 2026-12-04 00:10–00:40 Europe/Zurich, branch `feature/sig-job-cost`, base `recovery/main`
`1153b34b` (migrations up to 20261021000204). No code changed before this measurement. Wall-clock numbers below are
observations, never test assertions.

## 1. Where the numbers come from

| Source | What | Label |
|---|---|---|
| **A. CI seed** | `supabase/seed.sql` (9 organisations, 40 care visits, **0 order takes**) on all 202 migrations, local PostgreSQL 16 (`scripts/local-pg16-db.sh rebuild`, developer tool; CI `db` stays the test environment of record). One `private.evaluate_all_signals()` inside a rolled-back transaction with `track_functions = 'all'`, counts from `pg_stat_xact_user_functions`; `auto_explain` (nested, analyze, buffers) for the inner plans. | IMPLEMENTED (measured locally) |
| **B. `navora-staging`** | Read-only: `pg_stat_statements`, row counts, and `explain (analyze)` of the **stable** read function `private.derived_exceptions_of` (a stable function cannot write; no `evaluate_*` function was executed on staging). PostgreSQL 17.11; `track_functions = none` there, so no per-function counters from staging. | IMPLEMENTED (measured read-only) |

## 2. Results

### A. CI seed: per-function counts of one `evaluate_all_signals()` (9 organisations)

Total 76 ms, 12 rows written.

| Function | Calls | Total ms | Self ms |
|---|---:|---:|---:|
| `private.evaluate_all_signals` | 1 | 75.1 | 2.1 |
| `private.evaluate_signals` | 9 | 72.5 | 7.5 |
| **`private.derived_exceptions_of`** | **9** | **53.2** | **46.1** |
| `private.signal_recipients` | 3 | 5.5 | 1.9 |
| `private.now` | 183 | 4.7 | 4.7 |
| `private.effective_exception_rules` | 20 | 3.9 | 3.9 |
| `private.access_ended` | 14 | 2.9 | 1.8 |
| `private.write_audit_event` | 15 | 2.5 | 2.1 |
| `private.after_threshold` | 61 | 1.1 | 1.1 |
| `private.signal_kind_of` | 10 | 0.2 | 0.2 |
| `private.outside_after_evaluate` | 9 | 0.6 | 0.2 |
| others (each < 1 ms) | | | |

- `effective_exception_rules`: 20 calls = 9 (main read) + 9 (inside `derived_exceptions_of`) + 2 (the SIG1-5 untaken
  loop). The loop's `lateral` has no outer reference, so it is one function scan per organisation that has open
  signals, not one per signal: checked with 3 open signals in 2 organisations → 2 calls. So it is **already
  O(organisations)** (at most 3 per `evaluate_signals`).
- `signal_kind_of` (immutable SQL, not `security definer`): 10 calls, inlined in the main read; not a cost.
- `derived_exceptions_of`: 87 % of the run. Its 25-branch union is a `security definer` SQL function, so it is never
  inlined and is **planned again on every call**: prepared copy of its body, custom plan, three runs: planning
  6.3 / 3.0 / 2.7 ms against execution 2.3 / 1.1 / 1.0 ms. On this seed, planning is the larger half.
- The CI seed has **no order take**, so the `take_member_dropped` branch (section B) costs nothing in CI. A cost test
  must seed takes itself.

### B. `navora-staging` (read-only, 2026-12-04 ca. 00:20)

- `select private.evaluate_all_signals()`: 22 011 calls, **mean 1 200 ms** (`pg_stat_statements`, top level only).
- Data: 9 organisations; care visits per organisation 729, 11, 10, 8, 7, 1, 1, 1, 1 (the 729 are almost all
  `staging-smoke` residue in organisation `…0019`); 46 safety signals; 0 visit status notes.
- `explain (analyze)` of `derived_exceptions_of(org, the 7 signal types)`: organisation `…0019` **555 ms and
  777 ms** (two runs); an organisation with one visit 64 ms.
- Per type, one statement with eight `derived_exceptions_of` calls for `…0019` (each call gated to one type by the
  PERF1 type gate):

| Type gate | ms |
|---|---:|
| `visit_overdue` (first call, cold) | 80.7 |
| `visit_stuck` | 13.4 |
| `visit_uncovered` | 11.9 |
| `visit_uncovered_hospital` | 11.6 |
| `visit_interrupted` | 12.3 |
| `no_show_open` | 11.3 |
| **`take_member_dropped`** | **516.5** |
| none (`__none__`, only the fixed cost of one call) | 10.3 |

- Cause of the 506 ms: in the `take_member_dropped` branch, `cross join lateral (select private.order_member_step(…))`
  runs for **every unreleased take visit** of the organisation (364 rows in `…0019`), and only afterwards the filter
  «visit under way, or still planned after its start» keeps **11** of them (5 under way). `order_member_step` is a
  stable plpgsql qualification check (grade, activities, availability, `access_ended`) of about 1.4 ms per call.
- About 10 ms per call are the fixed cost of one `derived_exceptions_of` call (planning of the 25-branch union in a
  warm session); a pg_cron run opens a new backend each minute, so its catalogue caches are cold and this part is
  larger there (not measurable read-only; UNKNOWN by how much).

## 3. Answer to the brief's open question 1 («which part dominates?»)

1. **Dominant on staging: the `take_member_dropped` branch of `private.derived_exceptions_of`**, i.e. one
   `order_member_step` call per unreleased take visit instead of per candidate visit (≈ 0.5 s of the 1.2 s mean).
   It grows with every take that `staging-smoke` or a real home leaves behind, so it is also the scaling risk for
   production.
2. **Second: the fixed per-call cost of `derived_exceptions_of`** (re-planning of the union, ≈ 10 ms warm × 9
   organisations, more in a cold pg_cron backend).
3. **Not dominant:** the rule read (`effective_exception_rules`, already one call per organisation in the main read)
   and the kind mapping (`signal_kind_of`, inlined). The proposal's option 4.2 «rules once per organisation, kind as a
   join» therefore gains nothing: both are already O(organisations). Criterion 4's premise «drop from O(rows) to
   O(organisations)» does not hold for these two functions; the O(rows) call is `order_member_step` (finding 1).
4. Option 4.3 (early exit for an organisation with nothing to evaluate): not chosen. With finding 1 fixed, the empty
   organisations cost about the fixed call cost only, and an exit condition would need its own proof.

## 4. Chosen change (HOW, `eng`; brief decision 3)

- **(a) `take_member_dropped`:** compute `order_member_step` only for a candidate visit (under way, or planned and
  past its block start): the lateral returns `null` for every other row, which the unchanged `st.step < 4` filter
  drops exactly as the unchanged status filter drops it today. Same rows, same columns, same keys; only the number of
  `order_member_step` calls changes (O(unreleased take visits) → O(candidate visits)). `derived_exceptions_of` is also
  read by `team_visit_alerts` and `operations_exceptions`; their output is unchanged (equivalence test over all
  types), they only get cheaper.
- **(b) dropped after measuring:** the untaken loop already reads the threshold once per organisation (see A). A
  rewrite into variables would also need a guard for a missing `signal_untaken` rule (today: no row, no escalation;
  with a null threshold `after_threshold` would return the creation time and escalate at once), so it would add risk
  for no gain. `evaluate_signals` is not changed.
- **(c) not in this package unless (a)+(b) are not enough:** cutting the fixed per-call planning cost (for example
  one evaluation read for all organisations). It would restructure `evaluate_all_signals` and needs its own
  equivalence argument; `eng` reports the staging value after (a)+(b) first (criterion 7).

## 5. Structural bound for criterion 4 (set from this measurement)

- `private.order_member_step` calls in one `derived_exceptions_of(org, …)` read ≤ the number of the organisation's
  candidate take visits (under way, or planned and past their block start); a seeded test with many future take visits
  and few candidates must show it (red today).
- `private.effective_exception_rules` calls in one `evaluate_signals(org, true)` ≤ 3 (main read, the read inside
  `derived_exceptions_of`, the untaken threshold), independent of the number of open signals (already met today;
  asserted so it cannot regress).
- `private.signal_kind_of`: immutable SQL, inlined into the main read (10 calls for 9 organisations); not asserted.

AI label: measurement of fixed rules; no model; no test substitute; synthetic data only; D-35 rule A unchanged.

## 6. After the change (local, same CI seed; CI and staging values follow in the PR)

- pgTAP 208 (seed + 61 live takes of one member, 122 take visits, 1 candidate): `order_member_step` calls in one
  `take_member_dropped` read **61 → 1** (red on `59a3f632`: CI `db` job 144679211192 «61»; green locally after 0205).
- pgTAP 209 Part A: old (frozen 1153b34b body) and new return the same rows for every organisation, nine type lists
  and eleven clock times; a mutant with `>` instead of `>=` at the block start is caught (5 assertions red).
- One place for the candidate condition (review finding 4 on #2185, 2026-12-04 01:10, taken over at 03:20): the
  condition is a lateral `cand.is_candidate`, read by both the step and the filter, so a later edit cannot widen the
  filter while the step stays null (that would drop rows silently: a missed P1). Same rows; 0205 regenerated from the
  source file (the migration is not merged and was never applied to `navora-staging`: PR runs are dry runs only).
- pgTAP 210 Part B (criteria 2 and 3), end to end through the unchanged `evaluate_signals`: OLD (frozen 1153b34b body
  re-created inside a rolled-back subtransaction), MUTANT (frozen body with `st.step < 1`) and NEW (live) over 19 clock
  steps (Thursday 2026-11-19 07:40–16:00 and the DST day 2027-03-28 01:59 CET–04:46 CEST), every organisation, each
  step evaluated twice. OLD = NEW at every step (signals, episodes, deliveries, escalations, outside results); MUTANT ≠
  OLD (the harness is not comparing the live function with itself); the second evaluation writes nothing. Coverage:
  all seven mapped types delivered, P2→P1 at 10:00, an episode end, untaken escalations, outside results
  `outside_working_time` (07:59) and `pending` (08:00), a recipient whose access ended, two visits on the DST day (one
  in the gap). Local PG16: 23/23 (7 s); CI values in the PR.
- Staging before/after (criterion 7): after the merge, as a `pg_stat_statements` delta over a named window.
