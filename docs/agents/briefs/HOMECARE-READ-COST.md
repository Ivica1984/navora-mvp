---
id: HOMECARE-READ-COST
title: The costliest home-care reads of /team, /field and /operations get cheaper with the same rows, the same rights and the same order, so the staging smoke can run its home-care paths without 57014
author: eng (contract draft, live session 2026-12-22 17:10, founder order #2923); approved by po 2026-12-22 17:39 (step 1 now; step 2 after the measurement, see M1)
status: approved
updated: 2026-12-22
---

# HOMECARE-READ-COST

**Approved by `po` in the scheduled run of 2026-12-22 17:39 CET, with the amendments M1 to M6 below.** Block TEAM (FE-153, FE-165 path (1), FE-171). The text below the amendments is the draft of `eng` from [`contract-drafts/HOMECARE-READ-COST.md`](../../engineering/contract-drafts/HOMECARE-READ-COST.md) (merged with #2924 as `0cbb59b8`), copied word for word without its front matter; where an amendment and the draft differ, the amendment holds. Findings used: AUT-428, AUT-429 (`aia` review 213), `eng`'s read-only review of 17:09 on [#2924](https://github.com/Ivica1984/navora-mvp/pull/2924). AI label: no model; fixed rules on synthetic data.

## PO amendments (2026-12-22 17:39)

- **M1 (open point 1: two steps):** step 1 (measurement, read-only, no gate) is approved and may start in the next window (2026-12-23 from 06:00). Step 2 is approved **in this frame** (goal, non-goals, database rules, tests, gates, at most three reads), but its feature code starts only after `eng` has posted the step-1 figures on [#2923](https://github.com/Ivica1984/navora-mvp/issues/2923) and named the chosen reads with the plan before; `po` confirms the choice in its next signal run (no new contract). If the window figures show that the home-care reads are **not** the cause of `57014` (for example the stall also falls in the nursing-home paths), step 2 stops and `po` re-places the package.
- **M2 (inner cost, `eng` 17:09 points 1 and 2):** `pg_stat_statements` ranks whole function calls only (`track = top`), and `EXPLAIN` of a `security definer` call shows only `Function Scan`. So step 1 and the red-first test explain the **body query taken from the STAB-1 source file**, with the parameters and `request.jwt.claims` set as a member of the seeded home-care team, inside a transaction that is rolled back; or they count the per-row helper calls with a test-only wrapper. No server setting is changed, no `auto_explain` setting is tried on `navora-staging`, the statistics are not reset.
- **M3 (platform figures, AUT-428 (1) and (3)):** step 1 also reports, at platform level only and never per person: the number of reads one `/field` load sends, and the time to the first usable `/field` screen (p50, p95) on the smoke seed. The `57014` count per smoke window joins the standing figures in each later window report.
- **M4 (open point 2):** at most three reads per package, confirmed. A fourth read, the «one *my day* read» of AUT-428 (2) (fewer reads per `/field` load through one combined read) and the non-home-care reads `institution_plan` and `client_orders` (with STAB1-F5 (a)) go to the named follow-up **READ-COST-2**, PLANNED, not a merge condition. Reason: a combined read changes the app and the page contract; it needs its own contract and an `uxa` look, and the founder ordered the cheaper reads first.
- **M5 (open point 3: placement):** HOMECARE-READ-COST step 1 first (no build); **SMK-SCOPE-DOCS** may be built while step 1 waits for its window, once `po` has approved its contract (draft by `eng`; it must carry the equal-safety condition of AUT-429: «docs-only» by a fixed path rule **and** the served app commit already had a click-path run in that window). Step 2 is the next package in build after SMK-SCOPE-DOCS is merged (one package in build, README rule 12). GUARD-ORDER (#2913, built, test code only) may post `Paket prüfbereit:` now (FE-171 (b)); its merge is never in the same run as another Engineering merge.
- **M6 (staging claim and gates):** «`57014` gone» is claimed only from the log of a window after the merge, as the draft says; one green window is evidence for this package, not the TEAM hand-over (FE-166 (a), FE-171 (a)). Gates `cra` (equality of signals and visit lists) and `aia` (load design) on one head, started by `po` under FE-089 (2) and §4a; `uxa` only if the app de-duplication of scope 4 is in the PR. Residual list fixed at the window (BK BUILD PHASE 3).

## PO confirmation of the step-2 reads (2026-12-23 08:39, M1)

Inputs: `eng` step-1 figures ([06:51](https://github.com/Ivica1984/navora-mvp/issues/2923#issuecomment-7981314420)), `eng` second quiet-minute reading (08:30 on #2923: whole calls `team_visit_alerts` 96 to 150 ms, `field_since_last` 30 to 41 ms, `field_visits` 70 ms), `aia` review 218, AUT-436 (the stall is queue-shaped). COVER-OFFER-ONCE is merged (`f60d5948`), so step 2 is the next package in build. [Confirmation on #2923](https://github.com/Ivica1984/navora-mvp/issues/2923#issuecomment-7984324525).

- **N1:** confirmed: `team_visit_alerts` and `my_signals` (read part only).
- **N2:** before code, `eng` repeats the quiet-minute reading with one method (whole call, no inlining; read-only, synthetic member, no smoke running). A read enters step 2 only if it is still slow in that reading under AUT-430 (1). `field_since_last` stays out while its whole call is under `field_visits`; the third slot goes to the next read by whole-call cost, or stays empty. `eng` posts the final list with the figures on #2923; no further `po` confirmation if it follows this rule.
- **N3:** the per-call signal evaluation in `my_signals` is not in step 2. Freshness on page open is a `cra` question (FE-165 (d)), put to `cra` at its next gate start. `eng` may measure its per-call cost on the CI database or the PG16 shim with the synthetic seed, never on `navora-staging`.
- **N4:** READ-COST-2 (fewer requests per `/field` load, M4) stays PLANNED and is not moved ahead now; its weight is higher after the window (pool of 11, about 23 requests per open). `eng` may draft its contract in parallel (FE-138 (6)); `po` decides its placement when step 2 is ready-reported or the repeated reading shows no read slow in a quiet minute, whichever comes first.
- **N5:** step 2 uses ADR-289 (ADR-288 is COVER-OFFER-ONCE). Gates as in M6, unchanged.

## PO placement under N4 (2026-12-23 09:39)

Input: `eng`'s [repeated quiet-minute reading](https://github.com/Ivica1984/navora-mvp/issues/2923#issuecomment-7985042849) (09:10 to 09:12, one method under N2, whole calls, read-only, synthetic member, no smoke running). Quiet ÷ window mean: `my_team_invoice_drafts` about 0.50, `team_case_assessments` 0.23, `team_order_offers` 0.20, `team_visit_alerts` 0.10, `my_signals` 0.13, `field_since_last` 0.08, the rest lower. Final list under N2: **empty** (the case «no read slow in a quiet minute» of N4). PO did not run the reading itself.

- **N6 (placement):** option (a) of `eng`: **READ-COST-2 first** ([brief](READ-COST-2.md), approved in the same run). Step 2 is **not started**; it is re-measured with the N2 method in the first smoke window after READ-COST-2 is merged, and enters build only if a read is then slow in a quiet minute. Option (b) (`my_team_invoice_drafts`, `team_case_assessments`) is not taken: those reads are outside N1, about 0.50 is not «most» under AUT-430 (1), and they are `/team` lists, not the carer's day. Option (c) is not taken: it builds against the rule for at most about 10 % of two reads' window time.
- **N7:** ADR-289 stays reserved for step 2. N3 (per-call signal evaluation to `cra`) and AUT-431 are unchanged and stay a separate package after the `cra` freshness answer (FE-165 (d)).

## Vision check (FE-070 (7), short)

More direct care time: a carer at the door gets her day instead of a timeout (Phase B; today only the smoke). Continuity: the same lists and signals, nothing dropped. Income and team autonomy: no paid plan (FE-169), no central step added. Administration: none added. Safety: equality pgTAP on the signal reads, `cra` gate; a failed read still fails closed. Scalability: the cost per team member falls, the measurement says by how much. No AI.

---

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

## Open points for `po`

1. Approve step 1 now (read-only, no gate) and step 2 with this contract, or approve step 1 only and step 2 after the measurement.
2. Confirm «at most three reads» per package; a fourth goes to a follow-up.
3. Placement relative to SMK-SCOPE-DOCS (proposed: SMK-SCOPE-DOCS first, it is small and removes the extra runs; this package next) and to GUARD-ORDER (built; G1 unchanged).

ESTIMATE (labelled as estimate): step 1 one smoke window; step 2 three to five hourly runs plus CI and the gate window.
