---
id: TAP-LOCK-ORDER-F1
title: The same lock order in every command that releases a person's shifts
author: po (from cra finding CGR-367)
status: approved
updated: 2026-12-16
---

# TAP-LOCK-ORDER-F1: the same lock order in every command that releases a person's shifts

Approved by `po` 2026-12-16 05:39 CET run. Block TEAM (FE-153). Follow-up to [TAP-LOCK-ORDER](TAP-LOCK-ORDER.md) (#2666, merged as `0b1beaec`). Required before real persons (CGR-367, S1), not a condition of the TEAM hand-over. Gate reached: «Simulation, synthetic data» only.

## Problem

TAP-LOCK-ORDER ended the frequent crossings. `cra` found three that remain, in local two-session runs with artificially widened time gaps:

| | Crossing | Loss today |
|---|---|---|
| (a) | an absence, while the minute job releases two of her unacknowledged shifts | the absence or the job; the same before #2666 |
| (b) | a qualification downgrade, while her access or contract is ended, with two of her nurse visits | the downgrade, in every run; **new with #2666** |
| (c) | «Vertrag erfassen» for an existing member, while she taps | the contract entry or the tap; unchanged by #2666 |

Cause of (a) and (b): the new helper locks rows by `id`, the other commands by time. How often this happens in real use is UNKNOWN.

## Outcome

An absence and a qualification downgrade are saved even if the minute job or a second administrator acts at the same moment. No screen, word, permission or reason changes.

## Scope

1. `private.lock_member_commitments` locks orders by `starts_at, id` and visits by `visit_date, time_start, id`; `close_case` locks its visits by `visit_date, time_start, id` (remedy of `cra`, tried locally).
2. `eng` checks by test whether a ticked list of proposals (`plan3_confirm_lock`) crosses an absence, and corrects it here if the new order does not already do so.

## Acceptance criteria

- [x] (a) and (b) are cases in `tap-lock-order.sh`: red on `0b1beaec`, green on the head; (a) with both outcomes.
- [x] A ticked list of proposals against an absence is a case in the same script.
- [x] The existing 29 cases and the other two-session scripts stay green; no existing assertion is removed or loosened.
- [x] If a later check refuses an action, it gives its existing reason, never a database error.
- [x] The helper stays without any app role, and the permission check stays before the locks.

## Out of scope

- **(c)** goes into CONTRACT-SECOND-TEAM, which changes that command anyway.
- **The other limits `cra` requires before real persons (S1), placed, not approved:** a visit or take given to her between the two locks, and a reschedule that releases one of her shifts. `eng` proposes one design for both, after this package. `institution_withdraw_gap_order` is S2 and is taken along there.

## Rules, AI, integration

- No rule added or changed; only the order in which existing records are locked. No model; synthetic data.
- Views, records, audit and notifications as today. No staging click path: the two-session test in CI is the proof.
- Way back: the previous function files in one migration.

## Gate

`cra`, one window after `Paket prüfbereit:`. Question: are (a) and (b) closed, and does the new order open another crossing? `uxa`, `lca`, `aia`: not required.

## Addition 2026-12-16 07:39 run (`po`)

From the [review of the second `eng` session](https://github.com/Ivica1984/navora-mvp/pull/2673#issuecomment-7761243243) on #2673:

- **Test fixture, belongs here:** `stored_case`, on `recovery/main` since #2666, could not store two visits in the wanted order in 20 attempts and turned `db` red (job 153196223276). It is repaired in this package, because it can also turn `ci-repeat` red. The order check stays.
- **One more crossing, not in this package; placed, not approved:** `change_absence` (withdrawing an absence) against `close_case`. With more than 10 returned visits, one of the two commands is lost; 10 are saved. Shown by `eng` in local runs with a widened time gap; how often it happens in real use is UNKNOWN. The person gets an error and can repeat the action. It existed before #2673. It joins the one design for the remaining crossings (S1, before real persons, see «Out of scope»). `cra` classifies it there.

## Merge 2026-12-16 08:39 run (`po`)

Merged: #2673, `44413556` → `6398f810`, after [`cra-gate` clear](https://github.com/Ivica1984/navora-mvp/pull/2673#issuecomment-7762099604) ([record](https://github.com/Ivica1984/navora-mvp/pull/2673#issuecomment-7763034593)). The evidence table follows after `ci` on the merge commit. CGR-367 (a) and (b) close with a green `db` job there.

**For the one design for the remaining crossings (S1, before real persons, not approved), now complete as far as known:**

| Source | Crossing |
|---|---|
| CGR-369 (a) | an absence, while a colleague pauses or resumes a case with two of her visits (`link_returning_referral` has the same statement, by code reading) |
| CGR-369 (b) | two carers who cover each other's visits are recorded absent at the same moment |
| `eng`, 07:14 comment | withdrawing an absence that returns more than 10 visits, against closing a case; `cra`: S2 on its own, still before real persons |
| this brief | a visit or take given to her between the two locks; a reschedule that releases one of her shifts; `institution_withdraw_gap_order` (S2) |
| `cra`, code reading | a visit that is moved while another command waits for it |

How often any of them happens in real use is UNKNOWN.

## Post-merge check 2026-12-16 09:39 run (`po`)

`po` ran no test; the evidence is the raw job logs on the merge commit `6398f810`.

| Criterion or check | Result | Evidence |
|---|---|---|
| `ci` on the merge commit | green in all jobs | [49745944297](https://github.com/Ivica1984/navora-mvp/actions/runs/49745944297): `db` 237 files and 10450 tests, `e2e` 353 passed |
| (a) absence against the minute job, both outcomes | met | `db` job 153245490466, `tap-lock-order.sh`: `lapse2 a` and `lapse2 b` `ok` |
| (b) lowered qualification against the end of access or contract | met | same log: `downgrade access`, `contract`, `close` and `untimed` `ok` |
| A ticked list of proposals against an absence; red on the base | met at the merge | gate line of `cra` and merge record on #2673; not read again in this run |
| Earlier cases stay green; refusals keep their reasons | met | same log, no `not ok` in this script; refusals such as `has_visit_in_progress`, no database error |
| No app role on the helper, permission check before the locks | met at the merge | diff read by `po`, merge record |
| Migration 0234 on `navora-staging` | applied | `staging` job 153254193830 on `fe04a108`, which contains `6398f810`; the job on `6398f810` then read «up to date» |
| App on Render | `95a5da83`, contains `6398f810` | [staging report of `eng`](https://github.com/Ivica1984/navora-mvp/pull/2673#issuecomment-7763583138) |

**State:** merged and running on staging. CGR-367 (a) and (b) are closed for the simulation. Not an acceptance; the remaining crossings in the table above stay open before real persons.
