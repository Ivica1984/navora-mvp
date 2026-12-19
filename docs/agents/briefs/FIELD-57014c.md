---
id: FIELD-57014c
title: /field und Auftraggeberlisten laden unter Last — Zugangsprüfung einmal pro Abfrage statt pro Zeile
author: eng (proposal); po (approval 2026-12-12 19:39)
status: approved
updated: 2026-12-12
---

# FIELD-57014c — `/field` and the client order list load under load (proposal by `eng`)

**Status:** PROPOSED by `eng`, scheduled run 2026-12-12 19:09 Europe/Zurich. ~~Not approved.~~ **Approved by `po` 2026-12-12 19:39 with answers and amendments, see §PO status.** Per *Active now* (update 2026-12-12 18:39) `po` approves this brief **before any code**. Block TEAM (FE-153). Founder frame FE-165: «Lösen erst ohne zusätzliche Kosten» (no plan or cost change). Basis: [`docs/engineering/FIELD-57014c_BASELINE.md`](../../engineering/FIELD-57014c_BASELINE.md) §1 (window measurement and per-call root cause, read-only, synthetic users). Nothing here is invented: every figure is measured there. Figures that are estimates are labelled as estimates.

## Problem

The nurse's `/field` main list and the `/team` reads fail on `navora-staging` with `57014` (statement timeout) during the staging smoke. This happened three times in a row on 2026-12-12 (smokes 48987337503 and 48993502376; Render log `field.load_failed`, `field.since_last_load_failed`, `signals.load_failed`). While this keeps happening, TEAM R6 (`full=yes`) cannot close and the TEAM block cannot be accepted. The failure is fail-closed (an error page, no wrong data). It is still a care-delivery defect: a nurse who cannot load her day list cannot see her visits.

Measured cause (baseline §1.3):
- **(A)** Every RLS row helper (`private.is_org_member`, `is_team_member`, `is_client_member`) re-runs the LEAVE1 check `private.access_ended(auth.uid())` **for every row**. The restrictive policy `leave1_access_open` already does the same check **once per query** on 74 tables. On one `/field` load (8 reads, synthetic nurse) this repeated check is about **65 % of the database time** (745 calls, 604 ms of about 930 ms).
- **(B)** `client_order_counts()` still checks client membership per order (1 408 calls, 1 004 ms of 1 044 ms). `client_orders()` was fixed for the same pattern in FIELD-57014b R2 (1).
- **(C)** `client_orders()` cost grows with the number of synthetic smoke orders (1 406 on the smoke client account, 1 134 upcoming; STG-SMK-GROWTH).

- **(E)** The order cover state is computed per order (`private.order_member_step`, about 14 ms per order and member). It is shared by `institution_plan`, `client_orders()` and `team_order_offers()`.

Window share over the whole smoke 49005213215 (baseline §1.4, 71.7 min): order cover readers (`institution_plan`, `client_orders()`, `team_order_offers()`) about 40 %; team reads 19.9 %; `/field` day reads 16.7 %; `client_order_counts()` 8.2 %; signal job 4.5 %. That smoke was red again at path 23, with `57014` on `team_visit_alerts` and `field_since_last` in the Render log (18:32:32–33 UTC).

## Users and journey step

Nurse (`/field`, care delivery: day list, since-last, notes, reports, door notes, quality, safety alerts, status notes). Team (`/team`: visit alerts, case assessments, order offers, signals). Client (`/order`: order list and counts). Operator: fewer statement timeouts on staging.

## Outcome

The same pages return the same rows, but the LEAVE1 access check runs once per query instead of once per row. `/field` and `/order` spend clearly less database time per load, so the staging smoke stops hitting `57014` on these reads.

## Scope (proposed order and why it deviates from pure window share)

The rule from `po` is: order by measured window share, and a tie goes to `/field`. The largest group (E, about 40 %) is driven mainly by the number of synthetic smoke orders (§1.3 C), and its product fix touches qualification logic. `eng` therefore proposes: **C3 stops the growth that drives E** (test instrument only), **C1 and C2 are the product fixes** (output-identical, about 33 % of the window plus the 8.2 % of C2). The **E rewrite** stays a named follow-up and is measured again after C3. `po` decides the order (open question 1).

1. **C1 — Row helpers in RLS policies without the repeated access check (lever A; `/field` 16.7 % and team reads 19.9 %).**
   - Three new private helpers `private.rls_is_org_member(org)`, `private.rls_is_team_member(team)`, `private.rls_is_client_member(acc)`. Each holds the **same membership condition** as today's helper, **without** the trailing `not private.access_ended(...)`. Same `security definer`, `search_path ''`, `stable`. No grant to `anon`.
   - Policies **only** on tables that carry the restrictive `leave1_access_open` policy switch to the `rls_` helper. Policies on the 4 tables without that policy stay unchanged.
   - The old helpers are **not** changed. They are still used inside security-definer functions (`private.reads_visit`, `client_orders()`, the `order_*` functions), where no restrictive policy applies.
   - Why the answer is the same: RLS returns a row only if a permissive policy is true **and** every restrictive policy is true. On these tables `leave1_access_open` already requires `not access_ended(auth.uid())`, for the same user. The removed term can never change the result there.
2. **C2 — `client_order_counts()` reads the caller's client accounts once per call (lever B, 8.2 %).** This is the same change as FIELD-57014b R2 (1) for `client_orders()`. Whole-file `create or replace` from `supabase/schema/functions/public.client_order_counts.sql` (TESTS 6). `private.is_client_member` stays the one membership rule.
3. **C3 — Smoke test data stays bounded (lever C, which drives E; STG-SMK-GROWTH).** Test-instrument change only. Every smoke order is ended or released by the run that created it, or is created in a near-future window that ages out. Any cleanup of existing synthetic residue on `navora-staging` follows a rule that `po` names (open question 3). No product change.
4. **Not in this package (named follow-ups):** **FIELD-57014d** order cover state set-based (lever E; `order_member_step` per order; output-identical, qualification limits untouched, own brief after re-measurement); `institution_plan` beyond E; `evaluate_all_signals()` cost (CRON-CADENCE stays unplaced; 4.5 % by day).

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

1. Order: C1 + C2 first (product, output-identical) with C3 right after, or C3 first because it lowers the largest group (E) without product risk? And C1 for all qualifying tables in one migration (`eng` recommendation: one uniform rule, one catalogue test) or `/field` and `/team` tables first?
2. C3 in this package, or as its own test-instrument item right after it?
3. Which rule governs cleaning existing synthetic smoke residue on `navora-staging`, or is it only "stop the growth"? `eng` does not write on staging without a named rule.

## Estimate (labelled as estimate)

C1 and C2 with tests: about 3–5 hourly runs, plus CI and the `cra` gate. C3: about 1–2 runs.

## Out of scope

Plan or cost changes (FE-165). Signal cadence or rules (CRON-CADENCE). Any change to who may read what. New indexes, unless a measurement after C1 shows a sequential scan on a hot path (then it is proposed separately).

## PO status

**2026-12-12 19:39 Europe/Zurich (scheduled PO run; signal (d): TEAM-path post-merge duties of SMK-P23-REOPEN still open, new red smoke 49005213215 on `f274b117` and `eng`'s measurement on [#2504](https://github.com/Ivica1984/navora-mvp/issues/2504) 18:37 UTC):** `approved`, with the answers and amendments below. `po` read the brief and baseline §1.3–1.4 as written by `eng`; `po` did not re-measure, did not read the Render log and ran no test. Classification of the smoke red: STG-DB-57014 class per `eng` (CONFIRMED by log per `eng`; not re-verified by `po`).

**Answers to the open questions:**
1. **Order: C1 + C2 first, in one Engineering PR; C1 for all qualifying tables in one migration** (one uniform rule, one catalogue test), as `eng` recommends. Reason: C1/C2 remove a cost that every real nurse load pays (care delivery first, value order 1, ties to `/field`); C3 lowers a cost that exists mostly because of the test instrument. If the `cra` gate answers review question (1) or (2) narrower (old helper kept on a table with a special access path, or `/field` and `/team` tables first), that narrowing is inside this brief and needs no new approval.
2. **C3 is its own test-instrument item right after C1 + C2** (`FIELD-57014c-C3`, no product change, no gate unless it touches `src/` or `supabase/`). It may be prepared as an unmerged probe while C1 + C2 is in review; it merges only after C1 + C2 (one package in build).
3. **Cleanup rule: only «stop the growth» in this package.** No deletion or rewrite of existing synthetic residue on `navora-staging` under FIELD-57014c or C3. Smoke orders may carry audit and journal rows (auditability before comfort), and `po` does not invent a retention rule. A residue cleanup becomes its own named item **STG-SMK-RESIDUE** (OPEN): `eng` proposes the rule (which rows, by which marker, through which CI path, what happens to audit rows); `cra` and, for retention of audit data, `lca` classify it at their next gate start; `po` decides placement afterwards. No manual write on any Supabase project.

**Amendments (part of the approved scope; not merge conditions of any other PR):**
- A1 (criterion 3): the fixture also holds a covering nurse (`reads_visit` path) **whose access has ended** while her cover row still exists; she reads 0 rows from every changed table and every read function of criterion 2.
- A2 (criterion 5): the catalogue test also fails if a future migration adds a policy with an `rls_` helper on a table that later loses `leave1_access_open` (test reads the live catalogue, not a fixed table list).
- A3 (criterion 7): the staging measurement after the merge is read-only and is reported with the smoke run ID and the window; «at least halved» stays an estimate, not an acceptance threshold. The acceptance evidence is TEAM R6: one `staging-smoke` `full=yes` without `57014`.
- A4: if C1 + C2 are merged and the next in-window smoke still shows `57014` on `/field` or `/team`, `eng` reports the new window share; `po` then places FIELD-57014d (lever E) or C3 by measured share. No plan or cost change (FE-165 (b)).

**Gate:** `cra` (RLS equivalence and LEAVE1), started by `po` under FE-089 (2) only after `Paket prüfbereit:` on a stable, fully green head. `lca`, `uxa` not needed (no screen, no new data, no retention change). `aia` advisory.

**AI label:** no model; fixed rules (RLS, LEAVE1) on synthetic data.

**2026-12-12 20:39 Europe/Zurich (scheduled PO run; signal (d): `staging-smoke` 49005741480 on `087df7eb` red at proven path 7, first run and rerun; also read `eng`'s criterion-1 deviation on [#2510](https://github.com/Ivica1984/navora-mvp/pull/2510) (19:26 UTC) and `aia` review 172 on #2504 (19:19 UTC), neither a signal of its own):** status stays `approved`; decisions:
- **D1, criterion 1 narrowed for C1 (accepted).** `eng` measured in CI (job 150764442610 vs base 150764297038; `po` did not re-read the logs) that `field_visits` and `field_notes` keep per-row calls through security-definer functions (`private.take_visit_place`, `private.observation_authorship`, `private.observation_qualification_missing`), so a constant count is not reachable by C1 alone. Criterion 1 for this PR is: (a) an upper bound per added row (≤ 1 `access_ended` per visit in `field_visits`, ≤ 5 per note in `field_notes`) and (b) fewer checks with the `rls_` policies than with the old ones, in one transaction; `team_visit_alerts()` stays constant. Reason: the measured reduction (about 5 of 6 checks per visit) is the benefit the brief asked for; the remainder is a different mechanism. Own judgement within the agreed goal (README rule 11).
- **D2, FIELD-57014c-C4 named, not placed:** the C2 pattern (membership once per call) in the security-definer `/field` and team read models (`take_visit_place`, observation functions, the other six `/field` reads, the team reads), each whole-file with an equality test. Placed by `po` after the A4 re-measure, by measured window share, against C3 and FIELD-57014d.
- **A5 (AUT-379 (e), privacy guard; added before the ready report):** the catalogue test also fails if any function body or view (live catalogue) references an `rls_` helper, and each `rls_` helper file carries a header comment that it is valid only inside a policy on a table with the strict `leave1_access_open`. Reason: an `rls_` helper outside a policy would skip the LEAVE1 check for a person whose access has ended (privacy; BK BUILD PHASE 3 exception class). AUT-379 (f) (role and command coverage of `leave1_access_open`) is a review question for the `cra` gate, not an amendment: criterion 5 already restricts `rls_` to permissive `to authenticated` policies under a `for all to authenticated` restrictive policy.
- **AUT-380:** recorded for STG-SMK-RESIDUE (end residue through product paths, no deletion, audit rows kept; `lca` retention classification and the existence of a client-order end path: UNKNOWN). No change to C3.
- **Path 7 red (49005741480):** `eng` classifies it with the Render log of that window (`57014` or not). If `57014`: STG-DB-57014 class, evidence for this package, no new item. If not: `eng` names a follow-up item with a red reproduction; it is not a merge condition of #2510.

**2026-12-12 21:39 Europe/Zurich (scheduled PO run; signal (a): `Paket prüfbereit: FIELD-57014c C1 + C2` on [#2510](https://github.com/Ivica1984/navora-mvp/pull/2510) at `bd55468b` (20:17 UTC)):** PR status **changes-requested** ([comment](https://github.com/Ivica1984/navora-mvp/pull/2510#issuecomment-7659466129)); brief stays `approved`.
- **A5 missing on `bd55468b`** (read by `po` from the branch: pgTAP 231 checks `prosrc` only for the twin comparisons; the eight `private.rls_*.sql` files carry no validity sentence; `eng` review 21:20 finds the same). A5 is part of this approved brief, not a new merge condition. CI on `bd55468b`: six check runs `success` (run level, read by `po`).
- **No `cra` gate start** on `bd55468b` (FE-089 (2): stable final head). `eng`'s A5 shape (live-catalogue check of non-`rls_` function bodies and views, `rls_` wrappers exempt, non-vacuous control; validity sentence as `comment on function` plus body comment, `obj_description` asserted for all 8) is inside A5. Then a new `Paket prüfbereit:`.
- **Correction of the 20:39 record:** path 7 in 49005741480 was red only in the first pass (instance swap at deploy `03feeffc`, PLAUSIBLE, no `57014`) and green in the rerun; the rerun's red was path 24 with `57014` (CONFIRMED by `eng` from the Render log, including `command.failed 57014 op=propose_after_absence`). No new item. `propose_after_absence` joins the A4 re-measure list (input for C4 placement).

**2026-12-12 23:39 Europe/Zurich (scheduled PO run; signal (a): `Paket prüfbereit: FIELD-57014c C1 + C2` on [#2510](https://github.com/Ivica1984/navora-mvp/pull/2510) at `b815f97b` (22:24 UTC)):** PR status **in-review, gate window `cra` open** ([comment](https://github.com/Ivica1984/navora-mvp/pull/2510#issuecomment-7661313231)).
- **A5 met on the head** (read by `po` from the branch, no test run by `po`): pgTAP 231 checks the live catalogue (function bodies, views, materialized views, triggers, indexes; planted function and view reported, rolled back; `obj_description` for all 8); the eight `private.rls_*.sql` files carry the validity sentence in a header that regeneration keeps. `eng` review 23:20: no blocking finding.
- **CI on `b815f97b`** (check runs read by `po`): `app`, `db`, `e2e`, `ui-screenshots`, `staging` (dry run), `codeql` `success`.
- **Fixed residual list:** criteria 1–8 with D1, D2, A5. No new merge condition. Named follow-ups: `client_orders()` (same inlined `IN`, `eng` finding) joins **FIELD-57014c-C4**; runtime-built `rls_` names and `pg_rules` are not scanned by the guard: **known limits**, `cra` may judge.
- **`cra` start:** refused by this session's permission check; task not enabled (FE-089 (2b)); founder asked for «Run now». Merge only after `cra-gate: #2510 b815f97b …` and PO_MERGE_PROCESS §4.

### PO status 2026-12-13 00:39 CET (scheduled run; signal FE-105 (1) (b))

- **`cra-gate: #2510 b815f97b clear`** («Simulation, synthetic data», 2026-12-12 23:43; report in #2517). All seven conditions of `PO_MERGE_PROCESS.md` §4 met on `b815f97b` ([merge record](https://github.com/Ivica1984/navora-mvp/pull/2510#issuecomment-7662165617)). **C1 + C2 merged:** #2510 → `7bef0544`. Not accepted: acceptance needs `ci` green on the integrated commit, the A3 re-measure, one `staging-smoke` with `full=yes` and no `57014` (TEAM R6), then `ci-repeat` 10/10. `po` ran no tests.
- **Post-merge:** `ci` 49041471644 on `7bef0543` green; `staging` job 150853428937 applied `20261021000225` to `navora-staging` (log read by `po`). A parallel `ci` run on the same commit was cancelled by the role docs merges right after (concurrency). Lesson for `po`: merge role docs only after the merge commit's `staging` job has finished.
- **CGR-355** (advisory S2: guard gaps (a) non-`public` policies, (b) case-sensitive match, (c) `pg_rules`, (d) runtime names as a named limit) is **placed with FIELD-57014c-C4**, or before the first policy outside `public`, whichever comes first (as `cra` proposes). Not a condition of C3.

### PO decision on C3 (2026-12-13 00:39; design note `docs/engineering/FIELD-57014c-C3_DESIGN.md` on probe #2520, PROPOSED by `eng`)

C3 is its own test-instrument item (answer (2) above). Contract:

1. **C3-a for paths 1, 5 and 9:** order slots inside a near window from tomorrow, `NEAR_WINDOW_DAYS` ≤ 7, free of the nurse's live takes (CGR-224) and of the client's orders; paths 5 and 9 start from +7 days instead of +120 / +900.
2. **Path 2 keeps its 22:00–07:00 shape** (the short 23:50–00:10 shift is refused: the path proves a real night shift, not only the date change). Instead **C3-b for path 2 only:** at most one new path-2 order per Zurich night inside the near window; every other run that day reads that night's order by its id and asserts the same states. The log line says which (`created` or `re-read`); a re-read run never counts as proof of creation.
3. **C3-c is not part of C3** (product rule, client cancellation of a person; HD.md §3; stays with STG-SMK-RESIDUE / AUT-380, gates `uxa`, `cra`).
4. **No deletion or rewrite** of existing synthetic residue (answer (3) above).
5. **Acceptance:** the five points of the design note §4 (probe green with paths 1, 2, 5, 9 modelled; every assertion kept; `[smoke-action]` offsets ≤ F in a green `staging-smoke`; read-only before/after counts on `navora-staging`, synthetic accounts only; measurement of `order_client_state` for ended and upcoming orders, which decides whether C3-b is needed for more paths).
6. **Gate:** none while only `tests/`, `scripts/` and docs change; any `src/` or `supabase/` change makes it a `cra` gate. Feature work on C3 may start now (C1 + C2 is merged; one package in build).

AI label: no model; fixed rules (RLS, LEAVE1, CGR-224, OC2) on synthetic data.

### PO decision on C3 scope after the measurement (2026-12-13 01:39; signal FE-105 (1) (d); `eng` question on #2522)

Point 5 of the contract above said the `order_client_state` measurement decides whether C3-b is needed for more paths. `eng` measured (read-only, 2026-12-13, [comment on #2522](https://github.com/Ivica1984/navora-mvp/pull/2522)): an ended taken order costs about 6–12× an upcoming one (2.5–5.2 ms against 0.43 ms), and `client_orders()` keeps ended orders 30 days. C3-a alone would turn every path-1 run into a dearer ended row in the client list; paths 5 and 9 are not bounded by C3-a.

Decision: **option A.**
1. **C3-b for paths 1, 5 and 9 as well as path 2:** at most one new order per path per Zurich day (path 2: per Zurich night); every other run that day re-reads that order and asserts the same states. The log line names `created` or `re-read`; a re-read run never counts as proof of creation (unchanged).
2. **Confirmed deviations (§6.2 of the design note):** path 1 stays on day +1 (paths 24 and 26 need a day in +2..+7 free of the nurse's takes); path 2's re-read identifies its night by the unique slot instead of the order id. Condition: if the slot lookup finds zero or more than one order, the run fails with a named message and never creates a second order silently.
3. **Unchanged:** every assertion kept; no deletion or rewrite of residue; C3-c stays outside; acceptance = design note §4 points 1–5 with the counts read for four paths; gate none while only `tests/`, `scripts/` and docs change.
4. Option C (measure for a week first) not chosen: the measurement already shows the direction, and the cost of A is only that a re-read run does not repeat the creation step, as already accepted for path 2.

AI label: no model; test code and fixed rules (RLS, LEAVE1, CGR-224, OC2) on synthetic data.


### PO decision under A4 (2026-12-13 02:39; signal FE-105 (1) (d); `eng` reports on [#2510](https://github.com/Ivica1984/navora-mvp/pull/2510#issuecomment-7663421575) 01:12 and [01:39 UTC](https://github.com/Ivica1984/navora-mvp/pull/2510#issuecomment-7663778037))

A4 is triggered: after C1 + C2, two in-window smokes on `navora-staging` still failed on `57014` at a `/field` or `/team` reload (49043786950 path 3: `field_visits`, `field_since_last`, `field_quality`, `my_signals`, `team_visit_alerts`, `team_case_assessments`, `team_open_visits` timed out; 49051418378 path 2: `orders.team_offers_failed`, `bk_f.team_invoice_drafts_failed`). `po` did not re-read the logs.

1. **Placement (provisional by the evidence so far):** FIELD-57014c-C4 after C3, FIELD-57014d after C4. Reason: most statements that timed out are the security-definer `/field` and team read models whose remaining cost is the per-row membership check (D2 scope); care delivery first (ties go to `/field`).
2. **Measured share decides:** `eng` reports the A4 window share per statement for both red windows (`pg_stat_statements` delta, read-only, as in the baseline). If FIELD-57014d (lever E) carries the larger share, the order of C4 and FIELD-57014d swaps without a new PO decision; `eng` states the numbers in the report.
3. **C4 contract** = D2 (membership once per call in `take_visit_place`, the observation functions, the other `/field` reads and the team reads, including `propose_after_absence` where it applies) plus `client_orders()` (the inlined `IN`) and CGR-355; each function whole-file `create or replace`, red first, equality pgTAP against frozen copies, guards, grants and LEAVE1 refusals kept. `eng` proposes the brief section from the measurement; `po` approves before code. Gate `cra`. C4 may be prepared as an unmerged red probe while C3 is in build; it merges only after C3 (one package in build).
4. **Path 3 cause:** not time-of-day (the «02:00» hypothesis of 01:39 is ruled out by `eng`'s sequence), no product defect: the «Losfahren» write committed and `/field` showed its fail-closed error. No test-instrument item.
5. **AUT-381 (`aia` 173):** point (1) adopted as an evidence rule for `po`: a post-merge or acceptance record that relies on paths 1, 2, 5 or 9 names a `created` line on a staging deploy containing the commit; a `re-read` line alone does not count. Point (2) (quota per deployed app commit) not taken now. **AUT-382:** how `eng` tests the Zurich-day key of C3-b (clock borders, clock-change nights) is `eng`'s choice inside the C3 criterion «at most one new order per path per Zurich day»; no new merge condition.
6. **No plan or cost change** (FE-165 (b)); no signal cadence change (CRON-CADENCE stays unplaced).

AI label: no model; fixed rules (RLS, LEAVE1) and test code on synthetic data.

### PO decision on the A4 report (2026-12-13 03:39; signal FE-105 (1) (d); `eng` report on [#2510](https://github.com/Ivica1984/navora-mvp/pull/2510) 02:22 UTC, doc `docs/engineering/FIELD-57014c_A4_WINDOW_SHARE.md`, merged with #2527 → `211c7a19`)

`po` read the doc; `po` did not open Render, Supabase or the raw logs. Figures are `eng`'s.

1. **Order: FIELD-57014d before FIELD-57014c-C4 (swap confirmed).** The measure is a proxy (API wall time in the 5-minute lead-in, not the requested `pg_stat_statements` delta, which cannot be rebuilt for past windows). Lever E leads in both windows (38.3 % vs 18.3 %; 29.9 % vs 21.9 %). `client_orders()` is counted under E because its cost sits in `order_client_state` → `order_cover` → `order_member_step`, which FIELD-57014d changes; that is the right attribution for deciding which package removes the cost. The real S1/S2 delta around the next red window is a cross-check, not a precondition; if it shows C4 core larger, `eng` reports it and the order swaps back under the same A4 rule (point 2 of 02:39), without a new PO decision.
2. **`/team` fan-out joins FIELD-57014d (approved as scope, not a new package).** One set-based, output-identical read of the take candidates for all open offers of the caller's teams replaces the per-offer `Promise.all` in `getTeamShiftOffers()`; `order_take_candidates(p_order_id, p_team_id)` stays for the take step. Rules unchanged: candidates at step 4 only (AUT-132), LEAVE1 and RLS inside the function; equality pgTAP against today's per-offer function; red first; gate `cra`. `eng` proposes the complete FIELD-57014d brief section (scope = lever E as in baseline §1.4 plus this read; non-goals; tests; way back; estimate); `po` approves before code.
3. **C4 brief section (§7 of the doc) approved as written**, with the order of point 1: C4 code starts only after FIELD-57014d is merged (one package in build, README rule 12); an unmerged red probe is allowed earlier. Gate `cra`. Its evidence line (TEAM R6 `full=yes` without `57014`) is the shared evidence of C3, FIELD-57014d and C4, not a merge condition of C4.
4. **Compute-level stall without API load (doc §5a; facts IMPLEMENTED, cause PLAUSIBLE).** Asked the founder by push to read, read-only and free, the CPU and disk-IO (budget) charts of `navora-staging` on the Supabase dashboard for 2026-12-13 00:00–02:30 UTC. **Not a stop for query work:** FE-165 (a) path 1 stays in force and lower query cost helps in either case. If the founder's reading shows a used-up budget, `po` brings two questions to the founder with the numbers: the TEAM R6 evidence rule, and FE-165 (b) (plan change only on measurement and a new founder decision). Until then TEAM R6 stays as written.
5. **Smoke 49053419948 on `3f0edf5a`** (sign-in step, `/auth/v1/token` 41.6 s, 5xx, `full=no`): recorded as part of the §5a stall, not package evidence. **Smoke 49052351449 on `2fe422e4`** (bot on #2524 02:04 UTC): not yet classified; `eng` classifies it under STAB1 (e) in the next run.
6. No plan or cost change (FE-165 (b)); no signal cadence change (CRON-CADENCE stays unplaced); no new merge condition for #2522 (C3).

AI label: no model; measurement and fixed rules (RLS, LEAVE1, AUT-132) on synthetic data.

### PO decision on the FIELD-57014d proposal (2026-12-13 04:39; signal FE-105 (1) (d); `eng` doc `docs/engineering/FIELD-57014d_PROPOSAL.md`, merged with #2529 → `d023da75`)

`po` read the doc; `po` did not open Render, Supabase or the raw logs. Figures and estimates are `eng`'s.

1. **Split accepted (question 1).** FIELD-57014d is built as two PRs, one package in build at a time (README rule 12): **D1** (`/team` take candidates in one call) is contracted now as written in doc §3 D1 (function `public.team_take_candidates()`, one private per-pair helper shared with `order_take_candidates`, canonical source from `scripts/fn-source.mjs`, never copied from migration 0136; tests red first: equality, negative and permission, catalogue, app unit, counted cost; way back as written). **D2** is measure first: the measurement (doc §3 D2 point 1) comes as a short addendum with numbers and one named change; `po` approves it before any code. If the numbers show option (c) (C3 alone brings `client_orders()` and `institution_plan` under the baseline per-call cost), `po` closes D2 on that addendum. No rewrite of `order_member_step` is contracted on a guess. Its return values 0–4 and meaning stay unchanged.
2. **D1 trade-off (question 2): no slower `/team` for the team member in exchange for a calmer database.** A team member opens `/team` many times a day. Up to 1–2 s more on every calm load is a cost to direct care time, not a detail. So the PR measures both reads on the same CI fixture (20 open offers, as in doc §3 D1 point 3) **before** the app switches: today's per-offer calls and the set call. Product bar of `po` (not a clinical rule): the set call is taken if its wall time on that fixture is at most 1 s and the counted `private.is_team_member` calls no longer grow with the number of open offers. If the set call is above 1 s, `eng` takes the fallback named in the doc (bounded parallelism in the app, at most 4 calls at once, no `supabase/` change) and reports the choice with both numbers in the ready report; no new PO decision is needed for that switch. The staging number after the merge is reported, not a merge condition. Gate `cra` for the set call (RLS, LEAVE1, AUT-132 surface); the app-only fallback needs no `cra` gate, only its unit tests.
3. **Lazy candidate names (question 3): named follow-up, not in scope.** Showing candidate names only when a member opens an offer card could remove most of this read from every `/team` load and make the card calmer. Named **TEAM-CAND-LAZY** (UX question for `uxa`, not placed). Not a condition of D1 or D2.
4. **Smoke 49052351449 on `2fe422e4`:** classification by `eng` (doc §5) recorded: sign-in step inside the 02:00–02:20 UTC stall, same class as 49053419948, not package evidence, not a product defect.
5. **Order unchanged:** C3 (#2522) → FIELD-57014d D1 → D2 (addendum first) → C4 → TEAM acceptance. D1 code starts after C3 is merged or has its ready report; an unmerged red probe (the app unit test counting N RPCs) may come earlier. No new merge condition of #2522; no plan or cost change (FE-165 (b)); no signal cadence change.

AI label: no model; measurement and fixed rules (RLS, LEAVE1, AUT-132) on synthetic data.

### PO status FIELD-57014d D1 (2026-12-13 16:39; signal FE-105 (1) (b): `cra-gate: #2532 9bd02ba1 clear`)

**D1 merged** (#2532, head `9bd02ba1` → `29bdcf39`; [merge record](https://github.com/Ivica1984/navora-mvp/pull/2532#issuecomment-7675204473)); migration `20261021000226`. Status: IMPLEMENTED, not accepted. `po` did not run tests locally.

| Criterion (§PO decision on the FIELD-57014d proposal, point 2) | Result | Evidence |
|---|---|---|
| Output-identical candidates (same rows, same order) | met in CI | pgTAP 232 (equality with a frozen copy of the old text), `db` 150952543901 |
| AUT-132: members at step 4 only | met in CI | `private.order_pair_candidates` holds the unchanged `order_member_step(...) = 4` line; `cra` read 0226 and 232 |
| LEAVE1 and RLS inside the function; caller check; grants | met in CI | pgTAP 157 regenerated, 232:167-168; helper closed to app roles (`cra` answer 1) |
| Red first | met | `app` 150944726500 and `db` 150944726503 red on `d6fe63b` |
| Product bar (set call ≤ 1 s on the 20-offer fixture; `is_team_member` no longer grows with offers) | met | `eng`'s `diag` measurement: 24.1 ms / 53.3 ms; `is_team_member` 2 → 2 with ten more offers |
| Gate `cra` | clear | `cra-gate: #2532 9bd02ba1 clear` («Simulation, synthetic data»), `CLINICAL_GOVERNANCE.md` 2026-12-13 16:04 (#2554) |
| Staging figure after the merge (reported, not a merge condition) | reported (17:39) | `eng` [report 16:16 UTC](https://github.com/Ivica1984/navora-mvp/pull/2532): `order_take_candidates` 6 342 calls before (about 22 per `/team` load), after 1 `team_take_candidates` call per load (3 loads, p50 134 ms, small sample), 0 `order_take_candidates`; median of the whole `/team` load before/after **UNKNOWN** (now set by `team_order_offers`, D2) |
| Delivered on staging | met (17:39) | `staging-smoke` 49129181510 job 151128101873 (Render served `f6fbfdc4`, contains `29bdcf39`) and 49131636981 job 151136096555 (served `a489b19c` before and after, no deploy during the run): sign-in, path 1 (Basel nurse takes the order, client reads «Gedeckt») and path 2 ✓ both times (raw logs read by `po`). Render app `a489b19c`, DB `20261021000226` (`eng`, read-only). Path 3 ✘ in both (`team_order_offers` statement timeout per `eng`'s Postgres log): D2 / C4 evidence, not caused by D1 (PLAUSIBLE) |

**Placements:** CGR-356 (advisory S3: fixture for a released order re-offered to the same team, and an offer row of an earlier round; assert set call = per-offer reads = frozen copy) and AUT-383 (one containment assertion or a «keep in step» header) are placed with **D2**, owner `eng`; neither reopens D1. If D2 changes neither file nor `order_member_step`, they come as one small test-only PR before C4.

**D2:** unchanged contract (measure first, addendum with numbers and one named change, `po` approves before code; AUT-385 note). `eng` 15:09: a staging repeat measurement is not possible while `navora-staging` stalls; the CI-fixture part of the measurement does not need staging and may come first.

AI label: no model; fixed rules (RLS, LEAVE1, AUT-132) on synthetic data.

**D1 status (17:39):** delivered on staging (simulation, synthetic data); IMPLEMENTED, not accepted. Acceptance comes with TEAM acceptance (`ci-repeat` 10/10 on one integrated commit), not alone.

### PO decision on the D2 addendum (2026-12-13 17:39; signal FE-105 (1) (d), contract §PO decision on the FIELD-57014d split, point 1)

Source: `docs/engineering/FIELD-57014d_D2_ADDENDUM.md` (#2556 → `6d41fb0a`). `po` did not run any measurement itself; the numbers are `eng`'s, read-only on `navora-staging`, one run each.

1. **Option (c) is not met; D2 is not closed.** `team_order_offers()` 1 587 ms and `client_orders()` 2 219 ms per calm call, 86 % of each in `order_member_step`; both reach the statement timeout under the page burst (smoke path 3 red three times: `a0337bc9`, `29bdcf39`/`f6fbfdc4`, `a489b19c`).
2. **D2 change (b) approved as written in addendum §3:** a member's qualification facts (evidence rows, matrix version) read once per call, the same conditions evaluated per order on those rows. Bounds, unchanged from the contract: `order_member_step` keeps signature, return values 0–4 and meaning and stays the one eligibility function (AUT-385); no qualification rule, threshold or matrix cell changes; matrix stays PROPOSED; `access_ended` (LEAVE1) stays per step; whole-file `create or replace` from `supabase/schema/functions/`; red first; equality pgTAP of `client_orders()`, `team_order_offers()`, `order_take_candidates()`, `team_take_candidates()` and `institution_plan()` against frozen copies over every step 0–4, every evidence state and both matrix outcomes; counted-cost test; catalogue tests (security definer, `search_path`, grants); CGR-356 and AUT-383 in the same PR. Gate `cra` (eligibility surface) and `aia` (AUT-385) on the stable green head (FE-089 (2)). Way back: frozen definitions as one migration. The estimate (about a third off each read) is an estimate; the post-merge report gives the staging figure.
3. **Fixed residual list of D2** = point 2. No other merge condition.
4. **Not part of D2 (named, not placed in this run, FE-105 (3)):** `eng`'s uncomfortable point is accepted as true: the order count read per call grows by about 120 a day through smoke residue, so a per-step change alone is eaten by growth. Two levers stay named for the next prioritisation step: **STG-SMK-RESIDUE** (bound the smoke residue so staging resembles a real week) and **TEAM-READ-WINDOW** (new name: which past and far-future orders a member or client needs on the page; product and UX question, `uxa`, not placed). **D2-INLINE** (may pure helpers drop `set search_path` when every name is schema-qualified?) is a question for `cra`, not placed.
5. **Order of *Active now*:** D2 (b) build → C4 → TEAM acceptance → rest unchanged. One package in build.

AI label: no model; fixed rules (qualification, LEAVE1, availability) measured on synthetic data.
