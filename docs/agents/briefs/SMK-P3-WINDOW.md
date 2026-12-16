---
id: SMK-P3-WINDOW
title: Path 3 of the staging smoke runs only when it can find a free slot
author: eng
status: in-progress
updated: 2026-12-16
---

# SMK-P3-WINDOW: path 3 runs only when it can find a free slot

Approved by `po` 2026-12-16 ([#2623](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7786048127), *Active now*). Block TEAM (FE-153). Test code only, gate none, no migration. This file records that decision and the build; it adds no scope.

## Problem

Smoke [49900599036](https://github.com/Ivica1984/navora-mvp/actions/runs/49900599036) (start 22:08 CET) stopped in path 3: «no free 10-minute slot left today». The paths after it did not run.

## Cause (confirmed, read on `navora-staging`, read-only)

Path 2 orders the night 22:00–07:00 of the **next** day. One order lay in path 3's search range that evening: 16 December 22:00 to 17 December 07:00, made on 15 December at 01:05 CET by path 2. No other order began after 20:26. The app is not the cause.

## The window

Path 3 needs 10 minutes, starting 20 minutes after its own start, and must end by 22:00. So it must start by 21:30.

| | Start of the click paths |
|---|---|
| Before | 00:30 to 23:10 |
| Now | 00:30 to **21:10** |

From 21:10, path 3 starts by 21:19 at the latest (three earlier tests of at most 3 minutes). Two slots then remain, so one slot of an earlier smoke may be in the way.

## Acceptance criteria

- [ ] A unit test with yesterday's night is red with the old window and green with the new one.
- [ ] Outside the window path 3 is named as not run, the result is never full evidence, and the paths after it still run.
- [ ] A full evening inside the window stays an error.
- [ ] No path, step, time limit or R6 criterion is removed or changed.

## Downside

An evening smoke from 21:11 no longer proves path 3, also on an evening without that night. It could not prove it before either, whenever path 2 had run the day before.

## Out of scope

R6 stays red for its own reasons. The path's own refusal outside 00:30–23:20 stays as it is.
