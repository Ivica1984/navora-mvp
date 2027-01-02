---
id: TAP-LOCK-ORDER
title: An absence or an end of access is never lost because two people act at the same moment
author: po (from cra finding CGR-360 and the eng design)
status: approved
updated: 2026-12-16
---

# TAP-LOCK-ORDER: an absence or an end of access is never lost because two people act at the same moment

Approved by `po` 2026-12-16 03:39 CET on the design [`TAP-LOCK-ORDER_DESIGN.md`](../../engineering/TAP-LOCK-ORDER_DESIGN.md) (`eng`). **Build now:** CONTRACT-END-COVER (#2655), which changes the same `set_member_contract_end`, was merged at 03:48 CET (`065c97fa`). Block TEAM (FE-153). Required before real persons (CGR-360, S1), not a condition of the TEAM hand-over. Gate reached by this package: «Simulation, synthetic data» only. Estimate by `eng`: 2 runs.

## Problem

A carer reports herself absent. At the same moment someone acts on one of her shifts. Each action waits for the other, and the database stops one of them. If it stops the absence, nothing is saved and the client keeps reading «gedeckt». The same can happen when an administrator ends her access, removes her from a team or records her contract end, and when a colleague closes a case.

Evidence: two-session probe [#2660](https://github.com/Ivica1984/navora-mvp/pull/2660), 18 of 19 cases red as intended, one guard case green (`eng`, local); CGR-360, both outcomes reproduced by `cra`. `po` ran nothing. The person whose action is lost reads an error, and nothing is half saved. How often this happens in real use is UNKNOWN.

## Users and journey step

Carers, teams and administrators; steps «Abwesenheit», «Übernahme», «Einsatz» and the end of a person's access. No screen and no word changes.

## Outcome

Both people act at the same moment and both actions are dealt with one after the other. Nobody has to notice an error and enter an absence a second time.

## Scope: one package (decision of `po`)

The wider scope of the design, not the absence alone: repairing only `record_absence` leaves six of the 18 red cases, and the shared helper is the same.

1. One helper takes the locks in one fixed order: the orders of her taken shifts, then her planned visits, then the person. `record_absence`, `end_member_access`, `remove_team_member` and `set_member_contract_end` use it before they write anything.
2. `close_case` locks its visits, then their carers, in the same order, before it writes the first note.

## Acceptance criteria

- [ ] All 19 cases of the probe are green in CI (`db`), and so is the crossing of a contract end with the carer's own tap and with «Ich kann nicht».
- [ ] In each case the absence, the end of access, the removal, the contract end and the case closure are saved. The other action is either carried out or refused with its existing reason, never with a database error.
- [ ] Afterwards no released take has a visit under way, and no live take lies inside a recorded absence. Checked in both orders, with the second session arriving within one second and after more than one second (CGR-360).
- [ ] The contract end is tested against both crossings with **both outcomes** (`cra` at the gate of #2655): whichever action the database would stop today.
- [ ] The guard case stays green: a tap against a colleague who moves the same visit.
- [ ] **Same results without a crossing:** the existing pgTAP files that name these commands pass with no assertion removed or changed.
- [ ] **No permission, reason code, audit row or screen text changes.** The helper is private and no app role may execute it. The permission check comes before the locks, so nobody without the right can hold up another person's shifts.
- [ ] The ready report names the time of `record_absence` before and after, for a carer with 5 and with 643 taken shifts. If the second comes near the database time limit, `eng` reports it before the gate opens.
- [ ] `scripts/db-concurrency/order-take.sh` no longer leaves visits of its deleted test team behind.

## Rules and their input class

None added or changed. Only the order in which existing records are locked.

## AI leverage

None: a fixed technical rule. It removes a repeated entry and the phone call after a lost absence. No model, synthetic data.

## Integration (FE-136)

1. Views: all unchanged.
2. Records: the same as today; no new copy.
3. Downstream: release and new offer as today.
4. Audit and notifications: as today.
5. Protection: every existing check runs again after the locks are held.
6. Staging path: none of its own. Two actions within the same second cannot be shown reliably by a click path, so the proof is the two-session test in CI. The existing paths must behave as before.

## Gate

`cra`, one window after `Paket prüfbereit:` (FE-091 (2)). `uxa`, `lca`, `aia`: not required. Questions:
1. CGR-360 proposed «person first, then the visit». `eng` tried that and found a new deadlock with a colleague who moves the visit, so this package locks the visits first. Agreed?
2. Two known rests (design, «Known rest»): a visit assigned to her in the instant between the two locks, and `institution_withdraw_gap_order`. Acceptable for the simulation, and what is needed before real persons?

## Out of scope

- **AUT-392** (an absence does not say which shifts it released): own package, see below.
- **May a carer who is recorded absent still start a visit?** Today's behaviour stays. The question is open with `cra`. Whatever the answer, recording care that was really given must stay possible.
- An automatic repeat of the lost action: rejected, it hides the fault.

Way back: the previous function bodies in one migration.

## A later package: ABSENCE-SHIFT-NOTICE (AUT-392, placed after CONTRACT-SECOND-TEAM, not approved)

When an absence releases a taken shift, the answer names it, and after a withdrawal the shifts still open can be taken again in one tap. Own small package, because it changes an answer and words (`uxa`) while this one must not. Before `po` approves it, `cra` answers whether the shifts must be listed **before** saving, as for a contract end. `po` prefers a notice afterwards: reporting sick has to stay the fastest form in the product.

## Merge 2026-12-16 (`po`, 05:39 run)

Merged: #2666, head `2e190b04` → `0b1beaec` ([record](https://github.com/Ivica1984/navora-mvp/pull/2666#issuecomment-7759650550)); migration 0233. Gate [`cra-gate: #2666 2e190b04 clear`](https://github.com/Ivica1984/navora-mvp/pull/2666#issuecomment-7759639093), «Simulation, synthetic data». Not an acceptance. The criteria above are ticked after the post-merge check, not before.

- **Lock order:** `cra` agrees with rows first, then the person; its own proposal in CGR-360 was wrong.
- **Follow-up CGR-367:** [TAP-LOCK-ORDER-F1](TAP-LOCK-ORDER-F1.md), approved.
- **«Visit in progress»** at the end of access stays.

**ABSENCE-SHIFT-NOTICE, answer of `cra`:** a notice after saving is enough, because a further step before saving could leave a shift «gedeckt» with nobody coming. The notice names every released shift with date and time, says that other teams can take it, and after a withdrawal offers the shifts still open. If a colleague records the absence, both learn it. That settles the first open question of that package; it stays placed, not approved.

## Post-merge check 2026-12-16 06:39 run (`po`)

`po` ran no test; the evidence is the raw job logs on the merge commit `0b1beaec`.

| Check | Result | Evidence |
|---|---|---|
| `ci` on the merge commit | green | [49721514090](https://github.com/Ivica1984/navora-mvp/actions/runs/49721514090): `app` 3193 unit tests, `db` 237 files and 10448 tests, `e2e` 353 passed, `ui-screenshots` 25 |
| Two-session cases | all `ok`; over all cases 0 released takes with a visit under way, 0 live takes inside an absence | `db` job 153165958776, `tap-lock-order.sh` |
| Migration 0233 on `navora-staging` | applied | `staging` job 153175425813, run 49721576801 on `5cda1d65`, which contains `0b1beaec`; the job on `0b1beaec` then read «up to date» |
| App on Render | `adaab646`, contains `0b1beaec` | `staging-smoke` 49721514102, host readiness job |
| First smoke with 0233 | red in path 23; the 17 tests before it green, among them every path that orders or takes a shift up to there | `staging-smoke` 49721514102; cause with `eng` |

**State:** merged and running on staging. Not an acceptance. The two-session test in CI is the proof of the flow, as decided under «Integration», point 6. CGR-367 (a) and (b) stay open in [TAP-LOCK-ORDER-F1](TAP-LOCK-ORDER-F1.md).
