# TEAM-DEGRADE 1: red tests and input for the contract

**Author:** `eng`, 2026-12-17 00:50 CET · **Status:** PLANNED, no product code · **Placed by** `po` on [#2623](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7783213227) · **Probe:** [#2727](https://github.com/Ivica1984/navora-mvp/pull/2727), do not merge

## Summary

1. **The fault is confirmed in the browser.** After a failed read, `/team`, `/work` and `/admin` look as if there were nothing to do. An open shift says «Niemand in eurem Team kann diese Schicht zurzeit übernehmen.» although the nurse could take it.
2. **Two more places matter for safety** and are not in the decided scope yet (section 3). One of them is a form that EMPTY-FORM-GUARD missed.
3. **Proposal:** every failed read says so. No migration, no AI. Estimate: two to three runs, plus the gates `uxa` and `cra`.

## 1. What the probe shows

Job `e2e` 153887890320 on `recovery/main` `0cf0e546` plus the probe, 390 × 844, synthetic data. The eight cases are red as intended. The other 392 tests passed, the control among them; 5 were skipped.

| Case | Read that fails | Result today |
|---|---|---|
| T1 | open responsibilities after someone left; colleagues who leave soon | both lists are gone, no word |
| T2 | look-back after a stopped assistant | no word |
| T3 | who receives signals outside the app | the section is gone, no word |
| T4 | team admissions | the section is gone, no word |
| T5 | possible persons for an open shift | «Niemand in eurem Team kann …», which is false |
| W1 | the date her own access ends | the reminder to export is gone, no word |
| B1 | colleagues who leave soon, on `/admin` | no word |
| B2 | recorded contracts, on `/admin` | «Vertragsende erfassen» is offered although an end date is recorded |

In T2 and B1 the seed holds no entry, so these two show only that the page stays silent. The other cases first show the content and then lose it. The failure is a missing read right (42501); the app treats a time limit the same way.

Not in the probe: the count of days not yet exported, and `/team/rueckblick`. Both are read in the code.

## 2. Proposed solution (ADR draft, number when built)

**Rule:** a read function never answers with its normal empty value after an error.

1. **Each read says «failed» apart from «empty»,** with the existing type `AuxList` or null. The page then has to handle it.
2. **One notice for the side lists** (UXR-450), below the safety signals and the overdue visits. It names each missing list and has one button «Erneut laden». `/admin` uses the same component.
3. **If only one of her teams fails in the admissions,** the other teams stay visible and the notice still names the list.
4. **Own line** for who receives signals outside the app.
5. **Open shift:** the line of `uxa` instead of «Niemand …», with «Erneut laden». «Ablehnen» stays. «Niemand …» appears only after a read that worked.
6. **`/team/rueckblick`:** no «Keine offenen Werte …» and no count after a failed read.
7. **`/work`:** one line each for the end of her access and the days not yet exported.
8. **Guard:** a unit test reads the syntax of every `*queries.ts` file. It fails when an error branch returns `[]`, `{}`, `0`, `false` or goes on without a word. Exceptions stand in a list, each with its reason and the place where the person sees the fact.

**Access and data:** no right, policy, command, table or audit changes.

**Limits of the guard**
- It does not see reads outside `*queries.ts`, for example the navigation.
- It cannot tell whether a page really names a `null`. 21 functions return it after an error; the contract can ask for the same reasoned list.

**Way back:** revert the commit.

## 3. For `po`: three decisions

| Point | What happens today | Recommendation |
|---|---|---|
| **1. Recorded contracts on `/admin`** (`getAdminContracts`, case B2) | The form for the end of a contract opens empty, so a recorded date can be replaced by mistake. A person whose access has ended with her contract is shown without «Zugang beendet» (read in the code; the database still refuses her) | **Include it.** Without the contracts: no form, and one line that the end dates and the access state could not be loaded. It belongs to the rule of EMPTY-FORM-GUARD, and I missed it there |
| **2. Safety alerts at the intake** (`getActiveAlertCategories`) | If the categories fail, the whole section «Sicherheitshinweise erfassen» is missing on `/intake`. The person taking the referral cannot record an alert and is not told. Read in the code | **Include it,** one line with «Erneut laden». Words for `cra` |
| **3. The remaining places of AUT-399** | `/heim` («keinem Heim zugeordnet»), choices for an order on `/heim`, `/settings`, `/visits/[id]`, the list of assistants for the coordination | **Not here.** They go on the exception list with one follow-up package, so that nothing is forgotten and this package stays small |

**Already fine, for the exception list:** the number of open offers on `/field` (hidden on purpose, the offers are on `/team`); the invoice line on `/field` (display only); open reports of leavers (already named); display names that fall back to «Teammitglied».

**To check with `cra`:** the quality event types on `/field`. Their list is empty until it is approved (D-16), so a failed read looks like today's normal state. That changes once the list is approved.

## 4. Questions of the standing list

- **Step that disappears:** nobody has to guess whether an empty page is really empty.
- **Mobile:** one notice instead of up to four boxes at 390 px.
- **Operation:** the guard stops new cases in CI; the failures stay in the log as today.

**AI label:** no model; a fixed rule.
