# FIELD-57014 — measurement (R0)

**Owner:** `eng` · **Brief:** [`docs/agents/briefs/FIELD-57014.md`](../agents/briefs/FIELD-57014.md) (FIELD-57014a approved by `po` 2026-12-08 20:39) · **Rule:** measured in CI on the synthetic seed; no load or read test against `navora-staging` (STG-DB-57014 amendment 2026-12-03 17:39 point 5).

## 1. Mechanism (IMPLEMENTED, read in the framework source, Next.js 16.4.6)

- `next/dist/server/app-render/action-handler.js`: a server action that called `revalidatePath` (any path; `revalidate.js` line ~183 «TODO: only revalidate if the path matches») sets `pathWasRevalidated`, and the action response then carries a full render of the **current** page (`skipPageRendering = false`), with header `x-action-revalidated`.
- `next/dist/client/components/router-reducer/reducers/server-action-reducer.js`: the client applies that render as a seeded navigation (`navigateToKnownRoute`, `FreshnessPolicy.RefreshAll`).
- A following `router.refresh()` in the component renders the whole page again. One write therefore renders `/team` or `/field` twice (three times for «Einsatz abschliessen», which also creates the report draft by a second action).
- Because the framework re-renders on *any* `revalidatePath`, the FIELD-57014a guard does not rely on that quirk: it requires each write to revalidate the exact page it is used on (`tests/unit/field-57014a-one-render.test.ts`).

## 2. Inventory of the two pages (IMPLEMENTED, static, `tests/unit/support/write-refresh-inventory.ts`, base `7af00a91`)

| | /team | /field |
|---|---|---|
| Source files in the page's render (page.tsx + imports in `src/app`, `src/components`) | 25 | 17 |
| Server functions imported by client files (incl. reads and polls) | 36 | 37 |
| Direct `router.refresh()` after a write answered ok (the second render) | 20 | 13, plus the `else hooks.refresh()` of `runVisitAction` for the five status buttons |
| `router.refresh()` only after a failure (`runFieldStep` hook after a throw or refusal; «Heute machen» after a lost answer) | 0 | 7 hooks + 1 direct |
| Reload the person taps, no write (`HintsUnavailableNotice`) | 1 | 1 |

Writes that do not revalidate a page they are used on (guard red on the base): `takeSignal` (signal banner, also on `/operations`) does not revalidate `/operations`; `proposeAfterAbsence` (on `/field`) revalidates `/team` and `/team/tagesplan`, not `/field`.

## 3. Runtime counts in CI

**Red run on the base behaviour (IMPLEMENTED):** `ci` [48152563821](https://github.com/Ivica1984/navora-mvp/actions/runs/48152563821) on `90fc190f` (tests only, product code = `recovery/main` `7af00a91`):

- `app` job 147783277282: the static guard and the `runVisitAction` test red as expected (7 failed, all in `field-57014a-one-render.test.ts`; 2725 other unit tests green).
- `e2e` job 147783277303: «Einsatz speichern» on `/team`: the action response carried the page render (`x-action-revalidated` set) **and** the client rendered `/team` once more (`renders` = 1, expected 0). This is the double render, measured.
- Side effect of the first fixture (fixed): the visit it planned *today* on Testfall 08 stayed on today's `/field` and broke three later specs (`field.spec.ts:59` «exactly 2 visits», `vis1.spec.ts:212`, `vis2.spec.ts:86`). The fixture now plans 73 days ahead and cancels the visit on `/field`, so it leaves nothing on today's lists.

**After the fix (IMPLEMENTED):** `ci` [48155796228](https://github.com/Ivica1984/navora-mvp/actions/runs/48155796228) on `38d608cc`, `e2e` job 147794852962 (328 passed), `app` job 147794852852:

| Write | Page | Re-renders after the action, base | After the fix |
|---|---|---|---|
| «Einsatz speichern» (`planVisit`) | /team | 1 (run 48152563821) | **0**, action answer carries the render (`x-action-revalidated`) |
| «Absage speichern», answer lost (R5, `runFieldStep` failure reload) | /field | not measured on the base | **1** (unchanged failure reload) |
| «Absage speichern» (`cancelVisit`) | /field | not measured on the base (same mechanism: `visit-lifecycle.tsx` refreshed after `done`) | **0**, action answer carries the render |
| «Einsatz starten» / «Einsatz abschliessen» (`runVisitAction`) | /field | unit test red on the base (`hooks.refresh` called on done) | unit test green (`app` 147794852852); runtime proof on staging paths 23/24 (R6) |

## 4. RPCs and database time per render and per write (R0 method, fixed 2026-12-09 00:20)

**Method (IMPLEMENTED in `tests/e2e/support/db-reads.ts`, used by `tests/e2e/field-57014a-one-render.spec.ts`):** CI e2e job, local Supabase stack, synthetic seed, one worker, specs serial. Before and after each step the spec reads `pg_stat_statements` of the local database (role `supabase_admin`, URL guarded to `127.0.0.1:54322`, one read-only SELECT). Every PostgREST request runs one top-level statement with a `pgrst_source` CTE, so the growth of their `calls` is the number of PostgREST requests the app server sent (RPCs and table reads, including the page's own polls), and the growth of `total_exec_time` is the database time; the top five operations by database time are named (function or table name only, no row data). The server time of the write is the browser timing of the action POST that carries the page render (request start to last byte). Diagnostic only: no bound is asserted (a bound belongs to FIELD-57014b R2, set from these numbers), except that a render reads the database at all (proves the measurement works). Output: one `FIELD-57014 R0 {...}` line per step in the `e2e` job log.

Steps measured: `/team` render, `/team` «Einsatz speichern» incl. its render, `/field` render (day of the fixture), `/field` «Absage speichern» incl. its render. **Deviation from the brief (named):** the brief lists close case, record assessment and start visit; those writes change seeded rows other specs read (case state, assessment, today's visit), so R0 measures the two writes of the own fixture instead. The render cost is a property of the page, not of the write, so the per-render numbers answer the 57014b question; the write's own RPC is one or two requests on top.

**Numbers (IMPLEMENTED):** `ci` [48185712728](https://github.com/Ivica1984/navora-mvp/actions/runs/48185712728) on `dcd00eb2` (product code identical to `38d608cc`), `e2e` job 147900072460, lines `FIELD-57014 R0` (all jobs green; this e2e run started 00:20 Zurich, so four specs skipped by their own midnight windows, ADR-113; none of them is this spec):

| Step | PostgREST requests | DB time (sum, ms) | Client re-renders | Top operations by DB time (calls, ms) |
|---|---|---|---|---|
| `/team` render (goto until network idle, 813 ms wall) | **29** | 198 | — | `team_visit_alerts` 1 / 27; `continuity_by_case` 1 / 21; `my_signals` 1 / 18; `team_memberships` 2 / 16; `team_case_assessments` 1 / 13 |
| `/team` «Einsatz speichern» incl. its render | **30** | 182 | **0** | `visits_outside_watched_hours` 1 / 17; `my_signals` 1 / 16; `team_case_lifecycle` 1 / 15; `contract_end_handover` 1 / 13; `team_visit_alerts` 1 / 13 |
| `/field` render (fixture day, goto until network idle, 768 ms wall) | **30** | 285 | — | `field_notes` 1 / 55; `team_visit_alerts` 1 / 34; `team_memberships` 3 / 34; `team_open_reports` 1 / 27; `team_case_assessments` 1 / 25 |
| `/field` «Absage speichern» incl. its render | **31** | 311 | **0** | `field_notes` 1 / 67; `field_visits` 1 / 43; `team_visit_alerts` 1 / 29; `team_case_assessments` 1 / 26; `field_since_last` 1 / 20 |

Server time of the action answer that carries the render: `/field` cancel 110 ms (browser timing); `/team` not captured (the browser gave no end time for that response; named limit, no effect on the counts).

**Reading (IMPLEMENTED from the numbers above; effect on staging PLAUSIBLE):**
1. One render of either page sends **29–30 PostgREST requests**. A write after the fix costs one render plus the write itself (30–31). On the base, the extra client render added another ~29–30, so one write sent **about 60 requests** within about a second (the brief's estimate of 40–50 was low).
2. On the idle CI database no single read is a hotspot (max 67 ms); the staging `57014` episodes (reads up to 8 s) are therefore not a per-row cost of these functions on small data but load- or instance-dependent. The ranking for a possible FIELD-57014b must come from `navora-staging` `pg_stat_statements` (brief: `team_order_offers`, `field_visits`, `team_visit_alerts`, `my_signals`), not from CI.
3. `team_memberships` is read 2× per `/team` render and 3× per `/field` render (different callers). Cheap here; a candidate for 57014b (one read per render) only if `po` places it.
4. Decision input for FIELD-57014b (brief: starts only if R4/R6 after 57014a show a remaining `57014` or a re-render over budget): halving the burst is what 57014a can do; whether that suffices is shown only by the post-merge smoke (R4, R6).

**Limit (named):** the CI database is small and idle, so the numbers are a floor for request count (exact) and a relative ranking for database time; they do not reproduce the `57014` episodes of the Free staging instance. Staging numbers stay read-only from existing logs and `pg_stat_statements` (R4).
