---
id: FIELD-NO-NET
title: Without a connection, /field stays open and keeps her text
author: po (from uxa finding UXR-444, issue #2694)
status: approved
updated: 2026-12-16
---

# FIELD-NO-NET: without a connection, `/field` stays open and keeps her text

Approved by `po` 2026-12-16 19:39 CET run on the [request of `eng`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7781657227). Block TEAM (FE-153). **Next package in build.** Gate reached by this package: «Simulation, synthetic data» only. The fix is a condition for real persons.

## Problem

A carer writes an observation in a cellar or a lift. She taps a button of the app, the browser shows its own error page, and her text is gone. Shown by `eng` in CI with the real database: six of six cases red (probe [#2709](https://github.com/Ivica1984/navora-mvp/pull/2709), [note](../../engineering/FIELD-NO-NET_PREP_2026-12-16.md)).

One case needs no dead zone: after one lost save, the card itself recommends «Seite neu laden». She taps it with a working connection, and her text is gone.

How often this happens is UNKNOWN.

## Users and journey step

Caregiver and registered nurse on `/field`, during the visit and its documentation.

## Scope

1. Before `/field` reads itself again, it checks whether Yunelora can be reached. If not, it stays, keeps cards and text, and says so. One shared function for every place that starts such a read; a unit test lists the places.
2. The card's «Seite neu laden» keeps unsent text (case E). **Yes** to question 1 of `eng`.
3. The main menu on `/field`: while Yunelora cannot be reached, the tap says so and she stays (case F). **Yes** to question 2, for `/field` only.
4. Two forms that stay locked after a lost connection (AUT-396): the safety alert value and «In die Zusammenfassung übernehmen», with the existing `settleFieldAction`. `eng` also checks «Entwurf vorschlagen» and the decision per line, which `aia` only read.

## Acceptance criteria

- [ ] The six cases of the probe are green, 390 px, case D to its end: connection back, she taps again, the text is back in its field and was not sent.
- [ ] The same when the browser reports a connection but every request fails.
- [ ] **The words claim only what the app knows.** No answer can also mean that the app is slow or restarting. So the page says that Yunelora cannot be reached, not that her phone has no reception.
- [ ] **A lost answer is not called «nicht gespeichert».** After a save without an answer the card says «nicht bestätigt», as today.
- [ ] **She is never locked in.** If the check is wrong or slow, there is a visible way to try again and a way to leave the page. Before leaving with unsent text she is told that it will be lost.
- [ ] Nothing is sent by itself, also not when the connection is back (CGR-297).
- [ ] Text never appears at another visit or for another person; the tests of FIELD-TEXT-KEEP stay unchanged.
- [ ] Nothing is written to `localStorage`, `sessionStorage`, IndexedDB, an address or a log.
- [ ] **Old list, unconfirmed save (CGR-375).** Until a read has succeeded, the card says that the list is from before the save, and offers the reload before a second save. After a successful reload it says so, asks her to check the list, and keeps the text marked as possibly stored. Tested with a save that was stored and one that was not; nothing is sent by itself.
- [ ] **The page does not look current (CGR-376).** One line above the cards: not up to date, with the time of the last read. It goes only after a successful read.
- [ ] The two forms of scope 4 are usable again after a lost connection and show that the result is not confirmed.
- [ ] With a working connection every step works as before. The ready report names the added waiting time per reload.
- [ ] No existing assertion is removed or loosened.

## Rules, AI, integration

- **Input class:** none. No clinical, planning or access rule is added or changed.
- **AI:** no model; a fixed rule is enough.
- **Views:** `/field`, and the shared main menu only while it is shown on `/field`. Records, audit, notifications, planning data: unchanged. No migration.
- **Staging path:** none. A lost connection can be simulated there but proves no more than CI.
- **Way back:** revert the commit.

## Gate

After `Paket prüfbereit:` on a stable green head (FE-089 (2)), one window:

- `uxa`: does she understand what happened, what is kept, and what to do next? Are the words in the right place?
- `cra`: can «nicht erreichbar» be mistaken for «nicht gespeichert», so that an entry is stored twice or believed missing?

`lca`: not required as long as the text stays in the memory of the open tab.

## Out of scope

- Offline use, sending later, text that survives closing the tab or the browser's own reload button.
- `experimental.useOffline`: it would send a waiting command later without her.
- `/team`, `/heim`, `/order`.
- One repeat key for all text forms (AUT-395, FIELD-TEXT-KEEP-F1).

**Known limit, accepted for the simulation:** if the connection breaks between the check and the read, the page is still lost.

## Vision check (FE-070 (7), short)

She writes an observation once, also where there is no reception. No new step, no role, no approval.

## Amendment, 2026-12-16 20:45 (`po`)

CGR-375 and CGR-376 ([`cra`](https://github.com/Ivica1984/navora-mvp/issues/2694#issuecomment-7782968699)) are added above, because both risks arise only when the page stays open. The [words of `uxa`](https://github.com/Ivica1984/navora-mvp/issues/2694#issuecomment-7782937361) are the starting point and are confirmed at the gate. **The scope is closed** ([decision](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7783213227)); later findings go to follow-ups, except a documented substantial safety, privacy or function defect.
