---
id: SMK-ORDER
title: The care paths run before the home month path in the staging smoke
author: eng
status: in-progress
updated: 2026-12-15
---

# SMK-ORDER: the care paths run before the home month path

Approved by `po` 2026-12-15 17:39 CET ([#2623](https://github.com/Ivica1984/navora-mvp/issues/2623), *Active now* (4)). Block TEAM (FE-153). Test instrument, gate none. This file records that decision and the build; it adds no scope.

## Problem

The staging smoke runs its paths in series. Path 18 (a home takes over a month plan and removes it shift by shift) took 6.6 to 8.4 minutes right before the care paths 23 to 26. Paths 24 to 26 therefore rarely got a run on the weak staging host.

## The order

| | Order |
|---|---|
| Before | sign-in check, 1 to 17, 18, 22, 19, 20, 21, **23, 24, 25, 26** |
| Now | sign-in check, 1 to 17, **23, 24, 25, 26**, 18, 22, 19, 20, 21 |

## Acceptance criteria

- [ ] Only the order changes: no path, step, assertion, time limit or R6 criterion. `full=yes` still needs every path green in one run.
- [ ] Paths 19 to 21 stay last.
- [ ] The shared data, days and accounts are written down before the change (below). No path depends on the old order.
- [ ] Day windows, path selection and verdict name the same paths as before, with a test.
- [ ] The downside is stated (below).

## What the moved paths share (read in the code before the change)

Only pairs of one care path (23 to 26) and one home path (18, 22, 19, 20, 21) change places. Paths 1 to 17 still run before all of them, and the order inside each group is the same.

| | Care paths 23 to 26 | Home paths 18, 22, 19 to 21 |
|---|---|---|
| Writing accounts | Operations and care assistant of Testorganisation S, Basel nurse | home lead (`kunde`), three station accounts |
| Only reading | `kunde` opens `/intake` once and must see no form (path 23); nurse of another team | - |
| Pages | `/intake`, `/team`, `/team/tagesplan`, `/field` | `/heim` only |
| Days | today and the next 2 to 12 days | 1700 days and more ahead; path 22 also reads the home's next 14 days |
| Written data | own new case per path, visits, absences, proposals of Testteam Basel | shifts, stored proposals, accesses and one absence of Testheim Rhein |
| Left behind | closed case, cancelled visit | stored proposals; path 18 removes its shifts, path 21 the accesses and the absence |

- **No shared written data.** `kunde` is the only shared account, and the care paths only read with it.
- **What the care paths need from earlier paths** comes from paths 1 to 9: the nurse's takes of today and of the next days. They still run first, and each care path reads her day before it chooses a time.
- **Nearer to path 3.** The care paths now start 8.6 to 10.6 minutes earlier (nine smokes of 14 and 15 December). Their planned times still avoid the nurse's takes. Their times set back for the simulation already overlapped path 3's before, and path 23 passed that way.
- **Day windows:** unchanged. They were set for the later start, so their margin only grew.

## Downside

The paths still run in series. A red care path now leaves 18, 22 and 19 to 21 unrun. Before, a red path 18 left the care paths unrun.

## Known limits

- It is a better order for evidence, not a fix of R6. Windows 24 and 26 stopped after about four minutes, long before either group.
- Whether the care paths pass more often without path 18 before them is UNKNOWN until a window has run.

AI label: no model; test order on synthetic data. Way back: revert the commit.
