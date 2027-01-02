# FIELD-57014d D2: addendum with numbers and one named change (for `po`, before any code)

Author `eng`, scheduled run 2026-12-13 17:09 Europe/Zurich. Contract: brief `docs/agents/briefs/FIELD-57014c.md`
(§PO decision on the FIELD-57014d split, point 1; §PO status FIELD-57014d D1, «D2: unchanged contract») and
`docs/engineering/FIELD-57014d_PROPOSAL.md` §3 D2. The CI-fixture half is in `FIELD-57014d_D2_PREMEASURE.md` §1, §1b.
This file adds the **staging half** and names **one change**. No code, no migration. `po` approves or closes D2.

## 1. Staging measurement (IMPLEMENTED, read-only, `navora-staging`, 2026-12-13 about 16:13 UTC)

Method: one rolled-back transaction per reader through the Supabase management API; `set local track_functions = 'all'`
(accepted for the `postgres` role), `set local statement_timeout = '30s'`, `set local role authenticated`, the caller's
`request.jwt.claims` set locally, one call, then `pg_stat_xact_user_functions`. All functions involved are `STABLE`
(checked in `pg_proc`), so nothing was written. Synthetic smoke accounts only. Database at migration `20261021000226`.
One run each (the instance was busy with the post-merge smoke; a second run is PLANNED for a calm hour).

Data on staging at that moment: **1 599 orders**, 1 205 of them in the future, **929 with a live take**, 122 created in
the last 24 h (smoke residue; local fixture: 200 orders, 20 live takes).

| Reader (caller) | Wall | Rows | `order_member_step` calls | its total | share | per step |
|---|---:|---:|---:|---:|---:|---:|
| `team_order_offers()` (smoke nurse `…9e6`, team `…1b9`, 2 members) | 1 587 ms | 995 | 685 | 1 358 ms | 86 % | 1.98 ms |
| `client_orders()` (smoke client `…9e8`) | 2 219 ms | 1 499 | 929 | 1 897 ms | 86 % | 2.04 ms |

Inside `order_member_step` (total times; nested callees inside their caller):

| Part of the step | `team_order_offers()` | `client_orders()` | share of the step |
|---|---:|---:|---:|
| qualification: `member_activity_ok` (incl. `qual_cell_for_client` ×2, `qual_matrix_version` ×4) | 299 ms | 411 ms | 22 % |
| qualification: `qual_evidence_state` (grade) | 235 ms | 319 ms | 17 % |
| availability: `visit_interval` (with `at_zurich`, `at_zurich_end`) | 352 ms | 509 ms | 26–27 % |
| own body (order row, client kind, the four `exists`) | 342 ms | 481 ms | 25 % |
| `access_ended` (with `adm2_contract`) | 121 ms | 167 ms | 9 % |
| `user_in_team` | 12 ms | 18 ms | 1 % |

Edge log, same day (Supabase `edge_logs`, `response.origin_time`): `team_order_offers` p50 1.9 s, p90 3.2 s (326 calls
before D1); after D1 5 calls, p50 1.9 s, one `500` (statement timeout, 16:01:46 UTC, the red path 3 of smoke
49129181510). `client_orders` p50 2.4 s, p90 4.0 s; one `500` at 16:01:02 UTC.

## 2. What the numbers say (facts first, then reading)

1. **The baseline «about 14 ms per order and member» was the stalled instance, not the step.** On a calm call the step
   costs about **2 ms** on staging (0.43 ms in the local fixture, about 4–5 times more: larger tables of the smoke
   members, not a different plan; UNKNOWN in detail).
2. **The cost is linear in the number of orders read, and that number grows by about 120 a day** (smoke residue). Both
   readers spend 86 % in the step. No single part of the step is above 27 %.
3. **`client_orders()` IS a D2 target on staging**, unlike the local fixture: 929 of its 1 499 orders have a live take,
   and `order_cover` asks the step once per live take. Locally only 20 of 200 had one. The PREMEASURE reading «only
   `team_order_offers()`» is corrected by this (contradiction recorded, data shape, not code).
4. `institution_plan()` stays out (PREMEASURE §1b: bounded by one step per taken gap order; not re-measured on staging).
5. Option (c) («C3 alone brings both readers under the baseline») is **not** met: both readers are at 1.6–2.2 s per
   calm call and reach the statement timeout under the page-level burst.

## 3. One named change (PROPOSED, decision `po`)

**D2 change (b): the qualification facts of a member read once per call, not once per order and member.**

- What: `qual_evidence_state(org, member, 'grade', ends_at)` and the evidence reads inside `member_activity_ok` depend on
  the order only through `valid_until > ends_at` and the grade. `qual_matrix_version()` (4 calls per step) does not
  depend on the order at all. The change reads a member's evidence rows and the matrix version once per call and
  evaluates the same conditions per order on those rows. Covers 39 % of the step in both readers (qualification parts
  above); `qual_matrix_version` alone is 8 % of each read.
- Expected effect (**estimate**): step about 2.0 → 1.2–1.3 ms; `team_order_offers()` about 1.6 → 1.0–1.1 s,
  `client_orders()` about 2.2 → 1.4–1.5 s at today's volume. It does **not** remove the linear growth.
- Shape: `order_member_step` keeps its signature, return values 0–4 and meaning; it stays the one eligibility function
  (AUT-385). The per-call reading is a private helper used by the step, so screening (`order_pair_candidates`, D1) and
  take keep one source. Whole-file `create or replace` from `supabase/schema/functions/` (TESTS 6), red first:
  equality pgTAP of `client_orders()`, `team_order_offers()`, `order_take_candidates()`, `team_take_candidates()` and
  `institution_plan()` against frozen copies, the fixture covering every step 0–4 and every evidence state (missing,
  contradictory, verified, expired at the slot end, self-confirmed) and both matrix outcomes; a counted-cost test
  (`qual_evidence_state` calls no longer grow with orders); catalogue tests for `security definer`, `search_path`,
  grants, LEAVE1 (`access_ended` stays per step, unchanged). CGR-356 and AUT-383 come in the same PR.
- Gate: `cra` (eligibility surface), `aia` for AUT-385. No qualification rule, threshold or matrix cell changes; the
  matrix stays PROPOSED.
- Way back: re-apply the frozen definitions as one `create or replace` migration. No data change.
- Estimate (**estimate**): 2–3 hourly runs of build and CI, plus the gate.

Why not the larger single part (`visit_interval`, 26–27 %): its cost is the call overhead of `sql` functions that carry
`set search_path` and are therefore never inlined (`visit_interval`, `at_zurich`, `at_zurich_end`). Removing that
setting touches the search-path guard of every caller, and copying the interval logic into the step would create a
second source of «when does a visit run». Both are worse trade-offs than (b). Named as a follow-up question for `cra`
(**D2-INLINE**, not placed): may immutable pure-expression helpers drop `set search_path` if every name in them is
schema-qualified?

## 4. Uncomfortable point for `po` (no merge condition)

(b) buys about a third. The order count read per call is the larger lever: 1 205 future orders for one smoke client and
one team, plus 122 a day. A real team or home will not carry this residue, but staging acceptance (TEAM R6) runs on it.
Two options outside D2, for `po` to weigh: bound the smoke residue (STG-SMK-RESIDUE) so staging resembles a real
week again, and/or a read window in `team_order_offers()` and `client_orders()` (a product question: which past and
far-future orders a member or client needs on the page; `uxa`). Without one of them, any per-step change is eaten by
growth within weeks.

AI label: no model; measurement of fixed rules (qualification, LEAVE1, availability) on synthetic data.
