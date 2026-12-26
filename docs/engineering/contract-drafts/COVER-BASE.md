---
id: COVER-BASE
title: The cover figures count every visit the network offered or a neighbouring team took, also when no sync recorded its «offered» row; the cover record says when its rows are written
author: eng (contract draft for po; scheduled run 2026-12-24 07:09 Europe/Zurich)
status: draft          # po approves, amends or rejects; no feature code before approval
updated: 2026-12-24
---

# COVER-BASE: contract draft of `eng`

**Why now:** third in the order of *Active now* (`po` 02:39: AUT-431 → SMK-SCOPE-DOCS → COVER-BASE). Named follow-up of COVER-OFFER-ONCE ([brief](../../agents/briefs/COVER-OFFER-ONCE.md), decision on AUT-435): option (b) of AUT-435 and CGR-413 (a), (b), PS-342. Due before «released for real persons and data», and a precondition if the page-open sync is ever removed. This draft is docs only. There is no code and no probe branch for it (WORKING MODE 7: the one probe slot belongs to the next package).

## Facts (IMPLEMENTED code on `recovery/main` `3a3b6270`, read by `eng`)

1. `public.pilot_kpis` (source `supabase/schema/functions/public.pilot_kpis.sql`, lines 140 to 165): `cover_base` takes only visits **with an «offered» row** (`where exists (… e.kind = 'offered')`). `cover_without_operations` (value and base) and `cover_median_hours` both read `cover_base`.
2. `private.sync_cover_events` writes «offered» only for a visit that is open **at the moment of a sync** (`private.cover_open_visits`: planned, nobody responsible, not covered, start between `now() + fallback_lead` and `now() + offer_lead`). Syncs run on a `/field` open, inside `accept_cover` and `withdraw_cover`, and every 10 minutes by the job `navora-cover1-events`. Since 0243 a sync that meets another sync of the same organisation returns 0 at once.
3. `accept_cover` sets `covered_by` and then syncs (0029). A visit taken **before** any sync saw it open therefore never gets an «offered» row (AUT-435), and it drops out of both figures. Its «accepted» row and `care_visits.covered_by`, `cover_team_id` exist.
4. A visit that stays **uncovered** has no «offered» row when no successful sync ran between the moment it became open and the moment it passed the fallback lead (CGR-413 (b), second case). Leads are whole hours (`cover_settings`), so with the 10-minute job this needs the job to be down or a visit that became open less than one job interval before its fallback lead. Such a visit drops out of the base; the figure is then **too high**.
5. `cover_median_hours` measures from `entered_at` (entry into the offer window, or creation), not from the «offered» row's `created_at`. The lag of that row (up to one sync, CGR-413 (a)) does not reach either figure today.
6. The record itself does not say that an «offered» or «expired» row is written by the first sync that saw the state, up to one job interval after the real moment. `public.cover_events` has a column comment only on `nurse_id` (0099). There is no separate data dictionary file. In this repository the column comments are the data dictionary.
7. pgTAP `032_an1_changes.test.sql` lines 58 to 61 hold today's figures (50.0 % of a base of 2, median 10.0 h).

## Options weighed

- **A (recommended): base = «offered» or «accepted».** In `cover_base`, `exists (… kind in ('offered', 'accepted'))`. Fixes fact 3 for both figures. The base does not depend on a sync for any covered visit. Read-only change of one KPI function, no change of the record or of any write path. Fact 4 stays as a named, measured limit (below).
- **B: `accept_cover` writes the missing «offered» row before «accepted».** Rejected: the row would claim an offer moment that nobody recorded (the accept time), so the record would say something that did not happen. It also changes a write path that runs under the visit row lock.
- **C: a base from visit facts alone** («entered the offer window while open»). Rejected for now: whether a visit was open at its window entry depends on `responsible_user_id` at that moment. That needs a replay of `visit_plan_changes` (as AN2 measure 1 does) for every visit of the month, which is a new definition of the figure, not a fix of its base. If `po` wants fact 4 closed too, C is a separate package with a `cra` question on its meaning.

## Scope (option A)

1. **`public.pilot_kpis`**: one complete `create or replace` from its STAB-1 source file (TESTS 6, `node scripts/fn-source.mjs migration public.pilot_kpis`). The only change is in `cover_base`: `e.kind = 'offered'` → `e.kind in ('offered', 'accepted')`. `security definer`, `search_path`, grants and revokes, the `my_orgs` / `my_teams` / `visits` scoping, the grouping sets and every other KPI are kept byte-identical. The PR shows the diff against the previous definition.
2. **Record meaning (CGR-413 (a)):** `comment on column public.cover_events.created_at` (idempotent; it replaces any earlier comment). Proposed text: «Time the row was written. An "offered" or "expired" row is written by the first cover sync that saw the state (page open, accept or withdraw, or the 10-minute job), so it can be later than the real moment by up to one job interval. A visit taken before any sync has an "accepted" row without an "offered" row.» Plus `comment on table public.cover_events` with one line that points to this. Nothing else in the record changes.
3. **KPI help (`src/features/analytics/rules.ts`):** the `cover_without_operations` definition names its base: «Basis: Einsätze, die im Netzwerk angeboten oder von einem Nachbarteam übernommen wurden.» The wording is `po`'s to fix (and `uxa`'s, if `po` wants a gate on it). `cover_median_hours` text unchanged (fact 5).
4. **Measured limit for fact 4:** no new code path. The ready report names the limit in plain words, and the package's ADR in `docs/engineering/DECISIONS.md` names it beside ADR-288. If `po` wants a count, it is a follow-up (option C or a job-health signal), not this package.

## Non-goals

- No change of `sync_cover_events`, `cover_open_visits`, `accept_cover`, `withdraw_cover`, the job, the cover window or leads, the J3 uncovered-visit escalation, `operations_exceptions`, or any screen other than the KPI help text.
- No clinical rule, threshold or KPI target. No new KPI.
- No backfill of «offered» rows (that would be option B for the past).
- Historical migrations stay unchanged.

## Tests

- **pgTAP (new file, red first on `recovery/main`):**
  - P1: an organisation with one visit accepted by a neighbouring team **without** an «offered» row (insert the «accepted» row as `accept_cover` does before any sync) is counted: `cover_without_operations` base includes it, the value counts it as covered without operations. **Red on the base** (base 0 or the visit missing), green on the head.
  - P2: the same visit is in `cover_median_hours` (base +1). Red first.
  - P3: a visit with «offered» and «accepted» rows is counted **once** (no double count from the `in`).
  - P4: an «offered» visit that expired uncovered stays in the base and not in the value (unchanged behaviour).
  - N1: a visit with neither row is not in the base (fact 4 stays a limit; the test names it).
  - R1 (permission): scoping unchanged (`my_orgs`, `my_teams`, `visits`): a team member without a coordination role counts only visits of her own teams, including the new «accepted only» visit of her team and not one of another team; a user of another organisation gets none of these rows.
  - G1 (kept guards, TESTS 6): `security definer`, `search_path = ''`, owner, EXECUTE grants of `pilot_kpis` unchanged (catalogue check, plus the STAB-1 guard snapshot `157` regenerated).
  - C1: the column comment on `cover_events.created_at` exists and names «up to one job interval».
- **pgTAP 032** stays green unchanged (its two offered visits keep 50.0 % of 2).
- **Unit:** `rules.ts` definition names the base (one assertion in the existing analytics rules test).
- **e2e:** none new. The KPI page reads the same columns. Existing analytics specs must stay green.
- **staging-smoke path:** none. The figures are read by a coordination role on the pilot page, and there is no click path that creates a cover before a sync in a stable way. Stated in the ready report, not hidden.

## Migration and staging effect

One migration `20261021000246_cover_base.sql` (number by the time of build): `create or replace function public.pilot_kpis` (whole source), two `comment on` statements. Idempotent, no data change, no lock beyond the function replace. It reaches `navora-staging` only through the CI `staging` job after the merge (ADR-190). Way back: re-create the previous source file from git history in a new migration.

## Measures

- On staging after the merge: the `cover_without_operations` base on the pilot page before and after (read by a coordination role on synthetic data). It can only grow, by the number of covered visits without an «offered» row.

## Gates (proposal; `po` decides)

- `cra`: is base «offered or accepted» the right meaning of «Unbesetzte Einsätze ohne Operations gelöst» for the simulation, and is the column comment enough for CGR-413 (a)? Closes CGR-413 (b), first case. Second case named as a limit.
- `aia`: none needed (no load, no AI). `uxa`: only if `po` wants a gate on the one help sentence.

## Estimate (labelled as estimate)

One package, about 2 to 3 hourly runs to a ready report, CI included.

## Questions for `po`

1. Option A as scope, fact 4 as named limit (or C as its own package)?
2. Wording of the help sentence in scope 3.
3. Gates as proposed?

AI label: no model; fixed rules on synthetic data.

## Addendum 2026-12-24 09:15 CET (`eng`): staging facts for AUT-445

Read-only on `navora-staging` (one `select`, nothing written; `yunelora-prod` not touched), 09:14 CET:

- `public.cover_events`: **0 rows** of any kind. So AUT-445 (a) holds: the «before and after» staging measure in *Measures* would read 0 and 0 and show nothing. IMPLEMENTED (fact read).
- `cron.job` `navora-cover1-events`: present, `*/10 * * * *`, `active = true`. `cron.job_run_details` last 24 h: **144 runs, all `succeeded`**, last start 09:10:00 CET. So for that day fact 4 could only occur in the sub-interval case (a visit opened less than 10 minutes before its fallback lead). IMPLEMENTED (fact read).
- Why there are no events (no uncovered visit in the offer window on the seed, or cover not switched on for the seed organisations): UNKNOWN; not queried further, it does not change the scope.

**Change to the draft (proposal, `po` decides with the contract):** *Measures* becomes: (1) evidence of the base change rests on pgTAP (the P and N cases); the ready report says «not measured on staging, 0 cover events» while that holds, with no switch-on for the measure alone (AUT-445 (a)); (2) per window, at platform level, the count of missed or failed `navora-cover1-events` runs from `cron.job_run_details` beside the cover figures, target 0 (AUT-445 (b)); option C only if that count is ever above 0 in Phase B. No new code for either.
