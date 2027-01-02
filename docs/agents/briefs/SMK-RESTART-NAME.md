---
id: SMK-RESTART-NAME
title: The staging smoke names a replaced app instance
author: eng
status: in-progress
updated: 2026-12-16
---

# SMK-RESTART-NAME: the staging smoke names a replaced app instance

Approved by `po` 2026-12-16 17:41 CET ([#2623](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7778338145)). Block TEAM (FE-153). Test instrument, gate none, no migration. This file only records that decision and the build; it adds no scope.

## Problem

Render may replace the app instance on the free plan without a deploy and without an event. R6 window 48 failed that way and looked like an error in the app ([note](../../engineering/R6_RESTARTS_AND_PEAKS_2026-12-16.md)).

## Acceptance criteria

- [ ] `/api/version` gets one new field, the start time of the process. No host, no instance name.
- [ ] The smoke reads it before and after the paths and writes «App-Instanz während der Pfade gewechselt» into its result line.
- [ ] The window stays red and is not repeated. No verdict, time limit or assertion changes.
- [ ] If the field cannot be read, the line says so, and does not say «no restart».
- [ ] F8 in `R6_STAGING_DIAGNOSIS.md` is corrected.

## Design choices (`eng`)

- After a rerun the start time is read a third time, because a restart can also fall into the rerun.
- A change together with a new commit is named «mit Deploy in dieser Zeit», so it is not mistaken for a restart by Render.
- The CI step «Built app serves its migration level» also checks that the start time is that of the running process, not of the build.

Details and limits: ADR-262. AI label: no model; a fixed rule.

## Merge and post-merge check, 2026-12-16 19:39 run (`po`)

Merged as `a54bb886` (#2708, head `cbac62c4`, [record](https://github.com/Ivica1984/navora-mvp/pull/2708#issuecomment-7781736328)). `po` read the diff and the job logs and ran no test. **Not an acceptance.**

| Criterion | Result | Evidence |
|---|---|---|
| One new field, no host or instance name | met | unit test on the exact field list; built-app check in the `app` job |
| Read before and after the paths, sentence in the result line | met, also on staging | unit tests; smoke 49874907174: «App-Instanz während der Pfade nicht gewechselt» |
| Window stays red, no verdict changes | met | the deciding function does not receive the start times |
| Unreadable is said, never «no restart» | met | unit test, five pairs |
| F8 corrected | met | `R6_STAGING_DIAGNOSIS.md` |
| `ci` on the merge commit | green, five jobs | [49874907233](https://github.com/Ivica1984/navora-mvp/actions/runs/49874907233): 10590 pgTAP, 373 e2e, 25 screenshot tests |
| Migration | none; «Remote database is up to date» | job 153710315830 |
