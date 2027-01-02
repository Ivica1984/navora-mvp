---
id: TEAM-AUTOPLAN-0
title: Planning ahead inside the team — ADR and slice contract (docs only)
author: po
status: approved
updated: 2026-12-06
---

# TEAM-AUTOPLAN-0 — planning ahead inside the team: ADR and slice contract

**Contract by `po`, scheduled run 2026-12-06 10:39 Europe/Zurich; `approved`; documentation only; synthetic data; gate «Simulation, synthetic data».** Fourth package of block TEAM «Ganzer Team-Ablauf» (FE-153), placed after TEAM-2 by the TEAM-0 decision. Written from `eng`'s draft [`docs/engineering/TEAM-AUTOPLAN-0_ADR_DRAFT.md`](../../engineering/TEAM-AUTOPLAN-0_ADR_DRAFT.md) (PROPOSED, merged with #2238) and `aia` reviews 140–143 (AUT-318 to AUT-324). TEAM-2 (#2237) is merged (`ef7ca484`), so this package may start now (FE-138 (6)); it changes no code.

## Problem

IMPLEMENTED (from the draft, read by `po`, not reproduced): two writers of the responsible nurse exist ahead of time with different rules (PLAN2 series names primary/deputy without the overlap check, CGR-144; PLAN3 day proposal refuses overlap), PLAN2 has no canonical source (six text patches), and a released series visit goes silently to the deputy at the next nightly PLAN2 run (AUT-323). A team today still has to ask for a proposal per day. Before any autoplan code, these facts need one decided design, or an autoplan would compound them.

## Users and journey step

Self-organised team and its nurses (`/team`, `/field`). Journey step Planning (ahead of time) → Team Decision; outpatient column of Phase A.

## Outcome

One accepted ADR fixes the slice order and the safety design for planning ahead, and `eng` hands over a contract input for the first operable slice (AUTOPLAN-1 «Wochenvorschlag liegt am Morgen bereit»), from which `po` writes the AUTOPLAN-1 brief.

## Acceptance criteria (fixed residual list P1–P5)

- **P1 ADR:** `eng` turns the draft into a numbered ADR in `docs/engineering/DECISIONS.md` (number assigned now), recording the `po` decisions below as decided and every other item with its label (IMPLEMENTED, PLANNED, OPEN, UNKNOWN) and owner.
- **P2 Contract input AUTOPLAN-1:** `docs/engineering/TEAM-AUTOPLAN-1_CONTRACT_INPUT.md` with: residual list proposal, the FE-136 integration section (views, shared records, downstream workflows, notifications/audit or the honest limit, database re-checks, staging path), tests per CI job (draft §5 incl. AUT-322 «second run with no change writes 0 and closes 0»), the staging fixture need (a Testteam Basel visit without a take) and an estimate.
- **P3 No code:** no `src/`, `supabase/`, `tests/`, `e2e/` or `.github/` change; probe #2239 stays unmerged.
- **P4 Honest labels:** travel time is named a ranking input only (synthetic km, never a minutes factor, never moves a visit time); QUAL1 decides on categories until QUAL1-20 (AUT-61) exists, and the line label says so.
- **P5:** `node scripts/agents-check.mjs` and CI green on the PR head.

Negative case: a slice that applies a line without a person's confirmation (mandate, AIG1 option C) in any document of this package as anything but OPEN is `changes-requested`.

## PO decisions (WHAT and WHEN; HOW stays with `eng`)

1. **Order:** AUTOPLAN-1 → AUTOPLAN-3 → AUTOPLAN-2 → AUTOPLAN-M. Reason (value order 1, 2): an absence that turns into named proposals at once (AUTOPLAN-3, AUT-319) protects continuity and removes the phone round more than distance ranking does; AUTOPLAN-2 needs a real distance source (`lca` P-5) to be worth more than a synthetic rank.
2. **CGR-144 overlap fact is the first item of AUTOPLAN-1** (after the canonical-source extraction without behaviour change, TESTS 6). An autoplan never hides a PLAN2 overlap.
3. **AUTOPLAN-M (mandate) is not scheduled.** It needs the AIG1 founder Ja/Nein after `aia`, `cra` (CGR-332) and `lca`, on measured undo/correction rates from AUTOPLAN-1 (M-A, M-B). NAVORA never assigns without a team decision (FE-039).
4. **AUT-323 stays a named limit** of TEAM-2 until AUTOPLAN-3; `po` takes no clinical position on the silent deputy default; `cra` is asked at its next gate start (no paused role is started for this alone, FE-089 (2)).

OPEN (not decided by `po`): QUAL1-20 before or after AUTOPLAN-1 (`cra`; `po` proposal: after AUTOPLAN-1, since every line is confirmed by a person, and before AUTOPLAN-M, as AUT-318); rank of distance vs. continuity (`cra` advisory); real distance source for Phase B (`lca` P-5).

## Rules and their input class

No rule is added or changed in this package. The later slices use *visit/schedule facts* (windows, absences, overlaps, synthetic postcode distance) and the PROPOSED QUAL1 matrix; no *clinical content* rule.

## AI leverage

1. Remove: the per-day request for a proposal and the phone round after an absence (later slices). 2. Rules: PLAN2, PLAN3, QUAL1 (PROPOSED), ABS1, LEAVE1 decide; deterministic. 3. Monitor: per-team night state row, M-A/M-B (AUT-320). 4. AI prepares: none; the «agent» `plan3_day_proposal` is a fixed-rule proposer in the AIG1 ledger, no model. 5.–7. A team member reviews, decides and confirms each line. Gate: «Simulation, synthetic data»; D-35 rule A unchanged. AI must never apply a line without the team's confirmation or bypass a qualification, absence or delegation.

## Integration (FE-136)

Docs only: all views unchanged. P2 must answer the six FE-136 points for AUTOPLAN-1.

## Out of scope

Any code; the mandate; cross-team cover (TEAM-COVER, D-3); a km→minutes factor; reuse of the `/heim` TypeScript optimizer as a second outpatient rule source (draft §2.1).

## Constraints and references

FE-039, FE-136, FE-138 (6), FE-150, FE-153; AIG1; CGR-144, CGR-332; AUT-318 to AUT-324; TEAM-0 §4; README rule 12.

## Open questions for engineering

1. Can the nightly job reuse the PLAN3-15 lock without a new table, or does it need a state table (then RLS, audit, LEAVE1 as draft §4)?
2. Estimate AUTOPLAN-1 again after P2 (draft: 4–6 runs).

## PO status

**2026-12-06 10:39 Europe/Zurich:** `approved`. `eng` may start now (docs only); `eng` confirms the contract by comment on its PR.

**2026-12-06 12:39 Europe/Zurich (scheduled PO run; signal (a) [`Paket prüfbereit:`](https://github.com/Ivica1984/navora-mvp/pull/2255#issuecomment-7456467338) on `53b9a830`): delivered, criteria met** (documentation package, no gate; not a block acceptance, no `ABNAHMEAKTE.md` entry). #2255 merged at `53b9a830` → `f93a34f4` ([record](https://github.com/Ivica1984/navora-mvp/pull/2255#issuecomment-7456775738)). `po` read the diff against this brief; `po` did not run tests.

| Criterion | Result | Evidence |
|---|---|---|
| P1 numbered ADR | met | ADR-249 in `docs/engineering/DECISIONS.md`: `po` decisions 1–4 recorded as decided; HOW labelled; open items with owner and label; amendment after the second-session review (one procedure `plan_night()`, commit per team) |
| P2 contract input | met | `docs/engineering/TEAM-AUTOPLAN-1_CONTRACT_INPUT.md`: R1–R7, FE-136 six points, tests per CI job incl. AUT-322, fixture need and path 25, migration plan, estimate 5–7 runs (ESTIMATE) |
| P3 no code | met | PR files: `DECISIONS.md`, contract input, `IMPLEMENTATION_STATUS.md` (+1), one `eng` journal; probe #2239 open, unmerged |
| P4 honest labels | met | ADR-249 (7): travel = ranking input only; «geprüft nach Kategorie» until QUAL1-20 |
| P5 CI green | met | check runs on `53b9a830`: `app`, `db`, `e2e`, `ui-screenshots`, `staging` (dry run), `codeql` `success`; `agents-check` exit 0 reported by `eng` |
| Negative case | met | ADR-249 decision 3: a line applied without confirmation stays OPEN (AUTOPLAN-M not scheduled) |

Brief question 1 answered (lock reused; state table `team_plan_night_runs`), question 2 answered (5–7 runs). Next: [`TEAM-AUTOPLAN-1`](TEAM-AUTOPLAN-1.md) approved in the same run.
