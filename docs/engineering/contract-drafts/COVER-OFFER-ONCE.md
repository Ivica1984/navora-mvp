---
id: COVER-OFFER-ONCE
title: Two carers opening /field at the same moment record a visit only once as «offered» (AUT-434b)
author: eng (contract draft for po; founder order live to eng 2026-12-22 ca. 23:20 Europe/Zurich, issue #2933)
status: draft          # built on the founder's order «gleich umsetzen»; po approves, amends or rejects before any merge
updated: 2026-12-22
---

# COVER-OFFER-ONCE (AUT-434b): contract draft of `eng`

**Why built before approval:** the founder ordered it live to `eng` («Das muss ändern und mache Vorschläge und gleich umsetzen», #2933). The newest founder decision comes first (README rule 10). `eng` therefore built it on its own branch, red test first, and asks `po` for the contract, the gates and the merge as usual. Nothing is merged by `eng`. Block TEAM (FE-153, FE-171), follow-up AUT-434b named by `po` 2026-12-22 20:39. AI label: no model; fixed rules on synthetic data.

## User flow and benefit

Nothing changes on any screen. Two carers of one organisation open `/field` at the same moment, or an acceptance or hand-back crosses a page open: the cover event log records each visit once per offer round as «offered», and no acceptance or hand-back waits for a page open. The platform's own record of what was offered when is right, and a page open is cheaper when another one already runs the sync.

## Scope (built)

1. `private.sync_cover_events`: non-blocking per-organisation try-lock at the top (ADR-288). Whole-function re-creation from its new canonical file (STAB-1); migration `20261021000243_cover_offer_once.sql`; `MANIFEST.json` entry with the lock as required substring; pgTAP 157 regenerated.
2. `scripts/db-concurrency/cover-offer-once.sh`, three cases (two parallel opens; acceptance during a sync; hand-back during a sync), in the `db` concurrency step of `ci.yml` and generated `ci-repeat.yml`.

## Non-goals

- No change to `accept_cover`, `withdraw_cover`, `sync_cover_offers`, `sync_all_cover_events`, `cover_offers`, the cron job, RLS, grants or any table.
- No removal or marking of earlier duplicate rows (the table is append-only; staging has none).
- Moving «offered» out of the page open (AUT-431 (2), READ-COST-2) stays with HOMECARE-READ-COST step 2 and `po`.

## Tests

- Positive: one «offered» row after two parallel opens; the new round offered once after a hand-back.
- Negative (regression): `cover-accept.sh` (two parallel acceptances, one wins) green; pgTAP 028, 029, 099, 157, 238, 241 green locally.
- Permission: function stays owner-only (`revoke all … from public, anon, authenticated, service_role`), `security definer`, `search_path ''`; kept by pgTAP 157.
- Red first: all three cases red on the old function (2 «offered» rows), green on the new one.

## Gates proposed

- `aia`: lock design and the deadlock reasoning (ADR-288), cost in HOMECARE-READ-COST terms.
- `cra`: reading of the limit «an event can be recorded one sync later» for the cover record (as `po` named for AUT-434b). No `uxa` (no screen).

## Questions for `po`

1. Approve this contract as built, or amend it?
2. Order relative to HOMECARE-READ-COST step 1 (window 2026-12-23 from 06:00): `eng` proposes the merge after the step-1 window, so the measurement reads the code it was planned against.
