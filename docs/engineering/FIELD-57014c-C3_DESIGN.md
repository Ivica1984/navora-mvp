# FIELD-57014c-C3 — bounded smoke test data: design note and red probe (PROPOSED by `eng`, decision `po`)

**Status:** §7 (05:15) is the build under PO option A and supersedes §6.4. §1–§5 PROPOSED by `eng` (run 2026-12-13 00:09); contract decided by `po` 2026-12-13 00:39 (brief §PO decision on C3). §6 added 2026-12-13 01:50 (`eng`, build on `feature/field-57014c-c3`). Not a contract and not a build: C1 + C2 (#2510) is the package in review (`cra-gate: #2510 b815f97b clear`, merge by `po` open). PO answer (2) of the brief allows C3 to be prepared as an unmerged probe. Red probe: branch `probe/field-57014c-c3-red`, `tests/unit/smoke-residue-bound.test.ts` (do not merge). Test instrument only: no `src/`, no `supabase/` change proposed here.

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

## 6. Build state and measured findings (2026-12-13 01:50, `eng`, branch `feature/field-57014c-c3`)

### 6.1 What is built (IMPLEMENTED on the branch, not merged; test code only)

- `tests/staging-smoke/target.ts`: `NEAR_WINDOW_DAYS = 7`, `smokeNearSlotSearch` (path 1, 10-minute slot on day +1 from 07:00 to 22:00), `path2Night` and `path2Mode` (path 2, night of day +1, «created» or «re-read»).
- Path 1 (C3-a): reads the nurse's busy minutes of day +1 on `/field` (every take card counts, as for path 23) and the client's orders per slot (`/api/order/days`), orders the first free slot, logs `[smoke-action] path 1: near slot <day> <from>–<to> (offset 1 of at most 7)`. Every assertion kept; the card filter is `<date> <from> –` so a contiguous slot's end time cannot match.
- Path 2 (C3-b): the night 22:00–07:00 of day +1. If the client holds no order in that window the run orders it («created»); otherwise it re-reads the nurse's `/team` card of that night («Übernommen», same line as after a take) and the same `/field` assertions (one card 22:00 – 07:00, heading, no horizontal scroll). A night an earlier run ordered but did not take is taken by the re-reading run and logged as such.
- Paths 5 and 9 (C3-a): the week search starts at the first day free of client orders from +7 (was 120 + 7·n and 900 + 7·n).
- `tests/unit/smoke-residue-bound.test.ts`: the probe's control (old chooser grows) plus the C3 model of paths 1 and 2 at 3, 12 and 40 runs a day (bounded by r × 7; one path-2 night per Zurich day), the refusals, the clock change, and a **named limit** case for paths 5 and 9 (below).

### 6.2 Deviation from the contract wording (for `po`)

- **Path 1 uses day +1 only, not the whole window +1..+7.** Paths 24 and 26 take the first day of +2..+12 / +2..+7 on which the nurse holds **no take at all** (a whole-day rule, `member_take_window`). Takes spread over +2..+7 would leave path 26 no day. Day +1 has 90 slots, more than the measured 12–40 runs a day.
- **Path 2's re-read identifies the night by its unique slot, not by the order id.** The id is only reachable through the `/order` row (`data-order-id`), and `/order` is at the API row cap on staging (1 445 rows in the client list, read 2026-12-13); a near order can rank behind the cut. Without a `src/` change there is no other id source. Uniqueness: the client's day probe shows the night held, the nurse sees one card for that exact start on `/team`, and `/field` asserts exactly one card 22:00 – 07:00.

### 6.3 Acceptance point 5 measured: `order_client_state` is **not** cheap for ended orders

Read-only on `navora-staging` (`begin read only`, `pg_stat_xact_user_functions`, postgres role, smoke client `…03c1`, 2026-12-13 ≈01:40):

| Sample (100 orders each) | `order_client_state` total | per order | `order_member_step` calls |
|---|---|---|---|
| upcoming, nearest first (taken) | 42.6 ms | 0.43 ms | 1 |
| ended, newest first | 516.3 ms (first, cold) | 5.2 ms | 96 |
| ended with a live acknowledged take | 248.7 ms (warm) | 2.5 ms | 100 |

An ended taken order costs about **6–12×** an upcoming one, because `order_cover` runs `order_member_step` for it. `client_orders()` keeps ended orders for 30 days (OC2). So C3-a for path 1 alone turns cheap upcoming rows into dearer ended rows: at r runs a day about r × 30 ended path-1 rows, e.g. 20 runs → 600 rows × 2.5–5 ms ≈ 1.5–3 s per `client_orders()` call (estimate), against about 0.5 s for today's 1 167 upcoming rows plus 278 ended ones at 2.5–5 ms. The future-facing readers (`team_order_offers()`, the take re-check) do get bounded, but the client list can get **slower** on staging.

**Consequence (design note §2 rule «if not cheap, O_d must also come down»):** `eng` recommends **C3-b for paths 1, 5 and 9 as well** (at most one new order per path per Zurich day; other runs re-read): path 1 by its slot on day +1 and the `/order` row; paths 5 and 9 by the home week cell, which carries `data-order-id`. This is a scope change of the contract (C3-b was decided for path 2 only), so it is `po`'s decision; the PR stays a draft until then.

### 6.4 Named limit: paths 5 and 9 with C3-a only

Each run consumes the one Rhein 2 Früh gap (path 5) or GS gap (path 9) of a day, and any client order excludes the day. With r runs a day the start therefore still moves forward about r − 1 days a day from +7 (unit case «named limit»: about +127 after 60 days at 3 runs a day). C3-a bounds paths 5 and 9 only together with C3-b.

### 6.5 Before-count (acceptance point 4, read-only, counts only)

Smoke client `…03c1`, 2026-12-13 ≈01:35: 1 445 orders, 1 167 upcoming (last start 2030-05-06), 1 starting within 8 days, all 1 445 inside the 30-day client window. The existing residue is not touched (PO answer 3; STG-SMK-RESIDUE).

## 7. Build under option A (2026-12-13 05:15, `eng`, writer from 05:12; branch `feature/field-57014c-c3`)

PO decision 01:39 (option A): C3-b for paths 1, 5 and 9 as well as path 2. Built on the branch (test code only; no `src/`, no `supabase/`). §6.4 is superseded by this section.

### 7.1 What each order path does now (IMPLEMENTED on the branch, not merged)

| Path | Where its order lies | Created when | Every other run |
|---|---|---|---|
| 1 | one 10-minute slot on day +1, 07:00–21:50 start | the band of day +1 holds no order (day probe from 07:01 to 22:00 empty and no `/order` row there) | re-reads that row by its `data-order-id`: «another team never sees it», the nurse's card «Übernommen» (taken now and named if still «Neues Angebot»), the client's «Gedeckt» |
| 2 | the night 22:00–07:00 of day +1 | the night window (22:01 to 07:00) holds no order | re-reads the nurse's card and the same `/field` card |
| 5 | the first Rhein 2 Früh gap from anchor + 7 | on its anchor day (epoch day ≡ 0 mod 4), the first such gap free of client orders | re-reads the anchor's order cell (first order cell from anchor + 7): «A» is taken now and named, «G» is read with her card; anything else fails named |
| 9 | the first GS gap from anchor + 7 | on its anchor day (≡ 2 mod 4) | as path 5, with the two block cards on `/field` |

Every path logs `[smoke-action] path N: created …` or `re-read …` with the chosen day, slot or anchor and the Zurich wall time of the run (AUT-382). Zero or several path-1 rows in the band, or a row the day probe does not see, fail with a named message; nothing is ordered then (PO condition 01:39 point 2).

### 7.2 Deviation from the contract wording: paths 5 and 9 create once per 4 days each, not once a day (for `po`)

The C3-a rule of the contract, «paths 5 and 9 start at the first free gap from +7», has a defect I found while building C3-b. A covered gap order cannot be ended (§1), so each one ages down through +2..+7 day by day. Paths 24 and 26 need **one day in +2..+7 on which the nurse holds no take** (`path26Days`, `member_take_window`). With one order a day per path from +7, every day of +2..+7 holds a take within a week and path 26 turns red (unit case «why not one gap order a day per path»: starved within a week). The front would also move forward one day a day, because paths 5 and 9 cannot share a day (the nurse must be free), and two orders a day need two days.

So each of the two paths creates once per `GAP_ORDER_CYCLE_DAYS` = 4 Zurich days, path 9 two days after path 5: one gap order every two days in total. This is stricter than «at most one new order per path per Zurich day», so it stays inside option A, but it means a `created` line for path 5 or 9 appears only on its anchor day. For AUT-381 (1) this means: a record that relies on path 5 or 9 needs a run on an anchor day on a deploy containing the commit (at most 4 days later).

The unit model (`tests/unit/smoke-residue-bound.test.ts`) runs paths 1, 2, 5 and 9 in the spec's order at 3, 12 and 40 runs a day over 30 Zurich days, with a gap every day and with gaps on weekdays only. It asserts: each path creates exactly once on any day it creates; at most 2 upcoming path-1 orders, 3 path-2 nights, 4 path-5 and 4 path-9 orders; path 1 and 2 at +1, paths 5 and 9 at most +10; and in no run does the nurse hold a take on every day of +2..+7.

### 7.3 Known limits (named, not pass conditions)

- **Re-read of an older order.** The week cells carry no creation date. If an older path-5 order walked past its own anchor + 7 (no gap or a used day there) and lies on or after the current anchor + 7, the current anchor re-reads it instead of creating. That costs a `created` line, never adds an order. The next anchor starts four days later and clears it.
- **A prepared, unsent order («E») or another state** on the anchor's cell fails path 5 or 9 by name until the next anchor; the smoke does not repair it.
- **Path 3** still creates one order for today per run (r per day). These orders end the same day but stay in `client_orders()` for 30 days as ended rows (2.5–5 ms each, §6.3). **Path 6** creates and withdraws one far-future order per run (120 + 7·n). Neither is in the C3 scope (PO 01:39 names paths 1, 2, 5 and 9); I name both for STG-SMK-RESIDUE or a follow-up.
- The re-read of path 1 relies on its day +1 row being shown at the API row cap (running and upcoming orders first, by start ascending; finding 1 of the 02:10 review). If it is not shown, the path fails by name; it never orders a second one.

AI label: no model; fixed rules (CGR-224 overlap, ORDER-CAP OC2) and test code on synthetic data.
