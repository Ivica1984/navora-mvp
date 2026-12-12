# FIELD-57014c-C3 — bounded smoke test data: design note and red probe (PROPOSED by `eng`, decision `po`)

**Status:** PROPOSED, `eng` scheduled run 2026-12-13 00:09 Europe/Zurich. Not a contract and not a build: C1 + C2 (#2510) is the package in review (`cra-gate: #2510 b815f97b clear`, merge by `po` open). PO answer (2) of the brief allows C3 to be prepared as an unmerged probe. Red probe: branch `probe/field-57014c-c3-red`, `tests/unit/smoke-residue-bound.test.ts` (do not merge). Test instrument only: no `src/`, no `supabase/` change proposed here.

## 1. What grows, and why (IMPLEMENTED facts, read from the code)

- Paths 1 and 2 choose their day with `freeDayOffset(now, 40 | 75, used)`: the first day from the offset on which the smoke client has **no order at all** (`tests/staging-smoke/target.ts`). One order per client day.
- Paths 5 and 9 start at the first day free of client orders from `120 + 7·n` and `900 + 7·n` (`path5StartDayPaged`). Path 3 orders today (it ages out at once).
- Every one of these orders is taken by the same synthetic nurse (`pflegeBs`). **No product path can end a taken order:** no client cancellation of a person (HD.md §3), `institution_withdraw_gap_order` refuses `covered` and `pending_acknowledgement`, `release_named_take` («Ich kann nicht») is only for a take that names a colleague, and the smoke takes for herself. So C3 cannot use «ended by its run» for paths 1, 2, 5, 9 without a product change.
- With `r` runs a day, the front of used days moves forward by `r − 1` days a day. «Upcoming» therefore grows linearly and never ages out. The red probe shows this. At 3 runs a day for 60 days, path 1 alone holds 161 upcoming orders, and its front is at offset 160. Staging had about 12–40 runs a day reaching the click paths (workflow runs 2026-12-04 to 12-12, read from the Actions API). Baseline §1.3 (C) measured 1 134 upcoming orders.

## 2. An uncomfortable point about «a near-future window that ages out»

The readers do not all forget an order at the same time:

| Reader | Keeps an order while | Bounded by a near-future window? |
|---|---|---|
| `team_order_offers()` | `ends_at > now` | yes: about O_d × F |
| take re-check (`recheck_member_takes`, AUT-373) | live future takes of the nurse | yes: about O_d × F |
| `institution_plan` | the shown week or month | yes |
| `client_orders()` | `ends_at >= now − 30 days` (ORDER-CAP OC2) | **no**: about O_d × (F + 30) |

Here O_d is the number of smoke orders created per day and F is the mean number of days ahead. The baseline estimate is O_d ≈ 40–150 a day (§1.3 (C), an estimate). With F ≈ 1–7, `client_orders()` would then hold **about 1 240–5 550 rows** in steady state. That is the same as or more than today (1 406), and above the API row cap (1 000).

So a near-future window bounds the future-facing readers, but **not** the client list. Whether that matters depends on what `order_client_state` costs for an order that has already ended. **UNKNOWN; not measured yet.** If it is cheap for past orders, F is the only lever needed. If it is not cheap, O_d must also come down.

## 3. Options for the C3 contract (decision `po`)

- **C3-a (test only, no gate; `eng` recommendation, first step).** Paths 1 and 2 choose a **slot**, not a whole day, inside a near window starting tomorrow. Proposed F ≤ 7 days, `NEAR_WINDOW_DAYS` in the probe. The slot must be free of the nurse's live takes (CGR-224) and of the client's orders, which `/api/order/days` already gives per instant, as in path 3. Paths 5 and 9 start at the first free gap from +7 days instead of +120 / +900.
  - Effect: the future-facing readers are bounded by O_d × F.
  - Cost: the order times of paths 1 and 2 change, but not what they prove. Path 2 still needs a shift across midnight, so its night must be free for the nurse; one night a day may hold only one path-2 order. To keep path 2 near, it could order a **short** shift across midnight, for example 23:50–00:10 on 10-minute steps between 23:00 and 01:00. Its title names 22:00–07:00, so this is a path change that `po` accepts or refuses.
- **C3-b (test only).** Lower O_d. The order-creating paths (1, 2, 5, 9) place a new order at most N times a Zurich day. Every other run reads that day's order by its id and asserts the same states. This reduces what a push-run proves (creation is not repeated). Placement and the evidence rule are for `po`.
- **C3-c (product, not C3).** An end path for a covered order before its start: a client cancellation of a person. This is a product rule (HD.md §3, gates `uxa`, `cra`). It is not for C3, so I only name it here. It belongs with STG-SMK-RESIDUE / AUT-380.

## 4. Proposed acceptance for C3-a (for the contract)

1. The red probe turns green, with the simulated bound `r × NEAR_WINDOW_DAYS` and paths 1, 2, 5 and 9 modelled.
2. Every path keeps all its assertions. The only change is the day or slot chosen.
3. A green `staging-smoke` run shows each order path's chosen offset in the `[smoke-action]` log, and every offset is ≤ F.
4. A read-only count on `navora-staging` before and after (counts only, synthetic accounts): upcoming smoke orders stop growing within one week. Past orders are counted separately; the result decides whether C3-b is needed.
5. A measurement of `order_client_state` cost for ended and for upcoming orders, which closes the UNKNOWN in §2.

## 5. Questions the ADR must answer (ENGINEERING EXCELLENCE 2)

- **Steps that disappear:** none for users; this is test data.
- **Double entry:** none.
- **Mobile:** none.
- **Operating safely:** smoke residue drives `57014` on staging. Bounding it removes a cost that a real client account would never have, so the staging timing tells us more about real load again.
- **Distinguishing idea:** a smoke that proves real flows on a live staging without growing it is a precondition for honest «verified on staging» evidence.

AI label: no model; fixed rules (CGR-224 overlap, ORDER-CAP OC2) and test code on synthetic data.
