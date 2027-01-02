---
id: LOOK-BACK-UNSEEN
title: After «Einsatz starten» the closed section «Seit deinem letzten Einsatz» says how many entries were not on her screen before, and only her own tap counts as shown; the arrow, the shorter line for older entries and the key figure follow
author: eng (contract draft, founder order #2830, FE-170); approved by po 2026-12-19 08:39
status: approved
updated: 2026-12-19
---

# LOOK-BACK-UNSEEN

**Approved by `po` in the scheduled run of 2026-12-19 08:39 CET, with the amendments below** (founder order FE-170, [#2830](https://github.com/Ivica1984/navora-mvp/issues/2830)). Sixth of the six packages of FE-170. The text below is the draft of `eng` from [`contract-drafts/LOOK-BACK-UNSEEN.md`](../../engineering/contract-drafts/LOOK-BACK-UNSEEN.md) (merged as `58db651c` (#2834)), copied word for word; where an amendment and the draft differ, the amendment holds. Feature code starts only after the package before it in FE-170 order is merged (one package in build, PO_MERGE_PROCESS §4a (6)); a red reproduction probe (unmerged) may open earlier.

### PO amendments (2026-12-19 08:39)

- **F1 (scope approved):** AUT-406, UXR-479 to UXR-481, CGR-398 as drafted. The section stays closed at the start (decided earlier); the start is never held back.
- **F2 (CGR-398):** this package adds the number «Anzeige nicht gemeldet: n» / the count of starts with entries not on her screen beside the figure; it does not change what the figure itself counts. A change of the figure would be a new package after `cra`.
- **F3 (AUT-406 counter):** not added here; the key figure «starts with unseen entries not opened during the visit, per team and month, never per person» is named as a later proposal (PLANNED, not placed).
- **F4 (load):** the new read and the change of `pilot_kpis` touch `/field`, where `57014` stood before (`field_since_last`, window 75). `aia` gives a gate line on the load of the new read (one read per page, index use). The ready report names the plan of the query read in CI.
- **F5 (staging):** the two-person path if the seed allows it; else the control and the tap on staging and the two-person case in CI only; the ready report names the limit (accepted for the simulation gate).
- **F6 (gates at merge):** `cra`, `uxa`, `aia` (F4 only), in one gate window on one head.

**Why `eng` writes this draft:** FE-170 (founder order of 2026-12-18, about 18:45, live to `eng`, relayed on [#2830](https://github.com/Ivica1984/navora-mvp/issues/2830)), option «Vertragsentwurf von eng». Sixth and last of the six packages, after SIGNED-OUT-SAID, FIELD-DEGRADE-1-F1, SIGNAL-READ-LIMIT, PAUSE-MOVE-F2 and SAVED-SAID. `po` approves, amends or rejects it and copies the approved text into `docs/agents/briefs/LOOK-BACK-UNSEEN.md` (PO-owned).

Nothing here is a new rule. Every point comes from the follow-up of `po` in [`briefs/FIELD-DEGRADE-1.md`](../../agents/briefs/FIELD-DEGRADE-1.md) (PO amendment 2026-12-17 20:39, «New follow-up LOOK-BACK-UNSEEN»), which already chose the form of `uxa` and rejected the open section; from AUT-406 (`aia`, `reports/AUTOMATION_REVIEW.md`, review 191, §2); CGR-398 and CGR-399 (`cra`, `reports/CLINICAL_GOVERNANCE.md`, gate on #2789; PS-328, PS-329); UXR-479 to UXR-481 (`uxa`, `reports/UX_REVIEW.md`, gate on #2789 `67a2de61`). UXR-482 is already met by part 1b (`briefs/FIELD-DEGRADE-1.md`, evidence table) and is not in this package. Words in quotes are existing UI words or are marked PROPOSED.

Block TEAM (FE-153). Before real persons. AI label: no model; fixed rules on synthetic data.

## Problem (IMPLEMENTED code on `recovery/main` `ce32251d`, read by `eng`; each point to be shown red first)

1. **AUT-406, UXR-479 (medium; PS-329 S2).** `src/app/(protected)/field/since-last-section.tsx`: the section is `<details open={beforeStart}>`. At «Einsatz starten» the status becomes `started` and the section closes. Two cases close news away without a word:
   - a colleague writes a note after her page was loaded; the next read after the start brings it; only the number in the title changes, for example «(2)» to «(3)» (e2e case 2 of `tests/e2e/field-degrade-look-back.spec.ts`, read by `aia` and `uxa`);
   - the list could not be read, she starts (the start records `not_loaded`), the next read works: the warning box is gone and the list stands closed.
   The record is already right since part 1a (ADR-271): the start stores only the ids that were on her screen (`entriesSeen` in `field-client.tsx`, `p_entries_seen` of `public.start_visit`), an opening after the start is stored by `public.record_look_back_opened`, and what was never shown comes back at her next visit (`private.handover_missed_from`). What is missing is that the page tells her **now**, at the last moment before care, and not days later.
2. **UXR-480 (medium).** The closed section shows no arrow: `summary` has `flex`, which hides the browser's marker. «Zeiten ansehen und korrigieren» on the same card has one. After the start only her own opening counts as shown, so she must see that it opens.
3. **UXR-481 (low).** `MISSED_ENTRY_TEXT` in `src/features/handover/rules.ts` is «Von früher, noch nicht als gezeigt vermerkt»: it sounds like a record, not a hint for her, and takes two lines at 320 px.
4. **CGR-398 (advisory, S3; PS-328).** `public.pilot_kpis` (`supabase/schema/functions/public.pilot_kpis.sql`, `handover_counts`) counts a start as «shown» when `look_back` is `loaded`, even if some listed entries were not on her screen; `handover_shown.all_shown` is stored but not reported. The note beside the figure says «Nicht bekannt: n», where «Anzeige nicht gemeldet: n» is clearer (`uxa`, follow-up of the #2789 gate).

## Users and journey step

Carer on `/field`, phone at 390 px (also 320 px), touch and keyboard, screen reader. Step: she has started a visit («Einsatz starten»), the card now shows the running visit. Secondary: team lead or coordination reading the key figure «Übergabe ohne Rapport: beim Start vorhanden».

## Outcome

After the start, when the section holds an entry that was not on her screen before, its closed title is followed by one line that says how many and that she can tap to read them. No sound, no confirmation, the start is never held back and no button moves. Only her tap that opens the section counts as shown; the line then goes. Her own entries never count. After a reload of the page the line is still right. The key figure shows beside it how many starts had entries that were not on her screen.

## Acceptance criteria

Rule (one shared function, `src/features/handover/` beside `look-back-opened.ts`; unit, red first):
- [ ] **unseen(entries, seenAtStart, openedAfter, lookBack)** returns the entries of the list that are not hers (`author` ≠ `me`) and not in what was shown at the start or opened after it. With `lookBack = not_loaded` at the start, every entry not hers is unseen until she opens. Unit: note added after loading; list failed at start and loaded after; everything shown (empty); only her own entries (empty); an entry opened after the start and a newer one added later (only the newer).

Words (PROPOSED by `uxa`; `cra` confirms at the gate, as `po` set in the follow-up):
- [ ] One entry: «1 Eintrag war vorher nicht zu sehen. Zum Lesen antippen.» More: «<n> Einträge waren vorher nicht zu sehen. Zum Lesen antippen.» Unit on both forms.
- [ ] **UXR-481:** `MISSED_ENTRY_TEXT` becomes «Von früher, vielleicht neu für dich». Unit on the text; one line at 320 px in the e2e.

Behaviour (e2e at 390 px; the line also at 320 px; fixture of `field-degrade-look-back.spec.ts`, local database only):
- [ ] **AUT-406 / UXR-479 / CGR-399, red first:** page loaded, a colleague adds a note (synthetic), she starts → the section is closed, the line «1 Eintrag war vorher nicht zu sehen. Zum Lesen antippen.» is in view under its title, the buttons of the running visit did not move (bounding box before and after), and the database holds no row for that note (no start entry, no `after_start` row). She taps the title → the note is visible, the line is gone, one `after_start` row with exactly that note.
- [ ] **CGR-399, red first:** the same, but she does not tap and completes the visit → no row for that note; pgTAP (below) shows it at her next visit as an older entry.
- [ ] **Not loaded at start, red first:** the list read fails (route interception, as in 1a case 1), she starts, the next read works → the section is closed with the line naming every entry not hers; tap → shown.
- [ ] **Control:** everything was on her screen at the start → the section closes as today, no line.
- [ ] **Her own entries:** a note she wrote herself never makes the line appear.
- [ ] **Reload:** after the start and before her tap she reloads `/field` → the line stands with the same number; after her tap and a reload it does not come back.
- [ ] **UXR-480:** the summary shows the same arrow as «Zeiten ansehen und korrigieren», closed and open (visible and turned; e2e or screenshot test, `ui-screenshots` at 390 px).
- [ ] **Screen reader:** the line is part of the summary's accessible name or is linked with `aria-describedby`, so the title is read with it; no live region (nothing interrupts her). `uxa` decides which.
- [ ] Existing e2e of FIELD-DEGRADE-1a/1b, HAND1 and the `/field` start flows stay green unchanged.

Database (red first where it is a change):
- [ ] **New read, pgTAP:** `public.field_look_back_seen(p_date date)` returns for the caller's own visits of that day the pairs `(visit_id, kind, entry_id)` already recorded as shown to her: the entries of her start row and of her `after_start` rows in `public.handover_shown`. Cases: start with two of three entries; one opened after; another nurse's rows are never returned; a visit of another team, a person whose access ended (`private.access_ended`, LEAVE1-3), `anon` and a caller without membership get no row. Catalogue test: `security definer`, `search_path = ''`, `stable`; grants as `public.field_since_last` (`revoke` from `public`, `anon`; `execute` to `authenticated`, `service_role`).
- [ ] **CGR-398, pgTAP red first:** one start with one listed entry not on her screen (`all_shown = false`, `look_back = loaded`) → the new count beside the figure is 1; the figure itself is unchanged (no change of what counts as «shown»; that would be a rule change, not this package). The note reads «… Beim Start nicht geladen: n. Beim Start nicht alles gezeigt: n. Anzeige nicht gemeldet: n.» (PROPOSED; `cra` confirms, `uxa` form). The existing pgTAP of `pilot_kpis` stays green.
- [ ] **CGR-399 pgTAP:** an entry not shown at the start and not opened after is listed at her next visit as older (`missed`); already true since 1a, this test pins it for the closed section.

Negative and permission cases:
- [ ] No role gains a right; no write changes; `start_visit`, `record_look_back_opened` and the trigger `private.record_handover_shown` are unchanged (catalogue diff in the PR: none).
- [ ] If the new read fails, the page treats every entry not hers as unseen (the line shows the higher number; it never says «nothing new») and her tap records as today. Fails to the side of telling her more, never to «shown». e2e with route interception, or unit on the rule if the fixture cannot fail only this read; the report says which.

Staging (STAGING 3a): one path in `tests/staging-smoke/`: `pflegeNord` (synthetic) loads `/field`, a second synthetic member of her team adds a note to the same case in a second browser context, `pflegeNord` starts the visit, reads the line, taps, the line is gone. Whether the staging seed has a second member with write access to that case, and which existing path starts and cleans up a visit, is UNKNOWN; `eng` checks read-only at build. If not possible, the path covers the control and the tap, the two-person case runs in CI only, and the ready report names the limit. Morning window rules (SMK-MORNING) apply.

## Rules and their input class

- «Only her own opening counts as shown» and «what was not shown comes back at her next visit»: existing, ADR-271 and CGR-397 (part 1a). No new rule.
- «The section closes at the start; the line names what was not to be seen; no confirmation, the start is never held back»: `po` decision in the FIELD-DEGRADE-1 follow-up, after `uxa` and `cra`. Product and display rule, not clinical content: nothing is ranked or filtered.
- Which entries must reach her during the visit, and whether a visit may start without the look-back: **UNKNOWN**, Clinical Owner (D-27); not decided or assumed here.
- Words: PROPOSED; `cra` confirms.

## AI leverage

No AI. Whether an entry was on her screen is a fact the page already knows; it must be deterministic and checkable. Remove: a note that came in during her way to the client no longer waits days for her next visit; she reads it once, now, and it is not shown again later as «older» (less reading). Human decides: she chooses when to tap; nothing is held back.

## Integration (FE-136)

1. Views: `/field` (visit card, section «Seit deinem letzten Einsatz»); the key figure on the analytics page that reads `public.pilot_kpis` (only its note). `/team`, `/operations`, `/heim` unchanged.
2. Shared records: none written newly; `public.handover_shown` is read by the new function; written as today by the start trigger and `record_look_back_opened`.
3. Downstream: the key figure gets one more number beside it; billing, reports, signals unchanged.
4. Notifications and audit: none new. The record of what was shown is the audit of this step and stays as it is.
5. Deterministic rules: as above; RLS and grants of every existing object unchanged.
6. Staging path: as above.

## Technical design (for the ADR at build)

- **Why a read and not only the page memory:** `entriesSeen` is a ref in the card; a reload loses it. Without the read, the page after a reload would either say nothing (the line is lost, PS-329 stays) or name entries she did see (an untrue sentence). The read makes the line right after a reload and for a second device. A change of `public.field_since_last` itself would change its `RETURNS TABLE`, which `create or replace` cannot do (it needs `drop function`, which loses grants between the two statements and is not idempotent in the sense of TESTS 6); a separate read avoids that and keeps the hot read of window 75 (`57014` in `field_since_last`) unchanged.
- **New function** with its source file under `supabase/schema/functions/` from the first commit (`node scripts/fn-source.mjs`, STAB1 / TESTS 6), `create or replace`, `language sql stable security definer set search_path = ''`: guard `private.access_ended((select auth.uid()))` first, then her visits of `p_date` in `private.my_open_orgs()` / `private.my_open_teams()` (as `field_since_last`), then `public.handover_shown h where h.visit_id = v.id and h.nurse_id = auth.uid()` and `jsonb_array_elements(h.entries)`. Bounded by her visits of one day. Added to `src/lib/supabase/repeatable-reads.ts` and `database.types.ts`; read on `/field` as a side read beside `field_since_last`, with the FIELD-DEGRADE-1b rule (a failed side read does not take the day away).
- **Load:** at build, `explain` in CI on the seed; `handover_shown` has `handover_shown_nurse_case_idx (nurse_id, case_id, id)` and the unique index on `visit_event_id`; an index `(visit_id, nurse_id)` is added `if not exists` only if the plan needs it, and the report says so. Measured time on the CI seed in the report (measured, not estimated).
- **`pilot_kpis`:** changed only by a complete `create or replace` from its source file (TESTS 6); diff against the previous definition in the PR; the return type and every guard stay; one more count in `handover_counts` (`bool_and(h.all_shown)` over the start rows) and the changed note text.
- **Client:** the card keeps `entriesSeen` (start) and adds the ids reported by an opening after the start (from the existing `reportLookBackOpened` call, on an ok answer); the server pairs are merged in on every render. The line is a `<span>` under the summary title (`min-h-11` stays the tap target). The arrow: the same small element as «Zeiten ansehen und korrigieren», rotated with `group-open`.
- **Concurrency:** the read takes no lock. A note added between two reads shows at the next read (the existing 30 s signal read and `router.refresh` after the start). Two taps: `record_look_back_opened` already serialises them (`for update` on the start row) and stores each entry once. A tap whose answer is lost: the line goes on the screen, the server does not know; after a reload the line comes back, which is the safe side (the same rule as 1a).
- Migration idempotent (`create or replace function`, `create index if not exists`), grants and comment in the same file; historical migrations untouched; no `replace()` on a function body.

## Dependencies

- Starts after SAVED-SAID is reported ready (FE-170 order). File overlap with FIELD-DEGRADE-1-F1 in `field-client.tsx` (the keep helper) and with SIGNAL-READ-LIMIT if it touches the `/field` signal read: build on their merge or merge `recovery/main` in.
- No `po` product decision needed before the build beyond the approval: the form was decided in the FIELD-DEGRADE-1 follow-up. The questions below can be answered in the gate window.

## Gates and open questions before the build

- **`cra`:** confirm the two new sentences (line, older entry) and the words beside the key figure; confirm that a failed read of what was shown fails to «unseen» (the line may then name entries she did see before a reload). Is the number beside the figure enough for CGR-398, or should the figure itself count only starts with all entries shown (that would be a rule change and a new package)?
- **`uxa`:** line inside the summary or under it (`aria-describedby`); mark the new entries inside the opened list or not; one line at 320 px.
- **`aia`:** none required; the counter in AUT-406 («starts with unseen entries that were not opened during the visit, per team and month, target 0; never per person») is a later key figure, not this package, unless `po` adds it.
- Gates at merge: `cra`, `uxa` (as `po` set in the follow-up).

## Out of scope

- Leaving the section open at the start (rejected by `po`).
- Which entries must reach her during the visit; any ranking or filtering of entries (Clinical Owner, D-27).
- FIELD-DEGRADE-2 (door notes, notes, status notes, quality events, history of the safety alerts) and FIELD-DEGRADE-3.
- CGR-401 (start while the safety alerts are not loaded): UNKNOWN, Clinical Owner.
- A new key figure per AUT-406.

## Plan and estimate (estimate)

Order: red unit (rule, words) and red e2e (AUT-406, not loaded at start, reload) → red pgTAP (new read, CGR-398) → function with source file and catalogue tests → `pilot_kpis` from its source file → client line and arrow → staging path. 2 to 3 hourly runs after approval. Branch `feature/look-back-unseen`, one draft PR, `Writer:` line.

## PO record

- 2026-12-19 08:39 CET (`po`, scheduled run, signal (b) `aia` gate on #2833, followed by the merge of SIGNED-OUT-SAID): approved with the amendments above. Residual list for the merge: the acceptance criteria above and the amendments; findings after the gate window go to named follow-ups. AI label: no model; fixed rules on synthetic data.
- 2026-12-20 11:39 CET (`po`, scheduled run, signal (a) `Paket prüfbereit:` on #2871, head `475ad347`): gate window opened 11:41 ([7885174800](https://github.com/Ivica1984/navora-mvp/pull/2871#issuecomment-7885174800)); `uxa` clear 11:42 (line inside the `summary` right; accept the shift during the visit; arrow right; UXR-479 to UXR-481 met; UXR-503, UXR-504 low as follow-ups), `aia` clear 11:42 (F4: one read per render acceptable; growth into the AUT-419 measure, no follow-up of its own), `cra` clear 11:44 (words confirmed for the simulation; failed read counting to the safe side acceptable; CGR-398 met by the number beside the figure; Q1: keep the line and the recorded tap on completed and interrupted cards; whether reading only after the visit requires a step: UNKNOWN, Clinical Owner). Merged as `719d5eb7` ([record](https://github.com/Ivica1984/navora-mvp/pull/2871#issuecomment-7885240428)). Gate «Simulation, synthetic data»; not an acceptance. CGR-398, CGR-399 close. AI label: no model; fixed rules on synthetic data.
