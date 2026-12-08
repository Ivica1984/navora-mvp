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

**After the fix (PLANNED, next CI run):**

| Write | Page | Re-renders after the action, base | After the fix |
|---|---|---|---|
| «Einsatz speichern» (`planVisit`) | /team | 1 (run 48152563821) | PLANNED, expected 0 |
| «Absage speichern», answer lost (R5, `runFieldStep` failure reload) | /field | not measured on the base | PLANNED, expected 1 |
| «Absage speichern» (`cancelVisit`) | /field | not measured on the base (same mechanism: `visit-lifecycle.tsx` refreshed after `done`) | PLANNED, expected 0 |
| «Einsatz starten» / «Einsatz abschliessen» (`runVisitAction`) | /field | unit test red on the base (`hooks.refresh` called on done) | unit test green locally; runtime proof on staging paths 23/24 (R6) |

RPCs per render and server render time per write: OPEN (needs a server-side count in CI; method to be fixed in a later run, from existing log keys `op`, `durationMs` only).
