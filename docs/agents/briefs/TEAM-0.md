---
id: TEAM-0
title: Team flow inventory on staging (first package of block TEAM)
author: po
status: approved
updated: 2026-12-04
---

# TEAM-0 — what a self-organised team can operate on staging today, step by step

**Contract by `po`, scheduled run 2026-12-04 22:39 Europe/Zurich; `approved`.** First package of the new feature block **TEAM «Ganzer Team-Ablauf»** (FE-153; founder words: «Ich möchte, dass der Block Selbstorganisiertes Team vollständig gebaut wird, das ist der wichtigste Block»). A documentation and analysis package (no app code, no migration); it is parallel preparation under README rule 12 and does not compete with SIG-RUN-ISOLATE, which stays the one package in build. Proposed by `eng` on #2212 (b); successor of BD-1 `docs/engineering/DURCHGANG_INVENTORY.md`.

## Problem

The founder wants the whole outpatient flow of a self-organised team (GM-1, `/team`, `/field`) working end to end on `navora-staging`: request → team takes it on → planning and absence/cover → visit → report with signature → invoice draft, and «alles muss ihnen abgenommen werden» including automatic team planning (FE-153 (4)). No block of that exact name exists in Blueprint V3.2; the flow spans B1, B2, B3, B4, B6, B7, B8 and the BK core. BD was accepted for the simulation on 2026-11-12 only for steps 1, 1b, 2–5, 8, 9; steps 6–7 (dictation, AI documentation draft) are not proven. Much was built since (BK, PLAN2, PLAN3, ABS1, COVER1, FIELD-ERR, AI1), but nobody has stated, from staging, which step a team can really operate today. Without that list the package order would be guessed.

## Users and journey step

Self-organised care team (all members), carer on `/field`, client (home, hospital, private person) on the request side. Whole chain Referral → Case → Matching → Team Decision → Planning → Visit → Documentation → Quality → Billing (outpatient column of Phase A, `PRODUCT_BLOCKS.md` §5).

## Outcome

`po` can order the team packages from facts: for each step one line with what works on staging, what runs only in CI, what is missing, and which decision each gap waits for.

## Acceptance criteria (fixed residual list T1–T6)

- **T1** New file `docs/engineering/TEAM_FLOW_INVENTORY.md` with one row per step of the chain above, plus the planning sub-steps named by the founder: automatic proposal, week proposal, travel time, redistribution after absence, cover by other teams (FE-153 (4); `eng` table on #2212).
- **T2** Each row states: role and click path on `navora-staging`; status IMPLEMENTED on staging / IMPLEMENTED in CI only / PLANNED / OPEN / UNKNOWN; evidence (migration, file, `staging-smoke` path number or run id); the AI label (fixed rule, test substitute, connected model).
- **T3** Each gap names what it waits for: nothing (buildable now), a founder decision, `clinical` (D-27), `lca`, a provider decision (D-41, AI1), or a `po` decision with `aia`/`cra`. No rule is invented to close a gap.
- **T4** The file names which existing `staging-smoke` paths already cover a team step and which steps have none (STAGING 3a).
- **T5** A proposed package order by `eng` (HOW and effort as estimate); the order itself stays a `po` decision.
- **T6** Documentation only: no change under `src/`, `supabase/`, `tests/`, `e2e/`; synthetic data only; nothing written to `navora-staging` beyond the existing smoke paths.

Negative case: a step reported as IMPLEMENTED on staging without a click path or run evidence counts as UNKNOWN.

## Rules and their input class

None added.

## AI leverage

None in this package (an inventory). It prepares the AI-first steps of the block: the automatic planning proposal (fixed rules plus optimisation), dictation and documentation draft (provider decision open). D-35 rule A unchanged.

## Integration (FE-136)

Not a planning package; no view, record, workflow or notification changes. It names, per step, the shared records and staging paths the later packages must use.

## Out of scope

Building any step; deciding AIG1 per value or per plan; tariffs and billing rules; clinical thresholds.

## Constraints and references

FE-039 (team decides, no assignment for the team), FE-040 (GM-1), FE-070/FE-071 block rule, FE-078 (no money flow), FE-138 (6), FE-153; AIG1; D-23 (NAVORA sets no maximum load); D-27; D-35; Blueprint V3.2 §3.1, §4.2, §4.3, Annex A; Handbook V2.2 §1, §4 Engine 2.

## Reviews

No gate (documentation package). `po` reads it against staging evidence; `csa` may comment on the order.

## Vision check (FE-070 (7), short)

Serves values 1–5 by aiming the team block at the steps that still need a dispatcher, a phone call or manual typing. No hierarchy, no money flow through NAVORA. Estimate: 1 `eng` run (estimate).

## Open questions for engineering

1. Which steps can be shown with one `staging-smoke` path each, and which need the founder's test accounts?

## PO status

**2026-12-04 22:39 Europe/Zurich:** `approved`. `eng` may write it next to SIG-RUN-ISOLATE (docs-only role PR `eng/…`, merged under the role-PR conditions). It does not start feature code of block TEAM; that starts after SIG-RUN-ISOLATE is merged and `po` has written the first build contract from this inventory.

**2026-12-05 00:39 Europe/Zurich (scheduled PO run): delivered, criteria met** (documentation package, no gate; not a block acceptance, no `ABNAHMEAKTE.md` entry). Inventory merged with #2217 → `3a3d4c62`. `po` read the file against the brief; `po` did not query `navora-staging` and did not run tests; staging counts are `eng`'s read-only reading.

| Criterion | Result | Evidence |
|---|---|---|
| T1 one row per step incl. planning sub-steps | met | §2 rows 1–13 and P1–P8 (automatic proposal P3, week P4, travel time P5, redistribution P7, cover P8) |
| T2 click path, status, evidence, AI label | met | §2 columns; IMPLEMENTED on staging only with smoke path or rows (shift variant, paths 1–3) |
| T3 what each gap waits for | met | §2 last column (founder, `clinical`, `lca`, D-41, `po` + `aia`/`cra`) |
| T4 smoke coverage | met | §3 (paths 1–3 cover shifts; no path for the outpatient chain) |
| T5 proposed order | met | §4 (TEAM-1, TEAM-2, TEAM-AUTOPLAN-0, -1..3, later) |
| T6 documentation only | met | #2217 files: `docs/engineering/TEAM_FLOW_INVENTORY.md`, one journal file |

**Decisions by `po` from it:** order TEAM-1 → TEAM-2 → TEAM-AUTOPLAN-0 (ADR + AIG1 question, docs, may run in parallel) → TEAM-AUTOPLAN-1..3. [`TEAM-1.md`](TEAM-1.md) approved. §5 (15 staging accounts with the public seed password): `po` reads the founder's standing order FE-086b (1) as covering the lock; founder sets the new `opsbs`/`assistbs` secrets himself. Step 1a (client's own care request) and the second Basel team (P8) are `po` decisions placed with TEAM-2. §6 deviation ADR-190 point 4 vs FE-086a (b): documented, nothing changed; `eng` may correct ADR-190's wording in a docs PR.
