---
id: TEAM-AUTOPLAN-3
title: Abwesenheit → neuer Vorschlag sofort (planning ahead inside the team, slice 2)
author: po
status: approved
updated: 2026-12-08
---

# TEAM-AUTOPLAN-3 — Abwesenheit → neuer Vorschlag sofort

**Contract by `po`, scheduled run 2026-12-08 08:39 Europe/Zurich; `approved`; synthetic data only; gate «Simulation, synthetic data».** Sixth package of block TEAM «Ganzer Team-Ablauf» (FE-153), second build slice of the AUTOPLAN order of TEAM-AUTOPLAN-0 (AUTOPLAN-1 → **AUTOPLAN-3** → AUTOPLAN-2 → AUTOPLAN-M). Written from `eng`'s contract input [`docs/engineering/TEAM-AUTOPLAN-3_CONTRACT_INPUT.md`](../../engineering/TEAM-AUTOPLAN-3_CONTRACT_INPUT.md) (§0–§10, PROPOSED; #2309, #2313), red probe [#2312](https://github.com/Ivica1984/navora-mvp/pull/2312) (pgTAP `224`, 4 of 14 red in CI run 48008670506 as `eng` reports) and `aia` review 154 (AUT-349 to AUT-351). The residual list below takes `eng`'s R1–R6 with the `po` decisions of this contract.

**When feature code starts (FE-138 (6), README rule 12):** after TEAM-HYDRATE (#2304) is merged; one package in build. `eng` confirms this contract by comment on its PR and may keep probe #2312 open (unmerged). No code dependency on the TEAM-AUTOPLAN-1 acceptance; its staging proof (R6, path 26) needs path 25 of TEAM-AUTOPLAN-1 and path 5 (ORDER-CAP) green in the first pass.

## Problem

IMPLEMENTED (contract input §0, code facts read by `eng` on `a8b10ee1` and `730b6dc2`; `po` read the contract, not the code): when a nurse records an absence, `record_absence` releases her planned visits from today on. PLAN2 counts a released visit as «untouched» and, at the next case edit or in the night run, hands it to the deputy **without any person deciding** (AUT-323, CGR-335; probe `224` red). A visit she had taken stays open instead. One act «ich bin abwesend» has three outcomes, one of them silent. The deputy may not know she has a new visit; the team does not see which visits still need a person.

## Users and journey step

Self-organised team and its nurses (`/team` absence form, `/team/tagesplan`, `/team/vorschlaege`, «Offen im Team», `/field` unchanged). Journey step Team Decision → Planning (short notice); outpatient column of Phase A, Testteam Basel on staging.

## Outcome

A nurse (or a colleague for her, ABS1) records an absence on `/team`. The page says at once how many visits were released. Seconds later it says for how many of them NAVORA made a named proposal and how many have none. On `/team/tagesplan` each proposal is a line with visit, proposed colleague and reason; a team member confirms, corrects or rejects it on the existing path. What nobody can take stays visible in «Offen im Team». No visit changes its responsible person without a person's confirmation (FE-039).

## Acceptance criteria (fixed residual list R1–R7)

- **R1 Red-first (TESTS 1, 6):** probe `224` (#2312) moves into the package PR: red on the base (released visit gets the deputy after (a) a case-trigger run and (b) a PLAN2/night run, one `regenerated` row), green on the head. Functions touched are re-created whole from their canonical files (`MANIFEST.json`, drift check, pgTAP 157).
- **R2 PLAN2 never sets a person on a released visit:** as `eng` §10: a narrow predicate («no responsible person **and** a `released` row exists»), used only at PLAN2's person writes in `generate_case_plan`; `plan_visit_untouched` unchanged, so a released visit of a closed case or switched-off series is still dropped (orphan guard, pgTAP). PLAN2 keeps maintaining slot, time and minutes of a released visit. A later `taken` or `returned` ends the state. A non-released untouched visit keeps primary/deputy exactly as today (guard). **Audit in the same rewrite (AUT-349 (a), AUT-324, AUT-329):** a `regenerated` row whose responsible person changes records the responsible person before and after; one pgTAP case (deputy changed on the case → the row shows both ids).
- **R3 Proposal right after the absence, failure-isolated:** the release stays inside `record_absence`'s transaction (the absence and the release never roll back because a proposer failed). The proposal is its own command after `ok`, from the same server action, for the **caller's** teams of the absence only (ABS1-N1), days **+1..+7**, through the existing writer of TEAM-AUTOPLAN-1 (mode `night`, PLAN3-15 team lock, switch and agent re-read, R5 lock order, idempotent per key, no 60-second guard). State row with trigger `absence` (check constraint changed by `drop … if exists` + `add`). HOW stays with `eng`.
- **R4 Safety net:** if the second command does not run (tab closed, network), the released visits stay open (R2) and the next night run proposes them; its state row carries the count. Nothing is silent. Other teams of the absent person get their lines in the same night.
- **R5 Withdrawal closes stale lines (po decision 2):** when `change_absence` returns released visits to the nurse (IMPLEMENTED path, `returned`), it closes the absence-triggered open lines of exactly those visits in the same transaction. These closures are not counted as team requests or team corrections (AUT-345). One pgTAP case: absence → lines → withdrawal → no open line for a returned visit; the returned visit is the nurse's again.
- **R6 View (390 px and desktop):** `/team` absence result in two states: «N Einsätze freigegeben» at once, then «Vorschlag erstellt für M, K ohne Vorschlag» with a link to `/team/tagesplan`; a failed or not-run proposal says so in words and names the night as the next try (no silent spinner). The week strip of TEAM-AUTOPLAN-1 shows the new lines; its state line names the trigger («nach Abwesenheit, hh:mm»), no person name. Wording by `uxa` at the gate; `eng` proposes it in the PR.
- **R7 Tests and staging:** tests per CI job as contract input §4 (incl. the two `scripts/db-concurrency/` cases: R3 vs. `plan_night` on one team without `40P01` and one live line per visit; `record_absence` vs. a case-trigger PLAN2 on one case, released visit never ends with the deputy); `ci` green on the head; after the merge: `staging` job applies the migrations to `navora-staging`, `staging-smoke` incl. new **path 26** (contract input §5, no residue) green in the first pass; `ci-repeat` 10/10 (`db`, `e2e`).

Negative cases (each red-first or as a guard): a team with the proposal switch off gets no line and its released visits stay open, no deputy fallback (po decision 3, `cra` gate question); agent stopped → no ledger row and an `agent_stopped` row; a non-member, a client account and a member with ended access (LEAVE1) cannot run R3 (`42501`) and read nothing; a take visit is never released and never a line (BK-E1B-A unchanged); a line is never applied without a confirmation; a released visit of **today** (day 0) gets no named line in this slice and stays in «Offen im Team» (po decision 1).

## PO decisions (WHAT and WHEN; HOW stays with `eng`)

Answers to the open questions of contract input §8 and §10 that are `po`'s; nothing clinical is decided here.

1. **Day 0 (today): no named proposal in this slice.** The block rule (FE-070 (2)) says to cut smaller while a clinical question is open; whether a same-day released visit may get a named line is `cra`'s question (contract §8, `aia` review 140). With R2 a released visit of today is no longer silently re-assigned; it stays open and visible in «Offen im Team», where a colleague can take it in one tap (TEAM-2). `cra` is asked at this package's gate window; a later slice may add day 0 if `cra` says so.
2. **Days +8..+28: stay open until they enter the 7-day window; the night run proposes them then** (R4). Reason: proposing the whole span now writes lines that later nights close and re-write; that is noise for the team (AUT-350, AUT-345). Withdrawal: **yes, close the stale absence lines in `change_absence`** (R5), so the team never sees a line it cannot confirm; `uxa` owns only the wording.
3. **Switch off → released visits stay open, no silent deputy fallback.** From the product side this is the intended outcome (visible is better than silent; the one-tap take exists). Because it is stricter than today for a team that switched proposals off, `cra` is asked at the gate whether it is acceptable for the simulation; a `cra` «not clear» on this point is a substantial safety question and is handled under FE-089 (3).
4. **Hand assignment after a release (eng §10 remaining limit; AUT-349 (b), «R2-b»): not in this slice; named known limit** for the gate «Simulation, synthetic data» and follow-up **TEAM-AUTOPLAN-3-F1** (the hand-assignment path logs `taken`, so PLAN2 keeps the hand choice). Reason: it is pre-existing behaviour for every untouched visit, not new with R2, and the slice stays one behaviour change. Before «released for real persons and data» it must be closed or ruled acceptable by `cra`.
5. **Trigger on proposal rows (AUT-351): follow-up TEAM-AUTOPLAN-3-F2**, not a residual item; the state row's trigger `absence` is enough for this slice.

## Rules and their input class

No clinical content rule is added. R2 changes *when PLAN2 may set a person* (a planning rule): never on a released visit. ABS1 (release), PLAN3, QUAL1 (PROPOSED, CGR-149 fail-safe), LEAVE1 unchanged. Day 0 is not proposed (decision 1).

## AI leverage

1. Remove: the phone round after an absence for the visits the deputy or a free colleague can take; the separate «Vorschlag anfordern». 2. Rules: ABS1, PLAN2 (changed as R2), PLAN3, QUAL1 (PROPOSED), LEAVE1 decide, deterministically. 3. Monitor: state row per run with trigger `absence`; AIG1 stop of `plan3_day_proposal` is the kill switch; the night run is the safety net (R4). 4. AI prepares: none; `plan3_day_proposal` stays a fixed-rule proposer (version bump), no model. 5.–7. A team member reviews and confirms each line. Administrative step removed: phone round per absence (baseline UNKNOWN; measure: share of released visits with a confirmed proposal within 24 h per team, contract §7). Gate «Simulation, synthetic data»; D-35 rule A unchanged.

## Integration (FE-136)

As contract input §3: views `/team` (absence result), `/team/tagesplan` (lines, state line), `/team/vorschlaege` (ledger shows absence-triggered lines with the recording person as actor), `/field` unchanged, «Offen im Team» shows the true remainder, `/heim` untouched. Shared records: `care_visits.responsible_user_id` (written only by the confirm and by PLAN2 for non-released visits), `visit_plan_changes`, `absence_releases`, `ai_suggestions`, `day_plan_lines`, `day_plan_line_closures`, `team_plan_night_runs`. Downstream: confirm → `taken`; COVER1 receives only what stays open; `change_absence` as R5. Notifications: none (as AUTOPLAN-1). Database re-checks at confirm unchanged. Staging path 26.

## Out of scope

Day 0 named proposals (decision 1); proposing days +8..+28 at once (decision 2); TEAM-AUTOPLAN-3-F1 (hand assignment logs `taken`); TEAM-AUTOPLAN-3-F2 (trigger per proposal row); cross-team cover (D-3); push or e-mail; AUTOPLAN-2 (travel ranking); AUTOPLAN-M; any change to the confirm path.

## Constraints and references

Contract input (§0–§10), probe #2312, `aia` review 154; ADR-249; TEAM-AUTOPLAN-0 (order), TEAM-AUTOPLAN-1 (writer, night run, path 25); FE-039, FE-070, FE-089, FE-136, FE-138 (6), FE-153; AIG1; AUT-319, AUT-323, AUT-324, AUT-329, AUT-345, AUT-349 to AUT-351; CGR-149, CGR-335; ABS1, ABS1-N1, PLAN3-15, LEAVE1, QUAL1-10; ADR-190 (migrations only through the `staging` job); README rule 12.

## Reviews

Gate window on the ready head (FE-097): **`cra`** (R2 including the orphan guard and the audit columns; decision 1 day 0 and decision 3 switch off; the known limit of decision 4; AUT-323/CGR-335 closure), **`uxa`** (R6 two-state result and state line wording at 390 px and desktop; R5 wording), **`aia`** (agent version bump, kill switch, R4 safety net, AI label). `lca` not needed (no tariff, contract or privacy rule changed; no new personal field; the state row holds no person).

## Vision check (FE-070 (7), short)

Serves values 2, 1, 4, 5: continuity is protected because a released visit gets a named colleague within seconds instead of a silent deputy or an open gap; the team decides without a dispatcher; the phone round disappears. No hierarchy, no money flow, no model. ESTIMATE (`eng`): 4–5 hourly runs.

## Open questions for engineering

1. Can R3 show its result without the page waiting (two states), and what does the R3 command cost on the throttled staging database (STG-DB-57014)? Measured value in the ready report.
2. Does R5 need its own lock-order proof in `scripts/db-concurrency/` (`change_absence` vs. R3 on the same visits)? `po` expects yes, unless `eng` shows why the order cannot invert.

## PO status

**2026-12-08 08:39 Europe/Zurich:** `approved`. Feature code starts after TEAM-HYDRATE (#2304) is merged. `eng` confirms the contract by comment on its PR. PO did not run tests locally.
