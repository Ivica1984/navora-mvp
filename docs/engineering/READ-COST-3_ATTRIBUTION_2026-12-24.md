# READ-COST-3 step 2 (part 2): attribution in the CI database, 2026-12-24 16:30 to 17:45 CET

Owner: `eng`. Follows [`READ-COST-3_PLANS_2026-12-24.md`](READ-COST-3_PLANS_2026-12-24.md) (P0 (b), supported by `aia` AUT-446). Probe PR #2983 (draft, **do not merge**), script `scripts/db-probe/read-cost-3-attribution.sh`, one probe-only `db` step. Runs only in the **CI** database: `pg_stat_statements.track = all` and `auto_explain` set for one session; nothing on `navora-staging` changed; `yunelora-prod` not touched. Synthetic data only; fixture rows removed on exit.

Two volumes, same workload (3 × minute jobs, 1 × cover sync, 3 × the click-path reads `client_orders`, `institution_plan`, `team_order_offers`, `my_signals`, `field_visits`, `field_since_last`, `team_visit_alerts` as their seed or fixture callers):
- **A**: CI seed + a 40-member synthetic team in Testorganisation S, no orders.
- **B**: A + 1,000 shift orders confirmed through `confirm_client_order` and 1,000 live takes through `take_order` (the staging residue shape, FIELD-57014c-C3): 1,000 `ok`, 1,000 live takes.

Runs (ci run / db job): 51612460163 / 159527856131 (fixture made 25 orders, lateral call materialised per day), 51615833762 / 159539441682 (same), **51618327164 / 159547845636** (first full volume B), **51621686127 / 159559083917** (+ nested plans), **51624409718 / 159568233152** (+ nested plan for the seed nurse).

## Facts (IMPLEMENTED = measured in CI)

| Top-level call (3 calls unless noted) | A | B (run 3 / 4 / 5) |
|---|---|---|
| `client_orders()` | 5 ms | **3,918 / 3,204 / 4,392 ms** |
| `evaluate_all_signals()` (minute job) | 237 ms | 265 / 217 / 417 ms |
| `field_visits(current_date)` (6 calls) | 27 ms | 782 / 23 / 38 ms |
| `team_order_offers()` (6 calls) | 11 ms | 236 ms (run 3) |
| `institution_plan`, `my_signals`, `lapse_unacknowledged_takes` | ≤ 37 ms | ≤ 50 ms |

**F1. `client_orders` grows linearly with the caller's orders and is the stable leader.** Nested plan (run 4, auto_explain, 1,000 orders): 1,088 ms, 172,465 buffer hits; the outer reads are cheap (seq scan `partner_requests` 4 ms, `facts` CTE 1.3 ms, read once as designed); **`Function Scan on order_client_state_on` loops 1,000 times at about 1.05 ms and 171 buffers each**. Inside, per order: the FIELD-57014d D2 cover step (3,674 ms / 3,000 calls), the absence/visit overlap `exists` (1,201 ms / 3,000), `qual_evidence_state_of` (725 ms / 3,000), the cell reading (357 ms / 3,000), the live take lookup (139 ms / 3,000). Every per-order step is index-served and fast; the cost is the count of orders × steps.

**F2. The minute job does not grow with 1,000 live future takes in one organisation** (+28 to +180 ms over 3 runs, within run-to-run noise). The `take_member_dropped` and lapse arms of P4/P5 are cheap at this shape (lapse: 1 ms). This does **not** confirm the AUT-446 reading that the residue drives the minute job; the staging residue differs (past orders, released and unacknowledged takes, 9 organisations), so the staging share of `evaluate_all_signals` in S0 (about 17 %) stays unexplained by volume alone.

**F3. `field_visits` was slow once in three runs** (run 3: 782 ms; inside it `take_visit_places`, 753 ms / 3 calls, 2.88 million buffer hits for 0 rows); runs 4 and 5 at the same volume: 23 and 38 ms, and the nested plans of both callers (fixture member, seed nurse) stayed under 50 ms. Hypothesis (not proven): a plan switch of the cached statement (custom to generic plan after five executions) on a join without a selective index; to be checked with `force_generic_plan` before any rewrite.

**F4. `team_order_offers` grows with the orders offered** (11 to 236 ms over 6 calls); second after `client_orders` among the reads.

## What this changes in the proposal (for `po`, not decided)

1. The first design candidate for READ-COST-3 is **`client_orders` set-based**: read the cover facts of all the caller's orders in one pass (as the `facts` CTE already does for qualifications) instead of `order_client_state_on` per order. Same rows proven by pgTAP; complete `create or replace` from the STAB-1 sources (TESTS 6). This also serves `/api/order/state`, which reads the whole list for one order (step 1). Alternative or addition: a paged or per-order read for `/api/order/state`.
2. Removing the smoke residue (FIELD-57014c-C3) is still worth doing for `client_orders` and `team_order_offers` (both grow with the orders of a smoke account), but **not** for the minute job at this shape (F2).
3. P3 (`knows_client` per row) and P5 stay candidates; neither ranks in the CI workload.
4. Snapshot S1 on staging after the next click-path window (06:00) stays planned, with `command.failed` by `op` counted separately (AUT-447).

## Status labels

- IMPLEMENTED: F1 to F4 measured in CI (runs above).
- PLANNED: S1 on staging; the READ-COST-3 contract draft with design candidate 1.
- OPEN: why `evaluate_all_signals` takes about 17 % of staging time (F2); F3's cause; whether `start_visit` is slow itself.
- UNKNOWN: whether the CI volume B matches the staging mix closely enough for the ranking (CPU class, cache, concurrency differ).

AI label: no model; fixed rules on synthetic data.
