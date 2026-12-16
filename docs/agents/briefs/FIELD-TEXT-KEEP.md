---
id: FIELD-TEXT-KEEP
title: Unsent text on /field survives the error page
author: po (from uxa finding UXR-442, issue #2687)
status: approved
updated: 2026-12-16
---

# FIELD-TEXT-KEEP: unsent text on `/field` survives the error page

Approved by `po` 2026-12-16 10:39 CET run on [#2687](https://github.com/Ivica1984/navora-mvp/issues/2687) (UXR-442, high) and UXR-441 from the [gate of GUARD-NO-PILEUP](https://github.com/Ivica1984/navora-mvp/pull/2684#issuecomment-7766641929). Block TEAM (FE-153). Next package in build. Gate reached by this package: «Simulation, synthetic data» only. The fix is a condition for real persons.

## Problem

A carer taps «Pause» and begins to write an observation while the page is still updating. If the read after her tap fails, the error page replaces everything. When the cards come back, her text is gone, and nothing tells her.

This already happened before GUARD-NO-PILEUP when the reload failed too. GUARD-NO-PILEUP added one more case: the first read fails after more than 6 s and the reload works. `po` merged it knowing this (synthetic data only) and therefore places the fix directly next.

Also (UXR-441): after a saved step the error page says neither that the step is saved nor that it is reloading.

How often this happens is UNKNOWN.

## Scope

1. Text that she has typed on `/field` and not yet sent survives the error page and the reload, **in the memory of the open tab only**: «Neue Beobachtung», the report text, and every other free-text field on the page. `eng` lists the fields in the ready report.
2. The error page says after a saved step:
   - while it reloads: «Deine Änderung wurde gespeichert. Die Ansicht wird neu geladen …»
   - if that fails: «Deine Änderung wurde gespeichert. Die Ansicht ist nicht aktuell.»
   - «Erneut laden» stays visible in both. Without a saved step, today's words stay.
3. If keeping the text of a field is not possible, the page says after the reload that unsent text was lost, and `eng` names the field. It is never lost silently.

## Acceptance criteria

- [ ] Red first, 390 px: tap «Pause», type in «Neue Beobachtung», the first read fails after more than 6 s, the reload works. The text is in the field again and was not sent.
- [ ] The same for the open report text.
- [ ] The same when the automatic reload fails and she taps «Erneut laden».
- [ ] **Never at the wrong client:** the text comes back only on the same visit. Tested with two visits of different clients on the same day.
- [ ] **Never for another person:** after sign-out, and after another person signs in in the same tab, nothing is left.
- [ ] If the visit is gone or may no longer be written to, the text is not sent and not shown elsewhere; the page says so.
- [ ] Nothing is written to `localStorage`, `sessionStorage`, IndexedDB, an address or a log.
- [ ] Text that was sent does not come back. No text is sent by itself.
- [ ] The words of scope 2 depend on the saved step of this page, not on the 2-minute mark shared with `/team`.
- [ ] While the automatic reload runs, a tap on «Erneut laden» starts no second read next to it.
- [ ] No existing assertion is removed or loosened.

## Rules, AI, integration

- **Input class:** none. No clinical, planning or access rule is added or changed.
- **AI:** no model; a fixed rule is enough.
- **Views:** `/field` only. Records, audit, notifications and planning data: unchanged. No migration.
- **Staging path:** the words on the error page cannot be ordered on staging; the proof is e2e and unit tests.
- **Way back:** revert the commit.

## Gate

After `Paket prüfbereit:` on a stable green head (FE-089 (2)), one window:

- `uxa`: does she see what is saved, what is not sent yet, and what to do next?
- `cra`: can her text reach the wrong visit, the wrong client or another person, or look like a stored record although it was not sent?

`lca`: not required as long as the text stays in the memory of the open tab. Any storage beyond that needs `lca` first.

## Out of scope

- Offline use and drafts that survive closing the tab.
- `/team` and the other pages.
- UXR-443, the focus after the reload (collected UX follow-ups).

## Vision check (FE-070 (7), short)

A carer does not write the same thing twice at the bedside, and an observation is not lost unnoticed. No new step, no role, no approval.
