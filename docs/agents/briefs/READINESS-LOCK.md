---
id: READINESS-LOCK
title: An intake edit that empties a readiness entry of a reopened case and a move of one of its visits no longer both commit; the move waits and is refused, or the edit sees the moved visit
author: eng (contract draft, scheduled run 2026-12-21 12:10); approved by po 2026-12-21 12:39
status: approved
updated: 2026-12-21
---

# READINESS-LOCK

**Approved by `po` in the scheduled run of 2026-12-21 12:39 CET, with the amendments J1 to J4 below.** Block TEAM (FE-153). Placed by `po` on 2026-12-21 09:39 as the package after SIGNAL-RETRY-FOCUS (merged 12:44 as `9220dd09`). The text below is the draft of `eng` from [`contract-drafts/READINESS-LOCK.md`](../../engineering/contract-drafts/READINESS-LOCK.md) (merged with #2889 as `e4fb9d95`), copied word for word without its front matter; where an amendment and the draft differ, the amendment holds. One migration (whole functions from STAB-1 sources), no new route, no new right, no new words. AI label: no model; fixed rules on synthetic data.

## PO amendments (2026-12-21 12:39)

- **J1 (open point 1): approved; build may start now; gap 2 stays out.** SIGNAL-RETRY-FOCUS is merged, so this is the one package in build (README rule 12). Value: a visit can no longer stand on a day that the readiness rule of PAUSE-MOVE-F2 refuses, without anyone being told; patient safety is the precondition of the value order and no step is added for a carer. Gap 2 (what a lost readiness entry means for visits already planned, CGR-409 core, AUT-418) is a clinical rule (H-08, D-27): `po` does not decide it, and neither does this package. The ready report says in one line that CGR-409 stays open for gap 2.
- **J2 (open point 2): gates `aia` and `cra`, with the questions of the draft; no `uxa` gate** (no words, no view, no focus). The `cra` question is limited to whether closing gap 1 without gap 2 needs a statement in the ready report or on screen; any answer that asks for a rule about planned visits becomes a named follow-up for the Clinical Owner, not a merge condition. `aia` answers on the lock order, including the pre-read refinement of scope 2.
- **J3 (open point 3): the red probe of case 4 and 4b may be pushed as an unmerged draft probe branch** (`probe/readiness-lock-red`, «do not merge»), as in earlier packages. No feature code before this brief is on `recovery/main` or linked from the PO PR.
- **J4 (residual list):** fixed at the acceptance criteria below and J1 to J3. The pre-read in `update_case_intake` (scope 2) is in scope: it keeps a caller of another organisation from holding a foreign exclusive lock. Findings after the gate window go to named follow-ups, except a documented substantial safety, privacy or function defect in the agreed flow (BK BUILD PHASE 3). The ready report names the migration number, the `staging` job that will apply it after the merge, and that the race cannot be caused on staging (no fault switch).

---

# READINESS-LOCK: contract draft of `eng`

**Why `eng` writes this draft:** *Active now* (`po`, 2026-12-21 09:39, merged as `6816ccbe`) orders «SIGNAL-RETRY-FOCUS (build now; gate `uxa`) … → READINESS-LOCK (ADR-285 draft on `recovery/main`; contract by `eng`, approval by `po`)». SIGNAL-RETRY-FOCUS is reported ready (#2887, head `b4ba7f72`, all six check runs `success`) and waits only for its gate and `po`, so this run prepares the next package (EACH RUN D). This file is the contract proposal; `po` copies an approved text into `docs/agents/briefs/READINESS-LOCK.md`. The technical design is ADR-285 in `docs/engineering/DECISIONS.md` with its three amendments (answers to `aia` reviews 205 to 207, AUT-422 to AUT-424); this draft does not repeat its reasoning, it turns it into scope, tests and gates. Nothing here is a new rule. No feature code, no branch, no probe was made in this run.

Block TEAM (FE-153). One migration (whole functions from STAB-1 sources), no new route, no new right, no new words. AI label: no model; fixed rules on synthetic data.

## Problem (IMPLEMENTED code on `recovery/main` `bfb080d0`, read by `eng`)

A reopened case (`reopened_at is not null`) that is not ready (`private.case_readiness` names a missing entry) refuses a move of its visits to a refused day (PAUSE-MOVE-F2, `case_not_ready`). The readiness entries are written only by `private.apply_case_facts` (one `update public.cases`, 0017; body text-patched by 0055, so its current definition is in no migration file), called by:

| Caller | Case | Lock today before `apply_case_facts` |
|---|---|---|
| `public.update_case_intake` (0018 l. 56) | any case of her organisation | `cases` row `for update` (l. 79), **taken before** the intake-role check (l. 80) |
| `public.link_returning_referral`, resume branch (0088 l. 36) | the returning client's earlier case | `partner_requests` row `for update`, then `cases` row `for update` filtered by organisation (l. 73) |
| `public.link_returning_referral`, new-case branch; `convert_partner_request` (0013 l. 292) | a case created in the same command | none needed (a new case has no visits and is not reopened) |

`public.reschedule_visit` takes only the shared `private.lock_case_pause(case, false)` and reads readiness and pause without the case row. No readiness writer takes `lock_case_pause`. So (ADR-281 case 4, printed today as `emptied | stored` by `scripts/db-concurrency/pause-move-f2.sh` l. 137): intake empties an entry (uncommitted), she moves a visit to a day after the pause end, the move reads the old «ready» snapshot, both commit, and the visit stands on a day that the rule refuses. A **new** visit is not affected: `plan_visit` and `generate_case_plan` take the case row `for update` before their insert, and the insert guard then reads readiness in a fresh statement (ADR-285 amendment 2026-12-20 21:20, reading; proven green by case 5 below). Take visits have `case_id = null` and never meet the rule.

`authenticated` has no `UPDATE` on `public.cases` (revoked in 0003 l. 186, never granted again; only column `SELECT` grants since), so the RPCs above are the only writers.

## User flow and benefit

Intake or admin edits the facts of a reopened case on the case page and removes an entry (for example the insurer); at the same moment a team member moves a planned visit of that case on `/team`. **Today:** both are stored; the visit stands on a day that the readiness rule refuses, and nothing says so. **After the package:** one waits for the other (milliseconds): either the move comes second and is refused with today's words of `case_not_ready`, or the move comes first and the edit sees the moved visit like any other planned visit (what the edit then *says* about planned visits is gap 2, not here). No step is added; no new words; nothing visible changes except that the impossible state can no longer arise.

## Scope

1. **Sources first (TESTS 6).** Add `public.update_case_intake` and `public.link_returning_referral` to the STAB-1 source set (`supabase/schema/functions/`, `MANIFEST.json`) by `node scripts/fn-source.mjs dump` against the CI database after all migrations, in a **first commit with no change** to their bodies (`fn-source check` green). `private.apply_case_facts` is added the same way for the record (it is not changed). Never copied from 0018, 0034 or 0088: 0055 rewrote function bodies by `regexp_replace` on `pg_get_functiondef`.
2. **`update_case_intake`** (whole file): `begin_command` → **unlocked** read of `cases` by `p_case_id` with `private.is_intake_role(organization_id)` → `rejected` if absent or not her organisation → `private.lock_case_pause(p_case_id, true)` → the existing `select … for update` and role check unchanged (re-check) → rest unchanged. *Refinement found in this run, not in ADR-285:* today the row lock is taken before the role check; the pre-read keeps a caller of organisation A from holding B's **exclusive** pause lock until her command ends (same reasoning as AUT-424 for `link_returning_referral`). Answers unchanged in every branch.
3. **`link_returning_referral`** (whole file), resume path only, the shape of `extend_pause` and `close_case` (ADR-285 amendments 03:20 and 09:20): `begin_command` → `partner_requests` row `for update` and intake check (unchanged) → unlocked read of `cases` by `p_case_id` and `req.organization_id` → `not_linkable` if absent → `lock_case_pause(p_case_id, true)` → the existing `for update` read (re-check, unchanged answers). The new-case branch takes no pause lock.
4. **`private.lock_case_pause`**: body unchanged; the body comment and the `comment on function` say «the first lock on the case (before the case row, its visit rows and any person lock)» instead of «first lock of its command» / «before any row or person lock», and name the two new exclusive callers.
5. `private.apply_case_facts`, `mark_needs_assessment_done`, the insert guard and `reschedule_visit` do not change. `security definer`, `search_path ''`, grants, revokes, `begin_command`/`end_command`, `change_log` and audit calls of both changed functions stay as in their dumped source; the PR shows the diff against the dumped definition.
6. One migration (next free number, `…_readiness_lock.sql`) from `node scripts/fn-source.mjs migration …` (whole `create or replace`, `comment on`, `revoke`; idempotent, re-runnable; no data change, no new table, no RLS policy change). Way back: one migration with the previous whole files; the lock only adds waiting, it never changes an answer.

## Non-goals

- **Gap 2** (visits planned while the case was ready stay planned and unmarked after an edit empties an entry; CGR-409 core, AUT-418): what a lost readiness entry *means* for care already planned is a clinical rule (H-08), OPEN for `clinical` and `lca`; options (i) to (iii) of ADR-285 stay unchosen. Nothing of it is built here, and this package does not claim to close CGR-409.
- No change to new-visit planning, the night run, take visits or the readiness rule itself.
- No new words, no UI change, no new staging fault switch.

## Acceptance criteria

Red first (TESTS 1), on `recovery/main` before the fix:
- [ ] **Case 4 asserted** in `scripts/db-concurrency/pause-move-f2.sh`: the branch that today prints `emptied | stored` becomes `not ok` (both outcomes `emptied | case_not_ready` and «move first, edit second» stay `ok`). The intake edit is driven through `public.update_case_intake` as the intake member (not the raw `update` of l. 106), so the test proves the RPC takes the lock. Shown red on the base on an unmerged probe branch (or the package's first pushes), green after.
- [ ] **Case 4b**, the same race through `link_returning_referral` (resume of a paused reopened case with an empty entry in `p_facts`): red on the base, green after.

New, green after the fix:
- [ ] **Case 5** (new visit × emptying edit, through `plan_visit`): green on the base and after (it proves the reading that the insert path is already safe; it is a regression guard, not a fix).
- [ ] **Deadlock cycles** (two sessions, `40P01` fails the case): `update_case_intake` × `reschedule_visit` of a visit whose person lock the edit's plan trigger (`cases_regenerate_plan` → `generate_case_plan`) takes; `update_case_intake` × `pause_case` on the same case; `link_returning_referral` × `pause_case`.
- [ ] **pgTAP, permission and lock order (one session, deterministic, the technique of `supabase/tests/database/064`, `090`, `148`, `213`):** an intake member of A calls `update_case_intake` with a case id of B → `rejected`, and `pg_locks` holds no `advisory` row of `pg_backend_pid()` with B's `case_pause` key; the same for `link_returning_referral` → `not_linkable`. Positive twins: her own reopened case → the exclusive advisory row is present before commit (so the negative cannot pass vacuously).
- [ ] **pgTAP, kept guards (catalogue):** both functions stay `security definer` with `search_path=''`; `EXECUTE` on them is not granted to `anon`; `private.lock_case_pause` stays revoked from `public`, `anon`, `authenticated`, `service_role`; its comment carries the new text; `authenticated` still has no `UPDATE` privilege on `public.cases`.
- [ ] **Answers unchanged:** the existing pgTAP and e2e cases of intake edit, returning referral, pause, close and move stay green unchanged (`ok`, `duplicate`, `rejected`, `not_linkable`, the reason rule for funding facts, `change_log` row).
- [ ] `fn-source check` green; the guard test of STAB-1 lists the two new sources.

Stability:
- [ ] `db` and `e2e` green in `ci` on the ready head; the two-session scripts deterministic (each holds the first transaction open with an explicit wait on a marker, no sleep races), so they cannot endanger `ci-repeat` 10/10.

## Race, RLS and migration review (thinking mandate, readings to be proven by the cases above)

- *Lock order after the change:* pause lock (exclusive) → `cases` row → future visit rows → person locks, the same order as `pause_case`, `extend_pause`, `close_case`; `reschedule_visit` takes the shared pause lock first. No caller takes a person or visit lock before the pause lock of the same case. `link_returning_referral` takes the `partner_requests` row first; no holder of the pause lock touches `partner_requests` (0236, 0237, 0238, 0241 read it without a lock), so no cycle in my reading.
- *Duplicate command:* `begin_command` returns `duplicate` before any lock; unchanged.
- *Rejected and `not_linkable`:* return without an exception, so a lock taken before them would stay to commit; the unlocked pre-read makes them return before the pause lock (proved by the pgTAP above).
- *RLS:* no policy, grant or column privilege changes; the functions stay `security definer` with their right checks; the pre-read adds no data to any answer.
- *Idempotency:* `create or replace` of whole files, `comment on`, `revoke` are re-runnable; no `drop`, no data migration; historical migrations untouched.
- *Load:* one extra primary-key read per intake edit and per resume; the exclusive lock is held for the duration of one intake command (milliseconds); moves of other cases are not affected.

## Rules and their input class

No rule is added or changed. The readiness rule (case_readiness, input class *care-context fact recorded by a person*) and the move refusal of PAUSE-MOVE-F2 are enforced as written, now also under concurrency.

## AI leverage

None, with reason: this is a consistency fix of a deterministic rule (Rules step). Remove: a planner never has to find and correct a visit standing on a refused day. AI never decides readiness or planning here.

## Integration (FE-136)

1. Views: unchanged (`/team` move, case page intake edit, returning referral in intake).
2. Shared records: `public.cases`, `public.care_visits`, `public.partner_requests`; no new data.
3. Downstream: the existing plan trigger after an intake edit; unchanged.
4. Notifications and audit: unchanged (`change_log`, `audit_events` as today); no notification yet for gap 2.
5. Database re-checks: the pause lock plus the existing readiness read in `reschedule_visit`.
6. Staging path: none new (the race cannot be caused on staging; no fault switch); the existing smoke paths of move and intake stay green.

## Gates

- **`aia`** (lock order and automation safety; reviews 205 to 207 shaped the design). Questions: (1) Is the pre-read in `update_case_intake` (refinement found in this run) right, or does `aia` accept the risk of the old order? (2) Do the three cycle cases cover every path where a readiness writer and a pause-lock holder meet? (3) Is the night run (`plan_night`, commit per case) still free of the pause lock, as intended?
- **`cra`**: Does closing the race (gap 1) without gap 2 leave a safety statement that must be said in the ready report or on screen? `eng` reads: no new words, the refusal is today's; CGR-409 stays open for gap 2.
- `uxa`: not needed in `eng`'s reading (no words, no view, no focus); `po` decides.

## Views, data and what is missing

- Works afterwards: the move refusal of PAUSE-MOVE-F2 holds under a concurrent intake edit or returning referral.
- Still missing (named, not here): gap 2 (OPEN, `clinical`, `lca`, `po`); ASK-JSON-LIMIT; GUARD-ORDER with AUT-421 and PAGE-GUARD.

## Answers to ENGINEERING EXCELLENCE 2 (short)

Steps that disappear: the manual correction of a visit standing on a refused day. Double input: none. Planning help: the refusal now arrives in the moment of the move, not never. Mobile: no cost. Growth and operation: one more command family on whole-file sources (STAB-1), one more race closed by a proven lock order; three more two-session cases in `db`. Distinguishing idea: rules of readiness that hold under real concurrency, proven by tests that run two people at once.

## Dependencies and estimate

Depends on nothing open (SIGNAL-RETRY-FOCUS touches no database function). Branch `feature/readiness-lock`, one PR. Estimate (labelled as estimate): three hourly runs to a ready report (source dump via CI, red cases, migration, cycle and pgTAP cases), plus CI time. Only after SIGNAL-RETRY-FOCUS is merged and `po` approves (README rule 12, WORKING MODE 7).

## Open for `po`

1. Approve, amend or reject; confirm that gap 2 stays out of this package.
2. Gates: `aia` and `cra` (eng's proposal), `uxa` not needed.
3. Whether the red probe of case 4 may be pushed as an unmerged probe branch before approval (WORKING MODE 7 allows one).
