---
id: TEAM-2
title: Absence and release in the own team operable on staging (cover stays off)
author: po
status: approved
updated: 2026-12-07
---

# TEAM-2 — absence and release in the own team run on staging

**Contract by `po`, scheduled run 2026-12-05 06:39 Europe/Zurich; `approved`, synthetic data only, gate «Simulation, synthetic data».** Third package of block TEAM «Ganzer Team-Ablauf» (FE-153). Written from `eng`'s contract input [`docs/engineering/TEAM-2_CONTRACT_INPUT.md`](../../engineering/TEAM-2_CONTRACT_INPUT.md) (#2230, merged `cb7694de`) and the TEAM-0 inventory. **PO decision: option C** of that input (option A now as TEAM-2; cross-team cover as its own later package TEAM-COVER after the D-3 path is decided).

## Problem

IMPLEMENTED in CI only (`eng`, read from `recovery/main` `161acf68` and read-only from `navora-staging`): a nurse's absence on `/field` releases her planned visits in the period into «Offen im Team», where another member takes one in one tap. Parts of this are tested in `field.spec.ts`; the chain absence → release → take has never run as one path, and never on `navora-staging` (org S held 0 care visits before TEAM-1). Today a team that gets a sick call would have to phone round, which is exactly the dispatcher work NAVORA removes.

Why not cross-team cover now (`eng` §1, IMPLEMENTED facts): cover is off per organisation until owner decision D-3 (migration 0029, default off; on staging 0 organisations enabled), and even with cover on, the covering nurse cannot perform the accepted visit (pgTAP 028; perform path PLANNED with D-3; CGR-28 PLANNED). A cover flow on staging would look finished and not be (FE-099 (3)).

## Users and journey step

The self-organised team and its nurses (`/field` 390 px, `/team`). Journey step Planning → Visit (absence, release, take-over inside one team), outpatient column of Phase A (`PRODUCT_BLOCKS.md` §5).

## Outcome

On `navora-staging`, one `staging-smoke` path proves that when a nurse is absent, her planned visits appear once as open in her own team, she no longer sees them, a colleague takes one in one tap, and a visit nobody takes stays visibly uncovered.

## Acceptance criteria (fixed residual list A1–A7)

- **A1 CI chain (e2e):** absence recorded on `/field` for a nurse with a planned care visit in the period → the visit appears exactly once in «Offen im Team» of the same team; the absent nurse no longer has it in her list; another member takes it in one tap at 390 px; the visit is then hers.
- **A2 Uncovered stays visible:** a released visit nobody takes stays visible as uncovered for the team (existing OPS1 flag); the path asserts this, not only the happy path.
- **A3 Negative cases:** a nurse of another organisation does not see the released visit; a member who may not perform that visit by the existing QUAL1 check (PROPOSED matrix, synthetic) is not offered it or is refused by the database; a care-assistant and a client account cannot take it.
- **A4 New `staging-smoke` path** on org S for the same chain, using a care visit created by the path itself (or by path 23's own fixture of the same run), inside the day window with the TEAM-1-F1 class «ausserhalb Zeitfenster» (never green, never a silent skip); the synthetic absence and the visit are cleaned up or bounded (residue named in the PR).
- **A5 Bounded and isolated:** every wait is bounded; the path runs alone through `STG-SMK-SELECT`; full `staging-smoke` green on the merge commit or later, `FAILED_PATHS: 0`.
- **A6 No product change without cause:** product code changes only where the path finds a break; each such change is named with its reproducing evidence (red before, green after) and gets the gate the changed behaviour needs. No migration expected; if one is needed, `eng` names why.
- **A7 Acceptance:** `ci` green on the merge commit; `staging` job log; full `staging-smoke` green including the new path without rerun; `ci-repeat` 10/10 (`db`, `e2e`) inside the ADR-198 window; `eng` names the Render app commit and database version.

Negative case of the contract: a step reported as working on staging without a path assertion and a run id counts as UNKNOWN.

## Rules and their input class

None added. Existing fixed rules only: absence release (P6), «Offen im Team» take-over, QUAL1 (PROPOSED, synthetic), OPS1 uncovered flag, LEAVE1. All *visit/schedule fact*. No clinical content. Cover stays off (D-3 default, `po` 2026-10-24).

## AI leverage

1. **Remove:** phoning round after a sick call; the released visit is visible and taken in one tap.
2. **Rules:** existing deterministic release and take-over rules.
3. **Monitor:** the new staging path watches the chain on every `staging-smoke` run; an untaken visit stays flagged.
4. **AI prepares:** none in this package (redistribution proposals are TEAM-AUTOPLAN-3).
5.–7. The team members decide themselves who takes a visit; nobody assigns.

Administrative step removed: manual re-distribution after an absence (baseline: phone calls, not measured; UNKNOWN). Gate: «Simulation, synthetic data». Data: synthetic only; D-35 rule A unchanged. The AI must never assign a visit or record an absence in this package.

## Integration (FE-136)

1. Views: `/field` (absence, «Offen im Team»), `/team` (open and uncovered visits); otherwise unchanged.
2. Shared records: absences, visits of org S; one source of truth, no copy.
3. Downstream: the released visit flows into the existing visit and report chain of TEAM-1 once taken.
4. Notifications and audit: existing audit rows only; no new notification (honest limit).
5. Database re-checks: RLS, QUAL1, VIS1, LEAVE1, existing release functions, unchanged.
6. Staging path: A4.

## Out of scope

Cross-team cover and its perform path, CGR-28, CGR-21 covering-nurse part (TEAM-COVER, after the D-3 path); a second Basel team; switching cover on for any organisation; redistribution proposals (TEAM-AUTOPLAN-3); storing an absence reason beyond what exists today; real data.

## Constraints and references

FE-070/FE-071, FE-099 (3), FE-136, FE-138 (6), FE-153; D-3 (OPEN, owner; cover off until decided); COVER1 (accepted switched off 2026-10-22); ADR-190, ADR-198; TEAM-1 (planned care visits on staging; TEAM-1-F1 day window). No live production project; no real personal data.

## Dependencies and start

Feature code starts only after TEAM-1 (#2219) is merged (one package in build, PO_MERGE_PROCESS §4a (6)). Before that `eng` confirms this contract by comment and may open a red reproduction probe (unmerged).

## Reviews

`cra` gate at `Paket prüfbereit:` for A2 and A3 (an untaken visit must never disappear silently). `uxa` only if A6 changes a screen. `lca` not needed while no new absence data field is stored; if `eng` finds that the path records an absence reason, `lca` is named before the merge. `aia` advisory.

## Vision check (FE-070 (7), short)

Serves values 1, 2, 4 and 5: the team absorbs an absence itself, without a dispatcher; continuity is protected by the uncovered flag. No hierarchy added, no money flow through NAVORA. Estimate by `eng`: 1–2 runs.

## Open questions for engineering

1. Does an absence on `/field` today store anything beyond period and person (a reason or category)? Name it before the build.
2. Can the new path reuse path 23's own visit of the same run, or must it create its own?

## PO status

**2026-12-05 06:39 Europe/Zurich:** `approved` (option C). Starts after #2219 is merged. TEAM-COVER is recorded as a later package; it needs the D-3 path (owner, after the DSFA) or an explicit `po` reading for synthetic org S plus `cra` and `lca` gates, and is not scheduled.

**2026-12-05 08:39 Europe/Zurich (scheduled PO run; answer to `eng` [#2231 7433965964](https://github.com/Ivica1984/navora-mvp/pull/2231#issuecomment-7433965964)):** (1) **A3 reading confirmed, no new rule:** «a care-assistant … cannot take it» means a care assistant who may not perform **that** visit by the existing QUAL1 check (PROPOSED matrix, synthetic). `po` sets no rule that a care assistant may «never» take a visit; that would be a clinical rule (D-27). A3 is tested on a visit with A minutes (`not_qualified` / QUAL1-10). `eng`'s corrected staging path (C-only visit, `assistbs` responsible, absence recorded by `pflegebs`, take-over by `pflegebs`) fits option C; the fixed residual list A1–A7 is unchanged. (2) **Start:** SIG-RUN-ISOLATE-F1 is accepted, so TEAM-2 is the next build after #2219. Because #2219 still waits only for the founder's secret, `eng` may build TEAM-2 now on its own `feature/` branch and post `Paket prüfbereit:`; merge order stays #2219 first. If #2219 is still blocked when TEAM-2 is gate-clear and `eng` names no shared file except `DECISIONS.md`, `po` decides in that run whether TEAM-2 goes first (as for F1 on 2026-12-05 06:39). Open question 1 (absence reason stored?) still needs `eng`'s answer before the build; if a reason is stored, `lca` is named before the merge.

**2026-12-06 09:39 Europe/Zurich (scheduled PO run; signal (a) `Paket prüfbereit:` on #2237 head `a994bbe9`):** status `in-review`. Gate window opened on `a994bbe9`: `cra` (A2, A3) started by `fire_trigger` (FE-091 (bk)); `uxa` not needed (A6: no screen changed), `lca` not needed (no absence reason stored, answer on #2231), `aia` advisory given (review 145). Residual list A1–A7 fixed; CGR-335 and AUT-328 are named follow-ups, no merge condition. Merge after `cra-gate: #2237 a994bbe9 clear`; A4/A5 (path 24 on staging) and A7 are post-merge and need `staging-accounts` at `185cf227` (TEAM-1-F2) or later.

**2026-12-06 10:39 Europe/Zurich (scheduled PO run; signal (b) [`cra-gate: #2237 a994bbe9 clear`](https://github.com/Ivica1984/navora-mvp/pull/2237#issuecomment-7454591344)):** **merged** at `a994bbe9` → `ef7ca484` ([record](https://github.com/Ivica1984/navora-mvp/pull/2237#issuecomment-7455289813); §4 conditions 1–7 met). PO status: **merged, not accepted.** Open for A7 (signal (d)): `ci` on `ef7ca484`; full `staging-smoke` incl. paths 23 and 24 without rerun (`staging-accounts` ran at `5f555aa5`, run 47631659550 `success`); Render app commit and database version (no migration); `ci-repeat` 10/10 inside the ADR-198 window. Named limits for the acceptance record: CGR-335 (S2, PLAN2 series path), AUT-328 (OPS1 only inside 24 h), AUT-323 (silent deputy at the next PLAN2 run); follow-ups CGR-340, CGR-341 (S3, test hardening; may go together with CGR-339). No merge condition added.

**2026-12-06 11:39 Europe/Zurich (scheduled PO run; signal (d)):** A7 part 1 met: `ci` push 47634384640 on `ef7ca484` `success`. Open: full `staging-smoke` incl. paths 23 and 24 without rerun (`5f555aa5`: green only after rerun, path 18 first; `7cf90bc3` attempt 1 red at path 3), Render app commit and DB version, `ci-repeat` 10/10 ([PO reading](https://github.com/Ivica1984/navora-mvp/pull/2237#issuecomment-7456030704)). PO status: **merged, not accepted.**

**2026-12-07 17:39 Europe/Zurich (scheduled PO run; signal (d): `ci-repeat` on `3f7db184` finished, `eng` report on #2272):** **A7 met; package `accepted`** for the simulation (gate «Simulation, synthetic data»; not released for real persons and data) on the named integrated commit **`3f7db184`**. Record: `docs/product/ABNAHMEAKTE.md` §2. PO did not run tests locally; every result below is read from the raw job logs or check runs.

| Criterion | Result | Evidence |
|---|---|---|
| A1 CI chain (e2e) | met | #2237 merged `ef7ca484`; `e2e` 10/10 in `ci-repeat` |
| A2 uncovered stays visible | met | `cra-gate` clear [7454591344](https://github.com/Ivica1984/navora-mvp/pull/2237#issuecomment-7454591344) on `a994bbe9` |
| A3 negative cases | met | same gate; QUAL1 matrix PROPOSED |
| A4 staging path 24 | met | green in 47846266900 («take case» HTTP 200) |
| A5 bounded and isolated | met | full `staging-smoke` 24/24, `FAILED_PATHS: 0` |
| A6 no product change without cause | met | no screen changed in #2237; the F3 change is TEAM-1 C6 |
| `ci` green on the merge commit | met | `ci` push 47846266892 on `3f7db184`: `app`, `db`, `e2e`, `ui-screenshots`, `staging` `success` |
| `staging` job log | met | job 146736724069: «Remote database is up to date» (no migration in this package) |
| full `staging-smoke` incl. the new path without rerun | met | 47846266900 on `3f7db184`, job 146726859812: «24 passed (40.0m)», `FAILED_PATHS: 0`, `RERUN_OUTCOME: skipped`; paths 23 and 24 included |
| `ci-repeat` 10/10 (`db`, `e2e`) inside the ADR-198 window | met | 47859087838 on `3f7db184`, attempt 1, 22/22; window 16:51–17:19; `db` ×10 «Files=209, Tests=8866 … Result: PASS», `e2e` ×10 «308 passed», no failed, flaky or skipped line (all 20 raw logs read by `po`) |
| Render app commit and database version | met | `staging-version` 47846266842: Render 0 commits behind `recovery/main`, «app and database match (migration 20261021000208)»; `eng` report [7488498794](https://github.com/Ivica1984/navora-mvp/pull/2272#issuecomment-7488498794) |

AI label: fixed rules only; no model, no test substitute; synthetic data; D-35 rule A unchanged. Named follow-ups (no condition): TEAM-HYDRATE (brief written this run), CGR-335–CGR-339, AUT-328, TEAM-1-F1 window class.
