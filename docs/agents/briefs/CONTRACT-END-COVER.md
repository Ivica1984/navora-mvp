---
id: CONTRACT-END-COVER
title: A shift does not stay «gedeckt» past the carer's recorded contract end
author: po (from aia finding AUT-389, cra answer and eng contract input on #2626)
status: approved
updated: 2026-12-15
---

# CONTRACT-END-COVER: a shift does not stay «gedeckt» past the carer's recorded contract end

Approved by `po` 2026-12-15 12:42 CET on [#2626](https://github.com/Ivica1984/navora-mvp/issues/2626). **The build starts after the one TEAM hand-over (FE-166 (c)), not before.** It is not a condition of the TEAM acceptance; it is required before real persons (`cra`, S1). Gate reached: «Simulation, synthetic data» only. Estimate by `eng`: 2 to 3 runs.

## Problem

A carer took a shift. Then the administration records a contract end **before** that shift. The client still reads «gedeckt», nobody is told, and no other team can take the shift. The system first raises an exception one hour before the start. The take rule asks whether her access has ended now, never whether the shift date lies inside her contract.

Evidence: red probe [#2634](https://github.com/Ivica1984/navora-mvp/pull/2634), 9 of 27 pgTAP cases red as intended (`eng` report). How often this happens in real teams is UNKNOWN.

## Users and journey step

Client, carer, other teams, administration; step «Übernahme» and planning.

## Outcome

The gap shows on the day the contract end is recorded. Another team can take the shift days earlier instead of an hour before it starts.

## Acceptance criteria

- [ ] **Eligibility:** a carer is not eligible for an order if the date of any visit block lies outside her recorded contract. This uses the existing rule `private.adm2_in_contract`. A refused take gives a readable reason, for herself and when a colleague names her; `outside_contract` never reaches the screen as an unexplained error.
- [ ] **Release:** recording or moving a contract end releases the affected takes in the same command and opens a new round. Another eligible team can take the shift (probe cases green).
- [ ] **Confirmation in the database.** If shifts are affected, the command saves nothing and returns the affected shifts. It saves only when the administrator confirms exactly that list. If the list has changed since, it returns the new list and asks again. With no shift affected there is no extra step.
- [ ] The list shows date and time of each shift and nothing about the client's care. Only a person who may record the contract end can read it.
- [ ] **The administrator is told:** result and notice name the released shifts too, not only the visits released the old way.
- [ ] **The carer reads the true reason** on her own card (decision below), never «du hast zur gleichen Zeit einen anderen Einsatz».
- [ ] **Nobody else learns the reason.** Client and other teams read only that the offer runs again. Negative test: no other role can read the new reason code, on the screen or by a direct read.
- [ ] A shift on or before the end date stays taken. Removing the end, or moving it later, releases nothing.
- [ ] A split shift checks the date of each block, also past midnight.
- [ ] A take whose visit is under way is never released (CGR-244).
- [ ] **Takes that exist before the rule** (AUT-390, added by `po` 2026-12-15 14:39): the delivery runs the existing `recheck_member_takes` once for each member with a recorded contract end. Test: a take and a contract end that both exist before the rule; after delivery the take is released and another team can take the shift. A visit under way stays untouched, as above.
- [ ] If the command refuses with `has_planned_visits`, that refusal comes before the list of affected shifts. Nobody confirms a list that then cannot be saved.
- [ ] Two sessions: recording the end against a take of the same carer, in both orders. No live take outside the contract afterwards, no deadlock.
- [ ] pgTAP 160 to 162 keep testing the safety net by another path; none of their assertions is removed.
- [ ] No measurable extra cost per eligibility check; the contract is read once per member and call (FIELD-57014d).

## Decisions of `po`

1. **May the carer's card name the contract end? Yes.** It is her own date, and she can already read it (`my_contract_end`). `eng`'s proposal «Die Übernahme gilt nicht mehr: die Schicht liegt nach deinem Vertragsende.» is the starting text; `uxa` decides the final words at the gate.
2. **Restored access with an old contract end still recorded: she stays not eligible** until the end is removed or moved. `plan_visit` already behaves this way. The refusal must say why.

## Rules and their input class

«The shift date lies inside the recorded contract»: *visit/schedule fact*. An existing rule (ADM2-11), applied to one more path. No clinical content.

**UNKNOWN, not built:** a night shift that **starts** on the last contract day. Today's behaviour stays unchanged. The question is for `clinical` and `lca`; it is open before real persons.

## AI leverage

1. Remove: the search by phone an hour before the start.
2. Rules: contract date against shift date.
3. Monitor: checked when the contract end is recorded, not at the start of the shift.
4. AI prepares: none; a date comparison needs no model.
5. to 7. The administrator reviews the list and confirms.

Synthetic data only.

## Integration (FE-136)

1. Views: `/admin` (contract end dialog), `/field` (her card), `/team` (refusal text, offer runs again). Client order view: existing status, no new text. Home plan: unchanged.
2. Records: `member_contract_events`, `order_takes`, the take's visits. No new copy of planning data.
3. Downstream: existing release and new broadcast.
4. Audit: the existing records of release and contract end. Notification: none beyond the screens, as today.
5. Protection: the database checks eligibility on every take and every release.
6. Staging path: one new smoke path: take a shift, record the contract end, read the list, confirm, another team takes the shift; then clean up.

## Gates

`cra` and `uxa`, one shared window after `Paket prüfbereit:` (FE-089 (2)). `lca` only if the negative test on the reason code cannot be met.

## Out of scope

- The night shift on the last contract day (see above).
- A general re-check when a contract end date passes or a new qualification matrix version arrives.
- Covered visits (`covered_by`), unless the probe shows the same fault there: then report, do not build.

Way back: the previous function bodies and removal of the trigger.

## PO amendment 2026-12-15 22:39 (answers to `eng` on [#2655](https://github.com/Ivica1984/navora-mvp/pull/2655))

1. **Build order:** the build runs now, before the TEAM hand-over (FE-169). This replaces «The build starts after the one TEAM hand-over» above. The merge does not wait for the hand-over either: it is a part-merge, not an acceptance, once both gates are `clear` and `PO_MERGE_PROCESS.md` §4 holds.
2. **Staging path (Integration, point 6): not a merge condition.** The path needs an administrator of Testorganisation S, and staging has none. This is a known limit with the named follow-up **STG-CEC-ADMIN**: create the account, then add the path in its own PR. Until that path has run green on staging, the package is «merged, not delivered» (FE-138), and nobody calls the flow verified on staging. The path joins `full=yes` only once its account works, so it cannot hold up R6. Before the founder is asked for anything, `eng` writes down the exact steps, including how the account is created without a public password.
3. **Contract read once per member and call:** the criterion stays the aim. The figure of about 0.05 ms per read does not show what `/team` pays, because the number of reads grows with offers times members. The ready report therefore states, for the team's offer list at a data volume like staging's, the number of reads and the time before and after. If the added time is at most 5 % of that read, `po` accepts the deviation. Otherwise the contract is read once per member and call before the gates start. (5 % is a product limit set by `po`, not a clinical rule.)
4. **Lock crossing with «Ich kann nicht»:** goes to `TAP-LOCK-ORDER` as a second pair (order row and person), not into this PR. `eng` found no half-saved state and a retry works; the criterion «no deadlock» covers a take, and that holds. `cra` sees this at the gate.
5. **Evening skips:** `bk-f-invoice` and `durchgang-ambulant` must run green, not skipped, on the head named in the ready report.
6. **For `uxa` at the gate:** the card would say «nach deinem Vertragsende» also for a contract that **starts** after the shift. By `eng`'s code reading no command can cause this today.

The other criteria and the gates (`cra`, `uxa`) are unchanged.

## PO amendment 2026-12-15 23:39 (offer list: the check on taken shifts; answer to `eng` on [#2655](https://github.com/Ivica1984/navora-mvp/pull/2655#issuecomment-7752159257))

**Decision: yes.** This PR may also leave out the check «could the signed-in person take this shift» (`caller_free` in `team_order_offers`) for shifts her team already holds. This replaces point 3 of the 22:39 amendment: reading the contract once per member and call is no longer required here.

Reason: `eng` measured +6.8 % on the offer list, above the 5 % limit, and 643 of 685 checks are for shifts already taken. `po` read the code on `recovery/main`: `teamOfferView` returns before it uses `caller_free` on a taken or released row, and no other file in `src/` reads the field. The measurement itself is from `eng` (local, synthetic); `po` did not repeat it.

Conditions:
1. **Only this one value changes.** For a taken row the function returns «not checked» (empty, `null`), never «no»: an unchecked answer must not read as a refusal. Open and released rows stay as they are.
2. **No protection is removed.** `take_order`, the candidate list, the release check (`recheck_member_takes`) and the rules of `order_member_step_on` stay untouched by this change.
3. **Tests:** the new expectation in pgTAP 230 test 11 names the reason. Where 180, 234 or 236 compare with an old function, only `caller_free` on taken rows may be left out of the comparison; every other value and every open row stay compared. One test proves that a taken row is «not checked» and that an open row still says both «free» and «not free».
4. **Figure in the ready report:** the whole list, before the package against the final head, same data. Accepted if the final head is not slower than before the package. The added cost per open offer is named too, because a real team has few taken shifts and gains less.
5. **For `cra` at the gate:** the changed expectation is listed as its own review question.

The staging effect is UNKNOWN until a smoke has run; the change is no proof that R6 turns green.

**STG-CEC-ADMIN:** the steps in `docs/engineering/STG-CEC-ADMIN_STEPS.md` are accepted as the plan: two accounts, created only if the secret exists, and `pflegebs.test` never gets a contract end. `po` asks the founder for the secret only after this PR and the account script are merged.

## PO amendment 2026-12-16 03:39 (gate window)

1. **Window open** for `cra` and `uxa` on `82814e42` ([comment](https://github.com/Ivica1984/navora-mvp/pull/2655#issuecomment-7757233722)). The residual list is fixed from here on.
2. **Offer list:** condition 4 of the 23:39 amendment is met. On staging-like data the list takes 52 instead of 613 ms (`eng`, local, synthetic). 3 to 4 % more with only open offers is accepted.
3. **Contract end lost when it crosses the carer's own tap:** known limit, repaired in [`TAP-LOCK-ORDER`](TAP-LOCK-ORDER.md). Nothing is half saved.

## Merge and follow-ups 2026-12-16 03:48 (`po`)

**Merged** at head `82814e42` → `065c97fa` ([record](https://github.com/Ivica1984/navora-mvp/pull/2655#issuecomment-7757369846)). `cra-gate` and `uxa-gate` `clear`, «Simulation, synthetic data». Not accepted, and «merged, not delivered» until STG-CEC-ADMIN has run green. After `uxa` reported UXR-437, `po` asked `cra` again before the merge; `cra` kept `clear`.

| Finding | Placed in | Needed before real persons |
|---|---|---|
| CGR-366 with UXR-437: «Vertrag erfassen» for a person who already works here releases her shifts without asking or telling anyone | `CONTRACT-SECOND-TEAM` (below) | yes (S1) |
| CGR-364: when a contract end is removed, the notice does not name a shift released by it | same package, same dialog | yes (S2) |
| CGR-365: a shift kept because it is under way is not named | same package | no (S3) |
| UXR-438, UXR-439, UXR-440: one phrase, «Abbrechen» keeps date and focus, list linked for screen readers | same package | no (low) |

**CONTRACT-SECOND-TEAM (placed after TAP-LOCK-ORDER, not approved).** Today a person who works in one team and joins a second team of the same organisation gets a second contract entry. It replaces the first one, and with a future start date she loses her whole access until that day (older fault, found by `cra`; `po` confirmed both by code reading, migrations 0091 and 0092).

- **Direction of `po`:** joining a second team should not touch an existing contract. The entry then asks only for what is missing, and the cause of the released shifts disappears instead of getting a further confirmation step.
- **OPEN, first question to `lca`:** may one person hold a second contract with the same organisation, with other dates? `po` does not assume an answer. Until then no brief is approved. `eng` may prepare a red test, unmerged.
- **Until it is merged:** «Vertrag erfassen» is not used for people who already work here, in demonstrations or on staging paths.

## Post-merge check 2026-12-16 04:39 (`po`)

`po` ran no test; the evidence is the raw job logs of CI on the merge commit `065c97fa`.

| Check | Result | Evidence |
|---|---|---|
| `ci` on the merge commit | green | [49704664054](https://github.com/Ivica1984/navora-mvp/actions/runs/49704664054): `app` 3193 unit tests, `db` 236 files and 10388 tests, `e2e` 353 passed (`contract-end-cover.spec.ts` among them), `ui-screenshots` 25 |
| Migration 0232 on `navora-staging` | applied | `staging` job 153118198928 |
| App on Render | `641503ca`, contains `065c97fa`; app and database both on 0232 | `staging-version` 49705450831; deploy id reported by `eng` |
| First smoke | red in path 12, host stall; the ten paths before it green | `staging-smoke` 49704664105 |
| Flow run on staging | **no** | Testorganisation S has no administrator (STG-CEC-ADMIN, #2667) |

**State: merged, not delivered.** Delivered only once the contract-end path has run green on staging. Found by `eng`: the admission switch of Testorganisation S is off on staging, and a contract end is refused while it is off. The path switches it on in the app first, as the administrator. `po` agrees: it stays an audited act and out of the account script.

## Addition to CONTRACT-SECOND-TEAM, 2026-12-16 05:39 run (`po`)

The package also takes CGR-367 (c): «Vertrag erfassen» for an existing member can be lost, or her tap, when both happen at the same moment. `record_member_contract` then takes the locks through the helper of TAP-LOCK-ORDER after its permission check. Test with both outcomes. The package stays placed, not approved.

## STG-CEC-ADMIN, 2026-12-16 06:39 run (`po`)

The account script is merged (#2667, `9ac5beb2` → `d1947ab4`, [record](https://github.com/Ivica1984/navora-mvp/pull/2667#issuecomment-7760606085)). No account exists yet. Order from here: the founder sets the secret `STAGING_SMOKE_PW_ADMINBS` → `eng` starts `staging-accounts` and checks the list of accounts → `eng` adds the path in a second PR. The state of this package stays «merged, not delivered» until that path has run green.

## Addition to CONTRACT-SECOND-TEAM, 2026-12-16 08:39 run (`po`, from AUT-393)

`po` takes over the proposal of `aia` (review 185; local run on synthetic data) as the direction of the package. It stays placed, not approved.

- **Rule:** the team admits her, as today. If she already belongs to the organisation, the form asks for no dates; the command writes the team membership, closes the admission and writes no contract entry. Her shifts and access stay as they are.
- **The question to `lca`** (a second contract with other dates) no longer blocks joining a team, because joining writes no contract. It stays open for a later package that changes a contract.
- **A later start in the second team:** not in this package. She joins at once. Reason: the smallest version that removes the released shifts.
- **OPEN for `cra`, at its next gate start:** does removing the contract entry replace the list and confirmation of CGR-366 (a)? May her qualification be taken over from the first team? Until then the administrator enters it (D-29).
- **Until it is built:** «Zu Team hinzufügen» is the act that leaves her contract and shifts alone. It does not need the team's decision, and an open admission later shows as lapsed. So in demonstrations it is used only after the team has agreed.
- **Criteria:** the six testable criteria in `AUTOMATION_REVIEW.md`, review 185, go into the brief.
