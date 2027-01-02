# TEAM-AUTOPLAN-2 «Wegzeit ordnet den Vorschlag» — contract input (`eng`, PROPOSED)

`eng` scheduled run 2026-12-08 16:10 Europe/Zurich (session_011vs872QLisML9QCztpbNn9). Preparation under WORKING MODE 7 (step D): TEAM-AUTOPLAN-3 is merged and waits for path 26 and the `ci-repeat` on `63cf9ec4`; *Active now* (PO 15:39) places AUTOPLAN-2 next and asks `eng` for contract input (PO journal 14:39 G: «travel ranking: data sources, no km→minutes factor invented»). This is input for the `po` brief, not a brief: WHAT, scope and order stay with `po`; the rank of distance vs. continuity stays with `po` (`cra` advisory); the Phase B distance source stays with `lca` (P-5). No code, no migration, no probe branch in this run.

Code facts are read on `recovery/main` `63cf9ec4` (canonical sources in `supabase/schema/functions/`, migrations 0109, 0130, seed). Staging facts come from one read-only aggregate query on `navora-staging` at 16:11 (counts only, no rows, no personal data). Each fact is labelled.

## 0. What exists today

- **IMPLEMENTED (code):** `private.plan3_choose(candidates jsonb, primary, deputy)` (migration 0109, `immutable`, no canonical source file yet) ranks the candidates that passed every PLAN3-2 limit: tier 1 primary nurse, 2 deputy, 3 «kennt Klient:in» (most completed visits in 90 days first), 4 «freie Kapazität»; inside a tier fewest planned minutes that day (`load`), then member id. It is the one chooser of the day proposal, the night run (`plan_night_propose` → `plan3_propose` → `plan3_lines`) and the absence proposal (`propose_after_absence`, TEAM-AUTOPLAN-3). Any rank change therefore reaches all three at once.
- **IMPLEMENTED (code):** `private.plan3_lines` walks the open visits in time order and keeps per member the load and busy time, including the visits it has already proposed in the same run (greedy, deterministic).
- **IMPLEMENTED (code):** `public.postcode_distances` (BK-b1, 0130): symmetric km between listed postcodes, `source`, `source_version`, readable by `authenticated`; written only by the seed. `public.cases.plz` is free text without a foreign key.
- **IMPLEMENTED (staging, read 16:11):** 13 postcodes, 169 distance pairs (the full 13 × 13 matrix), one source (synthetic). 43 cases, **22 without `plz`**, 0 with an unlisted `plz`. The 22 are very likely the cases the smoke paths create (the spec sets no `plz`, checked by grep); UNKNOWN for the individual rows, not read.
- **IMPLEMENTED (code):** the proposal line stores `reason` with a check constraint (`primary_nurse`, `deputy`, `knows_client`, `free_capacity`; 0109); `/team/tagesplan` renders it through `src/features/planning/day-plan-labels.ts`.

## 1. User flow and benefit (proposal)

A team member opens `/team/tagesplan` (or finds the morning or absence proposal there). When two or more colleagues are equally suitable by today's rules and neither is the client's primary nurse or deputy, the proposal now prefers the one whose previous visit that day is closest by postcode. The line says so without a number, for example «kürzester Weg vom vorherigen Einsatz» (wording `uxa`). The member confirms, corrects or rejects it as today; nothing is applied without that confirmation, and no visit time moves.

Benefit (honest size): in Phase A this only orders equally suitable colleagues by a synthetic distance; it saves no measurable travel until a real source exists (§6). Its real value now is the path: one place where a distance enters the proposal, labelled, tested and auditable, so Phase B can swap the source without touching the rules.

## 2. Proposed fixed residual list (input for `po`)

- **W1 Canonical source and red-first (TESTS 1, 6):** dump `private.plan3_choose` from the CI database after all migrations into `supabase/schema/functions/private.plan3_choose.sql` (no behaviour change, MANIFEST and drift check green); then a pgTAP file, red on the base: two tier-4 members with equal load, one whose previous visit that day is in the same postcode, one 10 km away; today the smaller member id wins, after W2 the nearer one.
- **W2 Rank (the rule change, deterministic):** each candidate gains an optional `km`: the `postcode_distances.distance_km` between the `plz` of her **previous visit that day in this team** (assigned before the run or proposed earlier in the same run) and the visit's case `plz`. `plan3_choose` uses it **only inside tiers 3 and 4**, never across tiers: tier 3 = most known visits, then smaller `km`, then load; tier 4 = smaller `km`, then load (alternative for `po`: load before `km`, see §8). `km` is null when either `plz` is missing or unlisted, when the pair is missing, or when she has no previous visit that day; a null ranks after every number and never fails a candidate. With every `km` null the result is byte-identical to today (the existing AIG1 fixtures stay green unchanged).
- **W3 Label, no number:** the line records that distance decided between equals, as a separate nullable column (for example `day_plan_lines.decided_by_distance boolean`), not as a new `reason` value, so `reason` keeps saying *why she is suitable* and the four existing texts stay true. No km figure is stored or shown (P4; a figure invites reading it as minutes).
- **W4 Fail-safe data:** no distance reading can block, delay or remove a proposal; a missing table row, an unlisted `plz` or an empty table gives null and today's order. `plan3_lines` reads the distances once per run into a local structure (set-based, the STG-DB-57014 lesson), not one query per candidate.
- **W5 Tests and staging path:** §4, §5.

Negative cases (guards): a nearer member who fails any PLAN3-2 limit (absence, overlap, QUAL1, contract, LEAVE1) is never chosen; a nearer member never outranks the primary nurse or the deputy; a visit in **another team** of the same person never serves as «previous visit» (§3.4); unchanged inputs give the same lines on a second run (AUT-322: writes 0, closes 0).

## 3. Integration (FE-136, six points)

1. **Views:** `/team/tagesplan` (line label), `/team/vorschlaege` (ledger shows the same label), `/team` week strip (unchanged counts), `/field` (a confirmed line shows as today), `/heim` untouched, `/team/einsatzgebiet` (reach, unchanged; it already reads the same table).
2. **Shared records:** `postcode_distances` (read only), `cases.plz` (read only), `care_visits` (read only in the rank), `day_plan_lines` (one new nullable column, RLS and column grants as the table's existing pattern, audit unchanged).
3. **Downstream:** confirm path unchanged; the rank is never re-checked at confirm because it decides nothing about safety. A stale label (her previous visit was reassigned after the proposal) is possible and harmless; it is a reason text, not a limit. The next run recomputes.
4. **Privacy and RLS:** the previous visit is taken only from the same team. Reason: a label computed from another team's case would let this team infer that she has a visit near a postcode in another team (ABS1-N1 principle: another team's visits are not ours to know). `plan3_lines` stays `security definer` with `search_path ''`; the rank reads no column the function does not already read for that team except `cases.plz` of the team's own cases. Places only (P-8): postcodes, never street addresses; no routing service, no external call.
5. **Notifications and audit:** none new; ledger agent `plan3_day_proposal` version bump (the AIG1 record names the rank version).
6. **Staging path:** §5.

## 4. Tests per CI job (proposal)

- **`db` (pgTAP):** W1 red on the base, green after W2; tier order kept (primary and deputy beat any `km`); inside tier 3 known visits beat `km`; inside tier 4 `km` beats load (or the `po` alternative); null `km` ranks last and equal to today when all are null; in-run greedy: the member proposed for 08:00 in 4051 is preferred at 09:00 in 4051; another team's visit is ignored; missing pair and unlisted `plz` give null; second run writes 0; AIG1 eval fixtures extended by three distance cases; catalogue test per kept guard of each re-created function (`security definer`, `search_path ''`, revoke from `public`, `anon`, `authenticated`).
- **`app` (unit):** label model: `decided_by_distance` adds the text only to tiers 3 and 4; no number is rendered.
- **`e2e`:** one day plan with two equal colleagues at different distances shows the label on the nearer one; 390 px.
- **`ui-screenshots`:** the line with the label.
- **`staging`:** migrations only through the CI job (ADR-190).

## 5. Staging path (proposal) and the fixture gap

`staging-smoke` path 27: create two synthetic cases for tomorrow in the Basel team **with a listed `plz`** (for example 4051 and 4051), assign the first to colleague A by the existing confirm, leave B free with equal load, request the day proposal, assert the second case's line names A with the distance label, confirm, then close both cases (no residue). **Gap (IMPLEMENTED fact, §0):** today's smoke cases carry no `plz`, so without this the path would only ever see null distances and test nothing; the path must set `plz` itself. Existing accounts only, no new secret. Depends on paths 25 and 26 being green (same team fixture).

## 6. Data source (the honest limit)

- **Phase A (now):** the synthetic matrix of the seed (13 Basel postcodes). Labelled «synthetisch» wherever a distance is named in a document; never shown as km to a user.
- **Phase B:** OPEN, owner `lca` (P-5). `eng` names the technical options without choosing: (a) straight-line distance between official postcode centroids from a Swiss open-data source, loaded as reference data with `source` and `source_version` (licence and accuracy: UNKNOWN, `lca`); (b) a road-distance table precomputed offline per postcode pair (needs a provider decision, founder via `po`, D-41 style; no live routing call from the app); (c) team-maintained neighbour postcodes (no distance at all). All three keep the table shape of 0130, so W2 does not change when the source changes.
- **Never:** a km→minutes factor, a travel-time buffer between visits, or a moved visit time. Whether travel time should ever become a *limit* (for example «two visits 20 km apart 5 minutes apart») is a scheduling rule that needs its own owner and is out of this slice.

## 7. Engineering questions (ENGINEERING EXCELLENCE 2)

- **Steps that disappear:** for equal colleagues, the lead's manual «who is already nearby?» judgement. Small, honestly.
- **Double input:** none; but `cases.plz` is free text. `eng` proposes a later follow-up (not in this slice): a foreign key or a check against `postcodes` on case create and edit, because an unlisted `plz` silently disables the rank and the reach filter (BK-b1).
- **Earlier help:** none new; the rank runs in the existing night and absence runs.
- **Mobile:** no extra request; one label in an existing line.
- **Operation:** distances read once per run; measure the night-run time on the probe #2267 scale fixture before and after (W4), reported, not assumed.
- **Distinguishing:** a proposal that bundles equal colleagues by place is common; what is uncommon is that every line says why, and that the distance can never override a qualification, absence or the client's primary nurse.
- **Uncomfortable point:** with `km` before load in tier 4, the member who already has visits nearby collects more, so the team's load spreads less evenly. That is a product trade-off (route bundling vs. fair load), not a technical one; §8.

## 8. Open (owners) — nothing here is decided by `eng`

| Question | Owner | State |
|---|---|---|
| Tier 4: distance before load (bundling) or load before distance (fairness, distance only breaks exact ties) | `po` (`cra` advisory) | OPEN |
| Tier 3: distance only after known visits (as W2) or not at all in tier 3 | `po` (`cra` advisory; continuity outranks distance, ADR-249) | OPEN |
| Previous visit only, or also the next already-assigned visit of the day | `po` | OPEN (`eng` proposes previous only: the greedy walk knows it for every line) |
| Label wording, and whether the label shows at all in Phase A with synthetic distances | `uxa`, `po` | OPEN |
| Real distance source for Phase B | `lca` (P-5) | OPEN |
| `cases.plz` validation follow-up | `po` | PROPOSED |

## 9. Estimate (ESTIMATE, not a commitment)

3–4 hourly runs: W1 1 (dump, red test); W2–W4 1–2 (rank, in-run previous visit, one column); label, e2e and path 27 1; CI and `ci-repeat` within these.

AI label: fixed, checkable rules only (PLAN3, QUAL1 PROPOSED, ABS1, LEAVE1); the distance is reference data used for ordering, not a model; `plan3_day_proposal` stays a deterministic proposer in the AIG1 ledger; no model, no test substitute, no provider; synthetic data only; D-35 rule A unchanged.
