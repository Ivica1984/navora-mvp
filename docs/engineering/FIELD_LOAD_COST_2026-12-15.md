# What one `/field` load costs, and the one change that saves most (`eng`, 2026-12-15)

Answer to the order of `po` on [#2623](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7737277039) (14:39 run). Measurement only: no code, no migration, nothing written on `navora-staging`. Synthetic data only.

## Answer

**Replace `team_case_assessments()` on `/field` with a read of only the nurse's own open confirmations.** It saves about 213 of 588 ms measured database time per load (36 %). The page reads the assessment data of all 120 cases of the team and uses it for one line: how many records wait for her confirmation, and a link to the first.

`field_since_last` is second (about 40 ms saved today), `TAKE-INVOICE-SET-READ` third (about 9 ms).

## How it was measured

- `navora-staging`, 2026-12-15 14:18 to 14:21 UTC, host quiet, no click path running. Read-only transactions as the synthetic nurse `pflegebs.test`, her day: 42 cards, 27 of them with a case. `jit` is off there.
- Each read ran twice in one session; the table shows the second (warm) run.

| Read on `/field` | ms | Rows |
|---|---|---|
| **`team_case_assessments`** | **214** | 120 |
| `field_since_last` | 134 | 55 |
| `team_visit_alerts` | 66 | 49 |
| `field_reports` | 60 | 32 |
| `field_visits` | 33 | 42 |
| `my_take_invoice_state`, 12 calls | 28 | 10 |
| ten others together | 53 | |
| **Sum** | **588** | |

**Not in the sum:** `my_signals` (it writes, so it could not run read-only; its cost on a quiet host is UNKNOWN) and a few small reads.

## Candidate 1: her open confirmations only (`FIELD-ASSESS-COUNT`)

| | Today | Narrow read |
|---|---|---|
| Staging, 4 runs each | 214 to 226 ms | 1.3 to 1.7 ms |
| Grows with | every case the team ever had (120, of which 57 closed) | her own records |

**Same answer:**
- Staging: both return 0 records, so that comparison alone proves little.
- Local fixture with 40 records (confirmed, superseded, voided, entered by herself or by others): same records in the same order for two nurses (15 and 3 records) and none for a stranger. After the nurse's access ended, both return none.

**Shape:** one new `security definer`, `stable` function without parameters. It takes the caller from `auth.uid()`, keeps the organisation, team and LEAVE1 rules of today, and returns the count and the first id. `/team` keeps `team_case_assessments()`, because it shows all of it. One new migration; no existing function changes. The function joins the READ-RETRY list. Way back: revert the app commit.

**Tests it needs:** pgTAP equality against today's rule with the fixture above, negative cases (other team, other organisation, ended access), and a unit test that `/field` no longer calls `team_case_assessments`.

**Estimate:** 1 to 2 runs. Gate: `cra`, if `po` wants one for a new read function.

## Candidate 2: `field_since_last` with the same result

Two separate costs:

1. **Today on staging.** For each card the database checks the team on every row of `care_plan_items` (three times) and `visit_plan_changes`, and only then looks for the patient: 5143 team checks for 27 cards. Reading the caller's teams once takes the body of `private.handover_entries` from 69–99 ms to 28–34 ms. The rows are identical (54 rows, same checksum).
2. **Later, with real clients.** The cost grows with past visits × visits of the day. Staging does not show this, because its cases have 1 to 3 completed visits. Local figures, 24 visits on the day:

| Past visits of the client | Today | Rewritten |
|---|---|---|
| 3 | 37 ms | 36 ms |
| 500 | 785 ms | 70 ms |

A client with several visits a day reaches 500 in a few months. The rewrite looks for ended colleagues once per case instead of once per visit, and stops at the nurse's latest own visit.

**Same answer locally:** 0 differing rows over five fixtures (up to 4868 rows, with and without an ended colleague). With the rewrite installed, pgTAP 033, 042, 067, 075, 095, 157, 235, 236 and 241 pass. All other files were not run.

**Limits:** it changes two existing functions behind the handover list, so it needs an equality test and the `cra` gate. If the nurse has never visited the client, the second part saves less. **Estimate:** 2 to 3 runs.

## Candidate 3: `TAKE-INVOICE-SET-READ`

12 calls take 28 ms, one set read takes 19 ms. The database saving is small. It also removes 11 requests per load; what that saves was not measured.

## What this does not promise

- It does not prove that R6 turns green. On a stalled host even reads that normally take 35 ms take seconds. Less work makes a stall less likely to hit the 8 s limit; by how much is UNKNOWN.
- My first assumption, that long case histories slow staging down, was wrong. The staging data refuted it.

## Window 26

Smoke [49554259136](https://github.com/Ivica1984/navora-mvp/actions/runs/49554259136), job 152592905440, started for `2305abb1`; Render served `809a9e1d` before and after. 3 passed, path 3 ✘ at the reload after «Losfahren», 22 not run, `full=no`. Host: 1 of 4 minutes bad (14:11 UTC).

- **`db.no_answer` lines: 0** (Render app log, 13:46 to 14:18 UTC). READ-RETRY did not have to act.
- **`57014`: 9 lines** from 14:11:19 to 14:12:21. The first four came from a `/team` load (billing preview, assessments, signals, alerts). The last five name signals, `field_since_last` (three times) and `field_visits`. Cause B.
- `team_case_assessments` is one of the reads that ran into the limit on `/team`. Candidate 1 does not change `/team`.

## After the merge of candidate 1 (added 2026-12-15, 19:11 CET)

`navora-staging`, 18:11 UTC, after 19 clean minutes and with no click path running. Read-only, same nurse, 43 cards; rounds 2 and 3 of one session.

| Read | ms |
|---|---|
| `team_case_assessments` (replaced on `/field`) | 217 |
| **`my_assessments_to_confirm`** (new) | **2** |
| `field_since_last` (now the largest) | 132 to 135 |

The saving is about 215 ms, as predicted. About 373 of 588 ms should remain; this is calculated, the whole page was not measured again. It is database time, not the waiting time in the browser. Both reads find no open record for her on staging. No effect on R6 can be read from this.

## Status
- IMPLEMENTED: candidate 1 (`FIELD-ASSESS-COUNT`, #2645), on `recovery/main` and staging, not accepted.
- PLANNED: candidate 2, after the TEAM hand-over.
- OPEN: order and gate; R6.
- UNKNOWN: quiet cost of `my_signals`; effect on R6.

AI label: no model; measurements and fixed rules.
