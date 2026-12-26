---
id: TEAM-1
title: Outpatient team flow operable on staging (referral to billable fact)
author: po
status: approved
updated: 2026-12-07
---

# TEAM-1 — the outpatient team flow runs on staging, from referral to billable fact

**Contract by `po`, scheduled run 2026-12-05 00:39 Europe/Zurich; `approved`, synthetic data only, gate «Simulation, synthetic data».** Second package of block TEAM «Ganzer Team-Ablauf» (FE-153). Written from the TEAM-0 inventory ([`docs/engineering/TEAM_FLOW_INVENTORY.md`](../../engineering/TEAM_FLOW_INVENTORY.md), merged `3a3d4c62`), package order proposal §4 item 1 by `eng`, taken by `po`.

## Problem

IMPLEMENTED in CI only (TEAM-0 §0, §2, read by `eng` from `recovery/main` and read-only from `navora-staging`): the whole outpatient chain referral → case → team decision → needs assessment → care plan → care visit → report with signature → billable fact runs end to end in the CI test `tests/e2e/durchgang-ambulant.spec.ts` (BD-2), but has **never run on `navora-staging`**: Testorganisation S holds 0 cases, 0 care-plan items, 0 care visits, 0 care referrals and 0 billable facts. On staging a team can today operate only the shift variant (`staging-smoke` paths 1–3). The founder cannot click the flow he named the most important block (FE-153 (1)).

The first blocker is access, not code (TEAM-0 §0 (4), §5): step 1 needs an Operations account of Testorganisation S; `opsbs.test` signs in only with the seed password that is public in this repository, and 15 staging accounts, including administrator and Operations roles, still accept that password.

## Users and journey step

Operations of Testorganisation S (`/intake`), the self-organised team and its nurse (`/team`, `/field`, 390 px). Chain Referral → Case → Matching → Team Decision → Planning (series from the care plan) → Visit → Documentation → Billing (billable fact), outpatient column of Phase A (`PRODUCT_BLOCKS.md` §5).

## Outcome

On `navora-staging`, one `staging-smoke` path runs the outpatient chain of a self-organised team end to end with the founder's safe accounts, every run, and the founder can click the same path himself.

## Acceptance criteria (fixed residual list C1–C8)

- **C1 Staging access (precondition, FE-086b (1)):** the staging test accounts that are not used by a `staging-smoke` path or by the founder are locked by `eng` in one controlled step (ban, or a random password nobody keeps), with the list of accounts and the method in the PR or journal (no password in any file, issue or comment). `opsbs.test` (and, for C5, `assistbs.test`) get passwords that only the founder sets as repository secrets, as for the demo and station accounts. Evidence: read-only query on `navora-staging` after the step: no account signs in with the public seed password (state per account, never the value).
- **C2 New `staging-smoke` path 23** (STAGING 3a), built from `durchgang-ambulant.spec.ts`: as Operations of org S, record a care referral on `/intake` and open the case; as `pflegebs.test`, take it in `/team`; record and confirm the needs assessment; add one care-plan item; plan today's visit; on `/field` (390 px) depart, start, finish, correct the times where the clock requires it (Q-BD-1 (A)); create, sign the report; generate the billable fact for the month. Each step asserts the visible result, not only the call.
- **C3 Own data each run:** the path creates its own referral and case each run with synthetic names that say «Test»; it never reuses or edits rows of another path; residue is bounded (named in the PR: what stays on staging after a run, and how it is kept from growing without limit, or the honest limit).
- **C4 Bounded and isolated:** every wait is bounded; the path can run alone through `STG-SMK-SELECT` (`paths` = `23`); it does not lengthen or break paths 1–22 (full `staging-smoke` green on the merge commit or later, `FAILED_PATHS: 0`).
- **C5 Countersignature (if the founder sets the `assistbs` secret):** the care assistant signs, the registered nurse countersigns (F7). If the secret is not set, C5 is reported as OPEN and is no merge condition.
- **C6 No product change without cause:** product code changes only where path 23 finds a staging-only break; each such change is named with its reproducing evidence (red before, green after) and gets the gate the changed behaviour needs.
- **C7 Negative cases on staging:** a nurse of another organisation does not see the referral or the case (`pflege.test`, Testorganisation A); the client account `kundebs.test` cannot open `/intake`.
- **C8 Acceptance:** `ci` green on the merge commit; `staging` job log; full `staging-smoke` green including path 23 without rerun; `ci-repeat` 10/10 (`db`, `e2e`) inside the ADR-198 window; `eng` names the Render app commit and database version.

Negative case of the contract: a step reported as working on staging without a path-23 assertion or a run id counts as UNKNOWN.

## Rules and their input class

None added. All checks on the path are existing fixed rules (QUAL1 matrix, still PROPOSED and synthetic; J3, ADM2, VIS1, F6, J5). The assessment instruments and the qualification matrix stay synthetic; any real instrument, threshold or matrix content is `clinical` (D-27). CR-029 `below_minimum` stays UNVALIDATED (D-18).

## AI leverage

1. **Remove:** the founder no longer needs a developer or a CI log to see the outpatient flow; one path proves it on every staging run.
2. **Rules:** the existing deterministic chain; nothing new.
3. **Monitor:** path 23 in every `staging-smoke` run watches the whole chain continuously instead of a manual check.
4. **AI prepares:** none in this package. The documentation draft on `/field` stays a test substitute («regelbasiert, keine KI», AI1) and is not asserted as AI.
5.–7. The nurse reviews, decides and signs the report herself, as today.

Administrative step removed: manual proof of the outpatient flow (baseline: never shown on staging). Gate: «Simulation, synthetic data». Data: synthetic only; D-35 rule A unchanged (no client or staff data to any AI service). The AI must never sign, assign or write a billable fact in this package.

## Integration (FE-136)

1. Views: unchanged (`/intake`, `/team`, `/field`, `/team` billing preview).
2. Shared records: `partner_requests`, cases, assessments, care-plan items, visits, reports, billable facts of Testorganisation S on `navora-staging`; no duplicate planning data.
3. Downstream: the nightly PLAN2 job sees an active care-plan item in org S for the first time; `eng` names what it then generates (or that it does not, and why).
4. Notifications and audit: existing audit rows only; no new notification.
5. Database re-checks: unchanged (RLS, QUAL1, VIS1, F6, J5).
6. Staging path: path 23 (C2).

## Out of scope

Absence and cover (TEAM-2); automatic team planning (TEAM-AUTOPLAN); dictation and AI draft (D-41, AI1-F1); invoice draft for care visits (`lca`, founder); a client's own care request (step 1a, `po` later); real instruments and matrix (D-27); a second Basel team.

## Constraints and references

FE-039, FE-070/FE-071, FE-078, FE-086a (d), FE-086b (1), FE-138 (6), FE-153; ADR-190 (no seed on staging), ADR-198 (`ci-repeat` window); STAGING 3a; Q-BD-1 (A); BD-2; Blueprint V3.2 §3.1, §4.2; Handbook V2.2 §1. No live production project; no real personal data.

## Reviews

`cra` gate for C2, C6 and C7 when `Paket prüfbereit:` comes (the path asserts clinical documentation steps; any product change in C6). `uxa` only if C6 changes a screen. `lca` not needed (no tariff or legal rule touched). `aia` advisory (AI label of the draft).

## Vision check (FE-070 (7), short)

Serves values 1–5: the team flow without a dispatcher becomes visible and testable on the platform the founder uses; no hierarchy added, no money flow through NAVORA. Estimate by `eng`: 2–3 runs.

## Open questions for engineering

1. Can C1 be done without any change to the seed or migrations (staging-only, audited step)? Name the method.
2. Path length on the throttled free-tier database: expected duration, and whether 23 must run in its own job.

## PO status

**2026-12-05 00:39 Europe/Zurich:** `approved`. `eng` confirms the contract by comment and may start now (SIG-RUN-ISOLATE merged `25eaac32`; FE-138 (6)). C1 locking follows the founder's standing order FE-086b (1) («sperre die übrigen ungenutzten Testkonten»); `po` reads it as covering the 15 accounts named in TEAM-0 §5. The founder sets the `opsbs` (and optionally `assistbs`) password and repository secret himself; until then path 23 cannot run on staging and C2/C8 stay open.

**2026-12-05 02:39 Europe/Zurich (scheduled PO run, answers to the two `eng` questions in #2219; no new merge condition, FE-089 (3)):**
1. **C1 may merge on its own.** `eng` may move C1 (ADR-247: `scripts/staging/accounts-lock.sql`, `.github/workflows/staging-accounts.yml`, `scripts/staging/accounts-lock-test.sh`, the `db` step and the regenerated `ci-repeat.yml`) into its own Engineering PR of package TEAM-1 (for example `fix/team-1-c1-accounts-lock`), with a `Paket prüfbereit:` comment naming its head. This is the same active package, not a competing merge. `po` merges it under PO_MERGE_PROCESS §4 with green CI on that head; no `cra` gate (the brief names `cra` for C2, C6, C7 only). The PR must name the accounts that stay open (every account a `staging-smoke` path or the founder uses: demo, station, `pflegebs`, `pflege`, `kundebs`, `opsbs`, `assistbs`) and the method; no password, hash or secret value anywhere. After the merge `eng` runs the workflow once and posts the read-only evidence of C1 (state per account, never the value). C1 is then reported as met inside TEAM-1; the package is accepted only as a whole (C8).
2. **Day window of path 23:** follow-up **TEAM-1-F1**, no merge condition. `po` prefers an honest precondition class («ausserhalb Zeitfenster»: never green, never a silent skip, not counted as a regression) over a past-slot variant that changes what the path proves. `eng` may build it inside #2219 if it is small (HOW is `eng`'s), otherwise after TEAM-1. C4 and C8 are met by a full `staging-smoke` started inside the window.

**2026-12-05 04:39 Europe/Zurich (scheduled PO run; signal (a) `Paket prüfbereit:` on #2222 `f855314f`):** C1 PR **#2222 merged** on head `f855314f` → `5a14b6f3` ([record](https://github.com/Ivica1984/navora-mvp/pull/2222#issuecomment-7431257362); §4 conditions 1–7 met, no gate per 02:39). Review answers: (a) keep-list accepted as the smoke-path list; the founder's own accounts with own passwords are never selected; any further account he needs is named by him and gets a secret like `opsbs` (follow-up, not a merge condition); (b) the reversible ban is accepted (brief allows ban or random password; 1 h token limit named). PO status of TEAM-1: **in build, C1 merged, not accepted** (acceptance only for C1–C8 together). Open for C1: `eng` runs `staging-accounts/` on the merge commit and posts the per-account state; the founder's secret `STAGING_SMOKE_PW_OPSBS`.

**2026-12-06 04:39 Europe/Zurich (scheduled PO run; signal (a) `Paket prüfbereit: TEAM-1` on #2219 `f934162b`, [report](https://github.com/Ivica1984/navora-mvp/pull/2219)):** PO status **in-review** (gate window open). Six check runs `success` on `f934162b` (`ci` 47602321304: `app`, `db` «Files=209, Tests=8814» PASS per `eng`, `e2e` «305 passed» per `eng`, `ui-screenshots`, `staging` without dry run; `codeql` 47602321340), `clean`. `cra` gate started for C2, C6, C7 (FE-091 (bj), [window](https://github.com/Ivica1984/navora-mvp/pull/2219#issuecomment-7450900956)); `uxa` not needed (C6: no product change); `aia` advisory on the AI label. Merge when `cra-gate: #2219 f934162b clear` and §4 hold; acceptance only after C8 (full `staging-smoke` incl. path 23 inside the window, Render commit and database version, `ci-repeat` 10/10). Evidence table at acceptance. PO did not run tests locally.

**2026-12-06 05:39 Europe/Zurich (scheduled PO run; signal (b) `cra-gate: #2219 f934162b clear`, [gate line](https://github.com/Ivica1984/navora-mvp/pull/2219#issuecomment-7450932839), ID correction 03:45 UTC):** **#2219 merged** at head `f934162b` → `aad12b16` ([record](https://github.com/Ivica1984/navora-mvp/pull/2219#issuecomment-7451685661)). §4: six check runs `success`, `clean`; review threads 0; no `src/`, no migration; the `.github/workflows/staging-smoke.yml` change adds the non-green verdict «ausserhalb Zeitfenster» and two secret names and removes no job, test or step. PO status **merged, not accepted**. Follow-ups from `cra` (advisory S3, not conditions, FE-089 (3)): **CGR-336** (assert C closed before the assessment), **CGR-337** (tie the fact count to this run's client), **CGR-338** (second team of org S / station account), **CGR-339** (residue of an aborted run); `eng` takes them after TEAM-2 or inside a later TEAM package, own choice of HOW. Open for acceptance (C8): `ci` on the merge commit green, `staging-smoke` on the merge commit incl. path 23 started inside 02:20–21:10 without rerun, `eng` reports the Render app commit and database version, `ci-repeat` 10/10 inside the ADR-198 window, raw logs read by `po`. PO did not run tests locally.

**2026-12-06 06:39 Europe/Zurich (scheduled PO run; signal (d): C8 open, `staging-smoke` red on the merge commit, [reading](https://github.com/Ivica1984/navora-mvp/pull/2219#issuecomment-7452634948)):** `ci` push on `aad12b16` (47609359400) and `9fa55f3a` (47609376019) `success`, `staging` job `success` (no migration). `staging-smoke` **red** twice: 47609359235 on `aad12b16` (22 passed, path 23 failed) and 47609376041 on `9fa55f3a` (path 18 red once in the first pass; rerun of 6: path 23 red again). Both path 23 failures at step 1, the sign-in of Operations (org S), the page never leaves `/login`. Cause UNKNOWN to `po`; `eng` names it and, if needed, the founder's exact step. PO status **merged, not accepted**. PO did not run tests locally.

**2026-12-07 11:39 Europe/Zurich (scheduled PO run; signal (d): C8 open, cause of path 23 step 1 measured by `eng` in [#2269 7479137824](https://github.com/Ivica1984/navora-mvp/pull/2269#issuecomment-7479137824)):** the «Fall übernehmen» tap on `/team` lands while the document is still `loading`, before hydration, and is never replayed (CI production build; IMPLEMENTED as evidence by `eng`, not run by `po`). **Product rule:** a write tap on `/team` or `/field` is never lost silently. **Fix `TEAM-1-F3` approved** as a named C6 fix inside TEAM-1 ([decision](https://github.com/Ivica1984/navora-mvp/pull/2269#issuecomment-7479443051)): `eng`'s (A) not tappable before hydration + (C) harness fail-fast; (B) not chosen. Fixed residual list F3-1 red-first regression from #2269; F3-2 scope = `onClick` write buttons on `/team` and `/field`, listed in the PR; F3-3 harness fails at once when a write click sends no request; F3-4 no change after hydration (`e2e`, `ui-screenshots` green); F3-5 named limit if hydration never completes. Gates on the ready head: `uxa` and `cra` (C6), started by `po` by `fire_trigger`. PO status TEAM-1: **merged, not accepted**; C8 after the F3 merge: full `staging-smoke` incl. paths 23 and 24 without rerun, Render commit and DB version, `ci-repeat` 10/10. PO did not run tests locally.


**2026-12-07 13:39 Europe/Zurich (scheduled PO run; signal (a): [`Paket prüfbereit: TEAM-1-F3`](https://github.com/Ivica1984/navora-mvp/pull/2272#issuecomment-7481616294), head moved to `68f13568` after `eng` review F3-R1, [CI](https://github.com/Ivica1984/navora-mvp/pull/2272#issuecomment-7482131891)):** TEAM-1-F3 (#2272) **in-review, gate window open on `68f13568`** ([window comment](https://github.com/Ivica1984/navora-mvp/pull/2272#issuecomment-7482348797)): six check runs `success` (read by `po` from the check runs; PO did not run tests locally), `clean`, no migration. `uxa` and `cra` started ca. 13:41 by `fire_trigger` (FE-091 (bl)); both tasks stay `enabled = false`. Fixed residual list F3-1–F3-5 unchanged. **F3-R2:** the product rule covers «Woche jetzt vorschlagen» (#2261); whichever PR merges second guards it (inside R5 or F3-2, not a new item). **Follow-up TEAM-1-F4 (named, not scheduled):** submit buttons already in the server HTML (`eng` limit 2). **C8 evidence noted:** `staging-smoke` 47803395750 on `e19c1078` (attempt 1, «24 passed», `FAILED_PATHS: 0`, `RERUN_OUTCOME: skipped`; log read by `po`) is the first first-pass green run incl. paths 23 and 24; it does not close C8 alone (the F3 merge, Render commit and DB version, `ci-repeat` 10/10 still open). PO status TEAM-1: **merged, not accepted**.

**2026-12-07 14:39 Europe/Zurich (scheduled PO run; signal (b): [`uxa-gate: #2272 68f13568 clear`](https://github.com/Ivica1984/navora-mvp/pull/2272#issuecomment-7482380464) and [`cra-gate: #2272 68f13568 clear`](https://github.com/Ivica1984/navora-mvp/pull/2272#issuecomment-7482410972)):** **TEAM-1-F3 (#2272) merged** at head `68f13568` → `03ae4a1c` ([record](https://github.com/Ivica1984/navora-mvp/pull/2272#issuecomment-7483855686); §4 conditions 1–7 met; no migration). F3-1–F3-5 closed by the two gate lines; F3-5 stays a named limit. Follow-ups (no merge condition): UXR-407 and CGR-343 (F3-5: a visible «Seite noch nicht bereit» line after a bound; value PROPOSED by `uxa` 8 s, decided in the follow-up contract), CGR-342 (same guard on `/team/tagesplan`, `/team/vorschlaege`, `/team/einsatzgebiet`), TEAM-1-F4 (server-HTML submit buttons). Following `aia` AUT-340 these become **one follow-up package `TEAM-HYDRATE`** (one residual list, one gate window), named, not scheduled; place after TEAM-AUTOPLAN-1. PO status TEAM-1: **merged, not accepted**; C8 open: `ci` on the merge commits after `03ae4a1c`, a first-pass `staging-smoke` incl. paths 23 and 24 on `03ae4a1c` or later, `eng` reports the Render app commit and DB version, `ci-repeat` 10/10 inside the ADR-198 window. PO did not run tests locally.

**2026-12-07 15:39 Europe/Zurich (scheduled PO run; signal (d)):** C8 after the F3 merge **not met**: `staging-smoke` 47833225130 on `03ae4a1c` path 24 red (spec line 2110, offer stays after the take tap; the request was sent), 47835104126 on `8265da04` path 6 red (60 s no answer). Render served F3 code from 13:42:36Z. `eng` asked for the cause ([7485523511](https://github.com/Ivica1984/navora-mvp/pull/2272#issuecomment-7485523511)). PO status **merged, not accepted**. PO did not run tests locally.

**2026-12-07 17:39 Europe/Zurich (scheduled PO run; signal (d): `ci-repeat` on `3f7db184` finished, `eng` report on #2272):** **C8 met; package `accepted`** for the simulation (gate «Simulation, synthetic data»; not released for real persons and data) on the named integrated commit **`3f7db184`**. Record: `docs/product/ABNAHMEAKTE.md` §2. PO did not run tests locally; every result below is read from the raw job logs or check runs.

| Criterion | Result | Evidence |
|---|---|---|
| C1 staging access | met | #2222 merged `5a14b6f3`; `staging-accounts` 47474640136 (15 banned, 6 keep-list untouched, 0 accept the seed password) and 47583705591 (06.12. 00:40: `opsbs`, `assistbs` own founder passwords, 13 others banned), per `eng` and `po` journals |
| C2 path 23 | met | #2219 merged `aad12b16`; `cra-gate` clear [7450932839](https://github.com/Ivica1984/navora-mvp/pull/2219#issuecomment-7450932839); green on staging in 47846266900 |
| C3 own data each run | met | `cra` gate; residue named in #2219 |
| C4 bounded and isolated | met | full `staging-smoke` 24/24, `FAILED_PATHS: 0` |
| C5 countersignature | met | path 23 «countersign: HTTP 200» in job 146726859812 |
| C6 no product change without cause | met | F3 (#2272) red-first, `uxa` [7482380464](https://github.com/Ivica1984/navora-mvp/pull/2272#issuecomment-7482380464) and `cra` [7482410972](https://github.com/Ivica1984/navora-mvp/pull/2272#issuecomment-7482410972) clear on `68f13568` |
| C7 negative cases on staging | met | `cra-gate` on #2219; path 23 green |
| `ci` green on the merge commit | met | `ci` push 47846266892 on `3f7db184`: `app`, `db`, `e2e`, `ui-screenshots`, `staging` `success` |
| `staging` job log | met | job 146736724069: «Remote database is up to date» (no migration in this package) |
| full `staging-smoke` incl. the new path without rerun | met | 47846266900 on `3f7db184`, job 146726859812: «24 passed (40.0m)», `FAILED_PATHS: 0`, `RERUN_OUTCOME: skipped`; paths 23 and 24 included |
| `ci-repeat` 10/10 (`db`, `e2e`) inside the ADR-198 window | met | 47859087838 on `3f7db184`, attempt 1, 22/22; window 16:51–17:19; `db` ×10 «Files=209, Tests=8866 … Result: PASS», `e2e` ×10 «308 passed», no failed, flaky or skipped line (all 20 raw logs read by `po`) |
| Render app commit and database version | met | `staging-version` 47846266842: Render 0 commits behind `recovery/main`, «app and database match (migration 20261021000208)»; `eng` report [7488498794](https://github.com/Ivica1984/navora-mvp/pull/2272#issuecomment-7488498794) |

AI label: fixed rules only; no model, no test substitute; synthetic data; D-35 rule A unchanged. Named follow-ups (no condition): TEAM-HYDRATE (brief written this run), CGR-335–CGR-339, AUT-328, TEAM-1-F1 window class.
