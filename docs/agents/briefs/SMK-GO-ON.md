---
id: SMK-GO-ON
title: The staging smoke goes on after a red path; the run stays red
author: po (named 2026-12-17 21:39 from the list of eng; contract 2026-12-18 13:39)
status: approved
updated: 2026-12-18
---

# SMK-GO-ON — the staging smoke goes on after a red path

Approved by `po` in the run of 2026-12-18 13:39 CET. Block TEAM (FE-153). Test instrument only; no product code; no gate. It costs no money (FE-165, FE-169). **Build may start now. Merge not before the end of the SMK-MORNING trial (2026-12-21 09:39),** so that the three days of the trial run with the same smoke and stay comparable.

## Problem

`tests/staging-smoke/founder-click-paths.spec.ts` runs in serial mode (`test.describe.configure({ mode: "serial" })`): the first red path stops every later path. Of 81 windows none met R6, and most of them showed only one fault: in windows 79 and 81 path 23 was red and 8 or 9 paths did not run. Each fault costs one more window, that is one more morning of the trial. Paths that have never run on staging (for example the steps of PAUSE-MOVE and PAUSE-MOVE-F1, journal 2026-12-17 17:42) stay unseen for days.

## Users and journey step

No product user. The evidence that a team on staging can run its flow (TEAM hand-over, R6) is the user; the founder reads it.

## Outcome

One window shows every fault of the paths that can run, not only the first. A red window stays red; R6 does not get easier.

## Acceptance criteria

- [ ] After a red path the smoke goes on with every later path that does not need data of a path that failed or did not run. A path that needs such data is reported «not run, because path N failed», by name, and counts as not green.
- [ ] `eng` lists in the ready report, per path, which earlier paths it depends on (read in the code, not guessed). A path whose dependence is unclear counts as dependent.
- [ ] The run result stays red if any path is red or did not run. `full=yes` stays possible only when every path ran and is green (SMK-WINDOW, `scripts/staging-smoke-daily.mjs`). No path is removed or skipped that runs today; no assertion, time limit of a path, R6 rule, SMK-MORNING hour, `ci`, `staging` job or `ci-repeat` changes.
- [ ] The job's total time limit (`timeout-minutes` of the click-path job) does not grow. If the paths left cannot finish in it, the job ends red at the limit and names the paths that did not run.
- [ ] Each path still cleans up after itself as today, also when an earlier path was red; a red path does not leave data that make a later path green by mistake.
- [ ] Unit cases: (1) path A red, path B independent → B runs and its result is reported; (2) path A red, path C depends on A → C «not run, because path A failed»; (3) all green → result and `full=yes` as today; (4) one red → run red and `full=no`.
- [ ] The ready report names the first staging window after the merge in which more than one fault was reported, or says that none has run yet.

## Rules and their input class

None. Fixed rules in test code.

## AI leverage

None. AI label: no model; a fixed rule in test code.

## Integration (FE-136)

Views, records, rights: unchanged. No migration. Way back: revert the commit.

## Out of scope

- Why the staging database stands still (UNKNOWN, a finding).
- Cleaning old data on staging (split takes of path 9 and others).
- Any change of R6 or of the trial's count.

## Constraints and references

SMK-MORNING ([brief](SMK-MORNING.md)), SMK-WINDOW, SMK-SPLIT-BUSY ([brief](SMK-SPLIT-BUSY.md)), R6 in `NEXT_CAPABILITY.md`. Synthetic data only.

## Gate

None (test instrument). `po` checks in the diff that no check becomes weaker.

## Open questions for engineering

- If the job runs longer after a red path, does it reach the end of the SMK-MORNING hours (13:00)? Name it in the ready report; the hours do not change.

## Vision check (FE-070 (7), short)

No step, role or approval is added for a team. It makes the evidence of the team flow on staging faster to get.
