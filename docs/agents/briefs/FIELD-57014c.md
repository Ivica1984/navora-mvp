---
id: FIELD-57014c
title: /field und Auftraggeberlisten laden unter Last — Zugangsprüfung einmal pro Abfrage statt pro Zeile
author: eng (proposal; po approves)
status: draft
updated: 2026-12-12
---

# FIELD-57014c — `/field` and the client order list load under load (proposal by `eng`)

**Status:** PROPOSED by `eng`, scheduled run 2026-12-12 19:09 Europe/Zurich. Not approved. Per *Active now* (update 2026-12-12 18:39) `po` approves this brief **before any code**. Block TEAM (FE-153). Founder frame FE-165: «Lösen erst ohne zusätzliche Kosten» (no plan or cost change). Basis: [`docs/engineering/FIELD-57014c_BASELINE.md`](../../engineering/FIELD-57014c_BASELINE.md) §1 (window measurement and per-call root cause, read-only, synthetic users). Nothing here is invented: every figure is measured there. Figures that are estimates are labelled as estimates.

## Problem

The nurse's `/field` main list and the `/team` reads fail on `navora-staging` with `57014` (statement timeout) during the staging smoke. This happened three times in a row on 2026-12-12 (smokes 48987337503 and 48993502376; Render log `field.load_failed`, `field.since_last_load_failed`, `signals.load_failed`). While this keeps happening, TEAM R6 (`full=yes`) cannot close and the TEAM block cannot be accepted. The failure is fail-closed (an error page, no wrong data). It is still a care-delivery defect: a nurse who cannot load her day list cannot see her visits.

Measured cause (baseline §1.3):
- **(A)** Every RLS row helper (`private.is_org_member`, `is_team_member`, `is_client_member`) re-runs the LEAVE1 check `private.access_ended(auth.uid())` **for every row**. The restrictive policy `leave1_access_open` already does the same check **once per query** on 74 tables. On one `/field` load (8 reads, synthetic nurse) this repeated check is about **65 % of the database time** (745 calls, 604 ms of about 930 ms).
- **(B)** `client_order_counts()` still checks client membership per order (1 408 calls, 1 004 ms of 1 044 ms). `client_orders()` was fixed for the same pattern in FIELD-57014b R2 (1).
- **(C)** `client_orders()` cost grows with the number of synthetic smoke orders (1 406 on the smoke client account, 1 134 upcoming; STG-SMK-GROWTH).

Window share (interim, 46.5 min of smoke window, baseline §1.2): client order reads 139 s, `/field` day reads 84 s, `institution_plan` 80 s, signal job 21 s. The signal job is not a leading cost by day.

## Users and journey step

Nurse (`/field`, care delivery: day list, since-last, notes, reports, door notes, quality, safety alerts, status notes). Team (`/team`: visit alerts, case assessments, order offers, signals). Client (`/order`: order list and counts). Operator: fewer statement timeouts on staging.

## Outcome

The same pages return the same rows, but the LEAVE1 access check runs once per query instead of once per row. `/field` and `/order` spend clearly less database time per load, so the staging smoke stops hitting `57014` on these reads.

## Scope (proposed order: by measured window share; a tie goes to `/field`)

1. **C1 — Row helpers in RLS policies without the repeated access check (lever A).**
   - Three new private helpers `private.rls_is_org_member(org)`, `private.rls_is_team_member(team)`, `private.rls_is_client_member(acc)`. Each holds the **same membership condition** as today's helper, **without** the trailing `not private.access_ended(...)`. Same `security definer`, `search_path ''`, `stable`. No grant to `anon`.
   - Policies **only** on tables that carry the restrictive `leave1_access_open` policy switch from the old helper to the `rls_` helper. Policies on the 4 tables without that policy stay unchanged.
   - The old helpers are **not** changed. They are still used inside security-definer functions such as `private.reads_visit`, `client_orders()` and the `order_*` functions, where no restrictive policy applies.
   - Why this is the same answer: RLS returns a row only if a permissive policy is true **and** every restrictive policy is true. On these tables `leave1_access_open` already requires `not access_ended(auth.uid())`, with the same user. The removed term can never change the result there.
   - Question for `po` and `cra`: **all** qualifying tables in one migration (one uniform rule, one catalogue test; `eng` recommendation), or only the tables read by `/field` and `/team` first.
2. **C2 — `client_order_counts()` reads the caller's client accounts once per call (lever B).** This is the same change as FIELD-57014b R2 (1) for `client_orders()`. Whole-file `create or replace` from `supabase/schema/functions/public.client_order_counts.sql` (TESTS 6). `private.is_client_member` stays the one membership rule.
3. **C3 — Smoke test data stays bounded (lever C, STG-SMK-GROWTH).** Test-instrument change only. Every smoke order is ended or released by the run that created it, or is created in a near-future window that ages out. Any cleanup of existing synthetic residue on `navora-staging` follows a rule that `po` names (see open question 3). No product change.
4. **Not in this package (named follow-ups):** `institution_plan` (lever D; analyse after C1, because its own policies use the same helpers and C1 may already lower it); `evaluate_all_signals()` cost (CRON-CADENCE stays unplaced; by day it is about 21 s per smoke window); `client_orders()` per-order cover state (ORDER-CAP-F1 class).

## Acceptance criteria (tests named; red first)

1. **Red, then green, counted without a wall clock (pgTAP):** one `field_visits(day)` read by a synthetic team member with N visits calls `private.access_ended` a **constant** number of times, independent of N. Today it grows with N (408 calls for 21 rows on staging). The same count applies to `team_visit_alerts()` and one `/field` side read.
2. **Equality (pgTAP):** for a fixture with members, a coordinator, a covering nurse (`reads_visit`), a client member and an ended member, the 8 `/field` reads, `team_visit_alerts()`, `team_case_assessments()`, `team_order_offers()`, `my_signals()`, `client_orders()` and `client_order_counts()` return the **same rows** before and after the change. The "before" side is a frozen copy of today's policies or functions, test-only.
3. **Negative, LEAVE1 (pgTAP):** an ended member (`member_access_events` kind `ended`; also contract end passed; also start date in the future) reads **0 rows** from every table whose policy changed, and from every read function in criterion 2.
4. **Negative, foreign team, foreign organisation, foreign client account:** 0 rows, unchanged.
5. **Catalogue (pgTAP):** (a) every policy that uses an `rls_` helper is on a table that has the restrictive `leave1_access_open` policy; (b) no policy on a table without it uses an `rls_` helper; (c) the `rls_` helpers have `security definer`, `search_path ''`, no execute for `anon`; (d) the old helpers are unchanged (body compared to the frozen copy).
6. **C2:** `client_order_counts()` calls `private.is_client_member` at most once per caller account, not per order (count), with an equality check against the frozen copy.
7. **Staging (read-only measurement after the merge):** the per-load database time of the 8 `/field` reads for the synthetic nurse, and of `client_order_counts()`, is reported against baseline §1.3 (target: at least halved; this is an estimate, not a promise). Then one `staging-smoke` with `full=yes` without `57014`, which is TEAM R6.
8. CI `app`, `db`, `e2e`, `ui-screenshots` and `staging` green on the head; `cra` gate clear.

## Rules and their input class

No rule is added or changed. This is access-control plumbing with an identical answer. LEAVE1 (access end) stays in force: it is enforced by the restrictive policy, and the catalogue test 5 proves that the policy is present.

## AI leverage

None. This is a database performance fix; no model is involved. Remove: none for users. The administrative gain is indirect: the day list and the order list load reliably.

## Integration (FE-136)

1. Views: `/field` (all day reads), `/team` (alerts, assessments, offers, signals), `/order` (list, counts). Unchanged on screen.
2. Shared records: read only; no new table and no new column.
3. Downstream workflows: none.
4. Notifications and audit: none change. RLS changes are recorded by the migration itself.
5. Deterministic rules and re-checks: LEAVE1 restrictive policy (unchanged); membership rules (same condition).
6. Staging path: existing smoke paths 3, 23 and 24 (nurse `/field`, team, client order). No new path, because the flow does not change. Criterion 7 is the measured evidence.

## Gate

`cra`, on RLS equivalence and LEAVE1. Review questions from `eng`: (1) Is the restrictive-policy argument (lever A) sufficient, or do you want the old helper kept on any table with a special access path (cover nurse, coordinator)? (2) All tables at once, or `/field` and `/team` first? (3) Is the fixture in criterion 2 complete for the access paths you know?

## Way back

One new migration that switches the policies back to the old helpers and drops the `rls_` helpers. It is generated from the frozen copy. No data change. C2: the previous source file in a new migration.

## Open questions for `po`

1. C1 all at once or in two steps (see Scope 1).
2. C3 in this package, or as its own test-instrument item right after it?
3. Which rule governs cleaning existing synthetic smoke residue on `navora-staging`, or is it only "stop the growth"? `eng` does not write on staging without a named rule.

## Estimate (labelled as estimate)

C1 and C2 with tests: about 3–5 hourly runs, plus CI and the `cra` gate. C3: about 1–2 runs.

## Out of scope

Plan or cost changes (FE-165). Signal cadence or rules (CRON-CADENCE). Any change to who may read what. New indexes, unless a measurement after C1 shows a sequential scan on a hot path (then it is proposed separately).
