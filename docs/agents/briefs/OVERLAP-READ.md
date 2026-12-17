---
id: OVERLAP-READ
title: Saving a visit no longer waits behind the form's own overlap check
author: po (from the analysis of window 72 by eng)
status: approved
updated: 2026-12-17
---

# OVERLAP-READ: saving a visit no longer waits behind the form's own overlap check

Approved by `po` in the run of 2026-12-17 16:39 CET. Input: [`eng` on window 72](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7812030130). Block TEAM (FE-153). **First in order, before FIELD-DEGRADE-1.** Gate reached: «Simulation, synthetic data» only.

## Problem

While she fills in «Einsatz planen», the page asks the server whether the time overlaps with another visit. This question and the save go through the same queue, one at a time. On a slow database her tap on «Einsatz speichern» therefore waits. The button says «Wird gespeichert …», but nothing has been sent.

In window 72 the save waited more than 3 s, then the smoke closed the page, and the visit was never stored. A nurse who puts the phone away in these seconds could lose the visit in the same way. `eng` read this in the code and the logs; no test covers it yet. How often it happens to a person is **UNKNOWN**.

## Users and outcome

A nurse who plans or moves a visit on `/team` or `/field`. Her save leaves at once. «Wird gespeichert …» is true.

## Scope

The two overlap checks (the same client, the same member) become ordinary reads with her own session, wherever the forms «Einsatz planen» and «Verschieben» use them.

## Acceptance criteria

- [ ] e2e, red before: the overlap check is held back for 10 s, she taps «Einsatz speichern», and the save leaves within 3 s. The visit is stored once.
- [ ] The same for moving a visit.
- [ ] She saves before the check has answered and the time does overlap: the answer after the save names the overlap, and the record says that she had **not** been shown it before. It never says «shown».
- [ ] The check answers after the save: no late sentence stands at a closed form or at another visit.
- [ ] The check fails: the form says nothing false, and saving stays possible, as today.
- [ ] The new reads give nobody more than the checks do today: somebody outside the team, and somebody who is not signed in, get nothing. Tests for both. No personal data in the address or in the log beyond what is there today.
- [ ] Sentences, rights and the final check of the database at the save are unchanged. No existing assertion is loosened. No time limit of the smoke changes.

## Rules, AI, integration

Input class: visit/schedule facts, displayed only. No clinical threshold. AI: no model. No migration. Records: unchanged. Downstream: none. Staging path: 23 and 25 as today. Way back: revert the commit.

## Gate

`uxa` (what she sees between the tap and the answer). `cra`, one question only: today the save waits for the check, afterwards it may leave before it. Is it enough that the overlap is named right after the save? `lca`: no gate; no new personal data.

## Out of scope

- Other reads that use the same queue. `eng` lists them in the ready report, with the taps they can hold back; `po` decides then. «Abmelden» on `/start` is part of [SIGN-IN-WAIT-F1](SIGN-IN-WAIT-F1.md).
- Why the staging database stalls (UNKNOWN). This package does not make R6 easier: the 17 `57014` of window 72 count as before.

## Vision check (FE-070 (7), short)

What she taps goes first. No step, role or approval is added.
