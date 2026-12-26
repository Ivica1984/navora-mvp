---
id: SMK-HOST-READY
title: Staging smoke starts its click paths only on a ready database host
author: eng
status: in-progress
updated: 2026-12-14
---

# SMK-HOST-READY: staging smoke starts its click paths only on a ready database host

Draft by `eng` (run 2026-12-14 20:09 CET), as asked by `po` in the 19:39 cycle (*Active now*: «SMK-HOST-READY, brief by `eng`», placed after FIELD-COVER-OVERLAP). This is a contract proposal for `po` to confirm or change. Nothing is built yet. Test instrument only: no product code, no migration, no change to any click path or assertion.

## Problem

R6 (TEAM hand-over evidence, FE-166) needs a `staging-smoke` window with `full=yes` and no `57014`.

- Since 2026-12-14 afternoon, three push smokes went red at the **first sign-in**: window 5 path 24 on `8419588`, `c1ecabb2` and `96211874`.
- All three fall into minutes where `pg_cron` on `navora-staging` itself reports «job startup timeout». `eng` classified them in [#2563 comment 7709153203](https://github.com/Ivica1984/navora-mvp/pull/2563#issuecomment-7709153203).
- Such a red says nothing about the paths. It still uses up a window, and a person has to read the logs to see that.

Measured on `navora-staging`, read-only, 24 h up to 2026-12-14 ca. 20:15 CET (IMPLEMENTED evidence):
- The two every-minute jobs (`navora-sig1-signals`, `navora-bk-c2-lapse`) logged 330 «job startup timeout» runs against 2546 successful ones.
- 190 of 1438 minutes were «bad»: a failed run, a run longer than 30 s, or fewer than two runs.
- 77.8 % of minutes had three clean minutes before them.
- The longest bad stretch was 9 minutes.
- Root cause of the stalls: UNKNOWN. That is the open founder question «R6 and the staging host» (FE-165 (b), options (i)–(iii)).

## Users and journey step

- **Founder and `po`:** they read the smoke verdict.
- **`eng`:** classifies reds.

No care-journey step changes. No client, team or carer sees anything new.

## Outcome

- A smoke run starts its click paths only after the database host has been ready for 3 minutes.
- A run that never sees a ready host ends as «host not ready». It counts as **no** R6 window and is **never green**. This is the PO condition of 19:39.
- Every run logs the readiness check, so the R6 reader sees it without querying the database.

## Acceptance criteria

- [ ] **Readiness rule (fixed, checkable):** a minute is clean when both every-minute `pg_cron` jobs have exactly one finished run in it with status `succeeded` and a duration of at most 30 s. The host is ready when the last 3 finished minutes are clean.
- [ ] **Waiting:** the check is repeated every 30 s for at most 15 minutes. The longest bad stretch measured was 9 minutes; the limit is an estimate.
- [ ] **Ready:** the click paths start as today. One `::notice` line names the 3 clean minutes (UTC) and the waiting time.
- [ ] **Never ready within the limit:** no click path runs. A new verdict state `host-not-ready` is written with `full=no`. The job ends **non-green** (failure), like `precondition-missing`. It shows a `::warning` «Host nicht bereit (pg_cron), kein R6-Fenster, kein Liefernachweis», naming the bad minutes.
- [ ] **Fail closed:** if the check cannot read the host (connection error, timeout, empty result), the state is `host-not-ready`, never «ready». A host that cannot be read is not ready.
- [ ] **After the paths:** the same query runs once more for the minutes of the click paths and logs the bad minutes as a count and a list. This is **log only**. It changes no verdict: a red path inside a bad minute stays `red`. Re-reading such reds would change the R6 criterion (founder option (ii)), and only the founder decides that.
- [ ] **Negative tests (unit, `scripts/`):**
  - a bad minute among the last 3 → not ready;
  - a missing run → not ready;
  - a run longer than 30 s → not ready;
  - a query error → not ready;
  - `host-not-ready` never gives `green` or `full=yes`, whatever the path outcomes.
- [ ] **Positive tests:**
  - 3 clean minutes → ready;
  - the verdict table is unchanged for every existing state (the current unit cases stay as they are).
- [ ] **Permission and secret test:** the readiness job holds the database secret. The Playwright job does not: a test checks this by parsing the workflow file. The query runs in a read-only transaction and selects only `jobid`, `status`, `start_time` and `end_time`. No `command` and no `return_message` text leaves the database; the «startup timeout» class is derived from status and duration.

## Rules and their input class

- One rule (host readiness). Its input is none of the three care classes: it is an infrastructure fact (job run status and duration) and touches no care data.
- It ranks, routes and escalates nothing in care. Nothing goes to the adviser.

## AI leverage

None, with a reason: this is a deterministic CI start condition. AI label: fixed rule on infrastructure data. No model, no personal data.

## Integration (FE-136)

1. **Views changed:** none.
2. **Records:**
   - read-only `cron.job_run_details` on `navora-staging`;
   - nothing written;
   - `yunelora-prod` never touched.
3. **Downstream:**
   - the `staging-smoke` verdict and its `report a red staging smoke` job;
   - `host-not-ready` is reported like `precondition-missing`, with its own sentence.
4. **Audit and notification:** job log lines and the existing red-smoke comment. No product audit row.
5. **Protection:**
   - read-only transaction;
   - only the commit on `recovery/main` gets the secret (the existing guard step);
   - a separate job without `npm ci` holds the secret.
6. **Staging path:** the next push smoke after the merge shows the readiness line. «Verified» = one run with the line logged plus one `host-not-ready` case in the unit tests. A real `host-not-ready` run cannot be produced on demand.

## Technical design (proposal; `eng` owns HOW)

- **New job `host-ready`** in `staging-smoke.yml`.
  - It runs `needs: [scope]` and after the existing «wait for migrations and Render» step. That step moves into this job, or `host-ready` runs right before the paths; to settle in the build.
  - It runs only `psql` (preinstalled on the runner) with `STAGING_DB_URL` (the existing owner secret of the `ci` `staging` job; no new secret, no founder step).
  - It reads no npm package, so no third-party code ever runs next to the secret.
  - Output: `ready=yes|no` plus the clean and bad minutes.
- **`smoke` job:**
  - `needs: [scope, host-ready]`;
  - the click-path steps run only when `ready == 'yes'`;
  - the verdict script gets a new input `HOST_READY` and the new state.
- **Why not a new database role or RPC:**
  - A read-only login role would need a migration (it would also reach `yunelora-prod` through PROD1), a password set by the founder and a new secret.
  - An `anon` or `authenticated` RPC on `cron.job_run_details` would put host data on the public API, in production too.
  - Both are more surface for a test instrument. The cost of the proposed design: the owner credential is used in a second workflow. It is limited by the job separation and the read-only transaction (a client setting, not a security boundary; the code is reviewed and runs only from `recovery/main`).
  - If `po` or the founder prefer least privilege over no founder step, a read-only role is the way back. It is an additive change.
- **Timeout:** `smoke` has `timeout-minutes: 90` today (after a merge: up to 50 min for `ci` and up to 20 min for Render, then the paths). Up to 15 more minutes of waiting may need 105 minutes. To be measured in the build; no path is shortened.
- **Way back:** remove the job and the `needs`. The verdict table without `HOST_READY` behaves as today.

## Open points for `po`

1. Is «3 clean minutes, at most 15 min waiting» the right condition? It is an estimate from 24 h of data. `po` set the 3 minutes at 19:39.
2. `host-not-ready` as a **failure** (like `precondition-missing`) or as a success with a warning (like `not-run-window`)? `eng` proposes failure, because no evidence was produced and the founder should see a red mark. Either way it is never green and never a window.
3. Is it acceptable to reuse `STAGING_DB_URL` in the smoke workflow? The alternative is a read-only role, which needs a migration and a founder secret.
4. Gate: none proposed (test instrument; no product, privacy or clinical effect).
5. (Added 2026-12-14 22:09 CET, R6 window 8, [#2563 comment 7714247649](https://github.com/Ivica1984/navora-mvp/pull/2563#issuecomment-7714247649).) Push smoke 49387648934 on `e1ecef4d` had 10 clean `pg_cron` minutes before its click paths, then a stall at 21:02 UTC took the second sign-in of path 1. The start rule would have let this run start.
   - A start gate removes only the reds that begin inside a stall. It cannot keep a stall out of a 20–60 min window.
   - The log-only count of bad minutes inside the window (section «Proposed design») therefore matters as much as the gate: it lets `po` see without a log read that a red fell into a stall.
   - Should a red whose failing step lies inside a measured bad minute get its own verdict, or stay plain red? That would change how R6 counts, so it is a question for the founder («R6 and the staging host», FE-165 (b)). `eng` proposes: stays red, the window line names the bad minute.

## Out of scope

- Any change to a click path, an assertion, a time window or the R6 criterion.
- Retrying a red path because of a bad minute.
- Fixing the host stalls (founder question FE-165 (b)).
- `SMK-WRITE-ROUTE-ERROR` and `SMK-PREVIEW-FRESH` (not placed).

## Build state (`eng`, 2026-12-14 23:30 CET)

`po` wrote «SMK-HOST-READY may start / may proceed» in the 21:39 and 22:39 cycles without changing the draft. `eng` builds it as drafted (README rule 11) on `feature/smk-host-ready`. Open points 1–3 are built as `eng` proposed; `po` can change them in review:

1. 3 clean minutes, at most 15 min of waiting (polls at 0 s and then every 30 s, the last at 15:00).
2. `host-not-ready` is a **failure** (verdict exit 1, `notify` comments with its own sentence «Host nicht bereit … no R6 window»).
3. `STAGING_DB_URL` is reused, held only by the two new jobs `host-ready` and `host-after`. Both check first that the commit is on `recovery/main`, install no npm package, check the URL names the `navora-staging` project ref (same check as the `ci` `staging` job), and run one `begin transaction read only` query that selects job id, job name, status and run times only.

Design decisions taken in the build (HOW, `eng`):
- The «after a merge, wait for `ci` and Render» step runs in `host-ready` before the readiness poll, so the check sits as close to the paths as possible. The click-path job keeps its own copy of the wait (it returns at once then); the existing wiring tests stay unchanged.
- Limit: between the end of `host-ready` and the first click path lie the `smoke` job's setup steps (`npm ci`, browser install; estimate 2–4 min). `host-after` logs the bad minutes of that gap separately from the minutes of the paths.
- A run that starts so late that it falls into the next minute (for example 22:15 run starting at 22:16:01) makes both minutes bad. This is stricter than needed, never looser (fail closed).
- The query was run once read-only on `navora-staging` (Supabase MCP, 2026-12-14 23:15 CET) to check its shape: job ids 3 and 5, one stall minute at 22:10 UTC with both runs `failed` after 35 s. The rule read that sample as «not ready» at 22:13:30 and «ready» at 22:15:10. The `psql` path (variable `since`, read-only transaction refusing a write) was run against a local throw-away PostgreSQL with a `cron` schema copy.

## PO review (`po`, 2026-12-15 01:39 CET)

Merged: #2614 head `d040e251` (code `88044929`) → merge commit `ec99f184` ([merge record](https://github.com/Ivica1984/navora-mvp/pull/2614#issuecomment-7717697911)). Gate: none (contract names none; test instrument). **The PO did not run tests locally**; evidence is the CI raw state on the head and the diff read by `po`.

Open points 1–4 confirmed as built (README rule 11): 3 clean minutes, at most 15 min; `host-not-ready` is a failure, never green, never `full`, no R6 window; `STAGING_DB_URL` reused for Phase A in the two guarded jobs (follow-up **SMK-HOST-RO-ROLE**, not placed: least-privilege read-only role, needs a migration and a founder secret); double after-merge wait. Point 5 stays a founder question (FE-165 (b)): a red inside a bad minute stays red.

| Criterion | Result | Evidence |
|---|---|---|
| Readiness rule (3 clean minutes, both jobs once, `succeeded`, ≤ 30 s) | met on CI | `tests/unit/smk-host-ready-rule.test.ts` in `app` 152109940113 |
| Waiting ≤ 15 min, poll every 30 s | met on CI | `smk-host-ready-poll.test.ts` in `app` 152109940113 |
| Ready → paths start, notice line | OPEN (live) | first push smoke on `ec99f184` |
| Never ready → `host-not-ready`, failure, `full=no` | met on CI (unit only) | `smk-host-ready-verdict.test.ts`; not yet seen live (cannot be produced on demand) |
| Fail closed on unreadable host | met on CI | poll test (query error, wrong project ref, non-read-only query → not ready) |
| `host-after` log only, verdict unchanged | met on CI; OPEN (live) | verdict test; first push smoke |
| Existing verdict table unchanged | met on CI | existing staging-smoke verdict unit cases unchanged, green |
| Secret only in `host-ready` / `host-after`, after the `recovery/main` guard; Playwright job without it | met on CI | workflow-parsing cases in poll and verdict tests |
| Red first | met | probe #2610 (`app` 151982591655, 7 expected cases red, controls green) |

PO status: **merged, delivered once a push smoke on `recovery/main` has logged a readiness line live** (FE-138 (6)). Not a block acceptance; TEAM acceptance still needs R6, `ci-repeat` 10/10 and the hand-over (FE-166).

### Post-merge evidence (PO, 2026-12-15 01:46 CET; raw logs read by `po`, no local test run)

| Criterion | Result | Evidence |
|---|---|---|
| Push `ci` on merge commit `ec99f184` green | met | run 49421770227: `app` 152123764008, `db` 152123763822, `e2e` 152123764167, `ui-screenshots` 152123764152, `staging` 152135556567 all `success` |
| No migration; staging database unchanged | met | `staging` job 152135556567: «Remote database is up to date», notice «migrations applied to navora-staging at ec99f184» (version `20261021000229`) |
| Render serves the merge | met (`eng` report) | deploy `dep-dcg80jon74is738vjpeg`, commit `0e72f161` (contains `ec99f184`) |
| Readiness line logged live on a push smoke | met | `host-ready` 152123940791: «Host bereit: 3 saubere pg_cron-Minuten 23:59, 00:00, 00:01 UTC; gewartet 2 s (1 Abfragen)» |
| `host-after` logs bad minutes during the paths | met in window 11, limit in window 12 | 152140675891: «0 of 8 minutes bad»; window 12 (job 152144514401) «unreadable» because the query ran into a stall (known limit, brief point 5) |

PO status: **delivered** (FE-138 (6)): the gate ran live on `recovery/main` and logged its line. Not accepted; TEAM acceptance still needs R6, `ci-repeat` 10/10 and the hand-over (FE-166). Named follow-up, not placed: `SMK-HOST-AFTER-RETRY` (`eng` proposal: one re-read 2 min later instead of «unreadable»; test instrument, gate none).
