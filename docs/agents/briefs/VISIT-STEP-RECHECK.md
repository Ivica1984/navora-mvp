---
id: VISIT-STEP-RECHECK
title: A visit tap no longer re-checks every future shift of the carer
author: po (from eng proposal #2623)
status: approved
updated: 2026-12-15
---

# VISIT-STEP-RECHECK: a visit tap no longer re-checks every future shift of the carer

Approved by `po` 2026-12-15 07:42 CET on the `eng` proposal [#2623](https://github.com/Ivica1984/navora-mvp/issues/2623). Block TEAM (FE-153), fix on the acceptance path (FE-166 (b), (c)). Gate reached by this package: «Simulation, synthetic data» only.

## Problem

Every status step of a visit (Losfahren, Starten, Pausieren, Fortsetzen, Abschliessen) fires the trigger `bk_c1_recheck_takes`. It runs the full eligibility check for every live, not yet started take of the carer.

- Measured by `eng` on `navora-staging` (read-only; not re-measured by `po`): 647 such takes for the smoke carer, about 1.05 s of about 1.1 s per tap on a quiet host.
- Red probe [#2622](https://github.com/Ivica1984/navora-mvp/pull/2622), `db` job 152299225255 (raw log read by `po`): tests 5 to 9 red, each step re-checks 30 of 30 takes.
- Daily smoke 49468897211 (raw log read by `po`): path 23 red at «Einsatz starten».
- **Honest limit:** that timeout fell into a host stall (`eng`). This package lowers the cost of a tap. It is **not** the fix for R6.

## Users and journey step

Carer on `/field`, visit execution. No screen, text or grant changes.

## Outcome

A tap costs the same however many future shifts the carer has taken. Which takes are released, and why, stays as today.

## Acceptance criteria

- [ ] **Positive list, not a general skip.** The re-check is skipped only for an update of `care_visits` in which:
  - the old status is one of `planned`, `on_the_way`, `started`, `paused`;
  - the new status is one of `on_the_way`, `started`, `paused`, `completed`;
  - `responsible_user_id`, `covered_by`, `visit_date`, `time_start` and `time_end` are unchanged (and any other column `private.visit_interval` reads).
- [ ] **Everything else re-checks as today,** including a step to `cancelled` and a step back to `planned`. Reason (code read by `po`): `private.take_visit_under_way` protects a take while its visit is under way. When the visit goes to `cancelled` or `planned`, that protection ends, so an overlap recorded meanwhile must still be found.
- [ ] Probe #2622 turns green: five steps re-check 0 takes, the nine controls stay green.
- [ ] **New negative tests, red against a general skip:** a take whose own visit is `on_the_way`; an overlapping absence is recorded (take stays, CGR-244); then the visit goes (a) to `cancelled`, (b) back to `planned`. The release result equals today's. If a transition is not reachable through any command, the test says so and uses the direct update.
- [ ] Existing pgTAP 142, 148, 157 and 179 unchanged and green.
- [ ] **Two sessions (`scripts/db-concurrency`):** a tap (`planned` → `on_the_way`) against an overlapping absence for the same carer, in both orders. Never a released take with its visit under way (CGR-244); no deadlock. Reason: skipping the re-check also skips the person lock the trigger takes today (CGR-255).
- [ ] One function, `private.recheck_takes_trigger`, shipped whole from its source file. No table, grant, RLS or screen change. Way back: the previous body.
- [ ] After the merge, `eng` reports the mean tap cost on staging before and after.

## Rules and their input class

No rule is added or changed. The existing release rule (visit/schedule fact) runs less often, only where its result cannot get worse.

## AI leverage

None: this removes computation. Fixed rule, no model, synthetic data.

## Integration (FE-136)

1. Views: unchanged.
2. Records: `care_visits` read by the trigger; `order_takes` written only on a release, as today.
3. Downstream: release and new broadcast, unchanged.
4. Audit and notifications: unchanged.
5. Protection: the same eligibility rule in the database on every write that can make the carer less available.
6. Staging path: smoke path 23, «Losfahren» to «Abschliessen».

## Gate

`cra`, one window after `Paket prüfbereit:` on a stable green head (FE-089 (2)). `uxa`, `lca`, `aia`: not required.

Questions for `cra`. `po` does not answer them:
1. Is the positive list complete and safe for the automatic release of a take?
2. Today a tap also catches, by accident, facts that change without their own trigger. Candidates from code reading:
   - a new qualification matrix version (`eng`);
   - a recorded contract end date that passes: `private.access_ended` turns true with time, and `member_contract_events` has no `bk_c1_recheck_takes` trigger (`po`).

   Does each need its own re-check, and is that needed before real persons? A follow-up item, not part of this package, unless `cra` shows a substantial safety defect.

## Out of scope

- The eligibility rule, its levels and the qualification matrix (stays PROPOSED).
- Own re-checks for the two facts above.
- Smoke residue, host stalls, any hosting or cost change (FE-165).

## Vision check (FE-070 (7), short)

More direct care time: a tap at the door does not wait for planning work. Team autonomy, income and money flow: unchanged. No new hierarchy, no new step for the carer.

## Known limits

Estimate by `eng`: 1 to 2 runs. A real carer has far fewer takes than the smoke carer, so today's gain is mostly on staging.
