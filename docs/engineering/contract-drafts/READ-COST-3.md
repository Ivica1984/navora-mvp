---
id: READ-COST-3
title: The smoke's own leftovers stop slowing everyone's pages, and her day list and safety alerts keep reaching her screen in a read storm
author: eng (contract draft for po; scheduled run 2026-12-24 19:09 Europe/Zurich)
status: draft          # po approves, amends or rejects; no feature code before approval
updated: 2026-12-25
---

# READ-COST-3: contract draft of `eng`

**Why now:** next in *Active now* (`po` 16:39 and 17:39: «READ-COST-3 (step 2, probe #2983, then contract draft by `eng`)»). Goal as set by `po` (09:39, 11:39), not a design: the carer's day list and her safety alerts reach her screen within a stated bound even when other reads of the same open wait or hang; a slow side read shows its own fallback, never the error page of the whole page; her own action («Einsatz starten») must not be lost to a read storm, and fail-closed stays. `po` 16:39 adds `aia`'s AUT-446 order to the goal: before reads are redesigned, this draft states (1) how smoke residue on `navora-staging` is removed or excluded and (2) how the minute signal job is attributed at a pilot-like volume. AUT-447 is a proposal for this draft, not a condition. This draft is docs only.

Inputs: step 1 [`READ-COST-3_MEASURE_2026-12-24.md`](../READ-COST-3_MEASURE_2026-12-24.md) (S0), step 2 part 1 [`READ-COST-3_PLANS_2026-12-24.md`](../READ-COST-3_PLANS_2026-12-24.md), step 2 part 2 `READ-COST-3_ATTRIBUTION_2026-12-24.md` (#2987, probe #2983), `eng` review of 18:09 on #2983.

## Facts (IMPLEMENTED = measured or read in code on `recovery/main` `1254c2a9`)

1. **The staging cost of `client_orders` is the smoke's residue.** Read-only on `navora-staging` 19:10 CET (counts only): the order list of the busiest client account holds **1,280 running or future orders** (616 of them withdrawn, last start in **2030**) plus 352 past orders of the last 30 days, so every `/order` open runs the cover rule `private.order_client_state_on` about **1,630 times**. CI volume B (1,000 orders) measured 1.1 to 1.5 s per call at about 1 ms per order (attribution F1); S0 on staging: mean 2,333 ms. A withdrawn order still costs one rule call (`order_cover_on` reads `order_latest_cover_at` before its withdrawn exit). Only 26 orders were created in the last 7 days, so the residue is history, not today's rate.
2. **`institution_plan` (S0: 17.3 %, the largest share) also reads the cover per cell.** Source line 221: `private.order_client_state(g.order_id, private.now())` per cell with an active gap order, with **null** facts, so each call reads the qualification facts and the matrix version again (the cost FIELD-57014d D2 (b) removed from `client_orders`). Staging holds **288 `sent` gap orders**, 285 of them from today on (plus 371 withdrawn, 259 discarded, 13 prepared). The CI probe had no institution volume, so this was not ranked there (UNKNOWN in CI).
3. **The minute job does not grow with 1,000 live future takes** in one organisation (attribution F2), so the staging share of `evaluate_all_signals` (S0: 16.9 %) is not explained by that residue shape. The staging residue differs (past, released and unacknowledged takes, 9 organisations). OPEN.
4. **`/api/order/state` reads the whole list for one order** (`rpc("client_orders").eq("id", id)`, route line 28). It is read only by the staging smoke, and only when `/order` is at its row cap, which the residue causes.
5. **`/field` already keeps each read's own fallback** (`boundedNamed`, at most `PAGE_READS_AT_ONCE = 4` in flight, a time limit per read from its start, FIELD-DEGRADE-1b box for what could not be read). The day list (`getFieldVisits`) has no fallback by design: without it there is no page, and the `/field` error page shows. In the 09:39 window it was lost twice after waits up to 33 s; `authenticated` has `statement_timeout = 8s`. On a CPU-bound host (S0 F3: everything cached, the cost is CPU) a page cannot buy time the database does not have: the bound is reached only by **less work in the window**, and a page change alone does not reach the cause (agrees with `po` 11:39).

## Design weighed

- **A. Residue first (recommended, AUT-446 order).** Stop new growth and remove or exclude the existing residue, then measure again before any rewrite. Addresses facts 1, 2, 4 at the source, keeps every rule and screen.
- **B. One-order read for `/api/order/state`.** A membership-checked read of one order through the same rule. Small, but after A the row cap is rarely reached, so it saves little; it stays a candidate (part of scope 4 only if `po` wants it).
- **C. `client_orders` set-based** (`private.order_client_states(uuid[], …)` holding the rule as a set, `order_client_state_on` its one-id wrapper; 18:09 review). Real headroom for large accounts, but it rewrites the 75-line plpgsql cover rule of HD-2 as SQL: the one reading of the cover for `/order`, the home plan and `/heim` would change shape. At pilot volume (one nursing-home ward, tens of orders a month, estimate) the per-order loop costs tens of ms. **Not recommended now;** a follow-up if S1 after A still ranks `client_orders` high.
- **D. Facts once in `institution_plan`.** Hand the qualification facts and the matrix version into the cover once per call, as D2 (b) does for `client_orders`: `order_client_state_on(g.order_id, now, ev, ver)` instead of `order_client_state(…)`. No rule change, same rows. Recommended as the one read change of this package (fact 2), because `/heim` is the largest share and the change is the proven D2 (b) pattern.
- **E. Indexes** (plans P2, P4): not before S1 after A (tables of 1,000 to 2,000 rows; the planner may keep seq scans).

## Scope (proposal: A + D, measures; B optional)

1. **Smoke stops leaving orders, takes and gap orders behind** (test code, `tests/staging-smoke/`; FIELD-57014c-C3, probe #2520): each path that confirms an order, takes it or sends a gap order withdraws or releases its own rows in `finally` through the app's own commands (as SMK-RESIDUE-2526 does for cases), logs the count as `[smoke-residue]`, and names «residue not cleaned» instead of passing silently. No assertion weakened. A future date far ahead (the 2030 starts) is replaced by the nearest free date the path can clean up.
2. **The existing residue is removed or excluded.** This is a write to `navora-staging` data outside the CI migration path, so it needs a `po` decision (and, if `po` holds it, `owner`; STAGING 2 allows a catch-up only where a decision names it). Options:
   - **R1 (recommended): a dedicated, fresh synthetic client account and institution for the smoke**, created by the same mechanism that created today's smoke accounts; the old smoke account is no longer used by any path, so no read touches its rows and nothing is deleted (history and audit stay). How today's smoke accounts were provisioned is **UNKNOWN** to me; the build checks it first and stops with a question if it is not a repeatable, documented mechanism.
   - **R2: withdraw the residue through the app's own commands** under the smoke account (one documented run). Cheaper for the minute job's take arms, but withdrawn orders stay in the 30-day list (fact 1: 616 withdrawn are still read), so it helps `client_orders` only partly.
   - **R3: delete the synthetic residue rows** in a named, logged one-off job. Not recommended: it removes audit history and needs its own `lca` question.
3. **`public.institution_plan`: facts once (design D).** One complete `create or replace` from its STAB-1 source (`node scripts/fn-source.mjs migration public.institution_plan`, TESTS 6): a materialised CTE (or a `declare`d pair, the function is plpgsql) reads `private.member_qual_rows(…)` for the members holding a live take of the institution's gap orders in the range, and `private.qual_matrix_version()`, once per call, and the cell join calls `private.order_client_state_on(g.order_id, private.now(), ev, ver)`. `security definer`, `search_path = ''`, grants and revokes, the access check through `private.is_institution_member` (which carries LEAVE1-3: false once access ended) kept byte-identical; the PR shows the diff against the previous definition. Which members' facts are needed (a superset is safe, as in D2 (b)) is fixed in the build from the source, not here.
4. **Optional (B), only if `po` wants it:** `/api/order/state` reads one order through a new `public.client_order_state(p_order_id uuid)` (same membership rule, LEAVE1-3, 30-day window of OC2, cover through `order_client_state_on` once), same response bodies and status codes.

## Non-goals

- No change of the cover rule (`order_cover_on`, `order_client_state_on`), of any screen, text, *K*, `PAGE_READS_AT_ONCE`, `statement_timeout`, plan setting or index.
- No change of the minute jobs or their schedule (attribution first, below).
- No clinical rule or threshold; no AI.
- Historical migrations unchanged; no data deleted (unless `po` chooses R3).

## Tests

- **pgTAP, red first where a fault exists:**
  - E1 (equality): `institution_plan` before and after gives the same JSON for a fixture with sent gap orders in every cover state the cell shows (covered, pending, open, not covered, withdrawn), at two ranges.
  - E2 (per-call count, as 233): the qualification facts are read once per `institution_plan` call, not once per cell (red on the base: count = cells with an active order).
  - G1 (kept guards): catalogue check of `security definer`, `search_path = ''`, owner and EXECUTE grants; STAB-1 guard snapshot 157 regenerated; LEAVE1-3: a member whose access ended is refused (existing case kept green).
  - R1 (permission): a member of another institution or organisation gets no row; a staff role without the plan right is refused as today.
  - If scope 4: equality of `client_order_state(id)` with the `client_orders()` row for the same id; foreign, unknown, past-window and access-ended ids give no row.
- **Unit (smoke instrument):** the clean-up helper withdraws or releases exactly the ids the path created (red first on the base: it does not exist); «residue not cleaned» is reported, never a pass.
- **e2e (CGR-415, `po` 09:39):** «a safety alert read in the first wave is on the page within the limit even if a later read hangs»: the later read held open past its limit, the alert visible, the box names the missing read. Expected green on the base (fact 5); if red, it is a defect and is fixed in this package.
- **staging-smoke:** no new path (no new user flow); paths 1 to 27 must stay green, with the `[smoke-residue]` counts per path in the log.

## Measures (AUT-446, AUT-447; read-only, no configuration change)

- **S1 delta per window:** a `pg_stat_statements` snapshot just before and just after the next click-path window (06:00 to 13:00), delta by `queryid`: the window share of `institution_plan`, `evaluate_all_signals`, `client_orders`, `team_order_offers`, `field_visits`, and the `navora-sig1-signals` run times from `cron.job_run_details`. Taken once before the build (baseline, also answers the minute-job question at today's residue) and once after scope 1 to 3 are on staging.
- **Minute job at pilot-like volume (AUT-446):** if the S1 baseline still gives `evaluate_all_signals` a large share, probe #2983 gets a volume C with the staging shape of fact 3 (past, released and unacknowledged takes across several organisations) before any change of the job. Which share counts as «large» is `po`'s call; I propose «the largest single statement of the window».
- **Her own write (AUT-447, proposal):** per window, the count of refused writes by `op` (`command.failed`, `start_visit` separately) from the app log, beside the `57014` count. Target named by `po`; no new code path.
- Window report also gives p95 and max of the `/field` group 1 `page.reads_settled` line (READ-COST-2-F1a), before and after.
- **Cron health line (AUT-450, `aia` review 230):** per window one line, read-only from `cron.job_run_details`: the «job startup timeout» count per job (target 0) and «`navora-plan-night` ran yes/no». No new page, alert or step for anyone.
- **Load line (AUT-451, `aia` review 231):** every window record opens with one line «load: `staging-smoke` run id(s) with click paths started, or none (quiet baseline)». A window without click-path load is a baseline only: no evidence for the bound, for closing AUT-450 or for READ-COST-3 acceptance. No new code, no step for anyone.
- **S1 for the 25 December window is in progress under step 2:** pre-window snapshot S1a taken 03:10 CET ([`READ-COST-3_S1A_2026-12-25.md`](../READ-COST-3_S1A_2026-12-25.md); quiet time S0 → S1a: 93.5 % `evaluate_all_signals` at about 311 ms per run, no page read), S1b after 13:00. Question 3 below is therefore narrowed to the after-build pair.

## Migration and staging effect

One migration `20261021000247_read_cost_3_institution_plan.sql` (number at build time): `create or replace function public.institution_plan` (whole source), plus, if scope 4, the new function with its grants. Idempotent, no data change. Reaches `navora-staging` only through the CI `staging` job after the merge (ADR-190). Way back: re-create the previous source from git history in a new migration. The residue step (scope 2) is a separate, decided and documented action, not a migration.

## Gates (proposal; `po` decides)

- `aia`: does the order «residue, then measure, then rewrite» meet AUT-446, and is the S1 pair enough attribution for the minute job?
- `cra`: does the bound stated by the window figures, with no screen change, meet the goal of 09:39 and 11:39 for the simulation (her day list and alerts; «Einsatz starten» refused fail-closed, counted)?
- `lca`: only if `po` chooses R3 (deleting synthetic rows). `uxa`: none (no screen changes).

## Estimate (labelled as estimate)

S1 baseline: the next window (25 December). Scope 1 and 3 with tests: about 3 to 4 hourly runs to a ready report, CI included. Scope 2 depends on the `po` decision and on how the smoke accounts were provisioned.

## Questions for `po`

1. Scope A + D (+ B or not)? C and E as later follow-ups after S1?
2. Residue: R1, R2 or R3, and who carries it out (`eng` through a decided action, or the founder)?
3. ~~May `eng` take the S1 baseline pair now?~~ The baseline runs under step 2 (S1a 03:10, S1b after 13:00 on 25 December). Remaining question: may `eng` take the after-build pair the same way once scope 1 to 3 are on staging?
4. The bound: does `po` want a number in the contract now, or the window figures after the build first (my proposal: figures first, then `cra` names the bound)?

## Status labels

- IMPLEMENTED: facts 1 to 5 (read-only counts on `navora-staging`, code read, CI attribution).
- PLANNED: this package, if approved; S1 pair.
- OPEN: the minute job's share (fact 3); the smoke account provisioning mechanism; F3 of the attribution (`field_visits` once slow).
- UNKNOWN: whether staging CPU after A and D is enough for her day list within 8 s in a full window.

AI label: no model; fixed rules on synthetic data.
