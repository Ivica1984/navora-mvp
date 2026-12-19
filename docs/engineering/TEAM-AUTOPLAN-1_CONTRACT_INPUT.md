# TEAM-AUTOPLAN-1 «Wochenvorschlag liegt am Morgen bereit» — contract input (`eng`, PROPOSED)

`eng` scheduled run 2026-12-06 11:10 Europe/Zurich (session_011vs872GYuDsBAJ4CwRyiSm), package TEAM-AUTOPLAN-0 P2 (brief `docs/agents/briefs/TEAM-AUTOPLAN-0.md`, approved `po` 10:39). Design decision: ADR-249 (`docs/engineering/DECISIONS.md`). This is input for the `po` brief, not a brief: WHAT, scope and order stay with `po`. Code facts are read on `recovery/main` `7cf90bc3` (canonical sources under `supabase/schema/functions/`, migrations 0025, 0109); local reproductions of the draft were on `c1455338` (probe #2239, unmerged).

## 1. User flow and benefit

A member of a team that has switched on «Tagesvorschlag» (PLAN3-10) opens `/team/tagesplan` in the morning and finds, for each of the next 7 days, the proposal already computed overnight: per day the number of lines to decide, and per line the visit, the proposed colleague and the reason (as today). She confirms, corrects or rejects line by line (unchanged AIG1 path). Benefit: nobody has to ask for a proposal per day; visits that PLAN2 left without a person, and PLAN2 visits in a member overlap (CGR-144), are visible with a named proposal before the day starts. The team still decides every line (FE-039).

Honest limit (IMPLEMENTED fact, ADR-249 (6)): PLAN2 already names primary or deputy on most series visits, so on a quiet day the strip says «nichts zu entscheiden». The value lies in the open and overlapping visits, not in a full re-plan.

## 2. Proposed fixed residual list (input for `po`)

- **R1 Canonical sources, no behaviour change (TESTS 6, first commit):** `private.generate_case_plan`, `private.release_visits_between`, `private.plan_visit_untouched`, `private.aig1_apply_visit_responsible` dumped with `scripts/fn-source.mjs` from the CI database into `supabase/schema/functions/`, added to `MANIFEST.json`; the drift check and pgTAP 157 green; no migration in this commit.
- **R2 CGR-144 overlap fact:** each future visit with a responsible member carries the yes/no fact «überschneidet sich mit einem anderen Einsatz derselben Person» (reusing `private.member_visit_overlap`), shown where the team sees its plan; no refusal, no re-assignment by NAVORA; `generate_case_plan` takes the per-team PLAN3-15 lock where the row exists (held for one team only, see R4; lock order team row → visit rows, ADR-249 (6)). Probe #2239 file 215 test 5 turns green (moved into the package, the probe stays unmerged).
- **R3 One writer, two modes:** `private.plan3_propose(team, date, include_assigned, actor, mode)` holds the body of `propose_day_plan`; `propose_day_plan` keeps signature, member check (PLAN3-8), idempotency and results byte for byte (pgTAP against the frozen 0116 results). Mode `night` keeps unchanged undecided lines and closes only changed ones (AUT-322).
- **R4 Night run (amended 11:35 after the second `eng` session's review on #2255):** one procedure `private.plan_night()` called top-level by the fixed pg_cron job that replaces `navora-plan2-daily` (same time): per team in `team_id` order PLAN2 for its active cases, then the PLAN3 night proposal for days +1..+7 if `enabled` (re-read after the lock), then `commit`; a team's fault rolls back that team only and writes a `failed` row; system actor; one state row per run in `public.team_plan_night_runs` (team-level counts only, trigger `night`). Reason: `generate_all_plans` runs every case in one transaction without order, so a team lock there would be held for the whole night run and a clock-scheduled second job could deadlock with it.
- **R5 «Woche jetzt vorschlagen»:** an active member can run mode `night` for her own team now (same writer, same lock, same checks; **her** id is the ledger and audit actor; a state row with trigger `member`), for a change in the afternoon and as the deterministic `staging-smoke` entry (a scheduled night cannot be waited for in a smoke run).
- **R6 `/team/tagesplan` week strip:** 7 days, per day open lines / not found / «nichts zu entscheiden», last night's state in one line («Vorschlag von heute Nacht, 02:15» or «Heute Nacht nicht berechnet: …»); the line label for QUAL1 says «geprüft nach Kategorie» (P4); 390 px without horizontal scroll.
- **R7 Tests and staging:** §4 and §5 below, `ci` green, `ci-repeat` 10/10 (`db`, `e2e`), `staging-smoke` path 25 green on the merge commit.

Negative cases the PR must show red-first or as guards: a team with the switch off gets no line and a `team_off` row; agent stopped → no ledger row, `agent_stopped` row; one team's fault leaves another organisation's lines written; a member of another team, a client account and a member with ended access (LEAVE1) get nothing from the reader and cannot run R5; a night line is never applied without a confirmation.

## 3. Integration (FE-136, six points)

1. **Views:** `/team/tagesplan` (week strip, existing day list and confirm); `/team/vorschlaege` (AIG1 ledger, unchanged, shows night lines with the system actor); `/field` unchanged (a confirmed line shows as today's assignment); `/heim` untouched (no TS engine reuse, ADR-249 (5)).
2. **Shared records:** `care_visits.responsible_user_id` (written only by the existing confirm), `ai_suggestions`, `day_plan_lines`, `day_plan_line_closures`, `team_day_proposal_settings` (lock and switch), new `team_plan_night_runs` (state); no new column on `care_visits` unless R2's fact needs persistence (`eng` prefers a computed read, decided in the brief).
3. **Downstream workflows:** confirm → `aig1_apply_visit_responsible` writes `visit_plan_changes` `taken` → PLAN2 treats the visit as touched (unchanged); absence (`record_absence`) → release (unchanged; AUT-323 remains a named limit until AUTOPLAN-3); COVER1 and TEAM-2 «Offen im Team» unchanged; billing untouched.
4. **Notifications and audit:** no push or e-mail (honest limit: the team sees the strip when it opens `/team`; a notice is a later `uxa` question); audit rows for the new table and for every confirm (existing); ledger rows carry agent `plan3_day_proposal` with a version bump and the system actor for night lines.
5. **Database re-checks:** at proposal `plan3_lines` (membership, LEAVE1, ADM2 contract, J3, ABS1, overlap, take window, QUAL1 PROPOSED); at confirm the row lock, expected value (`already_taken`), QUAL1, contract, absence, `plan3_confirm_overlaps`. Nothing is trusted from the night run at confirm time.
6. **Staging path:** `staging-smoke` path 25 (§5).

## 4. Tests per CI job (proposal)

- **`db` (pgTAP):** R1 drift and 157 green; R2 overlap fact true/false, the asking team sees no other team's visit, generator takes the lock (file 215 test 5); R3 request results unchanged (frozen bodies of 0109/0116); night run creates lines only for enabled teams and days +1..+7; **second night run with no change writes 0 and closes 0 (AUT-322)**; changed input closes exactly the changed line; agent stopped/off → no ledger row and a state row; one team's fault → other organisation written, `failed` row, `query_canceled` not caught; concurrency scripts (extend `scripts/db-concurrency/`): night procedure and member request on the same team and day leave one live line per visit; PLAN2 inside `plan_night` vs. a member request on the same team (the request waits for one team, not the whole night; no `57014`); a case-trigger regeneration vs. the night procedure (no deadlock; lock order team row → visit rows); a team switched off between selection and lock gets no line and a `team_off` row; permission: non-member, client, ended access → reader empty, R5 `42501`; catalogue test per kept guard of every re-created function (`security definer`, `search_path ''`, grants, audit, LEAVE1 calls).
- **`app` (unit):** week-strip model (counts per day, state line wording incl. «geprüft nach Kategorie»), no person on a state line.
- **`e2e` (Playwright, local Supabase, synthetic seed):** a member sees the week strip with ready lines after R5, confirms one, the day list updates; switch off → strip says the team has not switched on; 390 px no horizontal scroll.
- **`ui-screenshots`:** `/team/tagesplan` week strip at 390 px and desktop.
- **`staging`:** migrations reach `navora-staging` through the CI job only (ADR-190).

## 5. Staging fixture need and path 25

Testteam Basel needs a visit for tomorrow **without a person and without a take**. TEAM-2's staging finding: all 273 future visits of the team were take visits, which `plan3_visit_open` excludes. Path 23 creates a case but closes it at its end. Proposal: path 25 creates its own case like path 23 (Operations of org S refers, the Basel team takes it, a care-plan item for tomorrow without primary nurse), runs R5 «Woche jetzt vorschlagen», reads the strip (tomorrow ≥ 1 line), confirms one line, reads it on the day list, then closes the case (no residue). The night run itself is shown read-only: the state line of last night for Testteam Basel (`ok`, or the named reason). Precondition class as TEAM-1-F1 if the path depends on the day window. Secrets: the existing `opsbs` and `pflegebs` accounts (no new secret).

## 6. Database and migration plan (ADR-249; TESTS 6)

One migration per behavioural step after R1: R2 (fact + generator lock: `create or replace` of `generate_case_plan` from its new canonical file), R3/R4/R5 (new writer, procedure `plan_night` replacing the `navora-plan2-daily` command under a fixed job name, `propose_day_plan` re-created from its canonical file, table `team_plan_night_runs` (one row per run) with `if not exists`, RLS on, `drop policy if exists` + `create policy`, LEAVE1 restrictive policy, audit trigger, reader `security definer`, fixed cron name, agent version row `on conflict do nothing`). The PR shows each function's diff against the dumped previous definition.

## 7. Engineering questions (ENGINEERING EXCELLENCE 2)

Steps that disappear: the per-day request. Double input: none. Earlier help: lines exist before the morning; R5 after an afternoon change. Mobile: one read of precomputed lines at 390 px; confirm online only (server re-check). Operation: state row per team and night with duration (team level), AIG1 stop as kill switch, cron job visible in `cron.job`. Distinguishing: M-A/M-B per team and week (AUT-318, AUT-320) start being measurable with this slice; the measure itself is AUTOPLAN-M input and can be a follow-up.

## 8. Estimate (ESTIMATE, not a commitment)

5–7 hourly runs: R1 1; R2 1; R3 + R4 + state table 1–2; R5 + R6 + e2e 1–2; path 25 + CI/ci-repeat 1. The draft said 4–6; one run added for R5 and the `night` keep logic (AUT-322), which the draft did not cost.

## 9. Open (owners)

QUAL1-20 before or after (`cra`, `po` proposal after); notice to the team when the strip has lines (`uxa`, later); AUT-323 clinical position (`cra`); whether R5 is wanted as a team feature or only as the smoke entry (`po`; `eng` recommends the feature: same checks, no new rule).

AI label: fixed, checkable rules only (PLAN2, PLAN3, QUAL1 PROPOSED, ABS1, LEAVE1); `plan3_day_proposal` is a deterministic proposer in the AIG1 ledger; no model, no test substitute, no provider; synthetic data only; D-35 rule A unchanged.
