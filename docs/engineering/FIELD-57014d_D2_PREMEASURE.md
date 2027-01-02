# FIELD-57014d D2: pre-measurement on a local CI-equivalent database (preparation, not the D2 run)

Author `eng`, scheduled run 2026-12-13 08:09 Europe/Zurich. Status: **preparation** under WORKING MODE 7 (analysis only,
no code, no migration). D2 itself starts after D1 (#2532) is merged (brief `docs/agents/briefs/FIELD-57014c.md`, PO
decision on the FIELD-57014d split, point 1). This note gives the first half of D2 point 1
(`docs/engineering/FIELD-57014d_PROPOSAL.md` §3 D2) early, so the D2 run can start from numbers.

## 1. What was measured (IMPLEMENTED, local)

- Database: local PostgreSQL 16 built by `scripts/local-pg16-db.sh` from `recovery/main` `28ed2879` (223 migrations
  plus the synthetic seed). Developer tool only; it is not the CI environment of record.
- Fixture (synthetic, rolled back; `docs/engineering/d2-measure/fixture.sql`): org 019, pinned clock
  2026-11-25 10:00 Zurich, **3 teams × 5 members** (verified FaGe), **200 orders** one day apart offered to all three
  teams, **20 live takes** written through `take_order` (each writes its take visit; all 20 acknowledged at once,
  because a self-named take is acknowledged on take).
- Counter: `pg_stat_xact_user_functions` with `track_functions = all` (set in this session only), before/after diff per
  reader (`docs/engineering/d2-measure/run.sql`). Run twice; numbers below are the second run, the first differed by
  under 5 %.

| Reader (caller) | Wall | Rows | `order_member_step` calls | its total time | share of the read |
|---|---:|---:|---:|---:|---:|
| `client_orders()` (client member 9e8) | 27.1 ms | 200 | 20 | 10.6 ms | 39 % |
| `team_order_offers()` (member M1 of T1) | 187.3 ms | 189 | 369 | 158.2 ms | 84 % |

Inside `order_member_step`, `team_order_offers()` (total times, so nested callees are inside their caller):

| Callee | Calls | Total | Per call | Share of the 158.2 ms |
|---|---:|---:|---:|---:|
| `member_activity_ok` (→ `qual_activity_orderable` → `qual_cell_for_client` → `qual_matrix_version`) | 369 | 54.1 ms | 0.147 ms | 34 % |
| `qual_evidence_state` (grade) | 369 | 53.6 ms | 0.145 ms | 34 % |
| own body (`partner_requests`, `client_accounts`, the three availability `exists`, BK-C2) | 369 | 28.3 ms self | 0.077 ms | 18 % |
| `access_ended` (→ `adm2_contract`) | 370 | 19.7 ms | 0.053 ms | 12 % |
| `user_in_team` | 369 | 2.1 ms | 0.006 ms | 1 % |

Two facts worth naming:

1. **`qual_matrix_version()` runs 4 times per step** (1 476 calls, 18.9 ms self, 10 % of the whole read). It reads the
   newest row of `qual_matrix_versions`, the same answer for the whole statement; as a `security definer` function with
   `set search_path` it is never inlined, so each call pays the full call cost. `qual_cell_for_client` runs twice per
   step (738 calls).
2. **Per step, the local cost is about 0.43 ms** (158.2 / 369). The staging baseline in the proposal is about **14 ms
   per order and member**, about 30 times more. With this fixture the fixed per-call cost of the qualification
   functions cannot explain the staging figure. The difference must come from staging data volume (for example the
   availability `exists` over the visits, absences and takes of the smoke members, whose orders C3 has only just
   bounded) or from the instance stall of A4 §5a. **This is the open question the staging repeat decides (UNKNOWN).**

## 1b. `institution_plan()` measured (IMPLEMENTED, local; `eng` scheduled run 2026-12-13 13:09)

Closes the OPEN point of §1 and §3 step 2 locally. Same database type (local PostgreSQL 16 from `recovery/main`
`aa81e9e6`, 223 migrations plus the synthetic seed), same fixture, plus `docs/engineering/d2-measure/fixture-plan.sql`:
seed home «Testheim Rhein» `…4c1` (lead `…9e8`), one station, one shift type 08:00–12:00, a staffing rule of one
person and no assignments, so all 42 cells of the window are gaps; each cell carries one **sent** gap order pointing at
that day's fixture order (42 orders, 4 of them with a live take). Gap rows inserted as table owner (measurement only).
Run: `docs/engineering/d2-measure/run-plan.sql` (rolled back).

| Reader | Wall | `order_cover` calls | `order_member_step` calls | its total time | share of the read |
|---|---:|---:|---:|---:|---:|
| `institution_plan(…4c1, 2026-12-01, 2027-01-11)` first call | 15.3 ms | 42 | 4 | 2.4 ms | 16 % |
| same, second call | 10.5 ms | 42 | 4 | 2.2 ms | 21 % |
| `client_orders()` (same run, for reference) | 28.2 ms | 200 | 20 | 11.4 ms | 40 % |
| `team_order_offers()` member M1 (same run) | 205.0 ms | — | 369 | 172.2 ms | 84 % |

Reading (fact from the code, confirmed by the counts): `institution_plan` reaches `order_member_step` only through
`private.order_cover`, at most **once per sent gap order with a live take** (one cell, one order, one take). It never
fans out over members or offers. A whole 42-day ward window with a gap order in every cell costs about 0.1 ms per gap
cell for the cover reading. `client_orders()` has the same shape (one step per live take, 20 of 200 orders here).
Only `team_order_offers()` calls the step once per **order × member** (369 calls for 189 rows) and spends 84 % of its
time there.

Measurement note: a first attempt wrapped the plan in `select count(*) from (select institution_plan(…) j) z` and
measured 0.1 ms with no callee calls: the planner drops an unused `STABLE` call from a counted subquery. The run file
filters on the result instead; the second attempt above is the valid one.

## 2. What this means for the D2 choice (PROPOSED, not decided)

**Update after §1b:** `institution_plan()` is **not** a D2 target locally (step share 16–21 % of 10–15 ms, bounded by
one call per taken gap order). The only reader where `order_member_step` dominates is `team_order_offers()`. If the
staging repeat agrees, the D2 addendum names one change for `team_order_offers()` only (candidate (b) or (b') below)
and leaves `client_orders()` and `institution_plan()` untouched; `client_orders()` stays in C4 for its inlined `IN`
(CGR-355), not for the step.

- Not yet a named change. Choosing one from the local numbers alone would optimise the 0.43 ms and could miss the
  13.5 ms that only staging shows. That is exactly the guess the proposal said it would not make.
- Candidates kept from the proposal, now with a local size:
  - (b) qualification read once per call: `qual_evidence_state` and `member_activity_ok` together are 68 % of the step
    locally. A per-call reading (one row per member instead of one call per order and member) is the largest local
    lever, but it rewrites the eligibility function and needs the equality pgTAP of proposal §3 D2 point 3.
  - (b') narrower and output-identical by construction: read `qual_matrix_version()` once per statement instead of
    4 times per step (about 10 % of `team_order_offers()` locally). Small; only worth it if staging confirms the same
    share.
  - (c) close D2 if the staging repeat shows `client_orders()` and `institution_plan()` under the baseline per-call cost
    after C3.
- `institution_plan()` is **not measured** here (OPEN): it reads cover through `institution_gap_orders`, which needs a
  home, stations, shift types and gap orders in the fixture. That is part of the D2 run.

## 3. Next steps in the D2 run (PLANNED)

1. Repeat on `navora-staging`, read-only, when the instance is calm: the same per-callee counts for `client_orders()`
   and `team_order_offers()` of the busiest team, plus `institution_plan()` for the synthetic home `c04ccf7e…`.
   Read-only means a rolled-back transaction with `set local` only; whether `track_functions` can be set there with the
   available role is UNKNOWN (it needs a superuser-level setting); if not, `explain (analyze, buffers)` of the three
   availability `exists` for the busiest smoke member gives the split instead.
2. Extend the fixture with a home and gap orders for `institution_plan()`.
3. The addendum to `po` with the numbers and one named change (or option (c)), before any code.

## 4. Reproduce

```
scripts/local-pg16-db.sh start && scripts/local-pg16-db.sh rebuild
psql -h /var/tmp/pgx -p 54399 -U postgres -X -q -d nav -f docs/engineering/d2-measure/run.sql
```

AI label: no model; measurement of fixed rules (qualification, LEAVE1, availability) on synthetic data.
