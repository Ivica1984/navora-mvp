---
id: READ-COST-PAA
title: The proposal after an absence reads each member's own checks once, not once per visit
author: po (from eng's red probe #3066 and review of direction 1, 2026-12-29)
status: approved
updated: 2026-12-29
---

# READ-COST-PAA: the proposal after an absence reads each member's own checks once, not once per visit

Step 1 approved by `po` on 2026-12-29 at 10:39 CET. It follows the red probe [#3066](https://github.com/Ivica1984/navora-mvp/pull/3066) (`eng`, 09:58, head `8b7d2132`) and `eng`'s review of direction 1 (10:20). It belongs to Block TEAM (FE-153, FE-171, FE-174). Gates: **`cra`** and **`aia`**, on a stable final head with all CI jobs green (gate start under BK BUILD PHASE 2; same gates as READ-COST-3 and the C4 pattern). No `uxa` (no screen, word or order changes). No `lca`.

## Problem

After an absence is recorded, `propose_after_absence` proposes who takes the released visits. On staging it has timed out seven times since 24.12. (`command.failed op=propose_after_absence code=57014`), and smoke path 26 of TEAM-FOLLOWUPS failed on it on 29.12. (run 52462184038).

`eng`'s probe on the CI database (raw `db` logs of run 52483778425, job 162364763796; `po` read `eng`'s report, not the logs):
- 12 members × 42 released visits (504 pairs): 925–1,626 ms per call. Not red.
- 40 members × 84 released visits (3,360 pairs): **9,904–10,979 ms. Red**, above the 8 s `statement_timeout` of `authenticated`, with no concurrent load.
- Over 90 % of the time is in `plan3_lines`: `qual_may_perform_in` (3,360 calls, 6,907 ms) and `may_perform_visit` (3,360 calls, 3,169 ms). Orders and takes do not move the time.

CONFIRMED on CI: a team of about 40 members, the size of a simulated nursing-home ward (Phase A, FE-031), gets no proposal after an absence. That is a function defect in the agreed absence flow, not only a smoke problem. UNKNOWN: whether the staging smoke team has that many pairs, so the staging 57014 lines are PLAUSIBLY own cost, not proven.

## Users and journey step

Team members of a self-organised team and of a simulated nursing-home ward; step Planning (absence → replacement proposal → human confirmation).

## Outcome

After an absence, a large team still gets its replacement proposal within the statement limit, with exactly the same proposal lines as today.

## Acceptance criteria

- [ ] **Red first:** the probe's scaled case (40 members, 84 released visits) goes into the package as a CI measurement and is red on the base.
- [ ] `private.plan3_lines` reads, once per member and call instead of once per member × visit pair: `may_perform_visit(p_team, member, 0, false)`, `adm2_in_contract(org, member, date)` and `open := not private.access_ended(member)`; the loop calls `qual_may_perform_in_on(v.id, p_team, member, open)` (the FIELD-57014c-C4 contract: the caller's LEAVE1 answer, read in the same `STABLE` call). QUAL1-10 keeps its one rule body and its evaluation order.
- [ ] Whole-file `create or replace` of `plan3_lines` from its source file in `supabase/schema/functions/`; `security definer`, `search_path = ''`, grants and revokes kept (STAB1 catalogue line 157).
- [ ] **Equality pgTAP:** old (frozen copy) and new `plan3_lines` give the same rows on the scaled fixture, including one member with an ended access (LEAVE1), one outside her contract (ADM2), one without the qualification for one visit (QUAL1-10) and one already busy in the window. Negative case: none of these four is ever proposed.
- [ ] The confirmation path is unchanged: `confirm_suggestion` → `aig1_apply` → `aig1_apply_visit_responsible` still re-checks QUAL1-10 and ADM2 on the locked visit row; a pgTAP case shows an access end committed after the proposal is refused at confirmation.
- [ ] **Measurement:** the scaled case is reported before and after on the same CI run. Target ≤ 4,000 ms per call (the probe's line, half the limit). If step 1 alone does not reach it, `eng` reports the figure on the PR before the ready report and `po` decides whether a partial step merges; the target is not lowered silently.
- [ ] No change to which days or teams `propose_after_absence` runs for (direction 2 is not part of this step).
- [ ] Synthetic data only; nothing on `navora-staging` is written outside the `staging` job's migration; `yunelora-prod` not touched.
- [ ] Evidence after the merge: `staging` job applies the migration to `navora-staging`; then the next daily window run shows path 26 past «the proposal ran», or a named later step that `eng` classifies.

## Rules and their input class

No rule is added or changed. QUAL1-10, LEAVE1, ADM2 and the member take window keep their bodies; only how often the member-level facts are read changes (*visit/schedule fact* and recorded qualification facts, evaluated as today).

## AI leverage

No AI leverage: this is a read-cost change of a fixed, checkable proposal rule. The proposal stays a proposal; a team member reviews and confirms it (human decides). No model connected.

## Integration (FE-136)

1. Views: unchanged (the proposal shown after an absence is the same).
2. Shared records: reads the same facts; writes the same proposal lines.
3. Downstream: confirmation path unchanged.
4. Notifications and audit: unchanged.
5. Guards: QUAL1-10, LEAVE1, ADM2 at proposal and again at confirmation on the locked row.
6. Staging path: smoke path 26 (absence → proposal → confirmation).

## Out of scope (named, not conditions)

- **Direction 2** (run `plan3_propose` only for the days with a released visit): changes which other lines are rewritten, so it is a product and `aia` question. **Not approved.** Question to `aia` at its next review: does a day-limited re-proposal keep the team's other open proposals correct?
- A cache of QUAL1-10 per (member, activity set): needs `cra`'s view of the rule's evaluation order. Not approved.
- The path-26 `failed`-state diagnostic line (needs `uxa`).

## Read-only count named (for the cause on staging)

`eng` may count on `navora-staging`, with read-only SELECTs on the synthetic smoke accounts only: the member count of the team path 26 uses and its released or open visits per day +1..+7, so the member × visit pairs of one `propose_after_absence` call. No write, no delete, no `yunelora-prod`. Report on #3066. This tells whether step 1 also explains the staging timeouts; it is not a merge condition.

## Count result and next read (PO, 2026-12-29 11:39)

`eng`'s read-only count on #3066 (11:40 Zurich): the path-26 team has 2 members and 3 visits (+1 only), so at most 6 member × visit pairs per call. The staging 57014 on path 26 is therefore **not** explained by the pair cost this step removes; its cause is UNKNOWN. Step 1 stays approved for the CONFIRMED ward-size defect (40 × 84 on CI); its ready report shall not claim that it fixes path 26.

**Next read named (read-only, not a merge condition):** on `navora-staging`, SELECT only: `pg_stat_statements` rows for `propose_after_absence` and its inner statements (calls, mean, max and total time, rows), and `pg_stat_database` counters for deadlocks and conflicts. No `pg_stat_statements_reset`, no write, no `yunelora-prod`; if the extension is not installed, report that and stop. Report on #3066 with the time window the statistics cover. No further change to `propose_after_absence` before a named cause.

## Statistics result and next read (PO, 2026-12-29 12:39)

`eng`'s read-only `pg_stat_statements` read on #3066 (12:10 Zurich): 39 finished `propose_after_absence` calls on staging, 191–7,008 ms, ≈ 4,980 buffer hits each, no disk reads; 0 deadlocks, 0 conflicts, 0 lock-wait lines; the 20 timeout lines of 24 h fall in the smoke window's bad host minutes, where cron runs start late and run 10–15 × longer and every RPC tops out just under 8 s. Reading: lock wait not supported; own cost not the main cause on staging; host load peak PLAUSIBLY the cause, source UNKNOWN. This step's scope, acceptance criteria and gates stay unchanged.

**Next read named (read-only, not a merge condition):** on `navora-staging`, SELECT only on `cron.job_run_details` for the last 7 days: runs of `navora-sig1-signals` longer than 60 s, runs that start before the previous run of the same job ended, and their minutes against the smoke windows. Report on #3066. No change to `propose_after_absence`, the smoke or any cron job before the next prioritisation.

## Vision check (FE-070 (7), short)

Continuity and team autonomy: a team replaces an absent colleague itself, also at ward size, without a central dispatcher. Direct care time: no lost minutes on a proposal that never comes. Safety: no rule changed, guards re-checked at confirmation. Scalability: cost per call no longer grows with members × visits for the member-level checks. Income, administration, revenue: unchanged. Gate: «Simulation, synthetic data».

AI label: fixed, checkable rules; no model connected; synthetic data only. Way back: a migration restoring the previous `plan3_lines` file.

## Step 1 merged (PO, 2026-12-29 13:39)

Ready report on [#3069](https://github.com/Ivica1984/navora-mvp/pull/3069) (`eng`, 12:45, head `ffbdfeeb`); merge-up to `dd044109` for a journal path conflict, no code, migration or test diff (`eng`, 12:50); CI on `dd044109` all jobs green (run 52513129886, 13:27). Gate window on `dd044109`: `aia` `clear` (review 248 and in-window line), `cra` `clear` (no new finding; CR-333 registered, #3074). Merged as `bb533779`. `po` read the diff and `eng`'s and the gates' reports; `po` did not run tests.

| Criterion | Result | Evidence |
|---|---|---|
| Red first: scaled case red on the base | met | `db` job 162418694257 on `b0f7b9c6`: pgTAP 257 tests 16–18 red (456 / 480 / 468 calls, want 0 / 40 / 40) |
| Member-level reads once per member; `qual_may_perform_in_on(…, opn[i])` | met | diff of `supabase/schema/functions/private.plan3_lines.sql` (three arrays filled in the member loop); pgTAP 257 E2 counts 0 / 40 / 40 |
| Whole-file `create or replace`; definer, `search_path`, grants kept | met | migration `20261021000249`; pgTAP 157 regenerated; MANIFEST strings |
| Equality pgTAP incl. ended access, out of contract, unqualified, busy; negatives | met | pgTAP 257 E1, N1–N4; measurement step 0 differing rows |
| Confirmation path unchanged; late access end refused at confirmation | met | pgTAP 257 C1; `aia` and `cra` read `aig1_apply_visit_responsible` |
| Measurement ≤ 4,000 ms, before and after in the same run | met | `db` log on `dd044109`: previous 6,562–6,733 ms, current 3,046–3,120 ms |
| No change to the days or teams `propose_after_absence` runs for | met | diff touches `plan3_lines` only |
| Synthetic data only; staging only through the `staging` job; no `yunelora-prod` | met (pre-merge) | PR dry run only; post-merge `staging` job log to be read |
| Staging: migration applied; next daily window run on path 26 | migration met; path 26 OPEN | `staging` job 162523618786 (run 52524580311, push `ci` on `50c7bd74`, 13:29 UTC), raw log read by `po`: «Applying migration 20261021000249_read_cost_paa_plan3_lines.sql… Finished supabase db push», notice «migrations applied to navora-staging at 50c7bd74»; job 162524485399 on `c5c76c63`: «Remote database is up to date». Path 26: next daily window run (30.12., 06:00–13:00 Zurich); the ready report makes no claim that this fixes path 26 (cause on staging UNKNOWN, #3066) |

**Red on the merge commit (PO, 13:39 run):** the measurement step is red on `bb533779` (run 52523434032, current 4,219–4,262 ms, previous 9,810–10,061 ms) and on `3cdcb46b` (run 52523505933, current 4,142–4,173 ms, previous 8,984–9,253 ms); 0 rows differ in both. PO reading: slower runners (ratio ≈ 0.43–0.46 as on the PR head), PLAUSIBLE, not CONFIRMED. `eng` asked for a `fix/` PR; the 4,000 ms target is not lowered silently: a changed red line is named in the ready report and decided by `po` as an amendment here.

PO status: **merged, changes-requested** (red merge-commit check; fix #3078 in build, red rule amended 14:39 below). Acceptance goes into the one Block TEAM acceptance record (FE-171) after `ci` green and `ci-repeat` 10/10 on an integrated commit. Follow-up AUT-468 (low; direction 2 day set) named, not a condition; direction 2 stays not approved.

**PO amendment 2026-12-29 14:39 (measurement red line; asked at 13:39, proposed by `eng` on [#3078](https://github.com/Ivica1984/navora-mvp/pull/3078), advised by `aia` review 249, AUT-469):** named, not silent. Evidence: eight runs of the step, rows equal every time, ratio slowest current / fastest previous 0.434–0.478, runner speed varying 2.1 ×, two of eight runs ≥ 4,000 ms only on the slow runners. **Decision:** the CI step turns red when (1) any row differs or the row count cannot be read; (2) any current call takes ≥ 8,000 ms (the `authenticated` statement limit); (3) the slowest current call takes ≥ 0.6 × the fastest previous call of the same run; (4) any figure is empty or not a whole number of ms (fail closed). The 4,000 ms target stays this brief's target and is printed on every run as a reading («met» / «not met on this runner»); it is no longer a red line on its own on shared runners. Reason: a fixed wall-clock line on a shared runner measures the runner; the relative bound in the same job still catches a return to the previous body (≈ 1.0) and the 8 s line still catches a call that would be cancelled for a team. Not changed: equality check, frozen previous body, fixture, 40 × 84 scale, the step in `ci` and `ci-repeat`. No gate needed (CI instrument, no function change). #3078 merges as the next Engineering merge of *Active now* after `eng`'s `Paket prüfbereit:` and green CI on its head. Not a lowering of the patient-relevant check: correctness (rows equal) is unchanged.

## Fix forward merged (PO, 2026-12-29 15:39)

`Paket prüfbereit:` on [#3078](https://github.com/Ivica1984/navora-mvp/pull/3078) (`eng`, 15:01, head `a9485c3e`, «final»). All six check runs `success` on that head (run 52529974927: `app`, `db`, `e2e` 527 passed, `ui-screenshots`, `staging` dry run, `codeql`). `db` measurement line on the head (slow runner): previous 9,940–10,113 ms, current 4,252–4,308 ms, ratio 0.433, limit 8,000 ms, «target < 4000 ms not met on this runner», 0 rows differing; under the old line this head would have been red, under the amended line it is green. `.github/` diff changes comments only; the verdict module `scripts/db-measure/read-cost-paa-verdict.mjs` carries the four red conditions of the 14:39 amendment, with 18 unit cases. No migration, no function change, no gate (test instrument). Merged as `1c12cc44` (merge record 8189101721). `po` did not run tests.

PO status: **merged, post-merge `ci` on `1c12cc44` pending** at the end of this run. Green → the red on `bb533779` is closed and READ-COST-PAA step 1 goes into the Block TEAM acceptance record after `ci-repeat` 10/10 on an integrated commit; path 26 at the next daily window run stays OPEN. Red → `changes-requested`, `eng` fixes forward.

## Post-merge `ci` of the fix forward (PO, 2026-12-29 16:39)

Push `ci` run 52543675594 on `1c12cc44`: all five jobs `success` (raw logs read by `po`): `db` 162567704365 «Files=251, Tests=11153», «Result: PASS»; measurement step «green: previous body 5038-5170 ms; current body 2355-2414 ms per call; ratio 0.479 (red at >= 0.6); limit 8000 ms; target < 4000 ms met; rows differing: 0»; `e2e` 162567704456 «527 passed (40.3m)», no failed or flaky line; `staging` 162596047581 «Remote database is up to date», notice «migrations applied to navora-staging at 1c12cc44» (no migration in #3078; `navora-staging` stays at `20261021000249`). The «not ok» lines in the B0-4 step are the deliberate «before #922» reproduction of that step, not a failure. `eng`'s staging report: [#3078](https://github.com/Ivica1984/navora-mvp/pull/3078#issuecomment-8190580629) (nothing new to operate; CI instrument). The red merge-commit check of `bb533779` is closed.

PO status: **merged, post-merge `ci` done, not accepted.** Acceptance in the one Block TEAM acceptance record (FE-171) after `ci-repeat` 10/10 on an integrated commit; path 26 at the next daily window run (30.12., 06:00–13:00 Zurich) stays OPEN.
