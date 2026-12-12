# FIELD-COVER-OVERLAP ADR draft (probe): one reading of «busy» that includes covered visits

**Date:** 2026-12-11 22:30 CET · **Status:** PROPOSED (probe draft, `eng` input for the PO package contract; not an ADR in `DECISIONS.md` yet, no code on a feature branch) · **Owner:** `eng` · **Block:** TEAM (FE-153); FIELD-COVER-OVERLAP is named after the TEAM acceptance in *Active now* (update 2026-12-11 21:39), **not active** until `po` writes the brief (FE-095) · **Reads:** CGR-354 (b), PS-284, PS-122 (COVER1 remainder), AUT-367, red probe #2488 (`probe/field-cover-overlap-red`), function sources on `recovery/main` `f4fc0a69`.

Nothing below decides whether an overlap is refused or only shown. That stays UNKNOWN for the Clinical Owner (D-27); this draft keeps every path a yes/no fact, as today.

## 1. Finding (IMPLEMENTED in the code, read on `f4fc0a69`)

Since 0029, `accept_cover` writes `covered_by = uid` and leaves `responsible_user_id` empty (D-3). The code has two readings of «this nurse is busy then»:

| reader | reads | counts a covered visit? |
|---|---|---|
| `private.order_member_step` (shift take, 0135; source file line 37) | `responsible_user_id = p or covered_by = p` | yes |
| `private.guard_take_window` (trigger) | both columns | yes |
| `private.generate_case_plan` person locks (line 82–84) | both columns | yes (locks only) |
| `private.visit_overlap_fact` (shared rule, ADR-249; line 23) | `responsible_user_id` only | **no** |
| `private.member_visit_overlap` (locks + the fact above; hand paths, PLAN3 confirm, PLAN2 note) | via the fact | **no** |
| `public.member_slot_overlap` (pre-save fact; line 52) | `responsible_user_id` only | **no** |
| `private.plan3_other_team_busy` (0110; PLAN3 busy time from other teams; comment even names «COVER1 cover») | `responsible_user_id` only | **no** |
| `public.team_visit_overlaps` (team list) | via the fact, for the team's own visits | **no** (follows the fact) |

Effect: a nurse covering a team-B visit 09:00–09:30 is reported «no overlap» for a team-A visit 09:15–09:45 on every hand path, on PLAN3 confirm and in the PLAN3 proposal of her own team, while the shift-take check would count it. Probe #2488 reproduces it for the first three readers (`db` red on cases 1–3, controls 4–6 green). pgTAP 111 stays green beside the gap because it seeds the 0028 model (`responsible_user_id` set on a covered visit), a state the product no longer produces.

Staging (read-only, `eng` 2026-12-10 18:10): only the default `cover_settings` row (`cover_enabled = false`), 0 visits with `covered_by`. The gap is dormant there; PS-284 makes the fix a condition before cover is switched on outside a test fixture.

## 2. Proposed shape (HOW; `po` decides WHAT, the cut and WHEN)

### 2.1 One predicate, one source

- New `private.visit_held_by(x public.care_visits, p_user uuid) returns boolean`, `language sql immutable`, `set search_path = ''`, revoked from `public, anon, authenticated, service_role`: `p_user is not null and (x.responsible_user_id = p_user or x.covered_by = p_user)`. It is the written form of the reading `order_member_step` already uses; a catalogue pgTAP case proves the three readers below call it (no fourth reading appears unnoticed).
- Change, each as a complete `create or replace` from its STAB-1 source file (TESTS 6; diff against the previous definition shown in the PR):
  1. `private.visit_overlap_fact`: `x.responsible_user_id = p_user` → `private.visit_held_by(x, p_user)`. Everything else unchanged (`stable security definer`, `search_path ''`, day before / day after, `member_take_window` clause, revoke, comment updated).
  2. `public.member_slot_overlap`: same replacement for `p_member_id`. LEAVE1-3 guard, team membership checks, `null` for everyone else, the `authenticated` / `service_role` grants and the yes/no-only contract (CGR-137) unchanged.
  3. `private.plan3_other_team_busy`: has **no** STAB-1 source file yet. First step: dump its definition from the CI database after all migrations, add it with `scripts/fn-source.mjs` as a source file (a pure re-emit, no behaviour change, its own commit), then the same replacement.
- `private.member_visit_overlap`, `public.team_visit_overlaps`, `private.plan3_confirm_overlaps`, `plan_visit`, `take_open_visit`, `reschedule_visit`, `generate_case_plan` follow automatically; none of them is rewritten.
- The visit itself is still excluded by id, so a covered visit compared with itself never counts.

### 2.2 Query plan (57014 history)

An `or` across two columns can lose the index. Both indexes exist (`care_visits_responsible_date`, `care_visits_covered_by_date`). To keep the plan predictable, the two readers that scan (`visit_overlap_fact`, `member_slot_overlap`) write the test as two `exists` branches (one per column, each with the `visit_date between d-1 and d+1` range) rather than relying on the inlined `or`; the predicate function then serves as the single definition used by `plan3_other_team_busy` and by the catalogue test. The PR shows `explain (analyze, buffers)` for both on the CI seed before and after; no ranking claim for staging without `pg_stat_statements` there (FIELD-57014 measurement note §4).

### 2.3 Concurrency (to be proven, not assumed)

- Today `accept_cover` takes the visit row `for update`, and the `guard_take_window` trigger then takes the `order_take_member` person lock of the covering nurse. It does **not** take `plan3_busy:<user>:<date>`. So `accept_cover` by nurse N and a concurrent hand assignment or PLAN3 confirm of N on an overlapping visit can both commit, each reading a snapshot without the other: the fact is missed in that window even after the fix.
- Proposal: `accept_cover` takes `plan3_busy:<uid>:<visit_date>` after its row lock and after the trigger's person lock, i.e. in the order row → `order_take_member` → `plan3_busy` that `member_visit_overlap` already uses. `accept_cover` has no STAB-1 source file either (last defined in 0029); same dump-then-source step as `plan3_other_team_busy`.
- Proof: one `db-concurrency` case (two sessions, cover vs. hand assignment of the same nurse, overlapping times, both orders of arrival): the later commit records the overlap fact; no deadlock in 50 repetitions. Lock order is checked against ADR-250 (writers' order first).
- `accept_cover` itself shows nothing new to the covering nurse in this draft (no UI change). Whether the cover act should show her own overlap before she accepts is a UX and clinical question for the brief (§4 Q2), not built here.

### 2.4 RLS, grants, audit, LEAVE1

No table, policy or grant changes. All changed functions stay `security definer` with `search_path ''`; only `member_slot_overlap` is callable by an app role and keeps its LEAVE1-3 guard and its `null` for non-members. The covered visit of another team leaks nothing new: the readers return yes/no only, exactly as for visits of a second membership today (CGR-137). `accept_cover` keeps `begin_command` / `end_command`, `cover_events` and `visit_plan_changes` rows. A pgTAP catalogue case proves for each changed function: `prosecdef`, `proconfig = {search_path=""}`, the ACL, and for `member_slot_overlap` the `access_ended` call.

### 2.5 Migration

One new migration, idempotent by construction (`create or replace function` from the source files, no `replace()` on a body, no data change). Historical migrations untouched. Staging effect: function bodies only, applied by the CI `staging` job (ADR-190); behaviour on staging unchanged while `cover_enabled = false`.

## 3. Tests the contract should name

- **Positive (from #2488, turned green):** covered visit 09:00–09:30 of team B by N; hand assignment of N to an overlapping team-A visit → `member_visit_overlap` true; `member_slot_overlap` true for a member of team A; PLAN3 for team A counts the busy time (no line puts N into 09:15).
- **Negative / controls:** non-overlapping times → false; cancelled covered visit → false; covered by another nurse → false; the covered visit compared with itself → false; day-before night visit across midnight still counts (BK-CGR256).
- **Permission:** `member_slot_overlap` returns `null` for an ended access, for a non-member and for a member outside the team; no column of the other team's visit is returned.
- **Kept guards (catalogue):** §2.4.
- **Concurrency:** §2.3.
- **How the covered visit is created (answer to `aia` review 169, AUT-375 part 2, 2026-12-12 03:05):** agreed. In the new test file the covered visit is made through the product path, not by `update … set covered_by`: inside the test transaction (rolled back) the file sets `cover_settings.cover_enabled = true` for the synthetic organisation (switch read by `private.cover_enabled`, migration 0029), then calls `accept_cover` as N. A setup assertion checks that the visit afterwards has `covered_by = N` and `responsible_user_id` of team B unchanged, so the test fails loudly if `accept_cover` ever stops producing that state. Probe #2488 still seeds by `update` (red-reproduction only); the feature branch replaces that seed. PLANNED, not yet written.
- **pgTAP 111:** behaviour not changed (it tests the old model and stays valid as such); the new cases sit in their own file. Per `aia` 169, 111 gets one header comment line saying it seeds the pre-0029 state (`responsible_user_id` set on a covered visit), so no reader takes it as proof for the cover path. Comment only, no assertion changed.
- **e2e / staging-smoke:** no user flow changes while cover is off, so no new smoke path is proposed. If the brief adds a visible line in the cover act (§4 Q2), that line needs its own e2e at 390 px and a smoke path, and cover would have to be switched on in a staging test organisation first (a `po` decision).

## 4. Questions for the brief

1. `po`: cut as one small package (§2.1–2.5, database only, estimate 2–3 hourly runs including CI; **estimate**), or together with the cover act UI?
2. `po` / `uxa` / `clinical`: should the cover act show the covering nurse her own overlap before she accepts (a notice, never a refusal until the Clinical Owner decides)? `aia` 169 (AUT-376) proposes, if a notice is chosen: the overlap line on the cover offer in the list, from the same `visit_held_by` predicate, before the tap; no confirmation dialog, no filtering. `eng`: technically fine (one more boolean per offer row from the predicate, no new query path); it is UI scope, so it belongs to a second cut or an explicit widening, not to the database-only cut.
3. `clinical` (via `po`, D-27): refusal or notice for overlapping covers stays UNKNOWN; the draft builds only the fact.
4. `po`: is `plan3_other_team_busy` in scope (it changes PLAN3 proposals for a nurse who covers elsewhere) or a separate line? `eng` recommends in scope: otherwise PLAN3 and the hand path would still read «busy» two ways.

## 5. Answers to ENGINEERING EXCELLENCE 2

- Steps that disappear: none for carers; the planner stops having to know who covers where.
- Double documentation: none added.
- Earlier help: one shared «busy» reading is the base for any later availability view across teams.
- Mobile: no change.
- Operate and grow: one predicate plus a catalogue test makes the next reader of «busy» visible in CI instead of in a hazard log.
- Distinguishing idea: cross-team cover with an honest busy picture is something agency pools usually lack; it only holds if every reader agrees.

AI label: no model; fixed rules on synthetic data.
