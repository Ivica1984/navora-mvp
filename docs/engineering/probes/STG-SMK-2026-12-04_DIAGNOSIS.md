# staging-smoke red on 6cc885d7 and 28115508 (2026-12-04): diagnosis and proposal STG-SMK-SCOPE-PRE

`eng`, scheduled run 2026-12-04 10:09 Europe/Zurich. All checks **read-only**: GitHub Actions job logs and annotations, Render service `srv-dbu66h68bjmc73aenja0` (events, deploys, metrics, logs), Supabase `navora-staging` (`qpmdryxkktbqqkqpsnkj`) log stream. Nothing written to staging. Times UTC unless marked.

## 1. What was red

| Run (commit) | Job | Result | Failing step |
|---|---|---|---|
| [47291239193](https://github.com/Ivica1984/navora-mvp/actions/runs/47291239193) (`6cc885d7`, merge #2194, docs only) | 144900052177 | 4 passed, 1 failed, `FAILED_PATHS: 15`, no rerun (no deploy change) | path 4, `clickAndSettle` on «Einteilen»: «keine Antwort des Servers nach 60007 ms» (07:58:14–07:59:14) |
| [47291257077](https://github.com/Ivica1984/navora-mvp/actions/runs/47291257077) (`28115508`, merge #2195, docs only) | 144908057462 | first pass: path 2 red; one rerun (deploy `2811…` → `51b1…`): paths 2–5 green, path 6 red | path 2: heading «Ihre Aufträge (n)» not visible in 20 s (08:01:59–08:02:19); path 6: «keine Antwort des Servers nach 60003 ms» (08:06:48–08:07:48) |
| [47293789482](https://github.com/Ivica1984/navora-mvp/actions/runs/47293789482) (`51b14c5f`, merge #2196, docs only) | 144912017274 | **19 passed (27.7 m)**, `FAILED_PATHS: 0`, `RERUN_OUTCOME: skipped`; red only for the precondition (paths 19–21, founder secrets) | — |

All three commits carry the same app code as the accepted `1d484f62`/`cb67c291` (#2194, #2195 and #2196 change only documentation). **Not a product regression** (IMPLEMENTED: diff `cb67c291..51b14c5f` outside `docs/` and `*.md` is empty).

## 2. Findings (IMPLEMENTED = measured, with source)

| # | Finding | Evidence |
|---|---|---|
| G1 | Path 2 failed during the Render instance swap: deploy `dep-dc9765m8bjmc738hmhtg` (`51b14c5f`) went live at **08:01:59**; the failed wait ran 08:01:59–08:02:19. Same class as STG-SMK-P18-SWAP. | Render `deploy_ended` 08:01:59.68; job log. |
| G2 | Path 4 and path 6: **the database answered fast, the app's answer to the browser never came.** Path 4: `institution_assign_staff` 200 in **116 ms** at 07:58:14.37, the re-render reads (`institution_plan` 336 ms, `institution_rule_notes` 20 ms …) all done by 07:58:15.10, then **no further request** from the app until after 07:59:14. Path 6: `institution_prepare_gap_order` 200 in **456 ms** at 08:06:48.19, then no request until after 08:07:48. | Supabase `edge_logs` (`response.origin_time`), windows 07:58:05–07:59:20 and 08:06:38–08:08:00. |
| G3 | No database error in both windows: no `ERROR`/`FATAL`/`WARNING`, no statement timeout (57014). | Supabase `postgres_logs` 07:55–08:10. |
| G4 | No Render restart, failure or OOM; memory 150–212 MB of 512 MB; CPU 0.06–0.10 per minute (average) against the free-plan limit **0.15**. No deploy between 07:44:18 and 08:00:22, so G2/path 4 is not a swap. | Render `list_events` 07:30–08:50 (only deploy/build events); metrics `memory_usage`, `cpu_usage`, `cpu_limit`. |
| G5 | **40 of 45** `staging-smoke` runs on `recovery/main` since 2026-12-03 11:00 Zurich were started by **docs-only** merges and ran the click paths. The docs-only skip (STAB1-F2) is not effective. | Runs listed via the Actions API; `git diff --name-only <sha>^1 <sha>` per run. |
| G6 | Cause of G5: `scripts/staging-smoke-scope.mjs` diffs against the last run whose click-path job **concluded `success`**. Since paths 19–21 need the founder's three secrets, every run ends with the precondition error and conclusion `failure`, so the base stays at run 46826615323 on `5da9971c` (2026-12-02 07:41 Zurich, 88 first-parent commits back). The diff to that base always contains code, so every merge runs ~25–45 min of click paths. | Scope log of job 144911834036: «last green smoke: run 46826615323 on 5da9971c»; `pickBase` in the script. |

**Cause (G2), as far as measured:** the hang lies between the Next.js server on Render and the browser, after the database work is done. Plausible but **UNKNOWN** which part: the single free-plan instance (0.15 CPU, `WEB_CONCURRENCY=1`) rendering the RSC answer while other requests queue, or Render's proxy. The R6 diagnosis F1 (free tier) and the founder decision «no hosting upgrade» (2026-12-01) stand; nothing here argues for changing it by `eng`. Render request logs are not available on the free plan, so the server-side duration of the action is not visible (STG-OBS-1 would not change that).

**Why it matters (G5/G6):** every superfluous run adds load on the same free instance the founder clicks, about five smoke orders of residue (R6 F5: `client_orders` cost grows with them), and a red run plus a bot comment on a docs PR that `po` has to read. Since 2026-12-03 11:00: about 40 runs × ~5 orders ≈ 200 orders of residue (estimate, not counted on staging).

## 3. Proposal STG-SMK-SCOPE-PRE (for `po`; not built)

**Goal:** a docs-only merge skips the click paths again while the founder's secrets are missing, without weakening anything: the run that does click still turns red for the precondition (FE-148, FE-150 (7)(c)), and a red path still never counts.

**Change (test infrastructure only, no app, no migration):** in `pickBase`, a run also counts as base when its click-path job concluded `failure` **and** its annotations contain the verdict line «Vorbedingung fehlt: … Every path that ran: green» **and** no `failure` annotation of a red path (Playwright `✘`/«failed»). Annotations are read via `GET /repos/{owner}/{repo}/check-runs/{job_id}/annotations` (REST, readable today; checked on job 144912017274). Any doubt (annotations unreadable, other wording) → no base → run (fail open to RUN, as today). The verdict line should carry a stable marker (for example `state=precondition-missing`) so the scope script does not parse German prose.

**Tests:** unit tests in `tests/unit/stab1-f2-smoke-scope.test.ts`: (a) precondition-only run counts as base; (b) a run with the precondition **and** a red path does not; (c) unreadable annotations → run; (d) existing cases unchanged. A red reproduction of G6 is cheap (today `pickBase` returns no base for a precondition-only run).

**Effort (estimate):** 1–2 h including tests. **Way back:** revert one script change. **Moot as soon as** the founder sets the three secrets (then runs are green again and the base advances by itself), which is why this is a proposal, not a fix pushed into a package.

**Not proposed:** a longer action budget than 60 s (it would hide G2, founder decision 2026-12-01: «at most 60 s»), a retry of the action (not idempotent everywhere), a hosting change (founder decision).

## 4. Status labels

- G1–G6: IMPLEMENTED (measured as above).
- Exact cause of G2 inside Render: UNKNOWN.
- STG-SMK-SCOPE-PRE: PLANNED only if `po` releases it; OPEN.
- Founder secrets for paths 19–21: OPEN (founder step, FE-150 (7)(c)).
