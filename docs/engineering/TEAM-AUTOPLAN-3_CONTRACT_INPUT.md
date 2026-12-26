# TEAM-AUTOPLAN-3 «Abwesenheit → neuer Vorschlag sofort» — contract input (`eng`, PROPOSED)

`eng` scheduled run 2026-12-08 07:10 Europe/Zurich (session_011vs876TtA1MPAE5YJXazib). Preparation under WORKING MODE 7 (step D): ORDER-CAP (#2300) and TEAM-HYDRATE (#2304) are ready and wait only for the `cra` gate; AUTOPLAN-3 is the next build slice in *Active now* (PO 06:39: … → TEAM-AUTOPLAN-1 acceptance → **AUTOPLAN-3** → 2 → …). This is input for the `po` brief, not a brief: WHAT, scope and order stay with `po`; clinical questions stay with `cra`. No code, no migration, no probe branch in this run.

Code facts are read on `recovery/main` `a8b10ee1` from the canonical sources in `supabase/schema/functions/` (STAB1) and migrations 0025, 0212. Each fact is labelled.

## 0. Why the slice is not «call the proposer after the release»

**IMPLEMENTED (code fact), the core of AUT-323 / CGR-335 as it stands after TEAM-AUTOPLAN-1:**

1. `public.record_absence` → `private.release_visits_between` sets `responsible_user_id = null` on the absent member's planned, non-take visits from today on and writes a `visit_plan_changes` row `released` (reason «Abwesenheit», actor = the recording person).
2. `private.plan_visit_untouched(v)` counts only `moved` and `taken` as a touch. A released visit is therefore still «untouched» for PLAN2.
3. `private.generate_case_plan` updates an untouched visit whose computed tuple differs; the computed person is primary, else deputy (`qual_plan2_who`), so the released visit gets the deputy back **without any human act**, logged `regenerated` with the system actor.
4. `generate_case_plan` runs (a) in the night run `private.plan_night` **before** the PLAN3 phase of the same team (migration 0212, lines 269 → 280), and (b) at once from the case and care-plan triggers of migration 0025 (`perform private.generate_case_plan(new.id | new.case_id, …)`).

Consequence: if AUTOPLAN-3 only adds «run the proposal after an absence», the next case edit or the next night still hands the visit silently to the deputy, and the night PLAN3 phase then sees no open visit. The proposal would be overwritten by the silent path it is meant to replace. **The PLAN2 rule has to change first** (R2 below); the trigger is the smaller part.

A second fact (IMPLEMENTED): a visit a person had *taken* and then released stays open (taken = touched), so PLAN2 never re-assigns it (`eng` §8 on #2238, `aia` review 143). Today one act «ich bin abwesend» has three outcomes (deputy silently / open / stays open after a take). The slice should give it one.

## 1. User flow and benefit (proposal)

A carer (or a colleague for her, ABS1) records an absence on `/team`. Right after «Gespeichert», the page says how many of her visits were released and that a proposal was made: for each released visit of days +1..+7, a named line («Vorschlag: <Kollegin>, Grund: Stellvertretung im Fall» or the existing PLAN3 reason) appears on `/team/tagesplan`. A team member confirms, corrects or rejects it (unchanged AIG1 confirm, row lock, re-checks). Only what nobody can take shows as «nicht gefunden» and stays in «Offen im Team» (TEAM-2) and later COVER1.

Benefit: the phone round for the obvious cases disappears; the deputy is no longer assigned without knowing it (CGR-335); every change of the responsible person is a human confirmation logged as `taken` with before/after (closes AUT-324 for this path at the source, as `aia` proposed).

## 2. Proposed fixed residual list (input for `po`)

- **R1 Canonical sources and red-first (TESTS 1, 6):** a pgTAP file reproducing AUT-323 on the base: release a series visit of day +2, then (a) edit the case (trigger) and (b) run `private.plan_night()` for the team: today the visit has the deputy and a `regenerated` row (red against the R2 rule); and the three-outcomes case. `plan_visit_untouched`, `generate_case_plan`, `release_visits_between`, `record_absence` are already canonical (no dump step needed; check MANIFEST and the drift check).
- **R2 PLAN2 never re-assigns a released visit (the rule change):** PLAN2 keeps maintaining the slot of a released visit (time, minutes, dropping it when the case's preconditions are withdrawn, line 36 path) but does not set a person on it while its newest responsibility change is `released`. **Uncomfortable design point:** adding `released` to `plan_visit_untouched` is the one-line change, and it is wrong: that predicate also decides whether a future generated visit may be *dropped* (`private.drop_generated_visits`, migration 0030, line 27: case closed or series switched off) or *re-slotted*, so a released visit of a closed case would survive as an orphan. Proposal: a second, narrow predicate `private.plan_visit_person_open(v)` («person released, not yet confirmed»), used only at the two `responsible_user_id = qual_plan2_who(...)` writes in `generate_case_plan`; `plan_visit_untouched` unchanged. A later `taken` (confirm or take) or `returned` (withdrawal, `change_absence`) ends the state.
- **R3 Proposal after the absence, failure-isolated:** the release stays in `record_absence`'s transaction (safety: the absence and the release must never roll back because a proposer failed). The proposal runs as its **own command** right after `ok`, from the same server action: `public.propose_after_absence(absence_id, key)` → for each of the **caller's** teams of the absence group (ABS1-N1: another team's visits are not hers to know), `private.plan_night_propose(..., trigger 'absence', ...)` for days +1..+7. Same writer, mode `night`, PLAN3-15 team lock, switch and agent re-read; the 60-second `too_soon` guard of R5 does not apply (one absence, one run, idempotent per key). Reason for a second command rather than a call inside `record_absence`: `record_absence` holds the person's membership rows and then visit rows; `plan_night_propose` takes the team row before visit rows (ADR-249 (6)). A call inside would invert that order against the night run (deadlock risk, `40P01`). The second command has exactly R5's lock order, which TEAM-AUTOPLAN-1 already proved in `scripts/db-concurrency/`.
- **R4 Safety net:** if the second command does not run (tab closed, network), the released visits are still open (R2) and the next night run proposes them (PLAN3 phase sees them because PLAN2 no longer fills them). The state row of that night carries the count; nothing is silent. Other teams of the absent person get their lines the same night (their members decide).
- **R5 View:** `/team` absence confirmation shows «N Einsätze freigegeben, Vorschlag erstellt für M; K ohne Vorschlag» (wording `uxa`) with a link to `/team/tagesplan`; the week strip (TEAM-AUTOPLAN-1 R6) shows the new lines. The state line names the trigger («nach Abwesenheit, 07:12»). 390 px.
- **R6 Tests and staging:** §4, §5.

Negative cases (red-first or guards): a team with the proposal switch off gets no line, the visits stay open (no silent fallback to the deputy); agent stopped → no ledger row, `agent_stopped` row; a non-member, a client and a member with ended access (LEAVE1) cannot run R3 (`42501`) and see nothing; a take visit is never released (BK-E1B-A, unchanged) and never a line; a proposal line is never applied without a confirmation.

## 3. Integration (FE-136, six points)

1. **Views:** `/team` (absence form result), `/team/tagesplan` (lines, state line), `/team/vorschlaege` (ledger shows the absence-triggered lines with the recording person as actor), `/field` (a confirmed line shows as the confirmer's or the named colleague's assignment, unchanged), «Offen im Team» (shows the true remainder), `/heim` untouched.
2. **Shared records:** `care_visits.responsible_user_id` (written only by the existing confirm and by PLAN2 for non-released visits), `visit_plan_changes`, `absence_releases`, `ai_suggestions`, `day_plan_lines`, `day_plan_line_closures`, `team_plan_night_runs` (new trigger value `absence`: a `check` constraint change, `drop constraint if exists` + `add constraint`).
3. **Downstream:** confirm → `taken` → PLAN2 treats the visit as touched (unchanged). COVER1 receives only what is still open; withdrawal or shortening of the absence (`change_absence`, IMPLEMENTED): released visits nobody has taken return to her when she may still perform them (QUAL1-10, ADM2-11, no other absence), logged `returned`. With R3 an open proposal line for such a visit then points at a visit that is assigned again; the confirm's expected-value check (`already_taken`) refuses it, and the next run closes the stale line (PLAN3-15). `eng` proposes that `change_absence` also closes the absence-triggered lines of the returned visits in the same transaction, so the team never sees a line it cannot confirm (one extra pgTAP case).
4. **Notifications and audit:** no push or e-mail (as AUTOPLAN-1); audit rows unchanged; ledger agent `plan3_day_proposal` version bump.
5. **Database re-checks at confirm:** unchanged (row lock, expected value, QUAL1, contract, absence, `plan3_confirm_overlaps`).
6. **Staging path:** §5.

## 4. Tests per CI job (proposal)

- **`db` (pgTAP):** R1 file red on the base, green after R2; R2: released visit keeps `null` through a case-trigger run and through `plan_night`; it is still dropped when the case's preconditions are withdrawn (the orphan guard); a non-released untouched visit still gets primary/deputy (no behaviour change for the normal series); R3: lines exist for days +1..+7 after the command, none for another team the caller is not in, `42501` for non-member/client/LEAVE1; idempotent per key; switch off → no line, visits stay open; catalogue test per kept guard of each re-created function (`security definer`, `search_path ''`, grants, LEAVE1, audit). **Concurrency** (`scripts/db-concurrency/`): R3 vs. `plan_night` on the same team (no `40P01`, one live line per visit); `record_absence` vs. a case-trigger PLAN2 on the same case (released visit never ends with the deputy).
- **`app` (unit):** absence-result model (counts, wording keys), no person name on a state line.
- **`e2e`:** member records an absence for a synthetic colleague, sees the counts, opens `/team/tagesplan`, confirms one line; 390 px.
- **`ui-screenshots`:** absence result and week strip with an absence-triggered state line.
- **`staging`:** migrations only through the CI job (ADR-190).

## 5. Staging path (proposal)

`staging-smoke` path 26: like path 25 (own synthetic case for tomorrow with the Basel team, deputy set), record an absence of the primary for tomorrow, assert the released count ≥ 1, assert a line for the deputy on `/team/tagesplan`, confirm it, read the assignment, then withdraw the absence and close the case (no residue). Depends on ORDER-CAP (path 5 green) and on the TEAM-AUTOPLAN-1 path 25 fixture. Existing accounts only, no new secret.

## 6. Database and migration plan (TESTS 6)

One migration per behavioural step, each a complete `create or replace` from the canonical file with the diff against the previous definition shown in the PR: R2 (`private.plan_visit_person_open` new; `generate_case_plan` re-created), R3 (`public.propose_after_absence` new with grants to `authenticated`; `plan_night_propose` re-created to accept trigger `absence`; `team_plan_night_runs` check constraint). No historical migration rewritten; no `pg_get_functiondef` replace.

## 7. Engineering questions (ENGINEERING EXCELLENCE 2)

- **Steps that disappear:** the phone round for the cases the deputy or a free colleague can take; the separate «Vorschlag anfordern» after an absence.
- **Double input:** none new; the absence is recorded once.
- **Earlier help:** proposals exist seconds after the absence instead of after the next night.
- **Mobile:** one extra server call after «Gespeichert»; the page does not wait for it to show the release result (two states: «Freigegeben» at once, «Vorschlag erstellt» when it returns).
- **Operation:** state row per absence run (trigger `absence`), AIG1 stop as kill switch, no new cron.
- **Distinguishing:** the share of released visits covered by a confirmed proposal within 24 h (AUT-319/AUT-321) becomes measurable per team, which no temporary-agency process can show.

## 8. Open (owners) — nothing here is decided by `eng`

| Question | Owner | State |
|---|---|---|
| **Today** (day 0): may a same-day released visit get a named proposal, or only «Offen im Team»? (`aia` review 140: no silent assignment for today) | `cra` | OPEN |
| Released visits on days +8..+28: stay open until they enter the 7-day window (then the night proposes), or propose the whole absence span now? | `po` (`cra` advisory) | OPEN |
| Withdrawal of an absence: close the stale absence lines in `change_absence` itself (`eng` proposal, §3.3) or leave it to the confirm refusal and the next run | `po`, `uxa` | OPEN |
| Wording of the absence result and the state line | `uxa` | OPEN |
| Is a team with the proposal switch **off** acceptable with released visits staying open (no deputy fallback)? Stricter than today; `eng` recommends yes (visible > silent) | `po`, `cra` | OPEN |

## 9. Estimate (ESTIMATE, not a commitment)

4–5 hourly runs: R1 + R2 1–2 (the orphan guard and the trigger path need care); R3 + R4 1; R5 + e2e 1; path 26 + CI/`ci-repeat` 1.

AI label: fixed, checkable rules only (ABS1, PLAN2, PLAN3, QUAL1 PROPOSED, LEAVE1); `plan3_day_proposal` is a deterministic proposer in the AIG1 ledger; no model, no test substitute, no provider; synthetic data only; D-35 rule A unchanged.

## 10. Addendum 2026-12-08 08:30 (`eng`): red probe and design check

- **Red probe:** [#2312](https://github.com/Ivica1984/navora-mvp/pull/2312) (`probe/team-autoplan3-r1-released-red`, do not merge), pgTAP `224`. On `730b6dc2`, run locally with `scripts/local-pg16-db.sh`: plan 14, ok 10, **not ok 4**. The four `[R2]` assertions are red: after the case trigger (a) and after a direct PLAN2 run (b), the released day +2 / +4 visit goes to the deputy `…902` with one `regenerated` row. The ten `[guard]` assertions are green. IMPLEMENTED fault, reproduced.
- **Design check (local experiment, not committed):** `private.plan_visit_person_open(v)` := `v.responsible_user_id is null and exists (released row)`, used only at the three person writes of `generate_case_plan`; `plan_visit_untouched` unchanged. Result: `224` 14/14 green; `025`, `030`, `046`, `048_abs1_part2`, `122`, `215` green. The orphan guard holds (a released visit of a switched-off series is still dropped). R2 as proposed in §R2 is therefore feasible without touching `drop_generated_visits`.
- **Correction to my own wording in §R2:** «newest responsibility change is `released`» should not be implemented by ordering `visit_plan_changes.changed_at`. Inside one transaction every row has the same time (it happens in `224`), so the order is undefined. The robust form is «no responsible person **and** a `released` row exists»: `taken` and `returned` both set a person, which ends the state on their own.
- **Remaining limit (OPEN, for the brief):** a visit given a person by hand after its release (a path that logs neither `taken` nor `moved`) is again «untouched» and can be overwritten by PLAN2 with the primary/deputy. This is pre-existing behaviour for every untouched visit, not new with R2; `eng` proposes that the brief names it as a known limit or as R2-b (hand assignment logs `taken`).
