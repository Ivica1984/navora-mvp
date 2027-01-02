# FIELD-DEGRADE-1-F1 — technical design draft (ADR draft, `eng` 2026-12-19 08:09)

**Status:** PROPOSED (ADR draft only; WORKING MODE 7 allows an ADR draft and one red probe for the next package). No feature code exists. The ADR number is taken at build time (next free number after ADR-278 of SIGNED-OUT-SAID and ADR-277 of SMK-GO-ON) and moves into `DECISIONS.md` on the package branch `feature/field-degrade-1-f1`. Contract: [`briefs/FIELD-DEGRADE-1-F1.md`](../agents/briefs/FIELD-DEGRADE-1-F1.md), approved by `po` 2026-12-18 19:39 with B1 to B4. Red probe: [#2835](https://github.com/Ivica1984/navora-mvp/pull/2835) on `eb9ca456`, `e2e` job 155640165388 red at the product lines (2 failed, 484 passed). Build starts only after SIGNED-OUT-SAID (#2833) is merged.

Code facts below were read on `recovery/main` `6887ce6d` (IMPLEMENTED unless marked).

## 1. Why the two forms lose her text (IMPLEMENTED, read in the code)

- `src/app/(protected)/field/page.tsx:141` passes `openFollowups = visitAlerts.rows.filter(...)`. When `visitAlerts.unavailable` is true the rows are `[]`, so `field-client.tsx:364` renders no `#entscheid-offen`, the `<li>` with `InterruptionFollowupForm` (inside `UnsentTextVisit`) unmounts, and FIELD-TEXT-KEEP rule 3 deletes the copy of a form that closes while the page stays.
- `field-client.tsx:690 ff.`: with `alertsMissing` the per-visit `alerts` list is empty, so `AccessRow` receives `category = null` and builds no form; `SafetyAlertRow`s are not rendered at all. Same unmount, same deletion.
- The cover section does it right (`cover-section.tsx:30-33`): `useLastLoaded(cover)` keeps the last read, a `typing` set holds the visit ids she typed in, and while `cover === null` only those rows stay, with «Zurückgeben» disabled and `FORM_KEPT` shown.

Root cause in one sentence: a row's form lives only as long as its row is in the *current* read, and a failed read is passed down as «no rows».

## 2. Proposed design

### 2.1 One shared helper (acceptance «no third copy of the pattern»)

`src/lib/ui/use-kept-rows.ts` (new, client):

```ts
export function useKeptRows<T>(rows: readonly T[] | null, keyOf: (r: T) => string): {
  rows: readonly T[];          // current rows, or (rows === null) the last-loaded rows she typed in
  missing: boolean;            // rows === null
  typed: (key: string, on: boolean) => void;
}
```

- Built on `useLastLoaded`; the `typing` set moves from `cover-section.tsx` into the hook. `cover-section.tsx` is migrated to it in the same package (behaviour unchanged; its existing e2e cases are the regression check).
- When a read succeeds, keys that are no longer in the new rows are dropped from `typing` (the row was resolved elsewhere), so a later failed read cannot resurrect a stale row.
- Callers change the prop type from `T[]` to `T[] | null` where «could not be read» must be distinguishable from «none»: `openFollowups` (`null` when `visitAlerts.unavailable`) and the per-visit alerts (`null` when the visit is in `alertsMissing`). This also serves the contract line «no list that failed is shown as empty».

### 2.2 Knowing that she typed, without touching every form

`<KeptRow onTyped>` wrapper (same file or `src/lib/ui/kept-row.tsx`): a `div` with `onInput`/`onChange` in the bubbling phase that reports `on = true` when any `input`, `textarea` or `select` inside differs from its `defaultValue`/`defaultSelected`, and `on = false` when all are back to default. Forms (`InterruptionFollowupForm`, `AccessRow`, `SafetyAlertRow`, `ReturnForm`) need no own `onTyped` prop. Decision for the contract case «she chose only the decision, typed no note»: a changed `select` counts as typed (her choice is an entry too). If `uxa` reads it otherwise, it is one line.

### 2.3 Not sendable while the list is missing (fail closed, two layers)

- A React context `KeptMissing` set by the row wrapper when `missing` is true.
- `UnsentForm` (`src/lib/ui/unsent-text.tsx`, shared) reads it: the submit button is `disabled`, `aria-describedby` points at the `FORM_KEPT` line, **and** the wrapped `action` returns without calling the server action. The second layer holds even if a button is enabled by mistake (contract: «the server action not called»).
- `AccessRow` / `SafetyAlertRow` build their form with `UnsentForm` (`src/components/door/SafetyAlertForm.tsx:196`, IMPLEMENTED, read), so they get the guard without own code.

### 2.4 Where the kept access form gets its category

`AccessRow` needs `category` (label, help text, `refuses_codes`) to build the form. With alerts missing, the kept row uses the last-loaded alert row of that visit (from `useKeptRows`), not a hard-coded category. If the last-loaded row is absent (she never had the form open), nothing is kept (contract: «not typed → the form goes»).

## 3. Edge cases and races (simulated before build)

| Case | Expected | How the design holds it |
|---|---|---|
| List fails, comes back in the next carried reload while she types | Form stays mounted, text stays | Stable React keys (`exception_key`, `category_code`) and the hook returns the same row objects' keys; no unmount |
| List comes back but her row is gone (another person decided, or the visit was resolved) | Her text goes | UNKNOWN whether she must be told; today FIELD-TEXT-KEEP deletes silently. **Question to `uxa`/`cra` in the ready report**, not built without their word |
| She sends just before the read fails, response arrives after | Server result decides; the form shows the saved act | Unchanged `useSavedAct`/write guard; the kept-missing guard only blocks a *new* submit |
| Two tabs, same person | Each tab keeps only its own typed text | Tab memory only (FIELD-TEXT-KEEP rule 4 unchanged) |
| Person or day changes on the tab | Nothing carries over | To verify in build: `FieldClient` state is reset on person/day change (today no explicit `key` on `<FieldClient>` in `page.tsx:122`; if state survives a day switch, add `key={person.id + day}`) — PLANNED check with an e2e «Folgetag» case (already needed for UXR-485) |
| Not typed, list fails | Form goes, no empty kept form | `typing` has no key |
| Read fails at first load (never loaded) | Nothing to keep; box names the list | `useLastLoaded` starts `null` |

## 4. Database, RLS, grants, migrations

None. No function, policy, grant or audit change; reads unchanged; the follow-up decision and the alert note keep their audit when she sends them. There is no access check that this client-side keep could bypass: sending still goes through the existing server actions and RPCs with RLS, and while the list is missing nothing is sent at all. A kept row shows only data this person already read in this tab.

## 5. Tests planned (contract list, mapped)

- e2e (probe #2835 cases move to `tests/e2e/field-degrade-1-f1.spec.ts` on the feature branch, «red on recovery/main» wording dropped): follow-up kept; alert note kept; not typed → form goes; list back → one tap sends; nothing sent without the tap (DB count).
- Unit: `useKeptRows` (keep only typed keys; drop keys absent from a new good read; `null` at first load) and the `KeptMissing` guard in `UnsentForm` (action not called).
- Component: UXR-487 same tone and border classes for the two missing boxes.
- e2e: CGR-402 sentence only when `my_covers` fails; UXR-483 «Erneut laden» above the tab bar at 390 px with every list failing; UXR-484 three focus cases; UXR-485 «Folgetag»; UXR-486 both cases; 320 px pass for the kept forms.
- Existing: `cover-section` e2e cases stay green after the migration to the hook.

## 6. Innovation questions (ENGINEERING EXCELLENCE 2)

- Steps that disappear: retyping a decision or a note after a failed read.
- Double input: the follow-up decision is reachable both from the visit card (`visit-lifecycle.tsx:123`) and from `#entscheid-offen`; two places can hold two different drafts for one visit. Proposal for a later package (not this one): one draft per visit and act, shown in both places.
- Mobile: the box length (UXR-483) is the main 390 px limit; no offline change here (FIELD-NO-NET is separate).
- Operations: no new log event; a kept-and-blocked submit is client-only. Proposal: one structured client log `field.kept_form_blocked` (no text, ids only) to see how often this happens on staging, for `po` to decide later.

AI label: no model; fixed rules on synthetic data.
