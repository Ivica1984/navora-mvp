---
id: TEAM-HYDRATE
title: No silent dead button and no silent stale card in the team views
author: po
status: approved
updated: 2026-12-07
---

# TEAM-HYDRATE — no silent dead button and no silent stale card in the team views

**Contract by `po`, scheduled run 2026-12-07 17:39 Europe/Zurich; `approved`, synthetic data only, gate «Simulation, synthetic data».** Follow-up package of block TEAM (FE-153), named on 2026-12-07 14:39 from the TEAM-1-F3 gates and `aia` AUT-340 (one rule, one component, one gate window). **Starts after TEAM-AUTOPLAN-1 (#2261) is merged**; no competing Engineering merge (README rule 12). `eng` confirms the contract by comment.

## Problem

IMPLEMENTED (TEAM-1-F3, #2272, merged `03ae4a1c`, accepted with TEAM-1 on `3f7db184`): a write button (`onClick`) on `/team` and `/field` is not tappable before hydration, so a tap is never lost silently. Four gaps remain, named by the gates and `eng`, not invented here:

1. **F3-5 / UXR-407 / CGR-343:** if hydration never completes, the buttons stay dead with no reason given; the nurse cannot tell a slow page from a broken one (`uxa` [7482380464](https://github.com/Ivica1984/navora-mvp/pull/2272#issuecomment-7482380464) point 2; `cra` [7482410972](https://github.com/Ivica1984/navora-mvp/pull/2272#issuecomment-7482410972) point 1, S2).
2. **CGR-342:** the same unguarded `onClick` write buttons exist outside `/team` and `/field`: `/team/tagesplan` (`day-plan-client.tsx`), `/team/vorschlaege` (`suggestions-client.tsx`), `/team/einsatzgebiet` (`reach-client.tsx`); line numbers in the `cra` gate (S2).
3. **TEAM-1-F4 (`eng` limit 2 on #2272):** submit buttons already present in the server HTML were not in F3's scope; whether a tap on them before hydration is lost is UNKNOWN.
4. **Stale card after `57014` (`eng` on #2272, path 24 on `03ae4a1c`):** a take was committed, the reload of `/team` hit a stalled database, and the offer card stayed for over 20 s with no error line. Whether the screen tells the nurse anything in that case is UNKNOWN (no test asserts it).

Product rule (PO 2026-12-07 11:39, unchanged): **a write tap on `/team` or `/field` is never lost silently.** This package extends it to the other team routes and to the two silent states above.

## Users and journey step

The self-organised team and its nurses (`/team`, `/team/tagesplan`, `/team/vorschlaege`, `/team/einsatzgebiet`, `/field`, 390 px). Journey steps Team Decision (take a case), Planning (day plan, suggestions, reach) and Visit (field actions).

## Outcome

A nurse never sees a button that silently does nothing and never sees an old card as if it were current: either the action works, or the screen says in one line what is wrong and how to reload.

## Acceptance criteria (fixed residual list H1–H6)

- **H1 Page not ready (UXR-407, CGR-343):** on `/team` and `/field` a line rendered on the server and removed on hydration becomes visible after **8 s** (value PROPOSED by `uxa`, set by `po` for the simulation; screen timing only, no clinical rule), wording by `uxa`, at present «Die Seite ist noch nicht bereit. Bitte neu laden.», with a plain link that reloads without JavaScript; the same line in `<noscript>`. Tests: e2e with `javaScriptEnabled: false` asserts the line is visible and «Fall übernehmen» is not tappable; the normal e2e asserts the line is absent after hydration.
- **H2 Same guard on the other team routes (CGR-342):** every `onClick` write button on `/team/tagesplan`, `/team/vorschlaege` and `/team/einsatzgebiet` is not tappable before hydration, as in F3; the PR lists each button. Red-first: one e2e per route that taps before hydration is red on the current code and green after. «Woche jetzt vorschlagen» (#2261) is covered by F3-R2 inside TEAM-AUTOPLAN-1; if it is not, it is listed here.
- **H3 Server-HTML submit buttons (TEAM-1-F4):** `eng` lists the submit buttons on the five routes above that exist before hydration and shows for each, with a test, either that a submit before hydration is applied (form works without JavaScript) or that it is guarded as in H2. No button left unexamined.
- **H4 No silent stale card:** after a committed write on `/team` (take a case, take a released visit) whose following reload fails (`57014` or another load error), the screen shows one visible line that the change was saved and the view is not current, with «Erneut laden», and never presents the old card as open. Wording by `uxa`; reuse of an existing load-error pattern is preferred (HOW is `eng`'s). Test: e2e that forces the reload error after a committed take (CI only is acceptable; name the limit if staging cannot trigger it).
- **H5 No regression:** nothing changes after hydration (same labels and classes; `e2e`, `ui-screenshots` green); full `staging-smoke` green on the merge commit or later, `FAILED_PATHS: 0`.
- **H6 Acceptance:** `ci` green on the merge commit; `staging` job log; full `staging-smoke` green without rerun; `ci-repeat` 10/10 (`db`, `e2e`) inside the ADR-198 window; `eng` names the Render app commit and database version.

## Rules and their input class

No new care rule. H1–H4 are screen states (render, hydration, load error); no input class applies. The 8 s bound is a UX timing value, not a clinical threshold. No migration expected; if one is needed, `eng` names why.

## AI leverage

No AI leverage, with reason: this package is about reliability of taps and honesty of the screen; there is nothing to prepare or draft.
1. **Remove:** the nurse's guessing whether a tap worked (and the phone call to a colleague to check).
2. **Rules:** deterministic render and hydration states only.
3. **Monitor:** the existing app log of load failures (`team.visit_alerts_unavailable`, `field.load_failed`) stays the monitor; no new monitor.
4. **AI prepares:** nothing. 5–7. Unchanged: the nurse decides and signs as before.
- Gate: none for AI; D-35 rule A unchanged; synthetic data only. The AI must never act in this item.

## Integration (FE-136)

1. Views changed: `/team`, `/field`, `/team/tagesplan`, `/team/vorschlaege`, `/team/einsatzgebiet` (one line each, button states); day, week, month, staff, management and external-order views unchanged.
2. Shared records: read and written as today; no new record, no duplicate data.
3. Downstream workflows: unchanged (take, release, plan).
4. Notifications and audit: none new; the honest limit is that a load error is logged as today.
5. Protection: the database re-checks of take and plan stay the authority; the guard only prevents silent loss.
6. Staging path: full `staging-smoke` as regression (paths 23 and 24 tap on `/team`); H1 and H4 may be CI-only (named limit).

## Out of scope

Staging database capacity or plan (Free tier, `57014` cause); offline-first `/field`; any new action or screen; the client and order views (FE-154); TEAM-COVER.

## Constraints and references

Brief `TEAM-1.md` (F3-1–F3-5, PO 2026-12-07 11:39 and 14:39); `aia` AUT-340 (journal `2026-12-07-1419-aia.md`); gate lines on #2272; ADR-198 window; FE-089 (3): findings during this package go to named follow-ups, not into this list.

## Reviews

`uxa` (H1 and H4 wording and timing; H2 visible state), `cra` (H2, H4: no silently lost or stale clinical action), both on one ready head in one window. `lca` not needed (no legal rule). `aia` advisory.

## Vision check (FE-070 (7), short)

Serves values 1, 2 and 4: a nurse wastes no time on dead buttons and does not believe a case is still open that a colleague already took; no hierarchy added, no money flow through NAVORA. Estimate by `eng`.

## Open questions for engineering

1. Can H1 be one shared component used by all five routes (one place for the 8 s rule)?
2. Can H4 be forced in CI without a database change (for example by failing the reload request in the test)?
3. Does any H3 submit button need a server change to work without JavaScript? If yes, cut it out as a named follow-up rather than widen this package.

## PO status

**2026-12-07 17:39 Europe/Zurich:** `approved`. Start after TEAM-AUTOPLAN-1 (#2261) is merged. `eng` confirms the contract by comment.
