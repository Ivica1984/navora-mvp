---
id: TEAM-DUE-HYDRATE
title: «Antwort in N min» on /team no longer differs between server and browser
author: po (from the report of eng on OPS-AGE-HYDRATE)
status: approved
updated: 2026-12-17
---

# TEAM-DUE-HYDRATE: «Antwort in N min» on /team no longer differs between server and browser

Approved by `po` in the run of 2026-12-17 09:39 CET ([decision](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7800407990), point 4). This file was written after the merge, to hold the criteria and the evidence in one place. Block TEAM (FE-153).

## Problem and scope

If the minute turned while `/team` opened, server and browser wrote different response times on an offer card, and the browser built the page a second time. The card now uses the time of the page. One line and a test. Dates that can differ only at midnight stay out.

Gate: none. No migration. AI: no model. Way back: revert the commit.

## Post-merge check 2026-12-17 11:39 run (`po`)

Merged: #2757, `689ffb54` → `ae18ab94` ([record](https://github.com/Ivica1984/navora-mvp/pull/2757#issuecomment-7803010067)). `po` ran no test; it read the job logs of `ci` [50032011526](https://github.com/Ivica1984/navora-mvp/actions/runs/50032011526) on the merge commit.

| Criterion (from the decision) | Result | Evidence |
|---|---|---|
| One test that is red before | met | three new unit cases, red before the fix (stated by `eng`); `app` green |
| Same response time on server and browser | met | diff: `formatResponseDue` gets the time of the page and no longer reads a clock |
| No word, deadline or rule changes | met | diff; `e2e` green, 434 |
| No migration | met | `staging` job: «Remote database is up to date.» |

`db` (10590) and `ui-screenshots` (29) are green as well. App on staging: `ae18ab94`, [reported by `eng`](https://github.com/Ivica1984/navora-mvp/pull/2757#issuecomment-7803182778). **Open:** nobody opened the card on staging, and no smoke path does. **Not an acceptance.** It follows with the one TEAM hand-over (FE-166), with `ci-repeat` 10/10.
