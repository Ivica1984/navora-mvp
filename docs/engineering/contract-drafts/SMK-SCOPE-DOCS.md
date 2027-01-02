---
id: SMK-SCOPE-DOCS
title: A docs-only merge in the smoke window starts no second click-path run on app code that has already been clicked in that window; the run carries the verdict of the earlier run instead of a new green
author: eng (contract draft for po; live session with the founder 2026-12-22 17:50 Europe/Zurich, founder order #2923)
status: draft          # po approves, amends or rejects; no feature code before approval
updated: 2026-12-22
---

# SMK-SCOPE-DOCS: contract draft of `eng`

**Why now:** founder order of 2026-12-22 ([#2923](https://github.com/Ivica1984/navora-mvp/issues/2923)): Block TEAM completely, partial merges, one hand-over; `eng` drafts, `po` approves before any build. On 2026-12-22 two docs-only merges inside 06:00 to 13:00 (#2917 → `b3a38764`, #2918 → `6bd62daa`) each started a full 37-minute click-path run on the same app code, on the same free compute, and both went red with `57014` on the home-care paths ([#2906](https://github.com/Ivica1984/navora-mvp/pull/2906)). `po` now keeps merge hours by hand (journal 13:39). `aia` AUT-429 (review 213, low) supports the rule with one condition, taken in below. Test instrument; Block TEAM (FE-153). AI label: no model; a fixed rule.

## Problem (IMPLEMENTED code on `recovery/main` `f3aac641`, read by `eng`)

`scripts/staging-smoke-scope.mjs` decides «docs-only» against the **last commit whose click paths ran green** (STG-SMOKE-1). That base protects against a code merge whose run was cancelled. But while the newest green smoke is older than a code merge (today `d5c51ecf`, before UXR-505), **every** later push compares against it and sees code changes, so each docs-only merge restarts all paths on code that has already been clicked in the same window. The extra run adds load, and its result tells nothing new.

## Rule (scope)

1. **New skip case, in addition to the existing ones** (`decide` stays as it is): a push to `recovery/main` does not click again when all of these hold:
   - (a) the files changed by this push against its first parent are docs-only by the **existing** `isDocsOnly` rule (under `docs/` or `*.md`; app code, `supabase/`, workflows, seed, smoke and test files are never docs);
   - (b) there is an earlier `staging-smoke` run whose click-path job **completed** (`success` or `failure`; not skipped, not cancelled) on an ancestor commit `P`, and the diff from `P` to this commit is docs-only by the same rule (so the app and the database are the same code as clicked);
   - (c) that run's click paths started in the **same Zurich morning window** (same day, 06:00 to 13:00, `staging-smoke-hours.mjs`) as this run would start (AUT-429 condition).
2. **No new green from a skip:** the run then outputs `run=false` and `covered=<run id of P>`. A new job «click paths already ran this window on the same code (run …)» repeats that run's verdict: green only if that run's full-evidence job was green, **red** if it was red. A red morning therefore never turns green by a docs merge, and `full=yes` is never claimed for this commit by itself.
3. **Fail open to run:** any doubt (no such run, unreadable jobs or diff, a cancelled run, a different day, any non-docs file) clicks as today.
4. Manual starts (`workflow_dispatch`, `staging-smoke/**`) are never skipped (unchanged).
5. Once merged, `po` may drop the hand-kept merge hours (AUT-429); that is `po`'s decision, not part of this package.

## Non-goals

- No change of any click path, wait, readiness check, hour limit, verdict of a run that clicks, or the R6 / `full=yes` rule.
- No change of the base rule of STG-SMOKE-1 for code merges.
- No Render build filter (founder option of FE-165 (e) stays separate).

## Tests

- **Red first:** a unit test in `tests/unit/` with today's case: docs-only push after a completed red click run in the same window on the same app code → today `run=true` (red), after the fix `run=false`, `covered=<id>`.
- **Positive:** same case with a green earlier run → covered job green.
- **Negative (each must still click):** a non-docs file in this push; a non-docs file between `P` and this commit; `P`'s click job skipped or cancelled; `P` on another day or outside the window; jobs or diff unreadable; manual start.
- **Verdict carry:** covered run red → covered job red (exit 1, own words); never prints `full=yes`.
- **Wiring:** the existing workflow wiring tests (they read the scope, smoke and notify jobs as text) extended for the new output and job.
- `npm test`, `lint`, `typecheck`, `build` locally where reachable; all CI jobs.

## Gates

- No `cra`, no `uxa` (no product behaviour). `aia` on whether the condition of AUT-429 is kept as written (rule 1 (c) and 2).

## Effect on staging and the founder

Nothing changes in the app. In the window, the database gets at most one click-path run per app code instead of one per merge; red evidence stays red. ESTIMATE (labelled as estimate): one to two hourly runs plus CI.

## Open points for `po`

1. Approve, and its place: proposed **before** HOMECARE-READ-COST step 2 (it removes extra load at once and makes the window measurement of HOMECARE-READ-COST step 1 cleaner).
2. Confirm that a carried red verdict is reported as red, not as «not started».
