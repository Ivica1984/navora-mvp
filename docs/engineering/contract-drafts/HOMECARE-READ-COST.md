---
id: HOMECARE-READ-COST
title: The costliest home-care reads of /team, /field and /operations get cheaper with the same rows, the same rights and the same order, so the staging smoke can run its home-care paths without 57014
author: eng (contract draft for po; live session with the founder 2026-12-22 17:10 Europe/Zurich, founder order #2923)
status: draft          # po approves, amends or rejects; no feature code before approval
updated: 2026-12-22
---

# HOMECARE-READ-COST: contract draft of `eng`

**Why now:** founder order of 2026-12-22 ca. 17:00 ([#2923](https://github.com/Ivica1984/navora-mvp/issues/2923), relayed by `eng`, not yet recorded by `po`): Block TEAM is built completely, including all follow-ups; partial merges, one hand-over; `eng` drafts each contract, `po` approves before any build. The TEAM hand-over (FE-166 (a)) needs `staging-smoke` `full=yes` without `57014`. On 2026-12-22 three red runs had every `57014` inside the minutes of the home-care paths 23 to 26 and none during the 22 nursing-home paths ([#2906](https://github.com/Ivica1984/navora-mvp/pull/2906)). FE-165 (a) orders path (1): make the expensive reads cheaper, no plan change, no extra cost. This package is that path for the home-care pages. Block TEAM (FE-153). AI label: no model; fixed rules on synthetic data.

## Facts measured so far (read-only on `navora-staging`, 2026-12-22 17:05, by `eng`)

Cumulative `pg_stat_statements` since 2026-11-11 for the roles `authenticated`, `authenticator` and `anon`, grouped by called function. Staging holds 188 cases and 1,891 visits; migration level `20261021000242`. **Limit:** the figures mix older function versions and stalled minutes, so they rank the candidates and do not measure one window. Step 1 below gives the window figures.

| Read (page) | Calls | Mean ms | Max ms | Total s |
|---|---:|---:|---:|---:|
| `team_order_offers` (`/team`) | 7,437 | 1,341 | 7,855 | 9,971 |
| `field_visits` (`/field`) | 13,046 | 825 | 7,985 | 10,766 |
| `team_visit_alerts` (`/team`, `/operations`) | 20,337 | 775 | 7,990 | 15,762 |
| `my_team_invoice_drafts` (`/team`) | 7,470 | 659 | 6,899 | 4,925 |
| `field_since_last` (`/field`) | 12,986 | 629 | 7,897 | 8,164 |
| `my_signals` (S-1 on `/team`, `/field`, `/operations`) | 21,229 | 615 | 7,967 | 13,045 |
| `team_case_assessments` (`/team`) | 18,579 | 448 | 7,940 | 8,319 |
| `billing_preview` (`/team`) | 7,769 | 446 | 7,826 | 3,467 |
| `field_reports`, `field_notes` (`/field`) | 13,114 / 13,127 | 408 / 355 | ~7,800 | 5,347 / 4,665 |

For comparison, outside home care: `institution_plan` 131,776 calls, mean 434 ms, total 57,207 s (largest total; nursing-home paths did not time out today); `client_orders` mean 2,331 ms (client view). Both are **not** in this package (see non-goals); they are named so `po` can place them.

Reading (UNKNOWN until step 1): `/field` opens about ten reads at once and `/team` about eight, each 0.2 s to 1.3 s on the free compute, so one page load can hold most of the available connections for several seconds; two click paths in the same minutes then reach the 8 s statement limit.

## User flow and benefit

A carer opens `/field` on her phone; a team member opens `/team`; operations opens `/operations`. **After the package** the same lists, the same signals and the same counts appear, faster, and the error page «konnte nicht geladen werden» from a timeout becomes rare on staging. Nothing to tap is added or removed; no word changes. The direct benefit for the founder: the TEAM hand-over can get its green staging evidence without a paid plan (FE-165, FE-169).

## Scope

1. **Step 1, measurement (read-only, no gate, may start on approval):** in the next smoke window, `eng` snapshots `pg_stat_statements` for the home-care reads right before and right after the click paths 23 to 26 (read-only `select`; no reset of the statistics, no setting changed) and posts calls, mean and max per read for that window, plus `EXPLAIN (ANALYZE, BUFFERS)` of the three costliest reads as a team member of the seeded home-care team (inside a transaction that sets the role and claims and is rolled back).
2. **Step 2, the change:** for **at most the three** reads that cost most in that window (expected among `team_order_offers`, `field_visits`, `team_visit_alerts`, `my_signals`, `field_since_last`, `team_case_assessments`), make them cheaper **without changing their result**: missing or better indexes (created with `if not exists`), fewer repeated calls of the per-row access helpers (`private.user_in_team` and the LEAVE1 access-end check computed once per call instead of per row), materialising a set that is read more than once, removing a join that does not change the rows. The choice per read is named in the ADR (ADR-288, draft with the PR) with the measured plan before and after.
3. **Database rules (TESTS 6, FE-099 (1)):** each changed function is a complete `create or replace` from its STAB-1 source file, never a text replacement; the PR shows the diff against the previous definition. Kept and proved by a catalogue or pgTAP test each: `security definer`, `set search_path`, grants and revokes, the team scope, the LEAVE1 access-end call, audit where it exists. One new migration; idempotent (`create or replace`, `create index if not exists`); no historical migration changed.
4. **No app change** unless a measured double call of the same read on one page is found; then that one de-duplication is in scope, with its e2e.

## Non-goals

- No change of any signal rule, threshold, window or the cadence of the signal job (FE-165 (d); CRON-CADENCE stays out).
- No change of rows, columns, order, words or rights; no RLS or grant loosening; no new route.
- `institution_plan`, `client_orders` and other non-home-care reads (named above for `po`; a follow-up if `po` wants it).
- No Supabase plan change, no Render change, no paid option (FE-165, FE-169).

## Tests (positive, negative, permission)

- **Red first:** a db test that fails on today's definition for each chosen read: a budget on the plan (for example «no sequential scan on `care_visits` for one team member» or «`user_in_team` called once per call»), measured by `EXPLAIN` on the CI seed. A time budget alone is not used (CI timing is not stable).
- **Equality (positive):** pgTAP compares the full result of the old definition (kept as a temporary function inside the test transaction) with the new one, for a team member, a member of another team, a member whose access has ended (LEAVE1) and operations, on the seeded data plus rows that hit each branch (paused case, reopened case, closed case, cover).
- **Negative and permission:** a member of another team still gets 0 rows; an ended member still gets 0 rows; `anon` still has no `execute`; the kept guards are proved by the catalogue test.
- **Regression:** `npm test`, `db`, `e2e` complete in CI; the existing home-care e2e paths unchanged and green.
- **Staging:** the paths 23 to 26 of `staging-smoke` in the first window after the merge, with the same window snapshot as step 1 for the before-and-after figures. «`57014` gone» is claimed only from that window's log.

## Gates

- `cra`: equality of the safety signals and the visit lists (does any clinically visible row, order or count change; the pgTAP equality is the evidence).
- `aia`: the load design (lock and index effects, whether the cheaper plan holds when data grow to a real team's size).
- No `uxa` (no screen or word changes) unless step 2 includes the app de-duplication.

## Note after `aia` review 213 (AUT-428, 2026-12-22 14:18, read by `eng` at 17:50)

`aia` supports «measure first» and adds: (1) two platform figures per window, time to the first usable `/field` screen (p50, p95) and reads per `/field` load; (2) **eliminate before tuning**: check whether the about ten `/field` reads can become fewer (one «my day» read returning visits, since-last entries and signals together) with identical output proven by equality pgTAP; tune single reads only where that is not possible; (3) keep the two figures as a standing line per smoke window. `eng` takes (1) and (3) into step 1 (the e2e paths can log both figures without a new tool). For (2), `eng` proposes to decide after step 1: a merged read is a larger change of the `/field` data flow (one new function, page wiring, all equality tests), so it would be its own step with its own `uxa` look at load order, not hidden in this package. `po` decides.

## Open points for `po`

1. Approve step 1 now (read-only, no gate) and step 2 with this contract, or approve step 1 only and step 2 after the measurement.
2. Confirm «at most three reads» per package; a fourth goes to a follow-up.
3. Placement relative to SMK-SCOPE-DOCS (proposed: SMK-SCOPE-DOCS first, it is small and removes the extra runs; this package next) and to GUARD-ORDER (built; G1 unchanged).

ESTIMATE (labelled as estimate): step 1 one smoke window; step 2 three to five hourly runs plus CI and the gate window.
