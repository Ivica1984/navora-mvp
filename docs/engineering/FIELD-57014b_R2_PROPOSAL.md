# FIELD-57014b — R2 amendment proposal (`eng`, PROPOSED, decision `po`)

**Status:** PROPOSED · 2026-12-11 05:40 Europe/Zurich · brief [`FIELD-57014.md`](../agents/briefs/FIELD-57014.md) (R0–R7 unchanged) · PO request: [#2468 decision 04:39](https://github.com/Ivica1984/navora-mvp/pull/2468#issuecomment-7608981956), item 3 (a2).

## 1. R0 numbers on `navora-staging` (read only)

**Source.** Supabase `navora-staging` (`qpmdryxkktbqqkqpsnkj`), read 2026-12-11 ~05:35 Zurich. Each query ran inside `begin read only`, and nothing was written. Synthetic data only.
- `pg_stat_statements` is cumulative since its reset on 2026-11-11 10:21 UTC.
- `cron.job_run_details` covers the last 24 hours.

**Matching (named limit).** A statement counts for a function when its text contains the function name. A statement that names two candidates counts for both. The numbers are therefore PLAUSIBLE per function and exact per statement.

| Candidate | Calls | Mean ms | Max ms | Total s | CI floor (R0 §4, idle DB) |
|---|---:|---:|---:|---:|---|
| `institution_plan` (`/heim` shift panel) | 76 514 | 514 | 7 925 | 39 352 | not in the `/team`/`/field` R0 |
| `evaluate_all_signals` (cron, not a page read) | 32 210 | 1 033 | 85 932 | 33 283 | — |
| `client_orders()` | 8 210 | **2 152** | 7 992 | 17 669 | not measured in R0 |
| `team_visit_alerts` (→ `private.derived_exceptions_of`) | 12 949 | 676 | 7 990 | 8 748 | 27–34 ms |
| `field_visits` | 8 064 | 832 | 7 885 | 6 708 | 43 ms |
| `my_signals` | 13 375 | 481 | 7 961 | 6 437 | 16–18 ms |
| `team_order_offers` | 5 050 | **1 272** | 7 855 | 6 422 | — |
| `team_memberships` | 96 408 | 13 | 5 394 | 1 246 | 2–3 reads per render |
| `take_order` (write, lock path) | 1 123 | 1 031 | 7 262 | 1 158 | — |
| `team_offers` | 13 125 | 79 | 5 991 | 1 041 | — |

The maxima sit at 7.8–8.0 s, just under the statement timeout. The same calls hit `57014` at other moments.

**Background load in the last 24 h (`cron.job_run_details`):**

| Job | Schedule | Runs | Avg s | Max s | Sum s | Not succeeded |
|---|---|---:|---:|---:|---:|---|
| `navora-sig1-signals` | every minute | 1 440 | 3.3 | 135.6 | 4 784 | 119 (118 `job startup timeout`, 1 statement timeout) |
| `navora-bk-c2-lapse` | every minute | 1 440 | 1.8 | 102.7 | 2 650 | 123 (`job startup timeout`) |
| `navora-cover1-events` | every 10 min | 144 | 2.1 | 22.6 | 304 | 17 (`job startup timeout`) |

## 2. Reading: reads or plan throttling?

**Answer: both. The share of each is UNKNOWN; this is not a clear «the Free plan dominates».**
- **For the reads (IMPLEMENTED from the numbers):**
  - The page reads cost 0.5–2.2 s on average on staging, against 13–67 ms on the idle CI database. That is a factor of about 30.
  - `client_orders()` has the highest mean (2.15 s). Its staging client has more than 1 000 upcoming orders (row cap, R-SMK-CAP), so its cost grows with the data (STG-SMK-GROWTH).
  - `team_order_offers` (1.27 s) and `institution_plan` (largest total) follow.
- **For instance saturation (IMPLEMENTED from the numbers):**
  - 258 `job startup timeout` per day on the minute crons. That means about 8 % of the minute jobs cannot even get a backend.
  - The two minute crons use about 7 400 s of database time per day. That is about 8.6 % of one core, all the time.
- **What is missing:** the compute size of `navora-staging` and its CPU graph. Only the founder sees them (STG-DB-57014 point 1 (c)). Until then, I propose no plan change. `po` decides whether to put the question to the founder now with these numbers. My recommendation: yes, as information, not as a blocker.

## 3. Proposed R2 scope (behaviour-preserving, gate `cra`)

**Order by expected effect on the smoke paths that went red (1, 5, 25: `client_orders()`, `take_order`, `team_order_offers`, `my_signals`):**
1. **`client_orders()`**: plan and index work only. Output identical, ordering identical, and no `LIMIT` inside the function. A limit is not possible because `/api/order/state` (R-SMK-CAP) reads a fresh order that lies behind the page's row cap.
2. **`team_order_offers`**: same rule.
3. **`my_signals`** and **`team_visit_alerts`** (`private.derived_exceptions_of`): same rule.
4. **`take_order`**: measure only (lock wait vs. read inside the command). No change unless the CI explain names a read inside the command that can be made cheaper with identical refusals. The existing refusal and concurrency pgTAP stay unchanged.

**Not in R2 (named for `po`):**
- `institution_plan` (largest total, `/heim`). I propose it as its own follow-up (FIELD-57014c), so that 57014b stays small (WORKING MODE 7).
- The minute crons: their cadence is product behaviour (signal latency, lapse), so a change needs a `po`/`cra` decision.

**Method per function (FE-099 (1), TESTS 6):**
- The full `create or replace` is taken from its source file (STAB1). The PR shows the diff against the previous definition.
- `security definer`, `search_path`, grants and revokes, audit and LEAVE1 access-end calls are kept, and a catalogue test proves each one.
- No migration text replacement.

**Red first:**
- (a) A CI fixture with scaled synthetic data: about 1 200 orders for one client and about 300 open offers for one team, made inside the test transaction.
- (b) A plan-shape test that is red on the base. For each function, `explain (format json)` names no per-row repeated scan of the large table. The test asserts shape, not milliseconds, because CI time is not staging time.
- (c) R2 equality: the new output is compared, row for row and in the same order, with a frozen copy of the old definition. The copy is created only inside the pgTAP transaction. The comparison covers every role that calls the function: client, team member, foreign team, and no access.

**R4/R6 unchanged:**
- After the merge, a `staging-smoke` with `full=yes` (SMK-WINDOW) on the merge commit.
- The `57014` count in the run window, read from the Render app log.
- `ci-repeat` 10/10 on the integrated commit.

**Estimate (labelled as estimate):** 4–6 hourly runs for items 1–3, plus 1 run for item 4 (measure only).

## 4. Questions for `po`
1. Is the R2 scope items 1–4 as above, with `institution_plan` as a separate follow-up?
2. Should the plan question (compute size) go to the founder now as information, with the numbers in §1–2?
3. Should the cadence of the minute crons become a named follow-up for `cra` (behaviour), or not now?

AI label: no model. Fixed rules on synthetic data. D-35 rule A unchanged.
