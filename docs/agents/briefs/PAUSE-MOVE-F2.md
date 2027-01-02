---
id: PAUSE-MOVE-F2
title: A paused case that is not ready refuses a move after its end; the words for a closed case fit also after a death; the card of a past visit says that the case is closed; the forms keep her entries; the sentences say who adds missing entries
author: eng (contract draft, founder order #2830, FE-170); approved by po 2026-12-19 08:39
status: approved
updated: 2026-12-19
---

# PAUSE-MOVE-F2

**Approved by `po` in the scheduled run of 2026-12-19 08:39 CET, with the amendments below** (founder order FE-170, [#2830](https://github.com/Ivica1984/navora-mvp/issues/2830)). Fourth of the six packages of FE-170. The text below is the draft of `eng` from [`contract-drafts/PAUSE-MOVE-F2.md`](../../engineering/contract-drafts/PAUSE-MOVE-F2.md) (merged as `58db651c` (#2834)), copied word for word; where an amendment and the draft differ, the amendment holds. Feature code starts only after the package before it in FE-170 order is merged (one package in build, PO_MERGE_PROCESS §4a (6)); a red reproduction probe (unmerged) may open earlier.

### PO amendments (2026-12-19 08:39)

- **D1 (UXR-474, product decision of `po`): option (a).** Both sentences name «Admin oder Operations» and the page «Aufnahme»; no right changes in this package. Option (b) (the team edits the readiness entries of its own case on `/team`) fits team autonomy and is named as a separate proposal TEAM-READINESS-EDIT (PLANNED, not placed); which entries must stay with intake is a question for `cra` and `lca` before any contract. No build now.
- **D2 (CGR-393 remedy):** a paused case that is not ready refuses a move like an active one, with the same words. This is the remedy `cra` asked for; `cra` confirms it in the gate window. Neither `po` nor `eng` changes what «ready» means.
- **D3 (staging limit accepted for the simulation gate):** the smoke shows the kept form entries (UXR-473); CGR-393 and CGR-394 are shown in CI only (the smoke changes no case state on staging); the ready report names the limit.
- **D4 (open, not decided here):** renewal of consent, order or needs assessment after a reopening (H-08) stays UNKNOWN with the Clinical Owner and `lca`; this package invents no such rule.
- **D5 (gates at merge):** `cra`, `uxa`, in one gate window on one head; `aia` not needed.

**Why `eng` writes this draft:** FE-170 (founder order of 2026-12-18, about 18:45, live to `eng`, relayed on [#2830](https://github.com/Ivica1984/navora-mvp/issues/2830)), option «Vertragsentwurf von eng». Fourth of the six packages, after SIGNED-OUT-SAID, FIELD-DEGRADE-1-F1 and SIGNAL-READ-LIMIT. `po` approves, amends or rejects it and copies the approved text into `docs/agents/briefs/PAUSE-MOVE-F2.md` (PO-owned). Nothing here is a new rule: every point comes from the follow-up line of [`briefs/PAUSE-MOVE-F1.md`](../../agents/briefs/PAUSE-MOVE-F1.md) (line 67: CGR-392, CGR-393, CGR-394, UXR-473, UXR-474), the `cra` gate comment on [#2772](https://github.com/Ivica1984/navora-mvp/pull/2772) (CGR-392 to CGR-394 with their remedies), `docs/agents/reports/CLINICAL_GOVERNANCE.md` and `docs/agents/reports/UX_REVIEW.md` (2026-12-17 16:18). CGR-395 (record of the look-back) is **not** here: it belongs to LOOK-BACK-UNSEEN.

Block TEAM (FE-153). Before real persons (as `po` named it on 2026-12-17). One migration (two functions, whole definitions from their STAB1 source files). AI label: no model; fixed rules on synthetic data.

## Problem (IMPLEMENTED code on `recovery/main` `ce32251d`, read by `eng`; not run; points 1 and 3 to be shown red first)

1. **CGR-393 (S2, before real persons).** `private.case_pause_on` (`supabase/schema/functions/private.case_pause_on.sql`) returns `not_ready` only for a case with `lifecycle = 'active'`. A case that was reopened, is not ready (`private.case_readiness` not empty) and is then paused with an expected end returns `free` for every day after that end. `public.reschedule_visit` therefore accepts a move of an open visit to the day after the end, although a new visit on the same case and day would be refused (NV003) and a move on the same case while active is refused (`case_not_ready`). `public.pause_case` accepts a case that is not ready (it checks only `lifecycle <> 'active'`).
2. **CGR-392 (S3).** `CASE_MOVE_REFUSED.case_closed` (`src/features/lifecycle/pause-text.ts`) says «Wird die Person wieder betreut, eröffne den Fall zuerst … wieder». After a death this speaks of a return, and it does not say what to do with the visit that is still open.
3. **CGR-394 (S2, before real persons; older than #2772).** `public.field_visits` returns the pause of a case (`suspended_at`, pause reason) but nothing about its closing. Opening yesterday's still open visit of a closed case, the carer is not told that the case is closed, also after a death; starting stays possible (right, `cra` agrees: the record of care given must not be lost) and the start carries the current time until she corrects it.
4. **UXR-473 (medium; older than PAUSE-MOVE).** `/team`, forms «Fall pausieren» and «Fall abschliessen» (`src/app/(protected)/team/case-lifecycle.tsx`): the fields are not controlled by React and the form uses a function `action`, which resets the form after every submit. After a refusal (also when only the note for «Anderer Grund» is missing) reason, date and note are gone. «Neues Ende der Pause» already keeps its date.
5. **UXR-474 (medium).** `CASE_MOVE_REFUSED.case_not_ready` and the NV003 sentence of `caseNotPlannableText` say «Ergänzt sie zuerst». The missing entries are edited on «Aufnahme», which only `admin` and `operations` can open (`INTAKE_PAGE_ROLES`, `src/lib/auth/nav.ts`). The team is asked for something it has no form for (see also UXR-182).

## Users and journey step

Team member and planner on `/team` (move, plan, pause, close a case); carer on `/field` (a past open visit; «Heute machen»). Step: a case was reopened, paused or closed, and the team or the carer still acts on one of its visits.

## Outcome

A case that is not ready refuses a move to today or later whether it is active or paused, with the same words. After a closing (also after a death) the words say that no visit is possible from today on and that a visit that did not take place is cancelled. The card of a past open visit of a closed case says «Fall abgeschlossen am …» and still lets her start and record. A refused pause or closing keeps reason, date and note. Every sentence about missing entries names who adds them.

## Acceptance criteria

Database (pgTAP, two-session script where a lock is involved; synthetic data):
- [ ] **CGR-393:** reopen a case, leave an entry missing, pause it with an expected end E, move a past open visit to E + 1: refused with `case_not_ready`. Add the entry, move again: accepted (if the day is free) or refused only for the pause (day ≤ E). Shown red on `recovery/main` first.
- [ ] The same case before E (day ≤ E): refused as `case_paused` as today (no change of the earlier answer; PAUSE-MOVE C-cases stay green).
- [ ] A day before today and cancelling: unchanged (`other`; the PAUSE-MOVE-F1 cases C5, D3, D6, D7 stay green).
- [ ] Catalogue test: `private.case_pause_on` keeps `security definer`, `search_path ''`, `stable` and its revoke from `public, anon, authenticated, service_role`.
- [ ] **CGR-394:** `public.field_visits` returns the closing date of the visit's case (`case_closed_on`, Europe/Zurich date of the newest closing event) for a closed case and NULL otherwise; for a reopened case NULL. Read with the caller's own rights (the function stays invoker, as now); a carer who is not on the team gets no row (unchanged).
- [ ] Catalogue test: `public.field_visits` keeps its grants exactly as before (see Technical design: the result row changes, so the function is dropped and created in one transaction).

Pages and words (unit and e2e at 390 px and 1440 px):
- [ ] **CGR-392:** `CASE_MOVE_REFUSED.case_closed` is the neutral sentence of the `cra` gate comment: «Nicht verschoben: Der Fall ist abgeschlossen. Solange er abgeschlossen ist, sind ab heute keine Einsätze möglich. Hat dieser Einsatz nicht stattgefunden, sage ihn ab.» (PROPOSED by `cra`; `uxa` has the last word on form). Unit test.
- [ ] **CGR-394:** the `/field` card of a past open visit of a closed case says «Fall abgeschlossen am <TT.MM.JJJJ>»; «Einsatz starten» stays possible; the card of a visit of an active or paused case is unchanged. e2e at 390 px (or unit on the card if the fixture cannot close a case with a past open visit; the report says which).
- [ ] **UXR-473:** «Fall pausieren» and «Fall abschliessen»: after a refusal (missing note for «Anderer Grund», and a refusal from the database) reason, date and note are unchanged; after a success the form is empty. e2e at 390 px for both forms; no sideways scroll at 320 px.
- [ ] **UXR-474:** the `case_not_ready` and the NV003 sentence name the same next step and who takes it (words by the decision of `po` below; `cra` confirms them). Unit test: both sentences contain the same next step.

Negative and permission cases:
- [ ] No role gains a right: the migration only refuses more (`case_pause_on`) or returns one more read field to a caller who already sees the visit (`field_visits`).
- [ ] A carer of another team sees no closing date of a case she has no visit of (pgTAP, invoker rights).
- [ ] Starting a visit of a closed case is not refused (the `cra` rule of #2772, point 2).

Staging (STAGING 3a): one path in `tests/staging-smoke/` for the half staging can show without a fault switch: as a team member, open a pause or closing form on a synthetic case, submit it without the required note, and see that the chosen reason and date are still there (UXR-473). CGR-393 and CGR-394 need a reopened or closed synthetic case with a past open visit; the smoke does not change case states on staging, so these are shown in CI only, and the ready report names the limit.

## Rules and their input class

- «A move to today or later on a case that is not ready is refused, active or paused»: the existing PAUSE-MOVE-F1 rule (CGR-391, PROPOSED until `cra` confirms it), now also for a paused case. No new rule.
- «Starting a visit of a closed case stays possible»: `cra` on #2772, point 2. No new rule.
- Words: PROPOSED by `cra` (CGR-392) and to be decided by `po` (UXR-474). No rule of the class *clinical content*.
- Whether consent, order or needs assessment must be renewed after a reopening: UNKNOWN (`clinical`, `legal`; H-08); not decided here, «ready» means only that the entries exist.

## AI leverage

No AI. Reason: a refusal of a move and the state of a case must be deterministic and checkable. Remove: the team no longer retypes reason, date and note after a refusal; the carer no longer has to find out elsewhere that a case is closed. Rules: the existing readiness and closing rules. Human decides and signs: unchanged (she starts, records and cancels herself).

## Integration (FE-136)

1. Views: `/team` (case card, «Verschieben», «Fall pausieren», «Fall abschliessen»), `/field` (past open visit card, «Heute machen»), `/operations` (`case-lifecycle-panel.tsx`; whether it shows these sentences is checked at build, by `rg` today only `src/features/team/commands.ts` uses them). Day, week, month and management plan views unchanged.
2. Shared records: none written newly; `field_visits` reads one more field from `case_lifecycle_events`.
3. Downstream: none; billing and reports unchanged.
4. Notifications, audit: no new notification; the refusal of a move is recorded as today (`reschedule_visit`).
5. Deterministic rules: `case_pause_on`, `case_readiness` unchanged in meaning; RLS and grants unchanged.
6. Staging path: as above (STAGING 3a).

## Technical design (for the ADR at build)

- **`private.case_pause_on`:** one complete `create or replace` from its STAB1 source file; in the `paused` branch, before returning `free` for a day after the end: if the case was reopened and `case_readiness` is not empty and the day is today or later, return `not_ready`. Diff against the source in the PR. `reschedule_visit` is unchanged (it already maps `not_ready` to `case_not_ready`).
- **Concurrency (to be shown in the two-session script):** `reschedule_visit` takes `lock_case_pause` before it reads `case_pause_on`. In the build, check by reading and by one two-session case that `reopen_case`, `pause_case` and the readiness writes take the same lock or are otherwise serialised against the move; if a readiness write does not, a move that reads «ready» while an entry is being removed is the only window, and the report names it rather than adding a lock outside this package.
- **`public.field_visits`:** its result is a `RETURNS TABLE`; adding `case_closed_on` changes the row type, which `create or replace` cannot do. The migration does `drop function public.field_visits(date)` and `create function …` from the STAB1 source in one transaction, then re-applies exactly the grants the catalogue holds today (dumped in CI, not copied from an old migration). Callers (read by `rg` on `ce32251d`): `src/app/(protected)/field/page.tsx` (through its query) and `src/features/field/report-draft-command.ts`; both are checked at build for the new column. Idempotent through `drop … if exists` + `create`.
- **UXR-473:** controlled fields (`useState`) for reason, date and note, cleared only on success, as «Neues Ende der Pause» does; no change of the server actions.
- **Historical migrations are not touched;** no `replace()` on a function body (TESTS 6).

## Dependencies

- Starts after SIGNAL-READ-LIMIT is reported ready (FE-170 order). No file overlap with SIGNED-OUT-SAID or FIELD-DEGRADE-1-F1 except `/field` card components (FIELD-DEGRADE-1-F1); build on its merge.
- `po` decision for UXR-474 (below) before the words are built; the rest does not wait for it.

## Gates and open questions before the build

- **`po` (UXR-474, a product decision):** who adds missing entries after a reopening? (a) This package: both sentences name «Admin oder Operations» (`INTAKE_PAGE_ROLES`) and the page «Aufnahme», no right changes. (b) Later package, proposed by `eng` for team autonomy: the team edits the readiness entries of its own case on `/team`, with RLS, audit and a `cra` / `lca` check of which entries must stay with intake. `eng` proposes (a) now and (b) as a separate proposal; `po` decides.
- **`cra`:** confirm the CGR-392 sentence and the UXR-474 sentence; confirm that a paused case that is not ready refuses like an active one (CGR-393 remedy).
- **`uxa`:** form of the CGR-392 sentence; place and words of «Fall abgeschlossen am …» on the card at 390 px.
- **`clinical`, `legal` (UNKNOWN, not a gate of this package):** renewal of consent, order or needs assessment after a reopening (H-08).
- Gates at merge: `cra`, `uxa`; `aia` not needed (no session, AI or security rule changes; grants are kept and tested).

## Out of scope

- CGR-395 (look-back record) → LOOK-BACK-UNSEEN.
- A team form for readiness entries (option (b) above) → own package after a `po` decision.
- Any change of what «ready» means, of `case_readiness`, or of the start of a visit.
- UXR-471, UXR-472 → TEAM-WIDTH-390-F2.

## Plan and estimate (estimate)

Order: red pgTAP for CGR-393 and red unit for CGR-392 / UXR-474 → migration (`case_pause_on`, `field_visits`) with catalogue tests → words and card → controlled forms with e2e → staging path. 2 to 3 hourly runs after approval. Branch `feature/pause-move-f2`, one draft PR, `Writer:` line.

## PO record

- 2026-12-19 08:39 CET (`po`, scheduled run, signal (b) `aia` gate on #2833, followed by the merge of SIGNED-OUT-SAID): approved with the amendments above. Residual list for the merge: the acceptance criteria above and the amendments; findings after the gate window go to named follow-ups. AI label: no model; fixed rules on synthetic data.
- 2026-12-20 01:39 CET (`po`, scheduled run, signal (a) `Paket prüfbereit:` on #2856, head `5ca93614`): gate window opened 01:40 ([7877642310](https://github.com/Ivica1984/navora-mvp/pull/2856#issuecomment-7877642310)); `uxa` clear 01:42 (CGR-392 form as built; «Fall abgeschlossen am …» in the right place; kept entries are the expected behaviour), `cra` clear 01:43 (D2 remedy right; CGR-392 and UXR-474 sentences confirmed for the simulation; case-4 window acceptable for the simulation gate). Merged as `5f3a63af` ([record](https://github.com/Ivica1984/navora-mvp/pull/2856#issuecomment-7877687409)). Gate «Simulation, synthetic data»; not an acceptance. Follow-ups, PLANNED, no merge condition: READINESS-LOCK with CGR-409 (S2, before real persons), CASE-CLOSED-WORDS (UXR-499, UXR-500), REOPEN-FORM-KEEP, INTAKE-LINK-RESET, lifecycle-events index. D4 stays UNKNOWN. `po` ran no test. AI label: no model; fixed rules on synthetic data.
