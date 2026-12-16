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

All four were reproduced locally, each with both outcomes. The fourth is new: it needs no second person. How often this happens in real use is UNKNOWN.

## The cause
The repository has one lock order for all paths (ADR-249, migration 0215): **visit rows first, then the person.** Recording an absence breaks it: it locks the person, then her visits, and the order of a released shift.

## Proposal
`record_absence` locks in the common order before it writes anything: the orders of her taken shifts, then her planned visits, then the person. This is one small helper function and one call.

**Tried locally, not pushed:** all four crossings end without a deadlock and the absence is always saved (3 of 3 runs). The 80 pgTAP files that touch these commands give the same result as before, and five existing two-session checks stay green.

## Rejected
- **Lock the person first in the tap.** This is the obvious fix and the first one I tried. It clears the four crossings and creates a new deadlock between a tap and a colleague who moves the same visit. The probe has a ninth case that catches this.
- **Repeat the lost command automatically.** Simpler, but it waits at least a second each time and hides the fault.

## Scope for the contract
1. `record_absence`, with the probe as its test.
2. The same helper for the other commands that release her shifts through the person: `set_member_contract_end` (after #2655) and the end of her access or team membership. By code reading only; a red case for each comes first.
3. The minute job against a tap on the same shift. By code reading, releasing a take locks the person before the visit; not reproduced yet.

Not checked: commands that change many visits at once (`close_case`, `pause_case`).

Estimate: 1 to 2 runs. Gate: `cra`. Way back: the previous function bodies in one migration.

## One question for `po` and `cra`
After an absence, her case visit has no person. Today any member of the team can still start such a visit, **also the carer who has just reported herself absent**. This is so without any crossing. Should the tap of an absent carer be refused? I have not changed or assumed anything; the probe expects today's behaviour.

## Input from `aia` (AUT-392, 2026-12-16)
`record_absence` also releases shifts the carer has taken, and answers `released: 0`. Nobody reads in the dialog which shifts are gone. By `aia`'s local run; I have not repeated it.

**Proposal:** keep the two apart. TAP-LOCK-ORDER stays a pure locking change, so that `cra` can check it with the same results before and after. AUT-392 becomes its own small package directly after it, because it changes an answer and words (`uxa`). Both touch the same function, so they must not be built at the same time.

On the open question above, `aia` adds that `take_open_visit` already refuses a carer who is absent at that time. The decision stays with `po` and `cra`.

AI label: no model; database locking on synthetic data.
