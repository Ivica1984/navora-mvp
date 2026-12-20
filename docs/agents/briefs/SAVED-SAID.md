---
id: SAVED-SAID
title: After «Einsatz speichern» or «Verschieben» on /team she first reads that her visit is saved (day and time), then any overlap; the forms cannot be closed while they save; the overlap with another visit of the same client stays at the planned visit after a reload
author: eng (contract draft, founder order #2830, FE-170); approved by po 2026-12-19 08:39
status: approved
updated: 2026-12-19
---

# SAVED-SAID

**Approved by `po` in the scheduled run of 2026-12-19 08:39 CET, with the amendments below** (founder order FE-170, [#2830](https://github.com/Ivica1984/navora-mvp/issues/2830)). Fifth of the six packages of FE-170. The text below is the draft of `eng` from [`contract-drafts/SAVED-SAID.md`](../../engineering/contract-drafts/SAVED-SAID.md) (merged as `58db651c` (#2834)), copied word for word; where an amendment and the draft differ, the amendment holds. Feature code starts only after the package before it in FE-170 order is merged (one package in build, PO_MERGE_PROCESS §4a (6)); a red reproduction probe (unmerged) may open earlier.

### PO amendments (2026-12-19 08:39)

- **E1 (scope approved):** UXR-475 to UXR-478 and CGR-396. The overlap line names neither the other team nor its visit.
- **E2 (product preference, words with `uxa`):** `po` prefers that the saved sentence with day and time stands after every save and move, with or without an overlap, so the same act always gets the same answer. `uxa` decides its form and may advise otherwise in the gate window.
- **E3 (14-day bound):** stays PROPOSED; `cra` confirms or names another bound in the gate window. `po` sets no clinical bound.
- **E4 (load):** the new client-overlap read runs on every load of `/team`. Because of the `57014` history of the staging database, `aia` gives a gate line on the load of this read (index use, one read per page, no read per row). The ready report names the plan of the query read in CI.
- **E5 (staging):** the saved-sentence path as drafted; if the seed has no overlapping pair of two teams, the CGR-396 line is shown in CI only and the ready report names the limit (accepted for the simulation gate).
- **E6 (gates at merge):** `cra`, `uxa`, `aia` (E4 only), in one gate window on one head.

**Why `eng` writes this draft:** FE-170 (founder order of 2026-12-18, about 18:45, live to `eng`, relayed on [#2830](https://github.com/Ivica1984/navora-mvp/issues/2830)), option «Vertragsentwurf von eng». Fifth of the six packages, after SIGNED-OUT-SAID, FIELD-DEGRADE-1-F1, SIGNAL-READ-LIMIT and PAUSE-MOVE-F2. `po` approves, amends or rejects it and copies the approved text into `docs/agents/briefs/SAVED-SAID.md` (PO-owned). Nothing here is a new rule: every point comes from the follow-up line of [`briefs/OVERLAP-READ.md`](../../agents/briefs/OVERLAP-READ.md) (line 70), from UXR-475 to UXR-478 (`uxa`, `reports/UX_REVIEW.md`, gate on #2783 `9424d451`, 2026-12-17 18:45), from CGR-396 (`cra`, `reports/CLINICAL_GOVERNANCE.md` line 232) and from the remark of `aia` in `reports/AUTOMATION_REVIEW.md` line 294 («UXR-475 is right to come first»). Words in quotes are existing UI words or are marked PROPOSED.

Block TEAM (FE-153). Before real persons. AI label: no model; fixed rules on synthetic data.

## Problem (IMPLEMENTED code on `recovery/main` `ce32251d`, read by `eng`; each point to be shown red first)

All in `src/app/(protected)/team/team-client.tsx`, `PlanForm` (line 1089) and `PlannedVisit` (line 1219).

1. **UXR-475 (medium; `aia`: first).** After «Einsatz speichern» with an overlap the form closes and only «Bei dieser Person ist morgen von hh:mm bis hh:mm bereits ein Einsatz geplant.» (`overlapNote`, `src/features/visits/overlap-rules.ts`) stands where the form was. The committed line «Einsatz gespeichert. Die Anzeige wird aktualisiert …» (`WriteCommittedLine`, F1-GUARD) disappears as soon as the new render lands, so after that nothing near her says that *her* visit was saved, and its card can be far above the screen (`uxa`: 354 px above at 390 px). It reads like a refusal; she may plan the visit a second time. The same holds after «Verschieben».
2. **UXR-476 (medium).** After «Verschieben» to another day the card moves to its new place in the list (sorted by date). Without scroll anchoring the sentence is out of view at 320 px, and the keyboard focus falls to `body` (the form she was in is gone).
3. **UXR-477 (medium).** «Abbrechen» stays active while a visit is saved, moved or removed (`PlanForm`: `onClick={() => { setOpen(false); setError(null); }}`, no `disabled`; `PlannedVisit`: `setMode("view")`). The form closes, the request still runs: the visit is stored, and if the server refuses, `setError` writes into a form that is no longer shown, so she sees no message. Same kind as UXR-18 on `/field`.
4. **UXR-478 (low).** The submit button of the move form shows «Verschieben» (or «Entfernen») while it saves and only turns grey; the plan form says «Wird gespeichert …».
5. **CGR-396 (advisory, S3).** The overlap with another visit of the same client lives only in the open page (`after` state). After a reload, or for every other team member, nothing at the planned visit says that the client already has a visit at an overlapping time. `team_visit_overlaps` (the only overlap read of `/team`) reads the *person* (responsible member), not the client.

## Users and journey step

Team member (lead or carer of the team) on `/team`, phone at 390 px (also 320 px) and keyboard; any member of the same team who opens `/team` later. Step: she plans a visit for a case («Einsatz planen» → «Einsatz speichern»), moves a planned visit («Verschieben»), or removes one («Entfernen»).

## Outcome

After a save or a move she reads in one place, in this order: that her visit is saved, with day and time; then, if there is one, the overlap. The sentence and the focus are where she is, also after the card moved. While a request runs she cannot close the form, so every refusal reaches her. After a reload, and for her colleagues, a planned visit that overlaps another visit of the same client says so at the visit, without naming the other team or its visit.

## Acceptance criteria

Words (one shared rule, `src/features/visits/overlap-rules.ts` or a sibling; unit, red first):
- [ ] **UXR-475:** after an ok answer of `planVisit` the place of the form shows «Einsatz gespeichert: <Tag> <hh:mm>–<hh:mm>.» (PROPOSED; `<Tag>` from the existing `dayPart` / `formatDayLabel`, as the overlap sentence already names the day) and, after it in the same `role="status"` region, the overlap sentence when there is one. After «Verschieben»: «Einsatz verschoben auf <Tag> <hh:mm>–<hh:mm>.» (PROPOSED). The saved sentence stays after the new render has landed, until she opens the form again or leaves the page (the F1-GUARD committed line is unchanged and keeps its own job). `cra` confirms the words (`uxa`: «`cra` confirms the words»). Unit: both sentences, with and without overlap, with the day of today, tomorrow and a later date.
- [ ] **UXR-475, no overlap:** the saved sentence also stands when there is no overlap (otherwise the sentence would appear only with an overlap and its absence would mean something). PROPOSED by `eng`; a `uxa` question, see below.
- [ ] **UXR-478:** the submit button of the move form says «Wird gespeichert …» while the move or the removal runs, as the plan form does. Component or unit test on the pending state.

Behaviour (e2e at 390 px and 1440 px; UXR-476 also at 320 px with `overflow-anchor: none`):
- [ ] **UXR-475, red first:** plan a visit with an overlap at 390 px → the saved sentence and the overlap sentence stand together, in view, after the new render (wait for the committed line to go); the page has one card of that visit (no second save).
- [ ] **UXR-476, red first:** move a visit to a later day so that its card moves down the list → after the render the moved card is in view (`scrollIntoView({ block: "nearest" })` once) and the focus is on its saved sentence (`tabIndex={-1}`, one focus per move; no focus move on a refusal, the focus stays in the form at the error, as today). 320 px and 390 px with `overflow-anchor: none`.
- [ ] **UXR-477, red first:** with the answer held back (route interception), «Abbrechen» of the plan form and of the move and remove forms is `aria-disabled="true"` and does nothing while the request runs; the focus stays on the form; after a refusal the error stands in the still open form; after an ok answer the form closes as today. Both forms.
- [ ] The overlap note before the save (VIS2-1, `OverlapNote`) and the member overlap lines (PLAN3-16) are unchanged; the existing e2e of OVERLAP-READ, VIS2 and PLAN3-16 stay green unchanged.

CGR-396 (database read and its line):
- [ ] **pgTAP, red first:** two teams of one organisation each plan a visit for the same client at overlapping times (synthetic); a member of team A reads the new fact for A's visit: overlap yes, and the times only of a visit she can read (`private.reads_visit`), exactly as `private.client_overlap_fact` decides today; nothing names team B or its visit. A cancelled visit does not count; a removed overlap disappears at the next read (computed at every read, no stored column).
- [ ] **pgTAP, permission:** a member of another team, a person whose access ended (`private.access_ended`, LEAVE1-3), `anon` and a caller without team membership get no row. Grants: `execute` to `authenticated` only; `revoke` from `public`, `anon`, `service_role` (pattern of `team_visit_overlaps`). Catalogue test: `security definer`, `search_path = ''`, grants.
- [ ] **e2e at 390 px, red first** (`cra` remedy): save while the overlap check of the form is held back (the form did not show the overlap), reload `/team` → the planned visit says «Überschneidet sich mit einem anderen Einsatz bei dieser Person (hh:mm–hh:mm).» (PROPOSED; without times when the other visit is not readable to her: «… zu einer überschneidenden Zeit.»). A second member of the team sees the same line.
- [ ] If the new read fails, `/team` stays usable and the line is missing with the existing side-read note of TEAM-DEGRADE (never «keine Überschneidung»). e2e or unit on the degrade rule, whichever the TEAM-DEGRADE fixture allows; the report says which.

Negative and permission cases:
- [ ] No role gains a right; no write, command or refusal changes; an overlap still refuses nothing (VIS2 / ADR-121).
- [ ] The line never names the other team, its members or its visit (CGR-137, CGR-396).

Staging (STAGING 3a): one path in `tests/staging-smoke/`: as `pflegeNord` (the account of the existing team paths, synthetic), plan a visit for a synthetic case on a free day, read the saved sentence with day and time, then remove the visit again with a reason (the smoke cleans up; the existing remove path pattern). The CGR-396 line needs a second team's visit to the same client at an overlapping time; whether the staging seed has such a pair is UNKNOWN (checked at build, read-only); if not, the line is shown in CI only and the ready report names the limit. The path runs inside the morning window rules (SMK-MORNING) and, after SMK-GO-ON, as an independent path.

## Rules and their input class

- «An overlap is a fact, never a refusal»; «the other visit and team are never named»: existing VIS2 / ADR-121, CGR-97, CGR-137. No new rule.
- The overlap definition: `private.client_overlap_visits` / `private.client_overlap_fact`, unchanged. No new rule.
- Words: PROPOSED; `cra` confirms (UXR-475), `uxa` decides form. No rule of the class *clinical content*.

## AI leverage

No AI. Reason: whether a visit is stored and whether it overlaps another must be deterministic and checkable. Remove: no second planning of the same visit (rework for the whole team, `aia`), no search for the card after a move, no lost refusal after «Abbrechen». Human decides and signs: unchanged (she plans and moves herself; the overlap stays information).

## Integration (FE-136)

1. Views: `/team` (plan form, planned visit card: move and remove). Day, week and month plan views (`src/features/planning/`) read `team_visit_overlaps` only and stay unchanged; whether they should also show the client overlap is a later question, not this package. `/field` unchanged (it carries the overlap after a move to today as `ueberschneidung`, VIS2-5).
2. Shared records: none written; one new read on `care_visits` through the existing internal overlap functions.
3. Downstream: none; billing, reports, signals unchanged.
4. Notifications, audit: none new; the save and the move are audited as today (`overlapShown` on the audit row unchanged).
5. Deterministic rules: as above; RLS and grants of every existing object unchanged.
6. Staging path: as above.

## Technical design (for the ADR at build)

- **Client:** one small component for the saved sentence (`SavedAfterSave`) beside `OverlapAfterSave`, in the same `role="status"` region, so a screen reader hears both in order. Its state is set from the values she submitted (date, start, end of the form), not from a later read, so it stands at once and does not depend on the render. The moved card: a ref on the sentence; after the move `requestAnimationFrame` → `scrollIntoView({ block: "nearest" })` and `focus({ preventScroll: true })` once, only when the card is mounted under the new key (the card keeps its `visit_id` key, so React moves it rather than re-mounting; checked in the e2e).
- **«Abbrechen» while pending:** `aria-disabled` plus an early return (not `disabled`, so the focus does not fall to `body`; the pattern of `NotLoaded`).
- **CGR-396 read:** a new function `public.team_client_overlaps(p_team_id uuid, p_from date, p_to date)` with its source file under `supabase/schema/functions/` from the first commit (STAB1 / TESTS 6; created with `node scripts/fn-source.mjs`), built like `public.team_visit_overlaps`: same guards (`access_ended`, `is_org_member`, `is_team_member`), same bound (from today Zurich, at most 14 days), the team's `planned`, not suspended visits, and per visit `private.client_overlap_fact(x.case_id, x.visit_date, x.time_start, x.time_end, x.id)`; returns `visit_id, time_start, time_end` only where `overlap` is true. Added to `src/lib/supabase/repeatable-reads.ts` and `database.types.ts`; read on `/team` as a side read beside `team_cases` with the TEAM-DEGRADE rule.
- **Load (57014 lesson, FIELD-57014c, STG-DB-57014):** the per-row call is bounded by the team's visits of 14 days; `client_overlap_visits` reads `care_visits` by `case_id` and `visit_date`. At build: check by `explain` in CI that the existing index on `care_visits (case_id)` (baseline, read by `eng`) is used; a composite index `(case_id, visit_date)` is added `if not exists` only if the measurement shows a need, and the report says so. Measured time of the read on the CI seed in the report (measured, not estimated).
- **Limit:** upcoming visits on `/team` come from `team_cases` (from yesterday, up to 20 per case, no date bound), so a planned visit more than 14 days ahead gets no line. Accepted by `eng` for this package (the form check before the save covers the planning moment); a `cra` question below.
- **Concurrency:** the read takes no lock and writes nothing; a visit planned by a colleague between two reads shows at the next read. No new race.
- Migration idempotent (`create or replace function`, `create index if not exists`), grants and comment in the same file; historical migrations untouched; no `replace()` on a function body.

## Dependencies

- Starts after PAUSE-MOVE-F2 is reported ready (FE-170 order). File overlap with PAUSE-MOVE-F2 in `team-client.tsx` (the move refusal words); build on its merge or merge `recovery/main` in.
- No `po` product decision needed before the build; the `uxa` and `cra` questions below can be answered in the gate window.

## Gates and open questions before the build

- **`cra`:** confirm the saved and moved sentences and the CGR-396 line; is the 14-day bound of the line acceptable (a visit planned further ahead shows the overlap only in the form at planning time)?
- **`uxa`:** the saved sentence also without an overlap (proposed) or only with one; place of the CGR-396 line on the card at 320 / 390 px; one focus target after a move.
- Gates at merge: `cra`, `uxa`; `aia` only if `po` wants a look at the new read's load (no session, AI or security rule changes).

## Out of scope

- The day, week and month plan views (they keep `team_visit_overlaps`).
- Any change of the overlap definition, of a refusal, or of `team_cases`.
- `/field` and `/operations` forms (UXR-18 was fixed there).
- CGR-395 → LOOK-BACK-UNSEEN.

## Plan and estimate (estimate)

Order: red unit (words) and red e2e (UXR-475, UXR-476, UXR-477) → client part → red pgTAP for CGR-396 → function with source file, index check, catalogue tests → line on the card with the degrade rule → staging path. 2 to 3 hourly runs after approval. Branch `feature/saved-said`, one draft PR, `Writer:` line.

## PO record

- 2026-12-19 08:39 CET (`po`, scheduled run, signal (b) `aia` gate on #2833, followed by the merge of SIGNED-OUT-SAID): approved with the amendments above. Residual list for the merge: the acceptance criteria above and the amendments; findings after the gate window go to named follow-ups. AI label: no model; fixed rules on synthetic data.
- 2026-12-20 07:39 CET (`po`, scheduled run, signal (a) `Paket prüfbereit:` on #2864, head `14c03415`): gate window opened 07:41 ([7882044080](https://github.com/Ivica1984/navora-mvp/pull/2864#issuecomment-7882044080)); `uxa` clear 07:42 (saved sentence also without an overlap kept; line place, one focus target and both sentences after a move right as built; UXR-501 medium, UXR-502 low as follow-ups), `aia` clear 07:42 (E4: one read per team per render acceptable on this seed; guards not per row; AUT-419 low → TEAM-OVERLAP-INDEX), `cra` clear 07:43 (words confirmed for the simulation; E3 14-day bound is a display and load bound, no objection; line without times for another team's visit confirmed; CGR-396 met; CGR-410 advisory S3). Merged as `4abb52a3` ([record](https://github.com/Ivica1984/navora-mvp/pull/2864#issuecomment-7882102702)). Gate «Simulation, synthetic data»; not an acceptance. Follow-ups, PLANNED, no merge condition: SAVED-SAID-F1 (UXR-501, UXR-502), TEAM-OVERLAP-INDEX (AUT-419), FDF1-193 (test only), CGR-410 (`po` with `clinical`). `po` ran no test. AI label: no model; fixed rules on synthetic data.
