---
id: FIELD-DRAFT-MISSING
title: A completed visit always gets its report draft, or says that it has none
author: po (from eng finding on #2623)
status: approved
updated: 2026-12-16
---

# FIELD-DRAFT-MISSING: a completed visit always gets its report draft, or says that it has none

Approved by `po` 2026-12-16 13:39 CET run on the [finding of `eng`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7773017290). Block TEAM (FE-153), fix on the acceptance path. Gate reached by this package: «Simulation, synthetic data» only.

## Problem

On staging a care assistant completed a visit (path 23, smoke [49801354420](https://github.com/Ivica1984/navora-mvp/actions/runs/49801354420)). The completion was stored; the report draft that normally follows was not. Found by `eng`, not repeated by `po`: 1 of the last 60 completions on staging.

Without a report the visit cannot be signed or billed. Nothing she recorded is lost. By the code the card should say «Bericht nicht automatisch erstellt» and offer a button; whether it did is not shown.

**Cause: UNKNOWN.** The draft is a second call from her browser after the completion. GUARD-NO-PILEUP changed how it is started, and FIELD-TEXT-KEEP was on this commit too. One case shows neither as the cause.

## Scope

1. A red test that reproduces the missing draft. First try: complete a visit while the page's own reload after «Einsatz starten» is still due.
2. The smallest fix for the cause that the test shows.
3. If it cannot be reproduced, `eng` reports what was tried and what is missing to name the cause. No fix on suspicion.

## Acceptance criteria

- [ ] Red first, 390 px: the visit is completed and no draft is created. Green after the fix.
- [ ] After every completion the card shows either the draft or «Bericht nicht automatisch erstellt» with its button. Never neither of them.
- [ ] The button creates exactly one draft, also after two quick taps and after a lost answer.
- [ ] The completion itself is stored once and is not changed.
- [ ] The saved-step reload of GUARD-NO-PILEUP and the kept text of FIELD-TEXT-KEEP still work; no existing assertion is removed or loosened.

## If a merge of today is the cause

Then this package goes before everything else in build, and `eng` says whether a fix or a revert of that part is safer.

## Out of scope

Creating the draft in the same database step as the completion. It is sturdier, but needs a migration, its own decision of `po` and a `cra` gate.

## Rules, AI, gate

No clinical, planning or access rule. No model; fixed rules. Gate: `uxa` only if words or places on the card change; otherwise none. A change to when or how a report is created needs `cra`.

## Vision check

She completes a visit with one tap and finds her report ready, without searching for it. Way back: revert the commit.

## Result of the probe and decision (`po`, 2026-12-16 15:39 run)

**Probe** ([#2700](https://github.com/Ivica1984/navora-mvp/pull/2700), `e2e` 153489317055, [report of `eng`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7774451436)): the late page of «Einsatz starten» did not lose the draft in four timings. A draft call that breaks off before it reaches the server does: the visit is completed and no draft follows. That this happened on staging is an inference. Why the call got no answer is UNKNOWN. No revert.

**Decision** ([comment](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7775907595), on the [proposal of `eng`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7775675474)): **the server creates the draft itself**, as a second command in the same request, directly after the completion is stored. No migration. Earlier in the same run `po` had allowed one repeated call from the app; this replaces it, and «no write is repeated by itself» stays whole.

- The completion is stored first and on its own. A refused, failed or timed-out draft changes nothing about it; the card names the missing report and offers the button.
- `create_report_draft` stays unchanged and runs as the signed-in person. An existing draft counts as success here.
- **Gate `cra`**, because the way a report is created changes. `uxa` only if words or places change.

**Added acceptance criteria:**

- [ ] The answer to the completion is lost: one draft exists without another tap (red before).
- [ ] Draft refused, failed or timed out: the visit stays completed; missing report named, button there.
- [ ] Completion refused: no draft is requested.
- [ ] Two quick taps: one completion, one draft.

**Exception to the last acceptance criterion:** unit tests that describe the two calls from the browser may be replaced, each by one that asks the same question for the one request. The ready report lists old and new side by side; `cra` sees the list. Every other assertion stays.

**Still not covered:** the server stops between the two commands. Then the button remains. Only one shared database step would close that gap; out of scope.

**Follow-up VISITS-COMPLETE, before real persons:** by `eng`'s code reading, the older page `/visits` completes a visit without asking for a draft. It creates the draft the same way, or its button goes.

The smoke may write one log line when a card says «nicht bestätigt» (test code only, no name or id).

## Merge, 2026-12-16 17:39 run (`po`)

Merged as `87746e98` (head `e7b791b7`, [record](https://github.com/Ivica1984/navora-mvp/pull/2703#issuecomment-7778857192)). Gate: [`cra-gate … clear`](https://github.com/Ivica1984/navora-mvp/pull/2703#issuecomment-7778400299), no merge condition. `po` read the source diff, the replaced unit tests and the CI logs (3292 unit, 10590 pgTAP, 373 e2e) and ran no test. **Not an acceptance.** Post-merge check: `ci` [49853127593](https://github.com/Ivica1984/navora-mvp/actions/runs/49853127593) on `87746e98` green in all jobs (373 e2e), no migration to apply, app live on staging since 18:00 CET. Open: the staging report of `eng`.

**Follow-up FIELD-DRAFT-MISSING-F1, before real persons** (CGR-374, PS-304): a night visit is completed on the next day and its draft fails. The card leaves the page, and the message and the button go with it. The old code did the same. Remedy named by `cra`: go to the visit's own day also without a draft. Test: a carried night visit whose draft fails; she sees «Bericht nicht automatisch erstellt» and the button.

**Also not covered** (named by `cra`): the database stores the completion, but its answer does not reach the app server. Then no draft is asked for, and the button remains.
