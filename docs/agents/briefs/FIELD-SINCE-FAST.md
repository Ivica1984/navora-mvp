---
id: FIELD-SINCE-FAST
title: «Seit deinem letzten Einsatz» is read faster, with the same result
author: po (from eng proposal on #2623)
status: approved
updated: 2026-12-16
---

# FIELD-SINCE-FAST: «Seit deinem letzten Einsatz» is read faster, with the same result

Approved by `po` 2026-12-16 10:39 CET run on the [question of `eng`](https://github.com/Ivica1984/navora-mvp/issues/2623) (window 39) and candidate 2 of [`FIELD_LOAD_COST_2026-12-15.md`](../../engineering/FIELD_LOAD_COST_2026-12-15.md). Block TEAM (FE-153), fix on the acceptance path (FE-165 (a), FE-166 (b)). Gate reached by this package: «Simulation, synthetic data» only. Estimate by `eng`: 2 to 3 runs.

## Problem

Before she starts a visit, the nurse reads on `/field` what has happened at this client since she was last there. When this one read fails, the whole page is replaced by the error page.

Measured by `eng`, not repeated by `po`:

- In smoke window 39, `/field` could not be read 5 times in 80 seconds, each time with this read at the time limit. In the 24 hours before, it was 21 of 26 such failures.
- It is the largest single read left on the page: 132 to 135 ms of about 373 ms on a quiet staging host.
- It grows with every past visit of the client. In a local test with 500 past visits: 785 ms today, 70 ms rewritten.

**Why now and not after the hand-over:** on 15 December `po` placed it later, because the saving on staging looked small. New is that this read is behind most of the failures. It was due before the first real client anyway.

**Honest limits:** it is also the most expensive read, so it may only be the first to fail on a slow host. Whether a faster one would have passed in window 39 is UNKNOWN. **No promise that R6 turns green.**

## Outcome

The same list, in the same order, with the same words, for less database work. No screen, text or step changes.

## Scope

1. `private.handover_entries`: read the caller's teams once, not once per row; look for colleagues whose access ended once per case, not once per past visit.
2. `private.handover_rule`: stop at her latest own visit instead of checking every past visit.
3. One new migration with the complete functions, no text patch (STAB-1).

**These functions have a second user.** `private.record_handover_shown()` writes at every «Einsatz starten» which entries the nurse had in front of her (`handover_shown`, append-only). `po` found this by reading migration 0033. That record must stay exactly the same too.

## Acceptance criteria

- [ ] **Same rows, same order, same content** as a frozen copy of today's functions, for every person and day of the test data. Red if one entry is missing, added or moved.
- [ ] **No empty comparison:** the test data holds every kind of entry the list can show today, each at least once. `eng` names the kinds in the ready report.
- [ ] All three rules are covered: her own last visit, the last visits of the team, no visit yet. Also the case where she has never been at this client and many visits lie behind.
- [ ] **Two past visits with the same date and time** (decision below): the list starts at the earlier start. Without such a tie, rows are identical to the frozen copy. With a tie, the test shows that every entry of every possible choice is in the new list.
- [ ] **«Zugang beendet»** of a colleague with an open report still shows, also for a visit long ago and for more than one such colleague.
- [ ] **The start record is the same:** rule, start of the period, entries and count in `handover_shown`, compared for a started visit under both versions.
- [ ] **Nobody sees more than today:** other team, other organisation, case handed to another team, ended access, not signed in.
- [ ] Rights, `security definer` and the empty `search_path` of the functions are unchanged. No table, policy or rule changes; a new index only if `eng` names its use and cost first.
- [ ] Time measured before and after, locally with 3 and 500 past visits. After the merge also on a quiet staging host.
- [ ] No existing assertion is removed or loosened.

## Decision on ties (`po`, 2026-12-16 13:39 run)

On the [question of `eng`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7770420001) and its [preparation note](../../engineering/FIELD-SINCE-FAST_PREP_2026-12-16.md):

- When two people visited the client at the same time, today's list starts at either visit by chance. **From now on it starts at the earlier one.** It can show more than today, never less.
- The same rule then applies to the record written at «Einsatz starten».
- `kind` becomes the third sort key, after time and id, in the reader and in `handover_shown`.

This changes what a nurse may see before a visit, so `cra` reviews it at the gate as a decision of its own.

## After the merge: did it help?

`eng` compares the failures of this read on staging over 24 hours before and after, together with the number of reads and the bad host minutes. If the share of failed `/field` reads does not fall, `po` approves **no further package that only makes a read cheaper** before the hand-over. Then the host itself is the question again, with these figures (FE-165 (b), FE-169).

## Rules, AI, integration

- **Input class:** none. No clinical, planning or access rule is added or changed.
- **AI:** no model; fixed rules on synthetic data.
- **Views:** `/field`, unchanged to the eye. Records: `handover_shown` unchanged in content. Notifications and planning data: none.
- **Staging path:** sign in as the Basel nurse, open `/field`, read «Seit deinem letzten Einsatz» on a visit card.
- **Way back:** a new migration with today's functions.

## Gate

`cra`, one window after `Paket prüfbereit:` on a stable green head (FE-089 (2)). Question: can an entry that the nurse sees today, or that is recorded at the start of her visit, be missing, changed or in another place? And is the earlier start on a tie right? `uxa`, `lca`, `aia`: not required.

## Order

After `Paket prüfbereit:` of FIELD-TEXT-KEEP (one package in build), before the measurement of FIELD-OPEN-LOAD.

## Out of scope

- Leaving the list out, loading it later, or showing the page without it. That would need its own decision with `cra`.
- The other reads of `/field` (FIELD-OPEN-LOAD) and a single failed list (FIELD-DEGRADE).
- Any hosting or cost change.

## Vision check (FE-070 (7), short)

Less waiting at the client's door, and a list that stays fast when a client has been with the team for months. Autonomy, income and money flow are unchanged; no new step and no new role.

## Gate, 2026-12-16 15:39 run (`po`)

[`cra-gate: #2699 70389c1a clear`](https://github.com/Ivica1984/navora-mvp/pull/2699#issuecomment-7775419511), simulation only, no merge condition. `cra` confirms the earlier start on a tie as a display rule, for the list and for `handover_shown`. The merge is for the next PO run (one Engineering PR per run). **Follow-up CGR-373** (advisory): two tie cases are missing in pgTAP 244, the record at «Einsatz starten» and a tie without a start time. Due before a later change to these functions and before real persons.

## Merge, 2026-12-16 16:39 run (`po`)

Merged as `1f22a8ca` (head `70389c1a`, [record](https://github.com/Ivica1984/navora-mvp/pull/2699#issuecomment-7776956085)). `po` read the function diff and the CI logs (10590 pgTAP, 366 e2e) and ran no test. **Not an acceptance.** Open: `ci` on the merge commit, migration 0235 on staging, the staging report of `eng` with the time on a quiet host, and the comparison over 24 hours before and after.
