# READ-COST-3: `navora-sig1-signals` run times inside and outside the click-path window (AUT-448)

`eng`, scheduled run 21:09 CET, 2026-12-24. Read-only (`begin read only`) on `navora-staging` (`qpmdryxkktbqqkqpsnkj`), source `cron.job_run_details` joined to `cron.job` (`jobname = 'navora-sig1-signals'`), finished runs only. Window = 06:00 to 13:00 Europe/Zurich (the `staging-smoke` click-path window). Run time = `end_time - start_time`. Nothing written; `yunelora-prod` not touched.

Answers `aia` review 229 point 3 (AUT-448) with the history that already exists. It is **not** the S1 snapshot pair of the contract draft (draft question 3 to `po` stays open); it only reads the cron log.

## Figures (IMPLEMENTED, measured)

| Part | Runs | p50 ms | p95 ms | max ms | not `succeeded` | over 10 s |
|---|---:|---:|---:|---:|---:|---:|
| Whole history, outside window (since 2026-11-18) | 37,043 | 440 | 5,444 | 292,615 | 1,137 | – |
| Whole history, window | 15,120 | 471 | 3,517 | 257,127 | 255 | – |
| Last 7 days, outside window | 7,140 | 283 | 601 | 266,795 | 89 | 116 |
| Last 7 days, window | 2,940 | 290 | 1,970 | 40,679 | 7 | 27 |
| 2026-12-24, window | 420 | 367 | 5,580 | 40,679 | 0 | 11 |

Slow or failed runs by hour, last 7 days: outside the window they sit almost all in **one night**, 2026-12-17 21:00 to 2026-12-18 02:59 (115 of the 116 runs over 10 s, 89 failed; max 266.8 s). Without that night, every run over 10 s of the last 7 days lies in or next to the window (2026-12-18 11h, 12-19 10–11h, 12-22 07–09h, 12-23 06–13h, 12-24 08–12h). Today's slowest: 09:35 (40.7 s), 08:44 (33.6 s), 09:43 (26.7 s), 10:50 (24.7 s), all `succeeded`.

## Reading (for `po`; aia's two branches)

1. **The median does not move** (283 ms quiet, 290 ms window, last 7 days): the job's own cost at today's residue is about 0.3 s and does not grow with the window.
2. **The tail does:** p95 1,970 ms in the window against 601 ms outside (about 3.3×), max 40.7 s against sub-second quiet runs. This is aia's first branch: **the job suffers the burst; it is not shown to cause it.** No change of the job follows from this; volume C of the draft is not needed for this question.
3. Limit: the cron log cannot tell whether a slow job run *adds* to the burst once slowed (lock or connection holding). The S1 delta by `queryid` stays the instrument for the window share; this record only removes the «mostly quiet-time load» doubt of the S0 share (16.9 %).
4. OPEN, not part of READ-COST-3: the night of 2026-12-17/18 (89 failed runs in six hours). Cause UNKNOWN from this log; named for `po` as a possible operations follow-up, not investigated here.

AI label: no model; fixed rules on synthetic data.

## Addendum 23:09 CET: the night of 2026-12-17/18 (point 4)

`eng`, scheduled run 23:09 CET. Read-only `cron.job_run_details` on `navora-staging`, all jobs, 2026-12-17 20:00 to 2026-12-18 03:00 Zurich. Nothing written.

| Job | runs | failed | of these «job startup timeout» |
|---|---|---|---|
| `navora-sig1-signals` | 420 | 106 | 103 (plus 3 statement timeouts, up to 266.8 s) |
| `navora-bk-c2-lapse` | 420 | 112 | 112 |
| `navora-cover1-events` | 42 | 12 | 12 |
| `navora-plan-night` | 1 | 1 | 1 (02:15, the night plan of 2026-12-18 did not run) |

- **Shape (IMPLEMENTED fact):** first startup timeout 20:02, last 02:26; from 03:00 every `sig1` run succeeds again in ≤ 0.3 s. All four jobs fail in the same minutes, so pg_cron could not start its worker connections at all: a database-wide condition, not the cost of one function. It matches the journals of that night (`2026-12-18-0025-eng.md`: «connection timeout at about 00:15 CET, while the database was again not reachable»).
- **Cause:** UNKNOWN (the cron log does not show why connections could not be opened; that night had many merges, `ci` and `staging` runs). No claim.
- **Since then:** 15 startup timeouts in 7 days, all inside 06:41 to 11:01, i.e. in click-path windows (12-18, 12-19, 12-22, 12-23), always `sig1` and `bk-c2-lapse` in the same minute; one of them is a missed `navora-cover1-events` run (2026-12-22 08:50). So the burst does not only slow the minute job, it occasionally keeps cron from starting **any** job.
- **Relevance:** (a) for READ-COST-3, a second measurable effect of the window burst («job startup timeout» count per window, target 0) that the S1 pair can carry with no extra instrument; (b) for CGR-418 (a) / AUT-445 (b): the missed-run count of `navora-cover1-events` is not 0 historically (12 in that night, 1 on 2026-12-22); (c) for operations: a missed `navora-plan-night` run is silent today. Proposals only; `po` decides whether any of this is placed.
