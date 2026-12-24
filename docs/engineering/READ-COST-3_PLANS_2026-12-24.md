# READ-COST-3 step 2 (part 1): generic plans on `navora-staging`, 2026-12-24 14:10 to 14:25 CET

Owner: `eng`. Follows [`READ-COST-3_MEASURE_2026-12-24.md`](READ-COST-3_MEASURE_2026-12-24.md) (step 1, snapshot S0). Read-only: `explain` **without** `analyze` (nothing executed) of inner statements taken from their STAB-1 source files, prepared with `plan_cache_mode = force_generic_plan` so the plan is the one a `language sql` / plpgsql function body gets when it is cached; plus catalogue and `pg_stat_user_tables` reads. Parameters were the nil UUID and `now()`. Nothing written; `yunelora-prod` not touched. Snapshot S1 is **not** taken: no `staging-smoke` click-path window ran since S0 (newest run 51574181727 at 12:20 CET); it stays for the next window.

## Facts (IMPLEMENTED = measured)

**P0. The per-statement view cannot name the inner statements.** `pg_stat_statements.track = top` records only top-level calls (`rpc(...)`, the cron `select`); every statement inside a function body is folded into its caller. So S0, and S1 when taken, can name the expensive **functions** but never which inner statement issues the `order_takes` scans. Two ways to see inside, neither taken here: (a) `pg_stat_statements.track = all` (and/or `auto_explain` with `log_nested_statements`) on `navora-staging` for one window: a configuration change on staging, needs a `po` decision; (b) the same in the CI database on a seeded copy (no staging change; proposed below).

**P1. Index usage confirms per-call work rather than missing indexes on the order key.** `order_takes` has `order_takes_order (order_id)`, `order_takes_one_live (order_id) where released_at is null`, `order_takes_member (member_id) where released_at is null`, `order_takes_team (team_id)`, pkey. `order_takes_team` was used **3 times** in 43 days; the seq scans of `order_takes` (18.1 million, about 660 rows read per scan on average) are therefore reads that filter by team, by organisation or by `released_at is not null`, which no index serves.

**P2. `public.team_order_offers`, CTE `last_release`** (team view, once per call): generic plan = two seq scans of `order_takes` (outer `released_at is not null`, inner `released_at is not null and team_id = $1`) and one seq scan of `partner_requests` (`ends_at > $2`), hash joins. Once per call, not per row; cost grows with all released takes of every team.

**P3. `private.order_offer_reasons_on`, reason `knows_client`** (per order × team row of the offer list): generic plan = nested loop over a **seq scan of `partner_requests`** (`ends_at <= $3`, about 627 rows estimated) joined to the order by `client_account_id`, then `order_takes_one_live` per row. The index `partner_requests_client_account` is not used because the account comes from the joined order `o`, not from a parameter. This is a per-row seq scan: offer rows × teams × a full scan of past orders.

**P4. `private.derived_exceptions_of`, arm `take_member_dropped`** (minute job, per organisation): generic plan = seq scan of `care_visits` (about 1,943 rows) hash-joined to the live takes of the organisation (`order_takes_member` scanned whole, filter `organization_id`) and to all of `partner_requests`. Staging has **1,033 live takes, all in one organisation** (smoke accumulation, known as FIELD-57014c-C3); 9 organisations are evaluated each minute.

**P5. `private.lapse_unacknowledged_takes`** (minute job, plpgsql, not in the STAB-1 source tree, read from `pg_proc`): calls `private.order_latest_cover_at(t.order_id)` in its `where` for every live unacknowledged take of a future order, every minute.

**P6. `public.client_orders` facts CTE** (once per call): generic plan uses `partner_requests_client_account` and `order_takes_one_live`; fine. The per-order cost of `client_orders` is the lateral `private.order_client_state_on` → `private.order_cover_on` per order (S0: about 74,000 block hits per call), not this CTE.

## What this changes in the proposal (for `po`, not decided)

1. Design (b) «set-based checks» from step 1 gets concrete first candidates: P3 (`knows_client` as one read per call of «teams with an acknowledged live take of a past order of this client», handed in like the `facts` CTE of FIELD-57014d D2) and P5 (the cover time read once per call). Each is a complete `create or replace` from its source file (TESTS 6), guards kept, same rows proven by pgTAP.
2. Design (c) «index»: no index is missing on the order key; an index on `order_takes (team_id) where released_at is not null` or `(organization_id) where released_at is null` would serve P2 and P4, but on tables of 1,000 to 2,000 rows the planner may still prefer a seq scan; decide only after the attribution below.
3. Smoke accumulation (1,033 live takes in one organisation) multiplies P4 and P5 every minute. FIELD-57014c-C3 (probe #2520) is therefore part of the read cost, not only of the smoke.
4. **Attribution proposal (next step, no staging change):** a CI-only probe that seeds the staging-like volume (about 1,000 live takes in one organisation) and runs one click-path sequence with `pg_stat_statements.track = all` in the CI database, to rank the inner statements. If `po` prefers the real staging window instead, P0 (a) needs a decision (configuration change on `navora-staging` for one window, then back).

## Status labels

- IMPLEMENTED: plans P2 to P6 and facts P0, P1 (read-only).
- PLANNED: snapshot S1 after the next click-path window; the attribution step (P0 (a) or (b), `po` to choose).
- OPEN: which inner statement issues the 18.1 million `order_takes` seq scans (P2, P4 candidates; not proven); whether `start_visit` is slow itself or only waits for CPU.
- UNKNOWN: per-minute request counts and host CPU in the burst (unchanged from step 1).

AI label: no model; fixed rules on synthetic data.
