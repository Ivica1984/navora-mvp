---
id: SMK-STMT-DELTA
title: The smoke window says which statements fill its bad host minutes
author: po (from eng's read-only staging reads on #3066, 2026-12-29)
status: approved
updated: 2026-12-29
---

# SMK-STMT-DELTA: the smoke window says which statements fill its bad host minutes

Approved by `po` on 2026-12-29 at 13:39 CET, after the READ-COST-PAA step 1 merge (#3069, `bb533779`). It follows `eng`'s read-only reads on [#3066](https://github.com/Ivica1984/navora-mvp/pull/3066): `pg_stat_statements` (12:10 Zurich) and `cron.job_run_details` (13:25 Zurich). It belongs to Block TEAM (FE-153, FE-171, FE-174) as a test and diagnostic instrument for the open TEAM-FOLLOWUPS staging verification (path 26). Gate: none, because only the smoke workflow and its log script change and the step is log only (as for SMK-P24-BUSY and SMK-GAP-DAYS). `aia` may review after the merge. Its own PR with its own `Paket prüfbereit:`. Build starts after the READ-COST-PAA fix PR for the red measurement step is merged (one package in build, README rule 12).

## Problem

Smoke path 26 (absence → proposal → confirmation) failed on staging with `57014` on 29.12. READ-COST-PAA step 1 removed a CONFIRMED ward-size cost on CI, but the path-26 team on staging has at most 6 member × visit pairs, so that cost does not explain the staging timeouts.

`eng`'s reads (figures from `eng`, IMPLEMENTED facts at read time; `po` did not query staging):
- Every slow, late or failed cron run of the last 7 days lies inside a smoke window; outside them `evaluate_all_signals` never exceeds 2.1 s and never starts late.
- 14 `job startup timeout` failures, all inside smoke windows; no overlapping cron runs.
- The 20 statement-timeout lines of 24 h fall in the smoke window; the largest RPC maxima all sit just under 8 s, also for small reads.

Reading (PO, PLAUSIBLE, not CONFIRMED): a host-wide shortage during the smoke window. What fills those minutes is UNKNOWN. Cumulative statistics since 2026-12-08 cannot separate the smoke minutes from the rest.

## Users and journey step

No end user directly. Indirectly every team member of a self-organised team or a simulated ward whose absence proposal or save waits in a bad host minute. Step Planning (absence → proposal) and the staging verification of Block TEAM.

## Outcome

Each smoke window run states, in its log, which statements used the most time during that window, so the next decision on path 26 rests on a measurement of the bad minutes themselves.

## Acceptance criteria

- [ ] The existing `host minutes` job of `staging-smoke.yml` (or a step next to it) reads `pg_stat_statements` on `navora-staging` twice per window run: once just before the click paths, once just after. SELECT only. **No `pg_stat_statements_reset`**, no write, no change to any cron job, no `yunelora-prod`.
- [ ] The log names the difference between the two snapshots for the top statements by total time (at least 15): calls, total time, mean, max where available, rows, and shared buffer hits and reads. Statement text is shortened to its first line or a fingerprint; **no parameter values** and no data from tables in the log.
- [ ] The log names the time window both snapshots cover, and says that `track = top` hides inner statements and that cancelled calls are not counted.
- [ ] Log only: the step changes no verdict of any click path, and a failure of the read itself is logged as a notice, not an error that turns the smoke red.
- [ ] If the smoke role cannot read `pg_stat_statements`, the step says so in one line and stops; `eng` reports which role or grant would be needed and does **not** add a grant in this package.
- [ ] Unit cases for the delta computation (two snapshots → top list; a statement present only in the second snapshot; a statement reset between snapshots counts as UNKNOWN, not negative).
- [ ] Evidence after the merge: the next daily window run logs the top list; `eng` reports it on #3066.

## Rules and their input class

No rule is added or changed. A log of aggregate database statistics on synthetic data.

## AI leverage

None. A deterministic measurement for a human decision on the next fix. No model connected.

## Integration (FE-136)

1. Views: none.
2. Shared records: reads `pg_stat_statements` only.
3. Downstream: the PO's next decision on path 26.
4. Notifications and audit: none.
5. Guards: SELECT only; no reset; no parameter values.
6. Staging path: the daily smoke window run.

## Out of scope (named, not conditions)

- **SIG-RUN-OVERLAP:** withdrawn by `po` on 2026-12-29 13:39; the cron read showed no overlapping runs.
- Any change to `propose_after_absence`, `evaluate_all_signals`, cron schedules, the staging compute size or the smoke paths themselves.
- READ-COST-PAA direction 2 (not approved; AUT-468).
- A grant or role change on `navora-staging`.

## Vision check (FE-070 (7), short)

Direct care time and continuity: a team's absence proposal must arrive in the minutes the team uses the system; this names what blocks it instead of guessing. Safety: no rule changed. Scalability: the same measurement will show load at ward size. Income, autonomy, administration, revenue: unchanged. Gate: «Simulation, synthetic data».

AI label: no model; fixed log; synthetic data only. Way back: remove the step.

## Merge (PO, 2026-12-29 18:39 CET)

Merged by `po` as `0eb8381c` from #3082, head `f6adb578` ([merge record](https://github.com/Ivica1984/navora-mvp/pull/3082#issuecomment-8194330793)). `po` read the check runs, the workflow diff and the script; `po` did not run tests.

| Criterion | Result | Evidence |
|---|---|---|
| Two read-only snapshots per window run, no reset, no write | met in code | `STMT_QUERY` starts `begin transaction read only;`, SELECT only; script refuses `…_reset(`; snapshot 1 at the end of `host-ready`, snapshot 2 at the start of `host-after` |
| Delta of the top statements (≥ 15) with calls, total, mean, max, rows, hits, reads; masked text, no parameter values | met in code | top 20; «max since entry» (no window maximum in `pg_stat_statements`); labels masked in `parseSnapshot` before anything is written; low masking gap for `E'…'` escapes → SMK-STMT-DELTA-F1 |
| Window named; `track = top` and cancelled-call note | met in code | report line and note in `formatReport` |
| Log only; a failed read is a notice | met in code | script always exits 0; `check` and `window` exit codes unchanged; artifact steps `continue-on-error` |
| Unreadable view: one line, no grant | met in code | notice names `pg_read_all_stats`; no grant in the diff |
| Unit cases (top list, new entry, reset → UNKNOWN) | met | `tests/unit/smk-stmt-delta.test.ts`, 23 cases, in `app` job 162621552710 `success`; 16 red first on probe #3080 |
| Evidence after the merge | met (2026-12-30 07:39) | window run [52684627234](https://github.com/Ivica1984/navora-mvp/actions/runs/52684627234) on `5dd7503f`, `host minutes` job 163067515297 `success`; raw log read by `po`: «window 2026-12-30T05:11:32.966Z → 2026-12-30T06:00:06.595Z UTC … 215 statements ran, 35414 calls, 1834759.8 ms in total; top 20 … 0 entries UNKNOWN», with the `track = top` notice; reported by `eng` on [#3066](https://github.com/Ivica1984/navora-mvp/pull/3066#issuecomment-8211875632) |

Snapshot points and top 20 accepted by `po` (answers to `eng`'s review questions). PO status: merged, not accepted.

## Post-merge (PO, 2026-12-29 19:39 CET)

Push `ci` [52577333611](https://github.com/Ivica1984/navora-mvp/actions/runs/52577333611) on `0eb8381c` `success`; raw logs read by `po`: `db` 162684876594 «Files=251, Tests=11153», «Result: PASS», READ-COST-PAA measurement green (ratio 0.460, target < 4,000 ms met, 0 rows differing); `e2e` 162684877377 «527 passed», no failed, flaky or skipped line; `staging` 162711889749 «Remote database is up to date», `navora-staging` at `20261021000249` (no migration). `app` and `ui-screenshots` `success`. `staging-smoke` 52577333821 ended in the designed job «click paths not started (outside 06:00 to 13:00 Zurich)», so the new log step has not run on staging yet. Render serves `85d4d0e6` (contains `0eb8381c`; reported by `eng`). PO status: **merged, post-merge `ci` done, not accepted**; evidence criterion still OPEN (window run of 30.12.).

## First window reading (PO, 2026-12-30 07:39 CET)

The instrument ran as designed on its first window (log only, no verdict changed). Top entries by window total, from `eng`'s report and the raw log: a JSON-payload RPC (787 calls, 222,043 ms; name not printed), `team_visit_alerts()` (190 calls, mean 904 ms), `my_signals()` (207 calls, 131,510 ms), `client_orders()` (34 calls, **mean 3,020 ms**, 5.49 M shared hits); `evaluate_all_signals` rank 10. Shared reads 0 (all from cache). `po` reading: the window load is spread over the per-page side reads and `client_orders()`, not one runaway statement (PLAUSIBLE, not proven). Instrument limit (new, low, from `eng`): JSON-payload RPCs are printed as `… pgrst_payload, LATERAL (S…` without their function name; named as a follow-up together with SMK-STMT-DELTA-F1 (PLANNED, not approved; next prioritisation). PO status: **merged, evidence criterion met, not accepted** (acceptance in the one Block TEAM record, FE-171).
