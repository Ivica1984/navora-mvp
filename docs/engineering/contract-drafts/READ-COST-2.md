---
id: READ-COST-2
title: One page open of /field or /team no longer fills the database pool by itself; the same reads run in a bounded number at a time, the safety reads first, with the same rows, words and per-read fallbacks
author: eng (contract draft for po; scheduled run 2026-12-23 09:09 Europe/Zurich; HOMECARE-READ-COST N4, aia AUT-430 (1), AUT-436)
status: draft          # po approves, amends or rejects; no feature code before approval
updated: 2026-12-23
---

# READ-COST-2: contract draft of `eng`

**Why now:** HOMECARE-READ-COST N4 (`po`, 2026-12-23 08:39) lets `eng` draft this contract in parallel. `po` places it when step 2 is ready-reported **or** when the repeated quiet reading shows no read that is slow in a quiet minute, whichever comes first. The repeated reading of 09:10 to 09:12 ([#2923](https://github.com/Ivica1984/navora-mvp/issues/2923#issuecomment-7985042849)) shows the second case. Every home-care read runs in a quiet minute in at most about half of its window mean, most in a tenth or less. By `aia`'s criterion AUT-430 (1), the stall is a queue, not a plan. Block TEAM (FE-153, FE-171). AI label: no model; fixed rules on synthetic data.

## Facts (measured or read from the code; no assumption)

- **Pool and limits:** PostgREST on `navora-staging` keeps 11 connections, and all 11 were busy in the step-1 window (06:41:15). The statement limit for `authenticator` and `authenticated` is 8 s ([step-1 result](../HOMECARE-READ-COST_STEP1_RESULT_2026-12-23.md), kit §1 and §2).
- **Requests per open, from the code (kit §4):**
  - `/field` sends 26 database requests. About 23 start together, from one `Promise.all` of 21 reads in `src/app/(protected)/field/page.tsx` plus the frame. A carried night visit adds 8 more.
  - `/team` sends 28 requests: 17 at once, then 8 (`src/app/(protected)/team/page.tsx`, two `Promise.all`).
- **Quiet against window time:** in a quiet minute, `field_visits` takes 32 to 64 ms; its window mean was 1,119 ms. `team_visit_alerts` takes 127 to 201 ms quiet against 1,767 ms. One page open alone fills the pool. A second click path in the same minutes then waits, until a read reaches 8 s and the page shows the `57014` error («konnte nicht geladen werden»).
- **Writes inside a page open (AUT-431, not in this package):** `sync_cover_offers` runs on every `/field` open, `refresh_team_plans` on the first `/team` open of the day, and the signal evaluation inside `my_signals`.

## Options weighed (Lead Engineer)

1. **One combined «my day» read** (AUT-428 (2)): one `public.field_day(p_date)` that returns every part as JSON.
   - For: one connection per open.
   - **Against:**
     - It breaks the per-read fallbacks that FIELD-DEGRADE-1, FIELD-DEGRADE-1-F1, TEAM-DEGRADE 1 and 2 and SIGNAL-READ-LIMIT built: one failed part would take the whole day away again (the defect of probe #2621).
     - It also makes one long transaction of about 0.5 to 1 s.
     - It is a new large definer function whose guards must all be proved again.
   - **Not proposed.**
2. **Bounded parallelism with the safety reads first (proposed):**
   - The same reads, unchanged, run through a small per-request limiter: at most *K* in flight per page open.
   - First wave: the reads her safety and her day depend on. On `/field` these are `field_visits`, `field_safety_alerts`, `field_door_notes`, `my_signals` and `team_visit_alerts`. On `/team` they are `team_visit_alerts`, `my_signals` and the case list.
   - The rest follow as slots free up.
   - No database change, no new function, no word or screen change. Each read keeps its own `unavailable` fallback and its own time limit.
3. **Stream the less urgent sections** (React `Suspense`): the first screen is faster. But what she sees first changes, and the hydration rules (TEAM-HYDRATE H1 to H3) must be proved again. **Later candidate, not in this package** (needs `uxa`).
4. **Drop the writes from the page open** (AUT-431; the per-call signal evaluation, FE-165 (d)): this changes how fresh the data is when she opens the page, so `cra` decides first. **Separate package**, named for `po`.

## Scope (option 2)

1. **Limiter (PLANNED):** one helper `boundedAll(tasks, K)` in `src/lib/` (no new dependency). It keeps the result order, starts at most *K* tasks at once, and lets each task settle on its own, so one rejection never cancels the others (the same semantics as today's per-read `unavailable`).
2. **`/field`:** the 21-read `Promise.all` becomes two ordered groups through `boundedAll`. The safety-first group is listed above. The carried-day group (8 reads) uses the same limiter.
3. **`/team`:** both `Promise.all` calls go through `boundedAll`, with the safety-first group first.
4. ***K*:** proposed **4** per page open. Reason: two click paths at once then hold at most 8 of the 11 connections, which leaves room for the cron jobs and a third request.
   - *K* is a named constant with a unit test, not an environment setting.
   - The right value is measured in the first window after the merge (pool samples of kit §2) and may be changed only with `po`'s word.
5. **ADR-290** (draft with the PR): the choice, the measured before and after, and the way back. The way back is reverting to `Promise.all`: one file per page, no data effect.

## Non-goals

- No change of any read, row, order, word, right, RLS, grant or function. No migration.
- No change of the writes inside the page open (AUT-431, the signal evaluation). No streaming. No Supabase or Render plan change (FE-165, FE-169).
- `institution_plan`, `client_orders` (STAB1-F5 (a)): named for `po`, not in this package.
- HOMECARE-READ-COST step 2 stays as `po` places it. This package changes no function body.

## Tests (positive, negative, permission)

- **Red first (unit):** a test that opens the `/field` and `/team` loaders with stubbed reads. It counts the reads in flight at once and fails on today's code (23 and 17 against the limit *K*).
- **Limiter unit tests:**
  - Order of results kept.
  - Never more than *K* in flight.
  - A rejection or `unavailable` in one task leaves every other result intact.
  - The safety-first reads start before any other read.
  - *K* = 1 and *K* larger than the task count both behave.
- **Regression:**
  - `npm test`, `db` and `e2e` complete in CI.
  - The FIELD-DEGRADE-1, FIELD-DEGRADE-1-F1, TEAM-DEGRADE, SIGNAL-READ-LIMIT and SAVED-SAID e2e paths stay unchanged and green: per-read fallbacks still show their own line.
  - The AUT-415 guard test stays green: session check before any read.
- **Permission:** unchanged by design. The AUT-415 unit test proves that `requireUser` still runs before the first read.
- **Staging (STAGING 3a):** no new click path, because the flow does not change. Evidence is the existing paths 23 to 26 in the first smoke window after the merge, with the step-1 window snapshot and the pool samples (kit §1, §2). «`57014` gone» is claimed only from that window's log (as M6 of HOMECARE-READ-COST).

## Measures (platform level only, never per person)

Requests in flight per open (target ≤ *K*); `active` backends per 10 s sample; p50 and p95 of `/field` document GETs from the Render request log (step 1: p50 2.6 s, p95 20.9 s); `57014` per window (step 1: 20).

## Gates

- `aia`: the load design (AUT-430: is *K* right; does the order hold when data grow; is a page open now slower when the host is quiet). In a quiet minute the sum of the reads is about 0.6 s on `/field`, so *K* = 4 costs at most about two rounds of the slowest read. ESTIMATE: under 0.5 s more on a quiet host. Measured in the PR on the CI e2e timings.
- `cra`: whether the safety-first group is the right one (what must never wait behind a list of offers).
- `uxa`: not needed. Nothing on the screen changes, and the page still renders once, complete, as today. `uxa` is needed only if `po` adds streaming (option 3).

## Open points for `po`

1. Approve option 2 with *K* = 4, or name another *K* or option.
2. Placement against HOMECARE-READ-COST step 2. Proposal: READ-COST-2 first, then step 2 re-measured, because the repeated reading of 09:10 to 09:12 found no read slow in a quiet minute.
3. AUT-431 and the per-call signal evaluation: one more package after a `cra` answer on freshness (FE-165 (d)).

ESTIMATE (labelled as estimate): two to three hourly runs plus CI and one gate window.
