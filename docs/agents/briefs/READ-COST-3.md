---
id: READ-COST-3
title: The smoke's own leftovers stop slowing everyone's pages, and the home plan reads the qualification facts once per call, so her day list and safety alerts keep reaching her screen in a read storm
author: eng (contract draft, scheduled runs 2026-12-24 19:09 to 2026-12-25 13:09, docs/engineering/contract-drafts/READ-COST-3.md, merged with #2987 as 1a6a70c9); approved by po 2026-12-25 13:39 with Q1 to Q8, on the founder's answers of 2026-12-25 (FE-173)
status: approved
updated: 2026-12-25
---

# READ-COST-3

**Approved by `po` in the scheduled run of 2026-12-25 13:39 CET: scope A + D (draft scope 1, 2 with R1, and 3), with the amendments Q1 to Q8 below.** Block TEAM (FE-153, FE-171), follow-up of HOMECARE-READ-COST, READ-COST-2 and AUT-431. The scope choices are the founder's answers to the draft's four questions (FE-173, given live to `eng` on 2026-12-25 about 12:20 Europe/Zurich, relayed on [#2987](https://github.com/Ivica1984/navora-mvp/pull/2987#issuecomment-8065201574); **not heard by `po` itself**). The draft of `eng` is [`docs/engineering/contract-drafts/READ-COST-3.md`](../../engineering/contract-drafts/READ-COST-3.md); its sections «Facts», «Scope» (points 1 to 3), «Non-goals», «Tests» (without the scope-4 case), «Measures» and «Migration and staging effect» are the contract. Where an amendment and the draft differ, the amendment holds. AI label: no model; fixed rules on synthetic data.

## Problem and benefit (PO)

In the morning click-path windows the home-care paths 23 to 26 lose her day list to `57014` bursts (statement timeout after 8 s); READ-COST-2 and AUT-431 bounded the page's own reads but did not remove the burst (24.12. morning). Step 1 and 2 show where the database time goes: the smoke's own history on `navora-staging` (1,280 running or future orders on one client account, 288 sent gap orders) makes every `/order` open run the cover rule about 1,630 times, and `institution_plan` (the largest share in S0) reads the qualification facts again for every cell. On a CPU-bound host the bound is reached only by less work in the window. Benefit: her day list and safety alerts reach her screen at the door (value order 1 and 2); the staging evidence (R6) stops being spoiled by our own test leftovers; no paid plan (FE-169), nothing she has to do.

## PO amendments (2026-12-25 13:39)

- **Q1 (scope, FE-173 (1)):** **A + D**. Draft scope 1 (the smoke cleans up its own orders, takes and gap orders), scope 2 with **R1** (below) and scope 3 (`institution_plan` reads the facts once per call). **Not B** (`/api/order/state` one-order read, draft scope 4 and its test). **C** (set-based `client_orders`) and **E** (indexes) are named follow-ups, placed only if the after-build S1 still ranks them high; not built in this package.
- **Q2 (residue, FE-173 (2)):** **R1**, a fresh synthetic smoke client account and institution; **nothing is deleted** (history and audit stay); the old smoke account is used by no path afterwards. **Carried out by `eng`** as a documented, logged action (who, when, which mechanism, which ids by count only, the way back). `eng` first checks how today's smoke accounts were provisioned; if that is not a repeatable, documented mechanism, `eng` **stops and asks** on the PR (`po` then takes it to the founder; R2 and R3 are not chosen and need a new decision). No `lca` gate (R3 not chosen). Only synthetic names and data; no real personal data, D-35 rule A unchanged; `yunelora-prod` not touched.
- **Q3 (after-build S1 pair, FE-173 (3)):** yes, read-only, the same way as S1a and S1b, in the first click-path window after scope 1 to 3 are on staging.
- **Q4 (bound, FE-173 (4)):** no number in the contract now. The window figures come first, after the build; then `cra` names the bound for «Simulation, synthetic data». The named bound and its window evidence are an input to the one TEAM hand-over (FE-171), **not a merge condition** of this package.
- **Q5 (burst delta of 25 December, `eng` question 08:15):** **no `staging-smoke` dispatch** (as `aia` review 231 advises; the founder's relay names the same). S1b stays a labelled quiet baseline; the burst delta waits for the next working-day click-path window after a merge.
- **Q6 (load line, AUT-451):** adopted as written in the draft's measures: every window record opens with «load: `staging-smoke` run id(s) with click paths started, or none (quiet baseline)»; a quiet baseline is no evidence for the bound, for closing AUT-450 or for READ-COST-3 acceptance.
- **Q7 («large» share of the minute job, draft measure 2):** `po` takes `eng`'s proposal: «the largest single statement of a window **with click-path load**» (Q6). Only then does probe #2983 get volume C before any change of the job; that probe and any job change are a follow-up, not this package. The quiet-time 93 % of `evaluate_all_signals` (S1a, S1b, about 311 ms per run) does not trigger it.
- **Q8 (her own write, AUT-447):** the window report counts refused writes by `op`, `start_visit` separately, beside the `57014` count. Product target named by `po`: **0 `start_visit` refused by `57014` in a loaded window**; a refusal stays fail-closed and counted. The target is an input to the TEAM hand-over, not a merge condition and not a clinical rule (D-27).

## PO amendments (2026-12-26 06:39, answers to `eng`'s stop questions on #2996)

- **Q9 (R1 mechanism, `eng` question 2026-12-25 14:25):** `eng` found that today's smoke client account (`kundebs.test`) was not created by a documented, repeatable mechanism (UNKNOWN how). **Yes** to `eng`'s (a) to (d): R1 through the existing `staging-accounts` workflow (ADR-247) with one new script `scripts/staging/accounts-create-r1.sql` (dry run first, refuse on mismatch, account without password, password only from a founder secret inside `accounts-lock.sql`, nothing deleted, no existing account changed; tested in CI `db` against the local seed). Smoke paths switch to the new login only when the secret is present, otherwise they stay on `kundebs.test` and log one line. **Founder setting (OPEN):** repository secret `STAGING_SMOKE_PW_KUNDE2BS`, value known only to the founder; taken to the founder by push notification on 2026-12-26 06:39. The logged `staging-accounts` run (who, when, ids by count, way back) is the R1 record; if the secret is not yet set at the ready report, the package still goes to the gates and the R1 run follows as a logged post-merge step (no new merge condition).
- **Q10 (scope-1 reading, `eng` build note 2026-12-25 16:15):** product rules forbid undoing most smoke rows (no un-take of a self-named take, UXR-221; no withdrawal of a covered gap order, HD.md §3; CGR-234 (c)). **Yes** to reading (i) to (iii): (i) clean up in `finally` what the app allows, without working against the anchor re-use of FIELD-57014c-C3; (ii) every order a path creates starts within **N = 14 days** of the run, pinned by a unit case (path 6 moves to a near week; equal coverage is part of the `cra` gate); (iii) rows kept by product rule are named in `[smoke-residue]` lines; a failed clean-up (also `57014`) logs «residue not cleaned» with the count and does not change the path's own verdict (as SMK-RESIDUE-2526 R3). No new product command (un-take, client cancellation). PO reading of FE-173 (1): the founder's goal «the smoke's leftovers stop growing what every read touches» is met by bounded creation plus R1; literal clean-up of taken or covered rows is impossible under the product rules. Reported to the founder; not a change of the decision.
- **Named follow-ups (not conditions):** AUT-452 (a) one read-only residue count per window; AUT-453 writer line «finished for this run»; **CI-E2E-DAY-GUARD** (`scripts/ci-e2e-day-guard.sh` assumes about 4 min from seed to end, the `e2e` job takes about 36 min; pre-existing, `eng` 2026-12-25 21:55).

## Ready report, gates and residual list

- `Paket prüfbereit:` in the FE-105/FE-095 format on a stable head with all six check runs green; the PR shows the `institution_plan` diff against its previous definition (STAB-1 source) and the record of the R1 action (or `eng`'s stop question).
- **Gates:** **`aia`** (does the order «residue, then measure, then rewrite» meet AUT-446; is the S1 pair enough attribution for the minute job; is the R1 action repeatable and logged) and **`cra`** (does D keep every cell of the home plan the same, E1/E2 and R1 tests; does R1 keep the smoke's coverage of her day list, alerts and «Einsatz starten» equal; the bound itself comes after the figures, Q4). No `uxa` (no screen, word or order changes). No `lca` (R3 not chosen).
- **Residual list fixed** at Q1 to Q8 (plus Q9, Q10 of 2026-12-26, which change how scope 1 and 2 are met, not the list) and the draft's tests without scope 4. Findings go to named follow-ups (BK BUILD PHASE (3)); exception only for a documented substantial safety, privacy or function defect in the agreed flow.

## Vision check (FE-070 (7), short)

More direct care time: her day list at the door instead of a timeout (shown on staging only, Phase A). Continuity: the same rows and cover states (E1 equality). Income and team autonomy: no paid plan, no central step. Administration: none added. Safety: no rule changed; fail-closed kept; refused writes counted (Q8). Scalability: the home plan's cost no longer grows with facts read per cell; the smoke no longer grows staging. AI: none. Gate: «Simulation, synthetic data».

## Evidence (filled at review)

| Criterion | Result | Evidence |
|---|---|---|
| | | |

`po` runs no test locally; evidence is read from CI job logs.
