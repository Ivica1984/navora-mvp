# FIELD-57014c-C4: membership once per call in the `/field` and team read models (design, `eng`)

**Status:** PROPOSED by `eng` 2026-12-13 23:40 Europe/Zurich, inside the approved contract (brief `docs/agents/briefs/FIELD-57014c.md`; contract text `docs/engineering/FIELD-57014c_A4_WINDOW_SHARE.md` §7, approved by `po` 2026-12-13 04:39). Started without waiting for the D2 merge under FE-166 («build the next part without waiting»; PO comment on #2558, 2026-12-13 21:39). Branch `feature/field-57014c-c4`, **stacked on the D2 head `85191e3b`** (#2558), because D2 changes `client_orders()`, `MANIFEST.json` and pgTAP 157, which C4 also touches. C4 merges after D2.

AI label: no model; fixed rules (RLS, LEAVE1) on synthetic data.

## 1. Measured cost (IMPLEMENTED: pgTAP 235, red on the D2 head)

Local pg16 harness (`scripts/local-pg16-db.sh`, all 226 migrations incl. D2, synthetic seed); CI `db` is the record. Calls added when 24 visits (12 with a handover note) are added to the seed nurse's day:

| Read | Growth per 24 visits (base) |
|---|---|
| `field_notes` | `access_ended` +1 537, `is_org_member` +768, `is_team_member` +768, `observation_authorship` +384, `observation_qualification_missing` +384 |
| `field_since_last`, `field_quality` | `access_ended` +48, `is_org_member` +24, `is_team_member` +24 |
| `field_safety_alerts`, `field_safety_alert_history`, `field_door_notes` | the same plus `reads_visit` +24 |
| `team_open_visits` | `access_ended` +48, `is_org_member` +24 |
| `field_visits` (invoker, RLS) | `access_ended` +24, `take_visit_place` +24 |
| `field_countersign_queue`, `field_visit_status_notes`, `team_visit_alerts`, `team_case_assessments`, `my_team_invoice_drafts` | none (already constant; kept as a guard in 235) |

`field_notes` is the largest: a handover note joins every other visit of the same case (pairs grow with notes × visits), and each pair calls `observation_authorship` and `observation_qualification_missing`, each with two membership checks, each with its own `access_ended`. C4 removes the membership share; the pair count is a product rule (handover visibility) and stays.

## 2. Design

1. **Two set readers, LEAVE1 inside.** `private.my_open_orgs()` and `private.my_open_teams()` (`security definer`, `stable`, `search_path ''`, no grant to `anon`/`authenticated`) return the caller's organisations and teams as `uuid[]`, built from her **own** membership rows filtered by the unchanged rules `private.is_org_member` / `private.is_team_member` (the C2 shape of `client_order_counts()`). So there is still one membership rule, and an ended member gets `{}`. Unlike the C1 `rls_` helpers, they are safe in any context, because LEAVE1 is inside.
2. **Per-row rules (IMPLEMENTED, revised in build at 23:30).** No caller can hand in membership facts:
   - **Invoker readers** (`field_notes`, `field_visits` run as `authenticated`) call **granted set readers that compute membership inside** from `auth.uid()`: `private.observation_facts(ids[])` (author, time, OBS1-1 marker; one body, `observation_authorship` / `observation_qualification_missing` are wrappers over it) and `private.take_visit_places(from, to)` (LEAVE1-3 once; `take_visit_place` is a wrapper). An `_in(…, p_orgs, p_teams)` body granted to `authenticated` was rejected: a caller with direct SQL could pass forged arrays.
   - **Security-definer readers** pass the sets to `private.reads_visit_in(p_visit, p_orgs, p_teams)`, revoked from every app role. `private.reads_visit` is **unchanged** (5 callers and table policies keep today's text and cost). `reads_visit_in` is its twin: the same text with `is_org_member(x)` read as `x = any(p_orgs)` and `is_team_member(x)` as `x = any(p_teams)`, proved by text comparison in 236 (as 231 5 (d) proves the `rls_` twins). A first version made `reads_visit` a wrapper; pgTAP 231 5 (d) turned red, because the C1 twin `rls_reads_visit` is proved against the `reads_visit` text, so that version was dropped.
3. **The read models read the sets once** as an initplan (`(select private.my_open_orgs())`) or, in plpgsql, into a variable after the existing `if access_ended … return` line, and pass them to the `_in` bodies or compare directly. Whole-file `create or replace` from the definitions the CI database holds after all migrations (TESTS 6); new canonical files under `supabase/schema/functions/`; MANIFEST guards; grants and revokes repeated.
4. **`client_orders()`**: the inlined `IN` becomes a `MATERIALIZED` set of the caller's client accounts, as in `client_order_counts()`. Applied to D2's new body (stacked), not to `order_client_state_on`.
5. **CGR-355 (a)–(c):** the A5 guard in pgTAP 231 also scans non-`public` policies, matches case-insensitively and scans `pg_rules`. (d) runtime-built names stays a named limit.

**Why the answer is identical.** `x = any(my_open_orgs())` holds exactly when a membership row of the caller for `x` exists and her access is open, which is the body of `is_org_member(x)` (same for teams). All functions in scope are `stable`, so every statement inside runs on the caller's snapshot, and `private.now()` is fixed for the statement: reading the set once sees the same rows and the same clock as reading it per row. A null `auth.uid()` gives `{}`, as `is_org_member` gives false.

**Edge cases and risks.** (a) `my_signals()` and `propose_after_absence()` are `volatile`: each statement takes a new snapshot, so a set read early may differ from a per-row read if an access end commits in between. They are out of the cost list (not measured as growing; `propose_after_absence` is a write) and **not changed** unless a measurement shows growth; if one is changed, the set is read in the same statement that uses it. (b) The `_in` bodies are callable only by the owner (private schema, revoked), so passing a forged array is not reachable from the API; the catalogue test proves the revokes. (c) Sort order: no `order by` is touched; the equality test compares rows **and** order. (d) Coverage nurse path of `reads_visit` (cover team, no final report) is kept verbatim in `reads_visit_in`.

## 3. Tests (red first)

- **235 (cost):** IMPLEMENTED. Red on the base: CI `db` job 151261715593 on `a34abd6d` (9 reads; `field_visit_status_notes` grows in CI and not locally, plan-dependent). Green locally after the change. **`team_open_visits` (`/team`), founder decision 2026-12-14 (live, relayed by `eng` on #2563): built.** The QUAL1-10 step also reads LEAVE1 once. `private.may_perform_visit_on` / `private.qual_may_perform_in_on` hold the unchanged rule bodies with `not access_ended(p_user)` read as `coalesce(p_open, not access_ended(p_user))`. They are owner only, and `p_open` can only skip a check the caller has just made, never grant a qualification. The old names are wrappers passing `null`, so the nine other callers keep today's behaviour and cost. `team_open_visits` passes `true` after its own LEAVE1-3 return (same caller, same snapshot). 235 now asserts no growth; 236 compares both rules and `team_open_visits` against frozen copies (a mutation with `false` turns it red); 121 accepts the `_on` body as «the one function». Question for `cra`: is `p_open` compatible with ADR-164 «no override parameter»? The entry point keeps its signature, and `p_open` never decides qualification.
- **095 (OBS1):** the catalogue list of functions that read the OBS1-1 marker now names `private.observation_facts` instead of `private.observation_qualification_missing`, which is now its wrapper. The helper regex for public callers also gains `observation_facts`, so the negative is stronger, not weaker.
- **236 (equality, LEAVE1, catalogue):** IMPLEMENTED for the nine readers and the wrappers (21 assertions, green locally; mutation check: dropping the cover path from `reads_visit_in` turns 5 assertions red). Fixture notes get distinct `recorded_at`, because `field_notes` sorts by (visit, kind, time) and exact ties have no defined order before or after (pre-existing; seen as a tie permutation in the first local run). The fixture includes a take visit (BK-E1B), so the `take_visit_places` path is compared too. **Scope 2 IMPLEMENTED:** `client_orders()` reads the accounts in a `MATERIALIZED` set (235: at most one `is_client_member` call for 31 orders, body-shape check; equality stays with 234's frozen pre-D2 copy). **Scope 3 IMPLEMENTED (CGR-355):** pgTAP 231 now checks policies in every schema and matches `rls_` names case-insensitively in policies and in the A5 scan, which also covers `pg_rules`. The planted probes (a policy in another schema, an upper-case reference in a function body, a rewrite rule) are reported; (b, c) were red against the old guard locally, and (a) was red by construction (`schemaname = 'public'` filter). (d) runtime-built names stays a named limit. The plan below was the target: Frozen copies of the previous definitions (test-only schema, as 234); fixture: nurse in two teams, covering nurse, ended member (event, contract end, future start), other organisation, client member, a day with ≥ 30 rows; each read compared as rows in order before/after; ended member and other organisation get 0 rows and the same refusals; catalogue: `security definer`, `search_path ''`, revokes, LEAVE1 call in each wrapper and set reader; CGR-355 planted policy and rule fail the guard.
- `staging-smoke`: no new path (no new user flow); the evidence is TEAM R6 (`full=yes` without `57014`).

## 4. Way back

One migration re-applying the frozen previous definitions (`create or replace`); drop the new helpers. No data change.

## 5. Estimate (labelled as estimate)

3–4 further hourly runs of build and CI, then the `cra` gate. Largest risk: `field_notes` / `field_since_last` (`handover_entries`) equality under the plan change.
