# READ-COST-4 candidate: who calls `institution_plan` (preparation, read-only, 2026-12-26)

`eng`, scheduled run 14:09 CET, 2026-12-26. Preparation for the READ-COST-4 candidate that `po` named, not placed, at 12:39 («attribution of the `institution_plan` calls»). No code, no package, no proposal to build anything yet. All reads are read-only: `pg_settings`, `extensions.pg_stat_statements` and `pg_stat_user_functions` on `navora-staging` (`qpmdryxkktbqqkqpsnkj`), one page of the Render request log of `navora-staging` (11:20 to 11:24 CET), and the code on `recovery/main` `de913a2e`. Nothing was written or reset.

## Facts (IMPLEMENTED, read)

1. **`pg_stat_statements.track = top`** on `navora-staging` (`track_functions = none`; statistics reset 2026-11-11 11:21 CET). The table has **0 rows with `toplevel = false`**.
   - So every `institution_plan` call in the S2 delta (784) is a **top-level PostgREST RPC call by the role `authenticated`**, i.e. a call from the app server with a user's token. It is not a nested call.
   - Nested calls are **not counted anywhere**: `private.institution_plan_cell` calls `institution_plan` for one day, and it is reached from `institution_prepare_gap_order`, `institution_preview_gap_order` and `institution_send_gap_order` (through `private.institution_gap_order_args`). Their cost is inside those three statements' own time (cumulative mean 572 to 861 ms), not in the `institution_plan` line.
2. **App callers in the code:** `getPlan` (`src/features/home-plan/queries.ts`) is the only RPC call. It runs from `/heim` (one call per render; a second one on the overview for the to-do window), `/heim/druck`, and `getDraftPlan` (draft screen and two draft commands). `institution_plan` is on the READ-RETRY list, so a lost connection repeats a call once.
3. **Same-window counts from the S2 delta** (`READ-COST-3_S2_2026-12-26.csv`, queryids resolved today):
   - `my_access_state`, `organization_memberships`, `team_memberships`: 739 each. These are the reads of the protected layout (one per request that reaches the layout).
   - `my_institutions`: 1,448 = layout (`getNavAccess`) plus the `/heim` page.
   - `my_client_accounts`: 793; Supabase Auth reads (`users`, `sessions`, `identities`): about 1,460 (two `getUser` per request, ESTIMATE).
   - `institution_plan`: 784.
4. **Render request log, 11:20 to 11:24 CET** (one page, 100 requests to `/heim*`): **95 of 100 are small `_rsc` prefetches** (about 1.9 KB each), 5 are full renders (11 to 14 KB). Each `/heim` page links every shift cell (`dienst=…`), every view and every station, and the App Router prefetches them. Some prefetches took 0.7 to 1 s on the server.

## Reading (labelled)

- **ESTIMATE:** `my_institutions` minus the layout's share is 1,448 − 739 = 709 page-level calls. That is close to the 784 `institution_plan` calls. So `institution_plan` calls track **`/heim` server renders** (about 1.1 per render: the overview's second call and READ-RETRY repeats), not a hidden nested caller.
- **UNKNOWN:** how many of those renders are prefetches. A prefetch of 1.9 KB holds no plan, but the 0.7 to 1 s server time says the server did work for it. `/heim` has no `loading.tsx`. Whether a Next 16 prefetch here runs the page (and so `institution_plan`) or only the layout is not proven by the log alone.
- **ESTIMATE (sum from the S2 delta):** the layout reads together (`my_access_state`, memberships, `my_client_accounts`, `my_institutions`) are about 100 s of the 2,523 s window total (about 4 %; `my_institutions` includes its page share). They are not the largest cost, but they run on **every** prefetch of **every** protected page.

## What would settle it (PLANNED only if `po` places READ-COST-4)

1. Count `/heim` requests in the whole window by kind (full render, prefetch, server action `POST`) from the Render request log, against the 784 calls.
2. One CI-only probe (no staging write): open `/heim` week view once with the App Router prefetch on, and count `institution_plan` and layout RPCs in the CI database (`pg_stat_statements` reset before, read after). Then the same with the cell links set to `prefetch={false}`.
3. Only after 1 and 2: a design question for `po` (and `uxa` if the screen feels slower). For example, no prefetch on the many cell links, or prefetch only on view tabs. Nothing on screen or in the data changes in this preparation.

The safety reads (`team_visit_alerts` about 1.47 s, `my_signals` about 1.17 s per call under load) are the other half of the candidate. They are not covered here.

**AI label:** no model; read-only measurement on synthetic data.
