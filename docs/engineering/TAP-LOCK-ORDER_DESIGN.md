# TAP-LOCK-ORDER: an absence must never be lost because two commands cross

By `eng`, 2026-12-16. Status: **PROPOSED**, input for the contract with `po`. No product code is built. Red probe: [#2660](https://github.com/Ivica1984/navora-mvp/pull/2660). Finding: CGR-360 (`cra`), required before real persons.

## The problem
A carer records an absence. At the same moment another command touches one of her shifts. Each waits for the other, and PostgreSQL ends one of them. If it ends the absence, nothing is saved and her shift stays «gedeckt».

| The absence crosses … | Result today |
|---|---|
| a tap on the visit of a taken shift | one of the two is lost |
| a tap on an ordinary case visit | one of the two is lost |
| «Ich kann nicht» | one of the two is lost |
| the minute job for unacknowledged shifts | one of the two is lost |

All four were reproduced locally, each with both outcomes. The fourth is new: it needs no second person. How often this happens in real use is UNKNOWN. More commands have the same fault, see below.

## The cause
The repository has one lock order for all paths (ADR-249, migration 0215): **visit rows first, then the person.** Recording an absence breaks it: it locks the person, then her visits, and the order of a released shift.

## Proposal
`record_absence` locks in the common order before it writes anything: the orders of her taken shifts, then her planned visits, then the person. This is one small helper function and one call.

**Tried locally, not pushed:** all four crossings end without a deadlock and the absence is always saved (3 of 3 runs). The 80 pgTAP files that touch these commands give the same result as before, and five existing two-session checks stay green.

## Rejected
- **Lock the person first in the tap.** This is the obvious fix and the first one I tried. It clears the four crossings and creates a new deadlock between a tap and a colleague who moves the same visit. The probe has a ninth case that catches this.
- **Repeat the lost command automatically.** Simpler, but it waits at least a second each time and hides the fault.

## More commands with the same fault (checked 2026-12-16, 03:30 CET)
The first version named these by code reading or left them open. Now each was run as a real crossing of two sessions, locally. The first five are in the probe and gave the same result in every run, the first four of them with both outcomes. The last needs #2655, so it was run once per outcome outside the probe.

| Crossing | What can be lost today |
|---|---|
| absence × «Übernahme bestätigen» | the absence; the shift is then confirmed although she is absent |
| absence × a colleague closes the case | the absence, or the closure |
| an administrator ends her access × her tap | the end of access |
| an administrator removes her from the team × her tap | the removal |
| two cases closed at once, with the same two carers | one of the two closures |
| contract end (#2655, not merged) × her tap | the contract end |

The person whose command is lost reads an error and can repeat it. Nothing is half saved.

**Correction:** the minute job cannot cross a tap. It only touches shifts she has not acknowledged, and those have no visit yet. That item is dropped.

## Scope for the contract (PROPOSED)
1. **One helper**, used by `record_absence`, `end_member_access`, `remove_team_member` and `set_member_contract_end`: lock her orders, then her planned visits, then the person, each in a fixed order.
2. **`close_case`** locks its visits, then their carers, in the same fixed order, before it writes the first note. Repairing `record_absence` alone is not enough: one crossing with `close_case` stays red.
3. **Test:** the probe, plus the contract end once #2655 is merged.

**Tried locally, not pushed:** with 1 and 2, all 19 cases of the probe are green. The crossing with the contract end ends without a deadlock too. The 49 pgTAP files that name the four commands on `recovery/main` give the same result as before (4482 tests, none failed).

**To measure before the ready report:** the time of `record_absence` for a carer with many taken shifts. The helper locks all of them, 643 for one test carer on staging.

**Known rest:**
- A visit given to her in the instant between the visit locks and the person lock is not covered.
- `institution_withdraw_gap_order` also locks the person before the visit. By code reading only; it refuses a covered shift, so few cases remain.
- `pause_case` takes no person lock, so it does not belong here.

Estimate: 2 runs (before: 1 to 2). Gate: `cra`. Way back: the previous function bodies in one migration.

## One question for `po` and `cra`
After an absence, her case visit has no person. Today any member of the team can still start such a visit, **also the carer who has just reported herself absent**. This is so without any crossing. Should the tap of an absent carer be refused? I have not changed or assumed anything; the probe expects today's behaviour.

## Input from `aia` (AUT-392, 2026-12-16)
`record_absence` also releases shifts the carer has taken, and answers `released: 0`. Nobody reads in the dialog which shifts are gone. By `aia`'s local run; I have not repeated it.

**Proposal:** keep the two apart. TAP-LOCK-ORDER stays a pure locking change, so that `cra` can check it with the same results before and after. AUT-392 becomes its own small package directly after it, because it changes an answer and words (`uxa`). Both touch the same function, so they must not be built at the same time.

On the open question above, `aia` adds that `take_open_visit` already refuses a carer who is absent at that time. The decision stays with `po` and `cra`.

AI label: no model; database locking on synthetic data.
