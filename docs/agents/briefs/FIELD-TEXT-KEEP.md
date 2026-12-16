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

## Gate and merge, 2026-12-16 13:39 run (`po`)

Merged as `f9911584` (#2690, head `54155022`, [record](https://github.com/Ivica1984/navora-mvp/pull/2690#issuecomment-7771304282)). Gates on this head: [`cra-gate … clear`](https://github.com/Ivica1984/navora-mvp/pull/2690#issuecomment-7771063400), [`uxa-gate … clear`](https://github.com/Ivica1984/navora-mvp/pull/2690#issuecomment-7771280141), simulation only. `po` read the product diff and the job logs and ran no test. **Not an acceptance.**

| Criterion | Result on the head | Evidence |
|---|---|---|
| Note back after the error page; also after «Erneut laden» | met | e2e, 2 cases |
| Open report text and her notes | met | e2e |
| Never at the wrong client, never for another person | met in this package; an older gap with two tabs is CGR-372 | e2e; `cra` |
| Visit gone or closed for writing: not sent, named | met | e2e |
| No browser storage, address or log | met | e2e, unit |
| Sent text does not come back, nothing is sent by itself | met | e2e, unit |
| Words follow the saved step of this page | met, except two saved steps (UXR-446) | e2e; `uxa` |
| No second read next to the automatic one | met | e2e |
| No assertion removed or loosened | met | no existing test file changed |

**Known limits accepted for the simulation:** the four of the [ready report](https://github.com/Ivica1984/navora-mvp/pull/2690#issuecomment-7770275843).

**Follow-ups, all before real persons, none a merge condition:**

- **FIELD-NO-NET** (UXR-444, #2694, high): without a connection, «Erneut laden» and «Beobachtung speichern» leave the page and delete her text.
- **FIELD-TEXT-KEEP-F1**: CGR-370 (input record stored twice), CGR-371 («noch nicht gespeichert» although a first try may be stored; also after «In die Zusammenfassung übernehmen» with a lost answer and a reload, `cra` on #2716), CGR-372 (two tabs, two persons), CGR-302 where text comes back after the error page, UXR-445 with UXR-443, UXR-446, UXR-447, UXR-448.

`aia` added [input for both](https://github.com/Ivica1984/navora-mvp/issues/2694#issuecomment-7772193893): two more forms whose button stays locked when the connection breaks (AUT-396, FIELD-NO-NET), and one repeat key per form and content for all text forms (AUT-395, FIELD-TEXT-KEEP-F1). Both go into the contracts when they are written; `cra` reviews the key rule.

## Post-merge check, 2026-12-16 13:39 run (`po`)

| Duty | Result | Evidence |
|---|---|---|
| `ci` on the merge commit `f9911584` | green, all five jobs | run [49801264737](https://github.com/Ivica1984/navora-mvp/actions/runs/49801264737): 10450 pgTAP, 366 e2e and 25 screenshot tests passed |
| `staging` job | no migration in this package; «Remote database is up to date» | job 153450908220 |
| App on staging | `4b7dadbe`, contains this merge, live since 13:56 CET | Render deploy dep-dch8jq654loc738d5o00 |
| Staging smoke on the merge commit | red in path 2 on the `/field` error page, R6 window 43. Four reads hit the time limit within half a second (`57014`), the list of her visits among them. This package changes no query | run [49801264736](https://github.com/Ivica1984/navora-mvp/actions/runs/49801264736), Render log 13:23:33 UTC |
| Next smoke, on `4b7dadbe` | red in path 23, R6 window 44: 17 passed. A visit was completed without its report draft; whether this package plays a part is UNKNOWN. Follow-up [FIELD-DRAFT-MISSING](FIELD-DRAFT-MISSING.md) | run [49801354420](https://github.com/Ivica1984/navora-mvp/actions/runs/49801354420) |
| Staging report of `eng` | received; flow **not** executed on staging, because a failed read cannot be ordered there | [report](https://github.com/Ivica1984/navora-mvp/pull/2690#issuecomment-7773016852) |
