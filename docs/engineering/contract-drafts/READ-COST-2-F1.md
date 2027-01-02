---
id: READ-COST-2-F1
title: On /team and /field the reads that carry safety or continuity meaning start before offers, billing, invoices and prices; the invoice line of taken shifts is one read inside the bound; every page open logs how long its reads waited
author: eng (contract draft for po; scheduled run 2026-12-23 16:09 Europe/Zurich; CGR-414, AUT-437, CGR-415)
status: draft          # po approves, amends or rejects; no feature code before approval
updated: 2026-12-23
---

# READ-COST-2-F1: contract draft of `eng`

**Why now:** *Active now* (PO 11:39 and 12:39) names READ-COST-2-F1 as the next contract draft of `eng` after the P6 window reading. That reading is on #2949 (`docs/engineering/READ-COST-2_P6_WINDOW_2026-12-23.md`), with two review notes by later `eng` runs and `aia` review 220. Block TEAM (FE-153, FE-171). AI label: no model; fixed rules on synthetic data.

**Placement first (see «Open points»):** the P6 reading points at two items that weigh more than this package for the TEAM hand-over:
- **SMK-RESIDUE-2526** (path 25 and 26 residue, found 15:10 on `navora-staging`, [#2949 note](https://github.com/Ivica1984/navora-mvp/pull/2949)). It blocks `full=yes` whatever `57014` does.
- **AUT-431** (the per-call signal evaluation inside `my_signals`): 9 of 18 `57014` lines in the window.

This draft is ready for whenever `po` places it.

## Facts (read from the code on `recovery/main` `7d6f8d92`; no assumption)

- **`/team` first `boundedAll`** (`src/app/(protected)/team/page.tsx` line 44):
  - Order today: `getTeamVisitAlerts`, `getMySignals`, `getTeamCases`, `getTeamOffers`, `getContinuity`, `getBillingPreview`, `getCaseLifecycle`, `getGpNotices` (8th), `getTeamPushStatus`, `getVisitsOutsideWatchedHours` (10th), `getMyTeamAdmissions`, `getContractEndHandover` (12th), `getSuccessorItems` (13th), `getTeamCaseAssessments`, `getAssessmentInstruments`, `getMySignalRunState` (16th, last).
  - With *K* = 4, the offers list takes the 4th lane of the first wave (CGR-414 (a)).
- **`/team` second `boundedAll`** (line 68): `getLeaverOpenReports` needs `leavers` from the first group; `getOpenSuggestionCount` and `getTeamClientOverlaps` need `cases`. So the two groups must stay two. `getTeamClientOverlaps` (SAVED-SAID, CGR-396) is last of 7, behind `getMyTeamInvoiceDrafts` and `getMyTeamPrices`.
- **`/field` first `boundedAll`** (`src/app/(protected)/field/page.tsx` line 46): the five safety reads are first, as `cra` confirmed (P3). After them, the documentation queues (`getFieldQuality`, `getQualityEventTypes`, `getCountersignQueue`, `getReturnedReports`) come before the continuity reads `getSinceLast`, `getVisitStatusNotes`, `getCover` and `getAbsenceView` (CGR-414 (b)).
- **`getTakeInvoiceStates`** (`src/features/invoices/queries.ts` line 83) runs after both `/field` groups. It sends one `my_take_invoice_state(p_visit_id)` RPC per taken visit with a final report, in its own `Promise.all`, **outside the bound** (AUT-437 (b)). Display only: a failed read hides the line.
- **`public.my_take_invoice_state`** (`supabase/schema/functions/public.my_take_invoice_state.sql`, STAB1 source): `sql`, `stable`, `security definer`, `search_path ''`. It returns the newest `team_invoice_drafts` row by `seq` for one visit, guarded by `private.take_team_member(d.team_id)` and `not private.access_ended(auth.uid())` (LEAVE1-3). Execute is granted to `authenticated` and `service_role` only.
- **What the bound counts:** read functions (tasks), not database requests. `getCover` sends 2, `getAbsenceView` 3 plus 1, `getTeamClientOverlaps` one per team (AUT-437 (a)). ADR-290's window measure «requests in flight per open (≤ 4)» therefore cannot hold as written.
- **No measure of waiting exists:** `boundedAll` records nothing. CGR-415 (time until she sees anything) and AUT-437 (c) (longest slot wait) were not measurable in the P6 window (limits section of the record).

## Options weighed (Lead Engineer)

For the invoice line (AUT-437 (b)):

1. **Put the per-visit calls inside the limiter, no migration.**
   - For: no schema change; at most *K* in flight.
   - Against: still N requests and N round trips for N taken visits. It also needs a second limiter call after both groups, because the visit list is known only then.
2. **One set read `public.my_take_invoice_states(p_visit_ids uuid[])` (proposed).**
   - One request, for any number of taken visits.
   - Same predicate and guards as the per-visit function. A new function, so no existing function body changes (TESTS 6 holds trivially).
   - Way back: the app calls the old function again; the old function stays (not dropped in this package).
   - Cost: one migration, one STAB1 source file, pgTAP.

For CGR-415, a page that renders its first group before the rest is option 3 of READ-COST-2 (streaming). It needs `uxa` and the TEAM-HYDRATE proofs again. It stays **READ-COST-3**, placed only if a clean window shows p95 worse or a held safety alert. This package only adds the measure that decides it.

## Scope

1. **`/team` order (CGR-414 (a), `cra`'s remedy as written):**
   - First group: `getTeamVisitAlerts`, `getMySignals`, `getMySignalRunState`, `getTeamCases`, `getVisitsOutsideWatchedHours`, `getGpNotices`, `getSuccessorItems`, `getContractEndHandover`, then offers, continuity, billing preview, lifecycle, admissions, assessments, instruments, push status.
   - Second group: `getTeamClientOverlaps` and `getLeaverOpenReports` before shift offers, invoice drafts and prices. The open-suggestion count and look-back stops come between them.
   - Destructuring is by name, not by position, so a later reorder cannot swap two results silently. Typed results stay as they are.
2. **`/field` second wave (CGR-414 (b)):** `getSinceLast`, `getVisitStatusNotes`, `getCover`, `getAbsenceView` start before `getFieldQuality`, `getQualityEventTypes`, `getCountersignQueue`, `getReturnedReports`. The five safety reads stay first and unchanged.
3. **Invoice line as one set read inside the bound (AUT-437 (b), option 2):**
   - **New migration, idempotent:**
     - `create or replace function public.my_take_invoice_states(p_visit_ids uuid[])` returns `table(visit_id uuid, state text, refusal_reason text, amount_chf numeric)`.
     - `sql stable security definer`, `set search_path to ''`.
     - Body: `select distinct on (d.visit_id) …` from `public.team_invoice_drafts d`, `where d.visit_id = any(p_visit_ids) and private.take_team_member(d.team_id) and not private.access_ended((select auth.uid()))`, `order by d.visit_id, d.seq desc`.
     - Guard on the input: more than 200 ids raise `22023`. `null` or empty gives no rows.
     - `revoke all … from public, anon, authenticated, service_role`; `grant execute … to authenticated, service_role`.
     - The canonical source file is written by `scripts/fn-source.mjs`.
   - **App:** `getTakeInvoiceStates` makes one RPC. It runs as one task of a `boundedAll` call, so it counts against the bound like every other read. The fallback is unchanged: a failed read logs `bk_f.take_invoice_state_failed` and hides the line. It never blocks the card or the signature.
4. **Wait measure per page open (AUT-437 (c), CGR-415):**
   - `boundedAll` takes an optional label and reports, once per call, one log line `page.reads_settled`.
   - Fields: `page` (`field`, `team`), `group` (1, 2, carried, invoice), `reads` (count), `limit`, `total_ms`, `longest_wait_ms` (from call to slot start), `slowest_ms`, `unavailable` (count of reads that answered with their fallback or rejected).
   - No user id, no team id, no row content. Platform level only, never per person.
   - With it, the next clean window gives p95 and max time per page open from the app log, and READ-COST-3 can be decided from figures.
5. **ADR-290 amendment** (in `docs/engineering/DECISIONS.md`, as AUT-437 (a) asks): the bound counts read functions. The window measure becomes «reads in flight per open ≤ *K*; database requests in flight per open ≤ about 7 on `/field`, counted from the code», with the inner fan-out listed per read.

## Non-goals

- No change of *K* (P1: only with `po`'s word after a clean window).
- No streaming or partial render (READ-COST-3), no word or screen change.
- No change of the signal evaluation inside `my_signals` (AUT-431), and no change of any existing function body, RLS, grant or row.
- `my_take_invoice_state` is not dropped. Dropping it is a later clean-up once nothing calls it, named for `po`.
- `institution_plan`, `client_orders` (STAB1-F5 (a)) stay out.

## Tests (positive, negative, permission)

- **Red first (unit), on `recovery/main`:**
  - Extend `tests/unit/read-cost-2-loaders.test.ts`: on `/team`, every read of `cra`'s safety and continuity list starts before any of `getTeamOffers`, `getContinuity`, `getBillingPreview`, `getMyTeamInvoiceDrafts`, `getMyTeamPrices`, `getTeamShiftOffers`. On `/field`, the four continuity reads start before the four documentation reads.
  - The invoice states are read in one call, and the reads in flight never exceed *K*, including that call.
  - These are red today. The red run goes in the PR.
- **Unit (`boundedAll`):**
  - Exactly one `page.reads_settled` line per labelled call.
  - `longest_wait_ms` is 0 when tasks ≤ *K*, and greater than 0 when a task waited.
  - `unavailable` counts fallbacks and rejections.
  - No user or team field in the line (field allow-list asserted).
  - An unlabelled call logs nothing.
- **pgTAP (new file) for `my_take_invoice_states`:**
  - **Positive:** a team member gets the newest row per visit, the same rows as `my_take_invoice_state` called once per visit.
  - **Negative:**
    - A visit of another team gives no row.
    - A caller whose access ended (LEAVE1) gets no row.
    - 201 ids raise `22023`.
    - `null` and empty give no rows.
  - **Permission (catalogue):**
    - `anon` and `public` have no execute; `authenticated` and `service_role` have execute.
    - `prosecdef` is true; `proconfig` holds `search_path=""`.
  - **Kept guards:** the catalogue test also asserts that the body calls `private.take_team_member` and `private.access_ended` (TESTS 6 style).
- **Regression:**
  - `npm test`, `db`, `e2e` complete in CI.
  - FIELD-DEGRADE-1, FIELD-DEGRADE-1-F1, TEAM-DEGRADE 1 and 2, SIGNAL-READ-LIMIT and SAVED-SAID e2e stay unchanged and green.
  - The BK-f e2e for the invoice line under a signed taken shift stays green.
  - The AUT-415 guard test stays green.
- **Staging (STAGING 3a):** no new click path, because no flow changes. Evidence:
  - the `staging` job log for the migration;
  - `page.reads_settled` lines in the Render log of the next window;
  - paths 23 to 26 as before. They need SMK-RESIDUE-2526 to say anything about 25 and 26.

## Migration and staging effect

- One new function, no table, no row change.
- Idempotent (`create or replace`, `revoke`, `grant`).
- Way back: the app reverts to the per-visit call; the new function is left unused.
- Applied to `navora-staging` only through the CI `staging` job (ADR-190).

## Measures (platform level only)

- Per page open: reads in flight ≤ *K*.
- `longest_wait_ms`, `total_ms` p50, p95 and max per page and group, from `page.reads_settled`.
- `57014` per window.
- Requests per open, counted from the code and listed in ADR-290.

## Gates

- **`cra`:** the order is the one asked for in CGR-414 (a) and (b) (start order, not a clinical rule; P3 of READ-COST-2).
- **`aia`:** AUT-437 (a) to (c); is the log line enough to decide READ-COST-3 (CGR-415 together with `cra`); the set read's input cap.
- **`uxa`:** not needed. Nothing on the screen changes, and the page still renders once.

## Open points for `po`

1. **Placement.** Proposal, in this order:
   1. **SMK-RESIDUE-2526.** Test code only, no product code; red unit first. It unblocks `full=yes` for the TEAM hand-over; ESTIMATE one to two runs.
   2. **AUT-431,** once `cra` answers the freshness question: the larger source of `57014`.
   3. **This package.**
   
   The P6 reading found no sign that the start order is what fails. The log line of scope 4 is what would show it.
2. **Scope 3,** option 2 (set read, one migration) or option 1 (limiter only, no migration). Proposal: option 2.
3. **Scope 4** may be split out and placed alone before AUT-431. It is small, has no migration, and gives the clean window its p95 and wait figures (CGR-415).
4. **A clean window** needs no deploy during the click paths (record point 1; AUT-439, Render build filter FE-165 (e) for the founder).

ESTIMATE (labelled as estimate): two hourly runs plus CI and one gate window.
