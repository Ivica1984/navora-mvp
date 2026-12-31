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
| W3 | Label: one nullable column `day_plan_lines.decided_by_distance` (not a new `reason` value, so the four reasons stay true); no km figure stored or shown; `/team/tagesplan` renders one sentence | IMPLEMENTED for `/team/tagesplan`: column (true or null, check `day_plan_lines_decided_by_distance_true`), written by `plan3_propose`, kept by the night run when unchanged (AUT-322), returned by `public.day_plan` (now a canonical STAB-1 file), text «vorheriger Einsatz liegt näher» (Engineering's, open for `uxa`), unit test, e2e `team-autoplan2-distance.spec.ts` at 390 px. **`/team/vorschlaege`: no change, task adjusted (README rule 11):** since PLAN3-9 (2) (ADR-160, `uxa` UXR-103) that page lists a day plan as one row that links to `/team/tagesplan` and shows no reason of any day-plan line; the sentence there would be the only reason on the page. The e2e `plan3.spec.ts` pins that (no day-plan line on `/team/vorschlaege`). For `po` and `uxa` to confirm at the release. |
| W4 | Fail-safe: no distance reading can block, delay or remove a proposal | IMPLEMENTED: missing start, postcode or pair gives km null, never a fail (pgTAP 258, 259 D3, D4) |
| W5 | AUT-353 (with AUT-345, AUT-352): `plan3_team_measures` stops counting night closures and R5 closures as team requests; the agent version bump opens the new evaluation window | Measure IMPLEMENTED (migration `20261021000252`): `day_plan_line_closures.closure_source` (`request`, `run`, `absence_end`; null only before 0252, not back-filled; in the audit row), written by `plan3_propose` and `change_absence`; `plan3_team_measures` (first canonical file) counts only requests in `requests_closing` and `lines_closed` (a pre-0252 row as before) and adds `run_lines_closed` and `absence_end_lines_closed`; cell «Ohne Anfrage geschlossen» on `/team/tagesplan` and Operations (wording open for `uxa`). Tests: pgTAP 260 (red on the base), 114, 226, unit test. **Version bump: OPEN for `po`** (founder 2026-12-31: «PO entscheiden lassen»), see §8 |
| W6 | AUT-354: an idle colleague without a previous visit is not beaten by a busy nearby one | IMPLEMENTED in the draft rule (load before `km`), test G4 |
| W7 | `staging-smoke` path for the flow (STAGING 3a) | IMPLEMENTED in part, as an extension of path 25 (no new path): the referral gets «Postleitzahl Einsatzort» 4052 at intake; her `/field` card names «4052 · …»; the day line carries no km figure; whether the sentence was shown is logged (`[smoke-note]`). **Not on staging (limit, CONFIRMED by reading the rule):** a shown sentence needs an exact tie (same tier, same planned minutes, both with an earlier visit that day at listed postcodes). The Basel smoke team has two members whose day minutes the other paths change every run, so the smoke cannot make the tie without building two more cases with assessment visits today (the scarcest resource of the smoke window). The tie itself is proven in CI (pgTAP 258, 259; e2e at 390 px). See AUT-474 in §8 |
| W8 | Case postcode (founder, live 2026-12-31 ca. 00:45, «PLZ-Feld einbauen»; reason: no screen wrote `cases.plz`, and no case of the Basel smoke team had one on `navora-staging`, read-only count) | IMPLEMENTED (migration `20261021000253`): `private.apply_case_facts` accepts `plz`, a listed postcode or empty, refuses an unlisted one with `postcode_not_in_list` (nothing written); the postcode is the only location field written (no place name, B1.1-1c); the intake right stays the gate. `/intake`: select «Postleitzahl Einsatzort» in every facts form; a failed list read says so. Tests: pgTAP 261 (positive, negative, permission; red on the base), unit test. Limit: the update form starts at «–» (leave as it is), because `intake_cases` does not return the postcode; clearing it needs a command call, not the form (OPEN, small follow-up) |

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
| Agent version bump (W5, AUT-353, AUT-475). Effect: `aig1_check` stops `plan3_day_proposal` in every organisation (`version_changed`); on `navora-staging` night run, week press and absence proposal then refuse `agent_stopped` and paths 24 to 26 go red; no screen calls `set_agent_state` today. Options: (A) bump plus a coordinator screen to switch it on again (own package); (B) bump plus a switch-on step as the synthetic org administrator in `staging-smoke` (test code, audited switch-on); (C) no bump: `decided_by_distance` already records on each line that the distance decided, and the evaluation window can start at the migration date. Engineering recommends (C) for Phase A, (A) before any stage-1 evaluation | `po`, `aia` | OPEN (founder 2026-12-31: `po` decides) |
| AUT-474: exact tie (draft) or a named load band | `po`, `aia` | OPEN. Counts (share of lines with the sentence, share of tier 3/4 lines with two or more eligible colleagues) can be read on `navora-staging` only after 0251 is applied there; named as a read-only post-merge read |
| `/team/vorschlaege` shows no sentence (W3 task adjustment) | `po`, `uxa` | OPEN, to confirm |
| Real distance source (Phase B) | `lca` P-5 | OPEN |
| Testorganisation W (seed, e2e only): synthetic, `…@navora.test` accounts, `navora-local-only` password for the one signing-in account, no staging account and no secret (ADR-247: the seed never reaches `navora-staging`). `plan3_day_proposal` is **not** seeded on for org W; the accepted (G-b) record (pgTAP 126, unit GB-1) stays H and S only (`po`, 2026-12-31 01:39). The e2e switches it on through `set_agent_state` as a temporary administrator (mitarbeit.test, no seed membership) and off again in `afterAll`. A seeded org W with the agent on is not needed: path 25 on staging runs in the Basel smoke team, not in org W | `po` | ANSWERED by `po` 01:39; implemented on the head after `c94262b6` |

## 9. Estimate (ESTIMATE)

3–4 hourly runs for W1–W7, CI included.

## 10. Build record

- 2026-12-30 19:09 (scheduled run, writer line taken over on #3101): branch created from `recovery/main` `0eb3169b`; this draft and red pgTAP 258 committed. Local: no database in this session (no Docker daemon), so 258 runs only in CI.
- 2026-12-30 19:30 (same run): 258 shown red in CI as intended (above). Second commit: `plan3_choose` with `km` (whole function from its new canonical file, diff against 0109 in the PR), MANIFEST entry, guard test 157 regenerated (`fn-source guards`). Local: `node scripts/agents-check.mjs` exit 0; `fn-source migration` output equals the migration body; no app code changed, so `npm` steps not run.

- 2026-12-30 22:13 (scheduled run, session_011vs873i5LypF1ccZMNKML4; writer line taken over on #3104, the 19:12 line older than 3 hours): W2 `plan3_lines`, W3 label for `/team/tagesplan`. Migration `20261021000251`: column `day_plan_lines.decided_by_distance`; `private.plan3_lines` (return type gains the label: drop and create), `private.plan3_propose` (writes the label; night keep compares it, true or null on both sides, so older lines stay kept), `public.day_plan` (first canonical file; previous definition the whole create in `…000116`, no later migration re-created or patched it, checked by grep). New pgTAP 259 (D1–D6, P1–P4); pgTAP 257 E1 names the new column and leaves it out of the comparison with its frozen copy (which has no such column); guard test 157 regenerated. Local: `npm ci`, `npm run lint` (0 errors), `npm run typecheck`, `npm test` (328 files, 4136 tests) and `node scripts/agents-check.mjs` passed. No Supabase stack here (no Docker daemon): a bare PostgreSQL 16 with stubbed helpers parsed `plan3_lines` and `plan3_propose` and ran the 259 day +1 and +2 scenario through `plan3_lines` and the real `plan3_choose` (picks and labels as asserted). This is a logic check only; the real pgTAP run is CI.
- Known effect to watch in CI: pgTAP 110 «ties on minutes are broken by the member id» could now be broken by distance if its fixture cases carry listed postcodes and the tied members have a previous visit. If so, that is the intended rule, and the test is updated with the reason, not weakened.

- 2026-12-31 00:25 to 02:00 (founder's live session, session_011vs876FsqD46qjeDq8bVB2, writer line taken over on the founder's order): W5 measure (0252), W8 case postcode (0253, founder's choice), e2e at 390 px with the seed Testorganisation W, path 25 extension (W7 in part), W3 task adjustment. Local: a PostgreSQL 16 built from all 253 migrations and the seed (Supabase roles and `auth` stubbed; pgTAP 1.3 installed); `fn-source check` green there («222 definitions in 221 files match the database», the same canonical files as CI); pgTAP 002, 114, 116, 126, 134, 157, 217, 218, 221, 226, 258, 259, 260, 261 passed; 260 and 261 red on the base. `npm run typecheck`, `npm run lint` (0 errors), the new unit tests passed. The e2e and `staging-smoke` specs were not run here (no Supabase auth stack); CI runs the e2e.

AI label: fixed, checkable rules only; the distance is synthetic reference data used for ordering, not a model; `plan3_day_proposal` stays a deterministic proposer in the AIG1 ledger; no model, no test substitute, no provider; D-35 rule A unchanged.
- 2026-12-31 03:09 to 03:40 (scheduled `eng` run, session_011vs8727JnC19c2eQTVy5Nh, writer line taken over after the 02:30 hand-back): PO answer of 01:39 implemented. `126_bd_seed_org_s_asm1_day_proposal.test.sql` and `tests/unit/bd-seed-org-s-ga-gb.test.ts` reverted to `recovery/main` (accepted G-b record); the `ai_agent_settings` insert for org W removed from the seed; `team-autoplan2-distance.spec.ts` switches the agent on in `beforeAll` through the audited `set_agent_state` as a temporary administrator and off in `afterAll` (`try/finally`, membership removed), idempotent under `ci-repeat`. Review findings 2 (a nurse as `switched_on_by`) and 3 (4051 → 4052 in the spec header) closed. Local: the unit tests of the seed guard and of TEAM-AUTOPLAN-2 passed (20/20), `npm run typecheck` passed, ESLint on the spec clean, `agents-check` ok; pgTAP and e2e not run here (no local Supabase stack); CI runs them.
