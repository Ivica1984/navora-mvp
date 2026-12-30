# TEAM-AUTOPLAN-2 «Wegzeit ordnet den Vorschlag»: contract draft and build record

**Owner:** `eng` · **Order:** founder FE-175 (2026-12-30, live to `eng`, relayed on [#3101](https://github.com/Ivica1984/navora-mvp/issues/3101), recorded by `po` 16:39) · **Branch:** `feature/team-autoplan-2` · **Block:** TEAM (FE-153; FE-175 (b)) · **Package 1 of 4** (TEAM-AUTOPLAN-2 → AG-1 → AG-2 → path 23); all four stay drafts until one joint `Paket prüfbereit:` (FE-175 (c)).

Written with the code (FE-175 (c), as FE-174 (a)). `po` reviews and releases this contract at the hand-over, before any merge. Basis: `eng`'s contract input [`../TEAM-AUTOPLAN-2_CONTRACT_INPUT.md`](../TEAM-AUTOPLAN-2_CONTRACT_INPUT.md) (2026-12-08, §0–§9), ADR-249 (7), `aia` AUT-353 and AUT-354. Every statement is labelled IMPLEMENTED, PLANNED, OPEN or UNKNOWN. IMPLEMENTED means: in this branch, with the named test; the CI result is reported on the PR.

## 1. User flow and benefit

A team member opens `/team/tagesplan` (or finds the night or absence proposal there). When two colleagues are equally suitable by today's rules and neither is the client's primary nurse or deputy, the proposal now prefers the one whose previous visit that day (in this team) is closer by postcode. The line says so in words, without a number (wording `uxa`). She confirms, corrects or rejects the line as today. Nothing is applied without that confirmation; no visit time moves.

Honest size: in Phase A the distance is synthetic (seed matrix of 13 Basel postcodes). It orders equal colleagues; it saves no measurable travel until a real source exists (`lca` P-5). The value now is the path: one labelled, tested, auditable place where a distance enters the proposal, so Phase B can swap the source without touching the rules.

## 2. Rule (deterministic; draft default, `po` decides)

- Each candidate of `private.plan3_choose` may carry `km`: `postcode_distances.distance_km` between the `plz` of her previous visit that day **in this team** (assigned before the run, or proposed earlier in the same greedy run) and the visit's case `plz`.
- Tiers unchanged: 1 primary nurse, 2 deputy, 3 knows the client, 4 free capacity. `km` is used only inside tiers 3 and 4, **after** the existing keys: tier 3 known visits → load → `km`; tier 4 load → `km`; then member id as today.
- `km` is null when she has no previous visit that day, when either `plz` is missing or unlisted, or when the pair is missing. Null ranks after any number and never fails a candidate.
- The pick carries `"by_distance": true` only when `km` decided between otherwise equal candidates. Without any `km` the pick is byte-identical to today (existing AIG1 fixtures unchanged).
- **Never:** a km→minutes factor, a travel buffer, a moved visit time, a distance as a limit, another team's visit as «previous visit» (another team's visits are not this team's to know, ABS1-N1 principle), a member's home or GPS (P-4, P-5), any external routing call.

## 3. Scope

| # | Item | State |
|---|---|---|
| W1 | Canonical source `supabase/schema/functions/private.plan3_choose.sql` (STAB1, MANIFEST, drift check); red pgTAP `258_team_autoplan2_distance_rank.test.sql` first | IMPLEMENTED: 258 red on `cadf03a4` (CI run 52810631953, `db` job 163471171254: R1–R3 failed, G1–G9 passed); canonical file and migration `20261021000250` |
| W2 | Rank change in `plan3_choose`; `km` computed in `private.plan3_lines` from a set read of the team's day once per run (no query per candidate) | IMPLEMENTED: chooser (migration `20261021000250`); `plan3_lines` (migration `20261021000251`: one set read of the team's assigned day per call, one distance read per visit, in-run greedy previous visit, start strictly before; pgTAP 259 D1–D6) |
| W3 | Label: one nullable column `day_plan_lines.decided_by_distance` (not a new `reason` value, so the four reasons stay true); no km figure stored or shown; `/team/tagesplan` and `/team/vorschlaege` render one sentence | IMPLEMENTED for `/team/tagesplan`: column (true or null, check `day_plan_lines_decided_by_distance_true`), written by `plan3_propose`, kept by the night run when unchanged (AUT-322), returned by `public.day_plan` (now a canonical STAB-1 file), text «vorheriger Einsatz liegt näher» (Engineering's, open for `uxa`), unit test. `/team/vorschlaege`: PLANNED |
| W4 | Fail-safe: no distance reading can block, delay or remove a proposal | IMPLEMENTED: missing start, postcode or pair gives km null, never a fail (pgTAP 258, 259 D3, D4) |
| W5 | AUT-353 (with AUT-345, AUT-352): `plan3_team_measures` stops counting night closures and R5 closures as team requests; the agent version bump opens the new evaluation window | PLANNED |
| W6 | AUT-354: an idle colleague without a previous visit is not beaten by a busy nearby one | IMPLEMENTED in the draft rule (load before `km`), test G4 |
| W7 | `staging-smoke` path for the flow (STAGING 3a): two synthetic cases with a listed `plz`, equal colleagues, the label on the nearer one, both cases closed afterwards | PLANNED |

## 4. Non-goals

AUTOPLAN-M (mandate); cross-team cover (D-3); a real distance source; a `cases.plz` validation (proposed follow-up, `po`); a km figure in any view; any change to the confirm path (the rank decides nothing about safety and is not re-checked at confirmation; a stale label is a reason text, not a limit).

## 5. Views, data and dependencies (FE-095 (1))

- **Views:** `/team/tagesplan` and `/team/vorschlaege` (one sentence on a line), `/team` week strip (unchanged), `/field` (a confirmed line as today), `/team/einsatzgebiet` (unchanged, same table), `/heim` untouched.
- **Records:** `postcode_distances`, `cases.plz`, `care_visits` read only; `day_plan_lines` one nullable column with the table's existing RLS, grants and audit.
- **Functions re-created (TESTS 6, whole `create or replace` from the canonical file, diff in the PR):** `private.plan3_choose`, `private.plan3_lines` (return type gains a column: drop and create in one migration), the writer of the lines in `private.plan3_propose`. Kept and proven per guard: `security definer` where present, `search_path ''`, revokes, LEAVE1 calls (`access_ended`), QUAL1-10, ABS1, ADM2, overlap and take-window checks.

## 6. Tests

- **`db`:** pgTAP 258 (chooser: R1–R3, G1–G9); a `plan3_lines` case (in-run greedy previous visit, another team ignored, missing pair and unlisted `plz` give null, second run writes 0 and closes 0, AUT-322); AUT-353 measure case; catalogue guards.
- **`app`:** the line label renders only with `decided_by_distance`, never a number.
- **`e2e`:** one day plan with two equal colleagues, label on the nearer one, 390 px.
- **`staging-smoke`:** W7.

## 7. Gates (questions for the gate window)

- **`aia`:** is the rank still one deterministic rule source for all three proposers; is AUT-354 closed by «load before km»; is the W5 measure change correct and versioned?
- **`uxa`:** wording of the sentence; should it show at all in Phase A with synthetic distances?
- **`cra` (advisory):** continuity and fair load before distance, as drafted?

## 8. Open, with owners (nothing here is decided by `eng`)

| Question | Owner | State |
|---|---|---|
| Tier 4: load before distance (draft default, fairness) or distance before load (bundling) | `po`, `cra` advisory | OPEN |
| Tier 3: distance after known visits and load (draft) or not at all | `po`, `cra` advisory | OPEN |
| Previous visit only (draft) or also the next assigned one | `po` | OPEN |
| Label wording, and whether it shows in Phase A | `uxa`, `po` | OPEN |
| Real distance source (Phase B) | `lca` P-5 | OPEN |

## 9. Estimate (ESTIMATE)

3–4 hourly runs for W1–W7, CI included.

## 10. Build record

- 2026-12-30 19:09 (scheduled run, writer line taken over on #3101): branch created from `recovery/main` `0eb3169b`; this draft and red pgTAP 258 committed. Local: no database in this session (no Docker daemon), so 258 runs only in CI.
- 2026-12-30 19:30 (same run): 258 shown red in CI as intended (above). Second commit: `plan3_choose` with `km` (whole function from its new canonical file, diff against 0109 in the PR), MANIFEST entry, guard test 157 regenerated (`fn-source guards`). Local: `node scripts/agents-check.mjs` exit 0; `fn-source migration` output equals the migration body; no app code changed, so `npm` steps not run.

- 2026-12-30 22:13 (scheduled run, session_011vs873i5LypF1ccZMNKML4; writer line taken over on #3104, the 19:12 line older than 3 hours): W2 `plan3_lines`, W3 label for `/team/tagesplan`. Migration `20261021000251`: column `day_plan_lines.decided_by_distance`; `private.plan3_lines` (return type gains the label: drop and create), `private.plan3_propose` (writes the label; night keep compares it, true or null on both sides, so older lines stay kept), `public.day_plan` (first canonical file; previous definition the whole create in `…000116`, no later migration re-created or patched it, checked by grep). New pgTAP 259 (D1–D6, P1–P4); pgTAP 257 E1 names the new column and leaves it out of the comparison with its frozen copy (which has no such column); guard test 157 regenerated. Local: `npm ci`, `npm run lint` (0 errors), `npm run typecheck`, `npm test` (328 files, 4136 tests) and `node scripts/agents-check.mjs` passed. No Supabase stack here (no Docker daemon): a bare PostgreSQL 16 with stubbed helpers parsed `plan3_lines` and `plan3_propose` and ran the 259 day +1 and +2 scenario through `plan3_lines` and the real `plan3_choose` (picks and labels as asserted). This is a logic check only; the real pgTAP run is CI.
- Known effect to watch in CI: pgTAP 110 «ties on minutes are broken by the member id» could now be broken by distance if its fixture cases carry listed postcodes and the tied members have a previous visit. If so, that is the intended rule, and the test is updated with the reason, not weakened.

AI label: fixed, checkable rules only; the distance is synthetic reference data used for ordering, not a model; `plan3_day_proposal` stays a deterministic proposer in the AIG1 ledger; no model, no test substitute, no provider; D-35 rule A unchanged.