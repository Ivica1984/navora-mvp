# EMPTY-FORM-GUARD: red tests and input for the contract

**Author:** `eng`, 2026-12-16 21:50 CET · **Status:** PLANNED, no product code · **Issue:** [#2712](https://github.com/Ivica1984/navora-mvp/issues/2712) (AUT-397) · **Probe:** [#2717](https://github.com/Ivica1984/navora-mvp/pull/2717), do not merge

## Summary

1. **The wrong record is confirmed in the browser.** After one failed read, an ordinary pass through the form stores a working day with 0 care minutes, or leaves 1 of 5 watched weekdays.
2. **Proposal:** a read that failed says so to the page, and the page does not offer the form. No migration, no AI. Estimate: one to two runs including CI.
3. **Three points the issue does not name yet,** for `po` (section 3).

## 1. What the probe shows

Job `e2e` 153763960451 on `recovery/main` `503ca76f` plus the probe, 390 × 844, synthetic data. 5 cases red as intended; the other 374 tests passed, the control among them.

| Case | Read that fails | Result today |
|---|---|---|
| Control | none | her visit is proposed; a day without visits can be confirmed |
| A1 | her visit times | «Keine Einsatzzeiten an diesem Tag.»; she confirms; stored: 555 paid minutes, 0 care minutes, 0 entries |
| A2 | her confirmed versions | the confirmed day looks unconfirmed; a second confirmation is refused, and the form has no field for the reason it needs |
| A3 | state of the information text | she is asked to confirm the text again |
| B1 | watched hours | «Keine besetzten Zeiten erfasst»; the administrator saves Monday; Tuesday to Friday are gone |
| B2 | state of the channel | «Ausgeschaltet» and the switch are shown |

The failure is a missing read right (42501), not a time limit. The app treats both the same. How often these reads fail is UNKNOWN.

## 2. Proposed solution (ADR draft, number when built)

**Rule:** a form whose current content could not be read is not offered.

1. **The read functions say «failed».** `getWorkingTimeNotice`, `getMyWorkingDay`, `getMyWorkingDayVersions` and `getAdminPush` return a failure apart from an empty result. The type then forces the page to handle it. The unit test planned for TEAM-DEGRADE 1 (AUT-399) can cover them later.
2. **One line with «Erneut laden»** in place of the form, with the words of `uxa` on #2712.
3. **The form is taken off the page, not only hidden.** Both forms take over their content only when they first appear. If an empty form stayed in place, it would still be empty after the reload. The e2e test therefore reloads and checks the content.
4. **What works stays:** changing the day and the export on `/work`; on `/admin` the hours when only the channel failed, and the other way round.
5. **UXR-451** (the whole week is saved): the two sentences of `uxa`.

**Access and data:** no right, policy, command or table changes. The two commands still decide as today.

**Way back:** revert the commit.

## 3. For `po`

| Point | Recommendation |
|---|---|
| **The vendor list is a sixth such read.** If it fails, `/admin` says «Noch kein Anbieter freigegeben», and the channel cannot be switched on. Read in the code | Include it: same section, same function. One more line for `uxa` |
| **A confirmed day whose proposal fails.** The form then starts from her confirmed version, so nothing is lost. Only the note «Bericht signiert um …» is missing | Keep showing the confirmed day and the correction; say that the proposal could not be loaded. Not offering it would hide a correct record |
| **The date her access ends** (`my_contract_end`) disappears from `/work` without a word if its read fails. Read in the code | Not a form, so not here. Add it to TEAM-DEGRADE 1 |

## 4. For the build

- Take the spec of the probe. In B2 use the test id `push-channel`: «Ausgeschaltet» also stands at the team admission switch, so the text alone would stay red.
- Add the reload after the failure to A1 and B1, and the vendor case if `po` includes it.

**AI label:** no model; a fixed rule.
