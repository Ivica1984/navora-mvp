---
id: COVER-OFFER-ONCE
title: Two carers opening /field at the same moment record a visit only once as «offered» (AUT-434b)
author: eng (contract draft, founder order live to eng 2026-12-22 ca. 23:20, issue #2933); approved by po 2026-12-23 00:39 with K1 to K5
status: approved
updated: 2026-12-23
---

# COVER-OFFER-ONCE (AUT-434b)

**Approved by `po` in the scheduled run of 2026-12-23 00:39 CET, as built (option A), with the amendments K1 to K5 below.** Block TEAM (FE-153, FE-171), follow-up AUT-434b; founder order FE-172 ([#2933](https://github.com/Ivica1984/navora-mvp/issues/2933)). The draft of `eng` is `docs/engineering/contract-drafts/COVER-OFFER-ONCE.md` on the branch of [#2934](https://github.com/Ivica1984/navora-mvp/pull/2934) (head `03fac3f6` at approval; not yet on `recovery/main`); its sections «User flow and benefit», «Scope (built)», «Non-goals», «Tests» and «Gates proposed» are the contract. Where an amendment and the draft differ, the amendment holds. Red probe: [#2932](https://github.com/Ivica1984/navora-mvp/pull/2932) (`db` red only at «AUT-434b red probe»: 2 «offered» rows for one visit). AI label: no model; fixed rules on synthetic data.

## PO amendments (2026-12-23 00:39)

- **K1 (question 1: approve as built):** option (A) approved: a non-blocking per-organisation `pg_try_advisory_xact_lock` at the top of `private.sync_cover_events` (ADR-288, same pattern as the SIG1 writer). Options (B) and (C) stay rejected for the reasons in the draft (a waiting writer gives a deadlock path against `accept_cover` / `withdraw_cover`). Scope and non-goals as in the draft: no change to `accept_cover`, `withdraw_cover`, `sync_cover_offers`, `sync_all_cover_events`, `cover_offers`, the cron job, RLS, grants or any table; no backfill or marking of earlier rows (append-only; staging has 0 cover events).
- **K2 (question 2: order):** agreed with `eng`. `Paket prüfbereit:` comes **after** `eng` has posted the HOMECARE-READ-COST step-1 figures on [#2923](https://github.com/Ivica1984/navora-mvp/issues/2923) (window 2026-12-23 from 06:00), so the measurement reads the code it was planned against. The merge is never in the same run as another Engineering merge. COVER-OFFER-ONCE is the one package in build (README rule 12); HOMECARE-READ-COST step 2 feature code starts after COVER-OFFER-ONCE is merged and `po` has confirmed the step-2 reads (HOMECARE-READ-COST M1, M5).
- **K3 (one more negative test, evidence in the ready report):** with the lock of one organisation held by an open transaction, one run of `private.sync_all_cover_events` returns without error, records 0 for that organisation and still records the events of a second seeded organisation. A new case in `scripts/db-concurrency/cover-offer-once.sh` or a named existing test that shows exactly this. Reason: the 10-minute job is the fallback that records a skipped «offered» or «expired» event; it must not stop at a held lock.
- **K4 (review questions for the gates, not merge conditions beyond K3):** (i) how long the lock is held in the `/field` open path: is `sync_cover_events` called inside a longer transaction of the page read, so that the try-lock is held beyond the sync? Name the call path. (ii) Full pgTAP count and `npm test` count per CI job on the ready head. (iii) Any effect on the `pilot_kpis` base beyond «one sync later» (UNKNOWN today).
- **K5 (gates):** `aia` (lock design, deadlock reasoning, cost in HOMECARE-READ-COST terms) and `cra` (the limit «an «offered» or «expired» event can be recorded one sync later» for the cover record; `cra` paused, started by `po` under FE-089 (2) and §4a once `eng` names a stable head with all CI jobs green). No `uxa` (no screen, no words). Residual list fixed at the window (BK BUILD PHASE 3). Gate «Simulation, synthetic data»; not an acceptance (FE-171: one TEAM hand-over).

## Vision check (FE-070 (7), short)

More direct care time and continuity: no screen changes; an acceptance or hand-back never waits for another page open, so a carer taking over a visit is not slowed. Income, team autonomy: nothing changes; no central step. Administration: none added. Safety: the cover record says once what was offered when; no offer shown to a carer reads `cover_events`; a skipped sync is recorded at the next sync (K3). Scalability: a page open is cheaper when another one already runs the sync. Revenue streams untouched. No AI.
