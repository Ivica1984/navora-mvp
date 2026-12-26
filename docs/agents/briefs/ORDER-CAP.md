---
id: ORDER-CAP
title: Client order list never hides orders silently (named fix, = STAB1-F5 (a))
author: po
status: approved
updated: 2026-12-08
---

# ORDER-CAP — Client order list never hides orders silently

Named fix (FE-070 (1)), decided by `po` in the scheduled run 2026-12-08 01:39 CET on `eng`'s proposal (A) ([#2292, 2026-12-08 01:50 eng run](https://github.com/Ivica1984/navora-mvp/pull/2292)). It closes the follow-up STAB1-F5 (a) (PO 2026-11-21 09:39, PERF1 scope decision 2026-11-22 02:39), which was OPEN until now.

## Problem
IMPLEMENTED (read from `supabase/schema/functions/public.client_orders.sql` on `recovery/main`): `client_orders()` returns every order of the client account, past and future, ordered by `starts_at` ascending, without a bound. PostgREST returns at most 1000 rows. A client with 1000 or more orders therefore sees a full-looking list and **silently misses its newest orders** — exactly the ones a nursing home or private client still has to watch (cover state, «noch nicht abgedeckt»).

Evidence: `staging-smoke` 47947762647 on `9dbf9d4d`, path 5, 2026-12-08 01:24: «the client's order list shows 1000 rows, the API row cap (1000)». The STAB1-F4 guard failed closed as designed. Since then every `staging-smoke` run stops at path 5, so no package can be verified on staging (TEAM-AUTOPLAN-1, SIG-RUN-ISOLATE-F1-FLAKE, TEAM-HYDRATE H5/H6).

Classified as a **substantial function defect in the agreed flow** (client → order → cover state): a client cannot rely on the list to show an uncovered upcoming order. Patient-safety relevance: an uncovered shift that the client never sees is not escalated by the client.

## Users and journey step
Client (nursing home, hospital, private client) on `/order`; every other reader of `client_orders()` (`eng` lists them in the ready report; the HD-2 comment names the home plan). Journey step: Referral/Order → cover state.

## Outcome
A client always sees every upcoming and running order with its cover state; past orders are bounded, and the page says how many older orders exist instead of dropping them.

## Acceptance criteria (fixed residual list OC1–OC6; no further merge condition, FE-089 (3))
- [ ] **OC1 — upcoming complete:** every order of the account with `ends_at` ≥ now (Zurich) is returned, regardless of how many past orders exist. Red-first pgTAP with 1001 synthetic past orders plus one future order: on the base the future order is missing from the first 1000 rows (red), on the fix it is returned (green).
- [ ] **OC2 — past bounded:** past orders (`ends_at` < now) are returned only for the last **30 days**; ordering: upcoming first by `starts_at` ascending, then the bounded past by `starts_at` descending (or two calls; HOW is `eng`'s).
- [ ] **OC3 — older counted, never hidden silently:** the client sees one line stating how many older orders exist (count only, no list in this fix). Wording `uxa` at the gate.
- [ ] **OC4 — no silent cap anywhere on this path:** if the upcoming orders alone reach the API row cap, the page says so in text (fail visible), never a full-looking list. Unit or e2e test.
- [ ] **OC5 — access unchanged:** same function contract as today for who may read: `security definer`, `search_path ''`, `is_client_member`, `access_ended` (LEAVE1-3) kept; revokes and grants kept and proved by a catalogue test; negative test: a member of another client account and a user whose access ended see 0 rows. Changed from its source file (`fn-source`, whole function, TESTS 6), one migration through the CI `staging` job.
- [ ] **OC6 — smoke guard stays:** `assertBelowRowCap` (STAB1-F4) is not removed or weakened; after the merge, `staging-smoke` path 5 passes on `navora-staging` without any data clean-up.

## Rules and their input class
One display rule of the class *visit/schedule fact* (an order's `ends_at` against now). No ranking, routing or escalation change; no clinical content.

## AI leverage
No AI leverage, with reason: this is a correctness fix of a read path. Fixed rule only; no model. D-35 rule A unchanged.

## Integration (FE-136)
1. Views changed: external-order view (`/order`); any other reader of `client_orders()` as listed by `eng` (unchanged in behaviour except the bound).
2. Shared records: reads `partner_requests` and `private.order_client_state` only; no write.
3. Downstream workflows: none.
4. Notifications and audit: none (read path).
5. Rules and re-checks: OC1–OC5 in pgTAP; access rules unchanged.
6. Staging path: `staging-smoke` path 5 and following on `navora-staging` after the `staging` job applied the migration.

## Out of scope
- A paged or searchable archive of older orders (follow-up, not named yet).
- Withdrawing or cancelling orders by the client.
- **Option (B), a clean-up of synthetic smoke orders on `navora-staging`: not decided.** It would hide the product defect; it needs an explicit founder or PO decision naming it (STAGING 2) and is not taken in this run.

## PO amendment 2026-12-08 02:39 (OC6 path; [decision](https://github.com/Ivica1984/navora-mvp/pull/2300#issuecomment-7502251135))
`eng` measured on `navora-staging` (smoke client account, 2026-12-08 ~02:05): 1000 orders = 802 upcoming + 198 past ≤ 30 days, 0 older. OC1–OC5 alone leave path 5 at the row cap. **(C1) approved inside this PR as the means to OC6** (OC6 wording unchanged; no new merge condition): smoke paths 1, 2 and 5 read used days for their search window only, through one new read-only function (days only, no order content; same access contract and tests as OC5; window bounded server-side so the result cannot reach the row cap, bound named by `eng`); `assertBelowRowCap` stays on every list read. **(C2)** → named follow-up **ORDER-CAP-F1** (upcoming list bounded by time with a count of later orders; `uxa`, `cra`; brief by `po` after ORDER-CAP merges). **STG-SMK-GROWTH** named (smoke orders far ahead grow ~30/day, estimate; `eng` proposes a lifecycle). Option (B) still undecided.

## Gates
`uxa` (OC3/OC4 wording, 390 px) and `cra` (no upcoming order hidden; access negatives) in one window on the ready head (FE-097). Gate «Simulation, synthetic data».

## Order
First in *Active now* among Engineering work, because it blocks every staging verification. It may be built and merged next to TEAM-HYDRATE as a named fix (one Engineering merge per run; first ready head first; on a tie ORDER-CAP first).

## PO note 2026-12-10 18:39 (row cap crossed by upcoming orders; [decision](https://github.com/Ivica1984/navora-mvp/pull/2449#issuecomment-7594928030))
`eng` measured on `navora-staging` (read-only, ~17:2x UTC): the smoke client account has **1018 upcoming orders** (330 created in November, 688 in December, ~70 a day), so the upcoming list alone is above the cap; a fresh smoke order ranks behind row 1000 and is cut from `/order` (OC4 line shown, as designed). Smoke paths 5 and 1 are red deterministically (`po` read path 1 in job 149328039425). OC6 «path 5 passes without data clean-up» no longer holds on today's data. **Named fix R-SMK-CAP** (test only, first in *Active now*): fresh-order cover state read through a bounded read, plus a smoke assertion that the OC4 line is visible at the cap; `assertBelowRowCap` stays. Evidence added to **ORDER-CAP-F1** (CGR-351): the cap is reachable by one client in weeks at today's smoke rate, so a busy nursing home could reach it too; ORDER-CAP-F1 stays required before any acceptance «released for real persons and data». **STG-SMK-GROWTH** (smoke data lifecycle) stays named; growth now measured, not estimated. `po` ran no test, re-ran no job and touched no database.

## PO note 2026-12-10 19:39 (R-SMK-CAP-A; [decision](https://github.com/Ivica1984/navora-mvp/pull/2453#issuecomment-7596566576))
`eng` found that a bounded cover read is not possible with test files only (no single-order client read; direct PostgREST call rejected: second host beside ADR-205, settings change). **Approved inside #2453:** `GET /api/order/state?id=<uuid>`, own session only, through the existing `client_orders()` (no migration, no grant, no new field), answer `{ headline, detail }` from `clientCoverLines`; 400 / 404 identical for foreign and unknown / 500 `orders.state_failed`; red-first unit and e2e incl. negatives; smoke paths 1, 5, 6 use it only at the cap. A `p_id` parameter stays in ORDER-CAP-F1. Gate `cra` («Simulation, synthetic data»): (i) access negatives, (ii) strings identical to `/order`. `po` read `eng`'s analysis, not the code, and ran no test.
