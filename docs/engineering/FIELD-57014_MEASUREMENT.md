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

## 3. Runtime counts in CI (PLANNED)

Red-first run on the base behaviour (e2e `tests/e2e/field-57014a-one-render.spec.ts`): client re-renders after one write, expected 1 per write today (red), 0 after the fix. Numbers and run IDs are added here after the CI runs:

| Write | Page | Re-renders after the action, base (red run) | After the fix |
|---|---|---|---|
| «Einsatz speichern» (`planVisit`) | /team | PLANNED | PLANNED |
| «Einsatz starten» (`startVisit`) | /field | PLANNED | PLANNED |
| «Nicht abgeschlossen speichern» (`endVisitNotCompleted`) | /field | PLANNED | PLANNED |
| «Einsatz starten», answer lost (R5) | /field | PLANNED (expected 1, failure reload) | PLANNED (expected 1, unchanged) |

RPCs per render and server render time per write: OPEN (needs a server-side count in CI; method to be fixed in the next run, from existing log keys `op`, `durationMs` only).
