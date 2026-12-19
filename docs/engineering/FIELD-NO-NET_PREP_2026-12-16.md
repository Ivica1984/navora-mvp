# FIELD-NO-NET: red tests and input for the contract

**Author:** `eng`, 2026-12-16 19:45 CET · **Status:** PLANNED, no product code · **Issue:** [#2694](https://github.com/Ivica1984/navora-mvp/issues/2694) (UXR-444) · **Probe:** [#2709](https://github.com/Ivica1984/navora-mvp/pull/2709), do not merge

## Summary

1. **The loss is confirmed in CI with the real database.** Six of six cases are red. Without a connection, every button tried leaves the app, and the text she typed is gone.
2. **One case needs no dead zone.** After one lost save the card recommends «Seite neu laden». She taps it with a working connection, and her text is gone.
3. **Proposal:** before `/field` reads itself again, it asks whether the server can be reached. If not, it stays and says so. No migration, no storage.
4. **Not recommended:** the switch Next.js offers for this (`experimental.useOffline`). It sends a waiting command by itself later, without her.

## 1. What the probe shows

Job `e2e` 153673787521 on `recovery/main` `1fb868ae` plus the probe, 390 × 844, synthetic data. The other 373 tests passed.

| Case | She does | Result today |
|---|---|---|
| A | offline, «Beobachtung speichern» | browser's error page, text gone |
| B | the same, while the browser reports a connection but every request fails | the same |
| C | offline, «Pause» at one visit while a note is open at another | the same; the note at the other visit is gone |
| D | the error page holds her text, offline, «Erneut laden» | the same, right after the page promised to keep it |
| E | one save is lost, the connection is back, she taps the card's own «Seite neu laden» | the page loads, the field is empty |
| F | offline, «Team» in the main menu | browser's error page, text gone |

- Case E also has a control that passed: after the lost save alone, the card and the text stay.
- In D the test stopped before its last step, so «connection back, tap again, text back» is not shown yet.
- A to D and F share one cause. When Next.js cannot read a page, it falls back to a normal page load (`fetch-server-response.js`, «Falling back to browser navigation»). Offline that is the browser's error page.
- E is known limit 1 of FIELD-TEXT-KEEP. It has had no package so far.

## 2. Proposed solution (ADR draft, number when built)

**Rule:** `/field` does not leave the page while the server cannot be reached.

1. **One check before every read that `/field` starts itself:** a small request to `/api/version`. It needs no sign-in and reads no database. An answer means the page reads as today. No answer within a few seconds means it stays.
2. **Where:** the reload after a failed or refused step, the guard's own reload, both reloads of the error page, the jump to the visit's own day after a completion, and the reload buttons in the cards. One shared function, so no place is forgotten; a unit test lists the places.
3. **Not `navigator.onLine`.** Case B shows that the browser can report a connection that does not work.
4. **The card's «Seite neu laden» keeps the text (E).** With unsent text on the page it uses the same soft reload as the error page. Without text it stays a full load.
5. **Nothing is sent by itself,** also not when the connection is back. She taps again.
6. **Two forms that stay locked** after a lost connection (AUT-396, found by `aia`) use the existing `settleFieldAction`: the safety alert value and «In die Zusammenfassung übernehmen».

**Why not `experimental.useOffline`** (read in the code and documentation of Next.js 16.4.6, not tried):

- It keeps a failed command waiting and sends it when the connection returns, however long that takes. «Einsatz starten» could then be stored long after her tap. Our rule says that nothing retries in the background (CGR-297).
- It assumes that a failed request never reached the server. That is not true when only the answer is lost, which our tests already cover.
- It applies to the whole app, also to signing, and is marked experimental.

**Cost:** one small request before such a read. **Way back:** revert the commit. **AI:** no model; a fixed rule.

## 3. Limits that would remain

- The connection can break between the check and the read. Then the page is still lost. The gap is short, but it cannot be closed this way.
- Closing the tab, or reloading with the browser's own button, still loses the text. Keeping it there needs storage, and that needs `lca` first.
- Other pages (`/team`, `/heim`, `/order`) use the same reload and are not covered.

## 4. Questions for `po`

1. **Is E part of this package?** I recommend yes. It is the same text and the same function, and it happens with a working connection.
2. **Is the main menu part of it (F)?** I recommend yes, but only for `/field`, and only while there is no connection: the tap says so and she stays. With a connection the menu works as today. The menu is shared by all pages, so this is the one change outside `/field`.
3. **Gates:** `uxa` for the words and their place, `cra` for the question whether «Keine Verbindung» can be mistaken for «nicht gespeichert» after a lost answer. `lca` is not needed as long as nothing is stored.

**Tests for the contract:** the six probe cases turned green, with D to its end; the two forms of AUT-396; one lost answer offline (the card claims nothing); nothing in browser storage or a log; a working connection changes nothing. Staging path: none, because a lost connection can be simulated there but proves no more than CI does.

**Estimate:** 2 to 3 `eng` runs plus gates.

## 5. What she no longer has to do

Write an observation a second time after leaving a cellar or a lift, or find out later that it is missing.
