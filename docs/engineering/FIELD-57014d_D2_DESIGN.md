# FIELD-57014d D2 change (b): design note (`eng`, 2026-12-13 18:09 Europe/Zurich)

Contract: brief `docs/agents/briefs/FIELD-57014c.md` §PO decision on the D2 addendum (2026-12-13 17:39), points 2 and 3;
addendum `docs/engineering/FIELD-57014d_D2_ADDENDUM.md` §3. Status: PLANNED (this note), red test IMPLEMENTED on the
branch (pgTAP 233). No qualification rule, threshold or matrix cell changes; the matrix stays PROPOSED.

## 1. Shape: one body per rule, a per-call variant that receives the facts

PostgreSQL has no per-statement result cache for a function, so «read once per call» means the reader reads the facts
once and hands them down. To keep **one source** per rule (AUT-385), every function on the path gets exactly one body,
in a new `_on` / `_of` / `_at` variant that takes the facts as arguments; the existing function keeps its signature,
return values and meaning and becomes a one-line wrapper that reads the facts itself and calls the variant.

| Existing (signature kept, becomes a wrapper) | New body (private, no app role may execute) | Facts it receives |
|---|---|---|
| `qual_evidence_state(org, user, req, at)` | `qual_evidence_state_of(ev[], org, user, req, at)` | evidence rows |
| `qual_cell_for_client(kind, grade, act)` | `qual_cell_for_client_at(version, kind, grade, act)` | matrix version |
| `qual_activity_orderable(kind, grade, act, req)` | `qual_activity_orderable_at(version, …)` | matrix version |
| `member_activity_ok(org, user, kind, grade, tags, req, at)` | `member_activity_ok_on(ev[], version, …)` | both |
| `order_member_step(order, team, user)` | `order_member_step_on(order, team, user, ev[], version)` | both |
| `order_offer_reasons(order, team)` | `order_offer_reasons_on(order, team, ev[], version)` | both |
| `order_cover(order, at)` | `order_cover_on(order, at, ev[], version)` | both |
| `order_client_state(order, at)` | `order_client_state_on(order, at, ev[], version)` | both |
| (new reader of the facts) | `member_qual_rows(users uuid[])` → `member_qualification_evidence[]` | |

- `ev[]` holds whole `public.member_qualification_evidence` rows (all organisations, all requirements) of the users
  the caller passes; the body filters by organisation, user and requirement exactly as the old query did. A `null`
  array or version means «read it yourself» (the wrapper path), so every other caller (`take_order`,
  `recheck_member_takes`, `screen_order_reach`, `derived_exceptions_of`, `order_pair_candidates`, `institution_plan`,
  visit and delegation checks) keeps today's behaviour without change.
- Contract of a passed array: it holds **every** evidence row of each user the body will be asked about. The two
  readers build it from the same rows the body asks about (team_order_offers: the caller's teams' members;
  client_orders: the members holding a live take on the caller's orders), in the same statement snapshot. A missing
  user would read «missing» (step 1, never a false «eligible»); the equality test 234 proves the readers pass the
  complete set.
- `public.team_order_offers()` and `public.client_orders()` read `member_qual_rows(...)` and
  `qual_matrix_version()` once in a materialised CTE and call the `_on` variants.
- `access_ended` (LEAVE1), `user_in_team`, availability and the own-take rules stay per step, unchanged in text.

## 2. Checks done before code (thinking mandate)

- **Snapshot / races.** All functions on the path are `STABLE`; inside one statement they read the caller's snapshot,
  so facts read once at the start of the call equal what each step read before. The write path (`take_order`,
  volatile) keeps calling the wrapper, which reads the facts at that moment: no stale fact can decide a take.
- **RLS / access end.** The readers keep `security definer`, empty `search_path`, their membership and LEAVE1 filters
  and grants. The new helpers are private, `revoke all` from every app role (pgTAP 233 (1), 157). `member_qual_rows`
  is only reachable through the readers, which already decide whose rows the caller may see; no evidence column is
  added to any reader's output.
- **Idempotent migration.** Whole-file `create or replace` of every function from `supabase/schema/functions/`
  (TESTS 6, `node scripts/fn-source.mjs migration …`), new functions first, then wrappers, then readers; re-running it
  gives the same catalogue. Revoke and grant lines repeated as in the source files.
- **Way back.** Re-apply the previous whole files (frozen in pgTAP 234 and in git) as one migration; the `_on`
  helpers may stay unused. No data change.

## 3. Tests (red first)

- pgTAP 233 (IMPLEMENTED, red on `bc5d66de`, 9 of 14 fail locally): catalogue of the nine helpers; counted cost:
  `qual_evidence_state` and `qual_matrix_version` calls of one reader call do not grow with ten more orders; positive
  control the step still runs per order.
- pgTAP 234 (PLANNED): frozen copies (current definitions, read from the database after all migrations) of the whole
  old path in a test schema; equality of `client_orders()`, `team_order_offers()`, `order_take_candidates()`,
  `team_take_candidates()`, `institution_plan()` and of `qual_evidence_state` over every step 0–4, every evidence
  state (missing, contradictory, verified, expired at the slot end, self-confirmed), both matrix outcomes, and the
  CGR-356 states (released and re-offered to the same team; offer row of an earlier round); AUT-383 containment.
- pgTAP 157 regenerated (MANIFEST.json gets the nine helpers).
