---
id: SMK-HOST-LAG
title: A late pg_cron start makes a host minute bad
author: eng
status: in-progress
updated: 2026-12-15
---

# SMK-HOST-LAG: a late pg_cron start makes a host minute bad

Placed by `po` 2026-12-15 07:42 CET ([#2623](https://github.com/Ivica1984/navora-mvp/issues/2623), decision 3; *Active now* (4)), after VISIT-STEP-RECHECK. Block TEAM (FE-153). Test instrument, gate none. This file only records that decision and the build; it adds no scope.

## Problem

The start rule of SMK-HOST-READY ignored late starts. R6 windows 13 and 14 passed it with jobs that started up to 9.6 s and 9.0 s late and then succeeded. `host-after` said «0 of 28 minutes bad» for window 15, because the stall minute came right after the paths.

## Acceptance criteria

- [ ] A minute is clean only if both jobs also start within 2 s of the minute. `host-ready` and `host-after` use the same rule.
- [ ] `host-after` reads once more after 2 minutes (absorbs `SMK-HOST-AFTER-RETRY`). Log only.
- [ ] One log-only timing line per `openShift` in the staging smoke.
- [ ] `host-not-ready` stays never green and no window. No path, assertion or R6 criterion changes.
- [ ] One week after the merge, `eng` reports the real share of unready starts.

## Design choices (`eng`)

- `host-after` always reads twice, also when the first read worked. Only the later read can see the minute in which the paths ended and the next one. These two minutes are reported apart from the minutes of the paths.
- If the second read fails, the first stands. A minute that had not ended when it was read is «unreadable», never «not bad».
- The timing line sits in a wrapper inside the smoke spec, so the shared `e2e` helper is unchanged. A failed open is timed too.
- Same query, same secret, same two jobs.

## Known limits

- The 2 s were chosen on the same 72 h they were tested on. On those data about one start in five ends as `host-not-ready` (estimate).
- It chooses a better start. It cannot keep a stall out of the paths, and it would not have stopped windows 15 and 17.

AI label: fixed, checkable rule on infrastructure data; no model. Way back: revert the commit.
