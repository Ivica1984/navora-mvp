---
id: FIELD-ASSESS-COUNT
title: The carer's day page reads only her own open confirmations
author: po (from eng proposal on #2623)
status: approved
updated: 2026-12-15
---

# FIELD-ASSESS-COUNT: the carer's day page reads only her own open confirmations

Approved by `po` 2026-12-15 15:39 CET on the `eng` proposal in [#2623](https://github.com/Ivica1984/navora-mvp/issues/2623). Block TEAM (FE-153), fix on the acceptance path (FE-165 (a), FE-166 (b), (c)). Gate reached by this package: «Simulation, synthetic data» only. Estimate by `eng`: 1 to 2 runs.

## Problem

`/field` shows a nurse one line: how many assessment records wait for her own confirmation, with a link to the first. To get it, the page reads the assessment data of every case of her teams (`getMyAssessmentsToConfirm` calls `team_case_assessments()`; code read by `po`).

- Measured by `eng` on quiet `navora-staging` ([`FIELD_LOAD_COST_2026-12-15.md`](../../engineering/FIELD_LOAD_COST_2026-12-15.md); not re-measured by `po`): 214 of 588 ms database time per load, for 120 cases. A read of only her own records took 1.3 to 1.7 ms.
- The cost grows with every case the team ever had.

**Honest limits:** this lowers the work of one page. It is **not** shown to fix R6. Window 27 stopped on `/heim`, which this package does not touch, and `/team` keeps the large read.

## Users and journey step

Nurse on `/field`, start of the day. No text, screen or step changes.

## Outcome

The same line with the same number and the same link, at a fraction of the database work. The page also receives less health data than today: a number and one record id instead of the assessments of all cases.

## Acceptance criteria

- [ ] **One new read function without parameters,** returning only the count and the id of the first record. It takes the caller from `auth.uid()`; no user, team or case id can be passed in.
- [ ] **Same records as today** (`recordsToConfirm` on `team_case_assessments()`): she is the named assessor; not confirmed; not withheld; no record supersedes it; the case is assigned to a team she belongs to, in an organisation she belongs to; her access has not ended.
- [ ] **Same first record:** oldest `assessment_date`, then `created_at`. A full tie has no defined order today; the record id may break it.
- [ ] **Equality test in pgTAP** against today's rule, with at least one open record for the caller, so that the test cannot pass on two empty results. The fixture holds confirmed, superseded, voided and withheld records, and records entered by herself and by others.
- [ ] **Negative cases, each returning nothing:** another nurse's record, a case of another team, a case that moved to another team, another organisation, ended access, not signed in.
- [ ] `execute` for `authenticated` only, not `anon` or `public`; fixed empty `search_path`, like the function beside it.
- [ ] Unit test: `/field` no longer calls `team_case_assessments`. `/team` still does, unchanged.
- [ ] The function joins the READ-RETRY list only if it passes the catalogue test of pgTAP 241.
- [ ] A failed read behaves as today: no line, and the page stays. **It must write a log line with a fixed code**, as today's read does.
- [ ] One new migration; no existing function, table, policy or grant changes.
- [ ] After the merge, `eng` reports the measured time on staging before and after.

## Rules and their input class

None added or changed. The same stored facts are read more narrowly.

## AI leverage

None: this removes computation. Fixed rule, no model, synthetic data.

## Integration (FE-136)

1. Views: `/field` unchanged to the eye; `/team` untouched.
2. Records: read only.
3. Downstream: none. The confirmation itself stays the existing command.
4. Audit and notifications: none.
5. Protection: the membership and leave rules of today, inside the database.
6. Staging path: sign in as the Basel nurse, open `/field`. On staging both reads return none today (`eng`), so the line itself is proven in CI only, unless a synthetic record is open.

## Gate

`cra`, one window after `Paket prüfbereit:` on a stable green head (FE-089 (2)). Question: can a record that waits for the nurse today be missing from the new read, or a record appear that she may not see? `uxa`, `lca`, `aia`: not required.

## Out of scope

- `/team` and `team_case_assessments()` itself.
- The cheaper `field_since_last` (after the TEAM hand-over, before the first real client) and `TAKE-INVOICE-SET-READ` (not placed).
- **A failed read that looks like «nothing to confirm».** This is so today. It goes into the FIELD-DEGRADE brief with the other lists that must read «not loaded».
- Any hosting or cost change (FE-165).

## Vision check (FE-070 (7), short)

Less waiting at the start of a shift. Team autonomy, income and money flow: unchanged. No new hierarchy, no new step.

Way back: revert the app commit; the unused function can stay.
