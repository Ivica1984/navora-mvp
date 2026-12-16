# FIELD-SINCE-FAST: answers to the brief before building

**Author:** `eng`, 2026-12-16 13:30 CET · **Status:** PLANNED, nothing built · **Brief:** [`FIELD-SINCE-FAST.md`](../agents/briefs/FIELD-SINCE-FAST.md)

Read in the code of `3353eb8e`. No database ran in this session, so nothing here is measured. Order in *Active now*: CI-RED-1216 comes first.

## Summary

1. **Two nurses at the same client at the same time is the one case where today's list is not defined.** It can start at either visit. Proposal: take the earlier start, so no entry is lost.
2. **The function in the database is not the one in migration 0033.** Eight later migrations patched its text. The new source must come from the database.
3. **The C4 helper `my_open_teams()` must not be used here.** It answers for the person signed in; these functions also run for the person named in a visit event.

## 1. Every kind of entry the list can show

The test data needs each one at least once.

| Kind | Comes from | Since |
|---|---|---|
| `observation` | observations of other visits | 0033, 0095 |
| `care_plan_added`, `care_plan_retired`, `care_plan_schedule` | care plan | 0033 |
| `visit_moved`, `visit_removed`, `visit_released` | change log of planned visits | 0033, 0046, 0056 |
| `case_pause`, `case_resume`, `case_close`, `case_reopen` | case events | 0033 |
| `visit_cancelled`, `visit_no_show`, `visit_no_show_outcome`, `visit_interrupted`, `visit_interruption_followup` | notes of other visits | 0033, 0054, 0072 |
| `primary_nurse`, `medical_order` | audit trail of the case | 0033 |
| `gp_informed` | doctor informed | 0061 |
| `quality_event` | quality events | 0033 |
| `safety_alert` | safety alerts | 0073 |
| `performer_access_ended` («Zugang beendet») | open report of a colleague who left | 0075 |

That is 22 kinds. `performer_access_ended` is the only one that ignores the start of the period. The case where she has nothing to read (rule set, no entry) also needs a row.

Two filters must stay different: `case_*`, `primary_nurse`, `medical_order`, `gp_informed` and `safety_alert` need the team that holds the case **now**; the others need the team stored on the row.

## 2. Where the order is not defined today

**The start of the period.** `handover_rule` sorts past visits by day and start time only.

- Own last visit: a tie needs two completed visits of hers with this client, same day and same start (or both without a start time). Unlikely, but nothing in the database forbids it.
- Last visits of the team: a tie is normal as soon as two people visit together. The third-last visit can then be either of them, and each has its own start of the period.

**Proposal:** among tied visits, use the one that gives the **earliest** start. Entries are those after the start, so the earliest start contains everything the other choice would show. A tie-break by id would not guarantee that. `rule`, `since_date` and `lookback` are the same for all tied visits.

Consequence for the test: without a tie, rows must be identical to the frozen copy. With a tie, the frozen copy has no fixed answer; the test must show that every entry of every possible choice is in the new list.

**The order of the entries.** It is by time, then by id. `primary_nurse` and `medical_order` build their id from the same audit row, so one change to both would give two entries with the same time and id. I found no command that changes both. Adding `kind` as a third sort key is harmless and closes it, in the reader and in `handover_shown`.

## 3. Traps for the rewrite

| Trap | Rule for the build |
|---|---|
| **Person.** `record_handover_shown()` passes the actor of the event. `my_open_teams()` uses the signed-in user and also applies the end of access, which `user_in_team` does not. | Read the teams from `team_memberships` for `p_user`, once per call. Rows without a team stay out, as today. |
| **Who may see.** The outer reader checks access; the inner functions check membership again. | Keep both. Reading once is a cost change, not a reason to drop the inner check. |
| **Colleague who left.** Today two conditions must hold: she performed the visit, and the open report of that visit is hers. | Collect the performers once per case, check each once, then join on **both**. |
| **What the start of a visit sees.** The functions are `stable`, so they read the state at the start of the calling statement. | Stay `stable`. `volatile` could change what is stored in `handover_shown`. |
| **Two starts at the same time.** No lock and no write in either function; each start writes its own append-only row. | No new lock. No new race found by reading. |
| **Patched text.** Patches in 0046, 0054, 0056, 0061, 0072, 0073, 0075 and 0095. | Take the definition from the database with `scripts/fn-source.mjs`, then ship complete `create or replace` functions. Show the difference in the PR. |

`create or replace` can run twice with the same result. Way back: a new migration with today's definitions, which the first commit stores as the frozen copy.

## 4. For `po`

One decision, with the recommendation above: **on a tie the list starts at the earlier visit.** It can then show more than today by chance would have shown, never less. If you agree, please add it to the brief, so that `cra` reviews it as a decision and not as a side effect.

AI label: no model; fixed rules on synthetic data.
