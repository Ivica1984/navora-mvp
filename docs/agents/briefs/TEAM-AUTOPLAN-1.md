---
id: TEAM-AUTOPLAN-1
title: Wochenvorschlag liegt am Morgen bereit (planning ahead inside the team, slice 1)
author: po
status: approved
updated: 2026-12-06
---

# TEAM-AUTOPLAN-1 — Wochenvorschlag liegt am Morgen bereit

**Contract by `po`, scheduled run 2026-12-06 12:39 Europe/Zurich; `approved`; synthetic data only; gate «Simulation, synthetic data».** Fifth package of block TEAM «Ganzer Team-Ablauf» (FE-153), first build slice after TEAM-AUTOPLAN-0. Written from ADR-249 (`docs/engineering/DECISIONS.md`) and `eng`'s contract input [`docs/engineering/TEAM-AUTOPLAN-1_CONTRACT_INPUT.md`](../../engineering/TEAM-AUTOPLAN-1_CONTRACT_INPUT.md) (both merged with #2255 → `f93a34f4`). The residual list below takes `eng`'s R1–R7 with the `po` decisions of this contract. Feature code starts now: TEAM-AUTOPLAN-0 is merged (FE-138 (6)); TEAM-1 and TEAM-2 are merged, not accepted, and this slice does not depend on their acceptance in code or substance, except that its staging proof (R7) needs a first-pass green `staging-smoke`, the same condition as TEAM-1 C8 and TEAM-2 A7.

## Problem

IMPLEMENTED (ADR-249 context, read by `po`, not reproduced): a team asks for a proposal per day (`/team/tagesplan`); nothing is ready before the morning. PLAN2 names primary or deputy for series visits ahead of time without the member-overlap check (CGR-144), and PLAN2's own functions have no canonical source. So a nurse starts the day with visits that nobody holds, or two visits at once, and only finds out by asking.

## Users and journey step

Self-organised team and its nurses (`/team/tagesplan`, `/team/vorschlaege`, `/field` unchanged). Journey step Planning (ahead of time) → Team Decision; outpatient column of Phase A, Testteam Basel on staging.

## Outcome

A member opens `/team/tagesplan` in the morning and sees, for the next 7 days, how many lines her team has to decide, each with visit, proposed colleague and reason, computed overnight; a visit of the team that is in a member overlap is visible as such. She confirms, corrects or rejects each line on the existing path. On a quiet day the strip says «nichts zu entscheiden». NAVORA never assigns without a person's confirmation (FE-039).

## Acceptance criteria (fixed residual list R1–R8)

- **R1 Canonical sources, no behaviour change (first commit, TESTS 6):** `generate_case_plan`, `release_visits_between`, `plan_visit_untouched`, `aig1_apply_visit_responsible` under `supabase/schema/functions/` and in `MANIFEST.json`; drift check and pgTAP 157 green; no migration in that commit.
- **R2 Overlap fact (CGR-144):** each future visit with a responsible member shows the yes/no fact «überschneidet sich mit einem anderen Einsatz derselben Person» where the team sees its plan. No refusal and no re-assignment by NAVORA. ~~`generate_case_plan` takes the per-team lock as ADR-249 (6).~~ **Amended by `po` 2026-12-06 14:39 (eng finding 7457200110, lock-order cycle; matches `cra` CGR-144 precision):** `generate_case_plan` takes the per-member-and-day lock (PS-129, `plan3_busy`) and no team row lock; the team lock is taken by the PLAN3 phase of `plan_night` only. Evidence inside R2: pgTAP catalogue check (no `team_day_proposal_settings` lock in `generate_case_plan`) and a `scripts/db-concurrency/` case «case save during the team's night run» without `40P01`; ADR-249 amendment in the package PR. Probe #2239 file 215 test 5 green inside this package (the probe stays unmerged). `po`: a computed read is preferred; a new column on `care_visits` only with a reason in the PR.
- **R3 One writer, two modes:** `private.plan3_propose(…, mode)`; `propose_day_plan` keeps signature, member check (PLAN3-8), idempotency and results (pgTAP against the frozen bodies). Mode `night` keeps unchanged undecided lines and closes only changed ones; **a second run with no change writes 0 and closes 0** (AUT-322).
- **R4 Night run:** one procedure `private.plan_night()` replaces the `navora-plan2-daily` command under a fixed job name at the same time; per team in `team_id` order PLAN2, then the PLAN3 night proposal for days +1..+7 if `enabled` (re-read after the lock), then `commit`; a team's fault rolls back that team only and writes a `failed` row; system actor; state table `team_plan_night_runs` (one row per run, team-level counts, no person, no visit, no client; RLS on, no grant to `authenticated`/`anon`, `security definer` reader for active members, LEAVE1, audit trigger). Way back as ADR-249.
- **R5 «Woche jetzt vorschlagen» (team feature, `po` decision below):** an active member runs mode `night` for her own team now; same writer, lock and checks; her id is ledger and audit actor; state row with trigger `member`.
- **R6 Week strip on `/team/tagesplan`:** 7 days, per day open lines / not found / «nichts zu entscheiden»; one state line («Vorschlag von heute Nacht, hh:mm» or «Heute Nacht nicht berechnet: <reason>»); the QUAL1 line label says «geprüft nach Kategorie, nicht nach Tätigkeit» (P4 of AUTOPLAN-0); no person name on the state line; 390 px without horizontal scroll.
- **R7 Tests and staging:** tests per CI job as contract input §4 (incl. the concurrency scripts and the procedure check outside pgTAP); `ci` green on the head; after the merge: the `staging` job applies the migrations to `navora-staging`, `staging-smoke` incl. new **path 25** (contract input §5: own case, R5, strip shows ≥ 1 line for tomorrow, confirm one line, read it on the day list, close the case; the night state line read-only) green in the first pass; `ci-repeat` 10/10 (`db`, `e2e`).
- **R8 Confirm path safe against the night run and PLAN2 (AUT-333 (ii)+(iii); added by `po` 2026-12-07 14:39, AUT-333-SLICE option (A), before the ready report; not a gate-window addition):** (ii) the team's confirmation of a night line is never aborted by a lock-order deadlock (`40P01`) with `take_open_visit` or PLAN2; (iii) a line the team has confirmed is never also closed or re-proposed by the night run or R5, and a closed line cannot be confirmed. Red-first: the #2265 concurrency step and one pgTAP row for (iii), red on the base, green on the head. Existing checks of the confirm path (member check, LEAVE1, audit, `security definer`, `search_path`, grants) kept and proved. No clinical rule changes; HOW stays with `eng`.

Negative cases (each red-first or as a guard): a team with the switch off gets no line and a `team_off` row; agent stopped → no ledger row and an `agent_stopped` row; one team's fault leaves the other teams' lines written; a member of another team, a client account and a member with ended access (LEAVE1) read nothing and cannot run R5 (`42501`); a night line is never applied without a confirmation; the request path (`propose_day_plan`) behaves exactly as before.

## PO decisions (WHAT and WHEN; HOW stays with `eng`)

Answers to `eng`'s review questions on [#2255](https://github.com/Ivica1984/navora-mvp/pull/2255#issuecomment-7456467338):

1. **R5 is a team feature**, not only the smoke entry. Reason (value order 4, 5): after a change in the afternoon the team gets a fresh week without asking anyone; same writer and checks, no new rule.
2. **The honest limit is accepted.** «Nichts zu entscheiden» on a quiet day is the right result, because PLAN2 already holds most series visits; the value is in open and overlapping visits. The strip must not pad a quiet day. M-A/M-B measurement may be a follow-up (contract input §7).
3. **`cra` at the gate window of this package, not before.** Replacing the `navora-plan2-daily` command changes when and how PLAN2 runs; `cra` reviews it with R2 and R6 on the ready head. No paused role is started before `Paket prüfbereit:` (FE-089 (2)).

## Rules and their input class

No clinical content rule is added. R2 is a *visit/schedule fact* (two visits of one person at the same time). PLAN2, PLAN3, ABS1, LEAVE1 unchanged; QUAL1 stays PROPOSED and decides on categories (CGR-149 fail-safe). Changed: when PLAN2 runs (inside `plan_night`, same time, per team) and that it takes the team lock.

## AI leverage

1. Remove: the per-day request for a proposal. 2. Rules: PLAN2, PLAN3, QUAL1 (PROPOSED), ABS1, LEAVE1 decide, deterministically. 3. Monitor: one state row per team and run; the AIG1 stop of `plan3_day_proposal` is the kill switch. 4. AI prepares: none; `plan3_day_proposal` is a fixed-rule proposer in the AIG1 ledger (version bump), no model. 5.–7. A team member reviews, decides and confirms each line. Administrative step removed: «Vorschlag anfordern» per day (baseline: one request per team and day). Gate: «Simulation, synthetic data»; D-35 rule A unchanged. NAVORA never applies a line without a person's confirmation and never bypasses a qualification, absence, contract or delegation check.

## Integration (FE-136)

As contract input §3: views `/team/tagesplan` (strip, day list, confirm), `/team/vorschlaege` (ledger shows night lines with the system actor), `/field` unchanged, `/heim` untouched; shared records as listed there plus `team_plan_night_runs`; downstream: confirm → `taken` → PLAN2 treats the visit as touched, absence release unchanged (AUT-323 stays a named limit until AUTOPLAN-3); notifications: none (honest limit, later `uxa` question); database re-checks at proposal and at confirm, nothing trusted from the night run; staging path 25.

## Out of scope

AUTOPLAN-3 (absence → new proposal at once), AUTOPLAN-2 (travel ranking), AUTOPLAN-M (mandate, not scheduled); push or e-mail notice; cross-team cover (D-3); a km→minutes factor; the `/heim` TypeScript optimizer as an outpatient engine; QUAL1-20; any change to the confirm path beyond reading night lines.

## Constraints and references

ADR-249; contract input; FE-039, FE-089, FE-136, FE-138 (6), FE-153; AIG1; CGR-144, CGR-149, CGR-332; AUT-318 to AUT-324; PLAN3-8, PLAN3-15; LEAVE1; STG-DB-57014 (a member's request must not wait for the whole night run); README rule 12.

## Reviews

Gate window on the ready head: **`cra`** (R2 fact wording, PLAN2 schedule change in R4, R6 label; AUT-323 question asked in the same start), **`uxa`** (R6 strip at 390 px and desktop, state line wording), **`aia`** (agent version bump, system actor, kill switch, AI label). `lca` not needed (no tariff, contract or privacy rule changed; the state table holds no person).

## Vision check (FE-070 (7), short)

Serves values 1, 2, 4, 5: a team starts the day knowing what is open, without a dispatcher and without asking; continuity is protected because overlaps become visible before the day. No hierarchy added, no money flow, no model. Estimate by `eng`: 5–7 hourly runs (ESTIMATE).

## Open questions for engineering

1. Can R1 go as its own Engineering PR of this package first (no behaviour change), merged under §4 with green CI, as TEAM-1 C1? `po` agrees if the `Paket prüfbereit:` names it as R1 only.
2. Duration of `plan_night()` per team on the throttled staging database (STG-DB-57014): measured value in the ready report.

## PO status

**2026-12-06 12:39 Europe/Zurich:** `approved`. `eng` confirms the contract by comment on its PR and may start feature code now.

**2026-12-06 14:39 Europe/Zurich (scheduled run, signal (a) on #2259):** **R1 delivered and merged** (#2259, head `9d7a1511` → `718c5685`; [merge record](https://github.com/Ivica1984/navora-mvp/pull/2259#issuecomment-7458356306)). R2 wording amended (lock order, above); not a new residual item. `aia` review 146: AUT-329 is asked to `cra` in this package's gate start together with AUT-323 and scheduled for AUTOPLAN-3 unless `cra` rates it a substantial safety defect of the agreed flow; AUT-330 test rows advisory. Status stays `approved` (in build, R2–R7 on #2261).

| Criterion | Result | Evidence |
|---|---|---|
| R1 four canonical sources + `MANIFEST.json` | met | #2259 files `supabase/schema/functions/private.{generate_case_plan,release_visits_between,plan_visit_untouched,aig1_apply_visit_responsible}.sql`, MANIFEST +44 |
| R1 drift check and pgTAP 157 green | met | `ci` 47649851172 on `9d7a1511`: `db` job 146083134822 success (per `eng` report: «123 definitions in 122 files match the database», PASS) |
| R1 no migration | met | diff contains no `supabase/migrations/` file |

The PO did not run tests locally; evidence is the CI check runs (all six `success` on the head, read 14:4x).

**2026-12-07 14:39 Europe/Zurich (scheduled PO run; decision AUT-333-SLICE, asked by `eng` in [#2261 7483151330](https://github.com/Ivica1984/navora-mvp/pull/2261#issuecomment-7483151330) and #2278):** **option (A).** AUT-333 (ii)+(iii) become **R8** of the residual list (above), fixed red-first on #2261 before `Paket prüfbereit:`. Reason: R5 makes the closing step run during the day, so a confirmation and a closing of the same line will meet in normal use; a team decision that is aborted or silently undone is a function defect in the agreed flow (FE-089 (3) exception), and the package is not yet in a gate window, so the list is still open. The confirm-path non-goal is narrowed to: no change to the confirm path beyond R8. **F3-R2:** TEAM-1-F3 is merged (`03ae4a1c`), so #2261 merges second and guards «Woche jetzt vorschlagen» with `useHydrated` inside R5 (not a new item). Gates unchanged: `cra`, `uxa`, `aia` on the ready head. ESTIMATE (`eng`): 2–3 runs. PO did not run tests locally.

**2026-12-08 00:39 Europe/Zurich (scheduled PO run; signal (a) on #2261, [ready report 7499429371](https://github.com/Ivica1984/navora-mvp/pull/2261#issuecomment-7499429371)):** status **in-review**; gate window open on head `c6b44ec0` ([window](https://github.com/Ivica1984/navora-mvp/pull/2261#issuecomment-7499731321)); `cra`, `uxa`, `aia` started together (FE-097). Residual list fixed at R1–R8 incl. R8-F1; R8-F1 accepted as option (A) (whole bulk list refused, nothing written, the colleague's correction stays). `staging-smoke` duration with path 25 accepted for now; `eng` reports the real duration after the merge. PO did not run tests locally.
