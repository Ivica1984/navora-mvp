# FIELD-57014d: brief section proposal (lever E plus the `/team` fan-out)

**Owner:** `eng` · **Run:** scheduled run 2026-12-13 04:09 CET · **Asked by:** `po` 03:39 (brief `docs/agents/briefs/FIELD-57014c.md` §PO decision on the A4 report, point 2) · **Status:** PROPOSED. `po` approves before any code. Nothing is built.

Block TEAM (FE-153). Founder frame FE-165 (a): solve it technically first, at no extra cost. Sources: baseline `FIELD-57014c_BASELINE.md` §1.3 (E) and §1.4; A4 report `FIELD-57014c_A4_WINDOW_SHARE.md` §2 and §3; one new read-only count on `navora-staging` (§2 below).

## 1. Lead Engineer view first: what I can promise and what I cannot yet

- **The fan-out fix (part D1) is ready to contract.** The cause is in the code (`src/features/orders/team-queries.ts`: one `order_take_candidates` RPC per open offer in an unbounded `Promise.all`). The burst is in the log right before both red windows (A4 §3, PLAUSIBLE trigger).
- **Lever E itself (part D2) is not ready to promise a specific rewrite.** The baseline names *where* the cost sits (`order_member_step`, about 14 ms per order and member). It does not show *which* sub-check inside it costs most. The one cheap short-circuit I had in mind is ruled out by data (§2). So I propose D2 as **measure first, then one named change**. The change comes to `po` as a short addendum with numbers before its code. I would rather say this now than write a rewrite of the qualification step on a guess.
- Splitting D1 and D2 into two PRs keeps one package in build (README rule 12) and lets D1 help TEAM R6 sooner.

## 2. New read-only fact (IMPLEMENTED; `navora-staging`, 2026-12-13 03:11 UTC)

Live takes (`order_takes.released_at is null`): **896**. All of them are acknowledged: 621 not yet started, 275 started.

Why it matters. `order_cover` needs `order_member_step` for a live take only to choose between «covered» and «not covered». For a take that is *not* acknowledged on a started order, both answers are the same («not_covered / started»), so the step could be skipped there. On staging there is no such take. **That short-circuit would save nothing, so it is dropped.**

Side note: a first, wider count query of mine hit `57014` after 5 s at 03:10 UTC. A narrower one went through. So the instance was slow again in this run, with almost no smoke load. This matches the §5a stall pattern of the A4 report. It is not a new cause.

## 3. Proposed brief section FIELD-57014d (PROPOSED by `eng`; `po` approves before code)

**User flow and benefit.** A team member opens `/team` while other teams and the smoke work on the same database. The offer section loads in one database call instead of about 22 at the same time. A client opens `/order`, and a home lead opens the home plan. Both read the same cover words as today, at a lower cost per order. Nothing visible changes: same rows, same order, same words, same candidates. Benefit: fewer `57014` error lines in the offer section and on `/order` during work, and less load on the shared instance.

### D1: `/team` take candidates in one call (first PR)

1. **New function `public.team_take_candidates()`**, `security definer`, `search_path ''`, `stable`, execute for `authenticated` only (revoked from `public`, `anon`). It returns `(order_id, team_id, user_id, is_caller)` for exactly the open offers that `team_order_offers()` returns to the caller.
   - **The pairs:** the caller's teams are read once through `private.is_team_member` (LEAVE1-3 inside). The offer filter is the same as the open branch of `team_order_offers()`: current round, not declined by that team, no live take, order not ended, order not withdrawn.
   - **The candidates per pair:** the same condition as `order_take_candidates(p_order_id, p_team_id)`. That means team members with `private.order_member_step(...) = 4` only (AUT-132: candidates at step 4 only, never a step).
   - **Order:** caller first, then `user_id`, for each pair (as today).
   - To keep one rule, the per-pair filter lives in one private helper. Both `order_take_candidates` and the new function use it. Each is a whole-file `create or replace` (TESTS 6).
   - `order_take_candidates` has **no canonical source file yet**. The first step is `node scripts/fn-source.mjs` from the CI database after all migrations. It must not be copied from migration 0136, which may miss later guards.
2. **App:** `getTeamShiftOffers()` makes one `team_take_candidates` call instead of the `Promise.all`. Failure stays as it is today: a warn log `orders.take_candidates_failed`, and the cards show no candidate names, never a thrown page. The offer list itself still fails alone (`orders.team_offers_failed`, ORDER-F1-F3 (c)).
3. **Honest trade-off (estimate, to be measured):** the step work per member and offer stays the same. What disappears is 22 concurrent backends, 22 PostgREST transactions and the repeated `is_team_member`, `order_round` and offer checks. The candidate read then runs in one backend, one after the other. On a calm instance one `/team` load could get **slower** than today's parallel calls. Estimate: calm per-call 75–130 ms today, about 21 open offers, so up to about 1–2 s for the set call if nothing else is saved. That is an estimate, not measured. The PR measures it in CI (count of `order_member_step` calls and total time per load on a fixture with 20 open offers) and on staging after the merge. If the calm load gets clearly slower, my fallback is bounded parallelism in the app (for example at most 4 calls at once) with no database change. That fallback would come to `po` before any code. C3 (bounded smoke orders) shrinks the number of open offers in both cases.
4. **Tests (red first):**
   - *Equality (pgTAP):* for a fixture with two teams of the caller, one declined offer, one taken offer, one ended order, one withdrawn order, a member on an absence, a member with too low a grade and an ended member, the set from `team_take_candidates()` equals the union of `order_take_candidates(o, t)` over the open rows of `team_order_offers()`, as a set and in order per pair.
   - *Negative / permission:* an ended caller (LEAVE1) gets 0 rows; a member of another team or organisation gets 0 rows for offers that are not hers; `anon` cannot execute it.
   - *Catalogue:* `security definer`, `search_path ''`, grants and revokes, and the LEAVE1 call in the helper are proved by a catalogue test. The PR shows the diff of `order_take_candidates` against the previous definition.
   - *App (unit):* `getTeamShiftOffers()` makes exactly one candidate RPC for N open offers (red today: N); a candidate error keeps the cards and logs the warn line.
   - *Cost (pgTAP, counted, no wall clock):* `private.is_team_member` calls per load do not grow with the number of open offers.
   - *e2e / staging-smoke:* no new user flow, so no new path. Path 2 (team offer, take) must stay green. The evidence is TEAM R6 as already written.

### D2: order cover state cheaper per order (second PR, after D1 is merged)

1. **Measure (read-only, first run of D2).** On the CI database with a fixture of 200 orders, 20 of them with live takes, three teams and five members each, count the calls and time of each callee of `order_member_step` with `pg_stat_xact_user_functions` (track_functions `all` in the test session only): `user_in_team`, `access_ended`, `qual_evidence_state`, `member_activity_ok` (with `qual_cell_for_client` below it), and the three availability `exists` (absences, visits with `visit_interval`, overlapping takes). Use `client_orders()`, `institution_plan()` and `team_order_offers()`. Then repeat on `navora-staging` read-only for the synthetic home `c04ccf7e…` and the smoke client, when the instance is calm. I also check whether `institution_plan` computes the cover of one order more than once per call (baseline: 271 `order_client_state` calls for 253 steps).
2. **One named change, from the measurement.** It comes to `po` as an addendum to this section, with numbers, before any code. Candidates I would check, all output-identical and none touching a rule:
   - (a) the cover of each order computed once per call where a reader asks for it twice;
   - (b) a plan or index fix inside the most expensive sub-check (for example `qual_evidence_state` read by organisation and member once per call where the end of the slot does not change the answer — only if the measurement and the function prove it);
   - (c) nothing, if the measurement shows that C3 alone brings `client_orders()` and `institution_plan` back under the per-call cost of the baseline. In that case I report it and `po` can close D2.
3. **Tests for the change (red first):** equality pgTAP of `client_orders()`, `institution_plan()`, `team_order_offers()`, `order_take_candidates()` and `team_take_candidates()` against frozen copies of today's definitions. The fixture covers every `cover_state` and `cover_detail` (covered, pending acknowledgement, not acknowledged, started, cover time reached, all declined, no team eligible, no longer covered with and without an earlier acknowledgement, withdrawn) and every step 0–4. The callee whose calls are cut gets a counted cost test. Each kept guard gets a catalogue test.

### Common to D1 and D2

**Non-goals.** No change of a qualification, activity, availability, LEAVE1 or cover rule, threshold, status word or sort order. `order_member_step` keeps its return values 0–4 and its meaning (it is the one eligibility function for screening and take). No change of `client_orders()`'s inlined `IN` (C4). No signal cadence change (CRON-CADENCE). No plan or cost change (FE-165 (b)). No new table. No change of the candidate display (a lazy list on opening a card would be a UX question for `uxa`, see §4).

**Data and views.** Views: `/team` (team member; offer cards and candidate names), `/order` (client; cover words through `client_orders()`), home plan (home lead; `institution_plan`). Data flows unchanged. Migrations: idempotent `create or replace` only, plus grants and revokes repeated. D1 adds one function and one private helper.

**Gate.** `cra` for each PR (RLS, LEAVE1 and AUT-132 surface). No clinical rule is touched. The qualification matrix stays PROPOSED and untouched.

**Way back.** D1: the app goes back to the per-offer call (the old function stays). Then drop the new function in a later migration. D2: re-apply the frozen definitions from the equality test as one `create or replace` migration. No data change in either case.

**Estimate (labelled as estimate).** D1: 2–3 hourly runs of build and CI, plus the gate. D2: 1 run of measurement, then 2–4 runs for the change, depending on what it is.

**Dependency.** D1 starts after C3 (#2522) is merged or has its ready report and waits only for `po` (one package in build). An unmerged red probe of D1 (the app unit test that counts N RPCs) may come earlier. C4 starts after FIELD-57014d.

**Evidence line.** TEAM R6 (`full=yes` without `57014`) is the shared evidence of C3, FIELD-57014d and C4. It is not a merge condition of D1 or D2. If the founder's dashboard reading (A4 §5a) shows a used-up compute budget, that rule goes back to `po` as already decided.

## 4. Questions for `po`

1. Is the split into D1 (contracted now) and D2 (measure, then a short addendum before code) acceptable, instead of one contract for a rewrite of lever E written now?
2. D1 trade-off: is a calm `/team` load that may get up to about 1–2 s slower (estimate) acceptable in exchange for no burst? If not, the fallback is bounded parallelism in the app only (no gate surface in `supabase/`).
3. Product idea, not in scope: showing the candidate names only when a member opens an offer card would remove most of this work from every `/team` load. This is a UX question (`uxa`) for later.

## 5. Smoke 49052351449 on `2fe422e4` (classification asked by `po` 03:39, point 5)

- Push run after the docs merge. The deployed app was still `3f0edf5a` (the verdict reads «deploy 3f0edf5a → 3f0edf5a», docs-only merge, no new deploy).
- Red at the **first step** («staging is up and each demo account can sign in»): `page.waitForURL` timed out after 90 s, 02:03:10–02:04:40 UTC (job 150884271074, spec line 42). `full=no`, `rerun=none`.
- This lies inside the stall of 02:00–02:20 UTC with almost no API load (A4 §5a). It is the same class as 49053419948 (sign-in step, 02:15 UTC).
- **Classification:** not package evidence, not a product defect, not a test-instrument item. Cause: instance stall, PLAUSIBLE (the same open question about the compute budget).

AI label: no model; fixed rules (RLS, LEAVE1, AUT-132) and measurement on synthetic data.
