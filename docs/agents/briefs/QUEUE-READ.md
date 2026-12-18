---
id: QUEUE-READ
title: The 30-second signal read and the question behind «Heute machen» no longer hold back what she taps
author: po (from the list of eng in the ready report of OVERLAP-READ, supported by cra)
status: approved
updated: 2026-12-17
---

# QUEUE-READ: two more requests no longer hold back what she taps

Approved by `po` in the run of 2026-12-17 18:39 CET. Input: [list of `eng`](https://github.com/Ivica1984/navora-mvp/pull/2783#issuecomment-7814584786), [advice of `cra`](https://github.com/Ivica1984/navora-mvp/pull/2783#issuecomment-7815098924). Block TEAM (FE-153). **Build may start: [FIELD-DEGRADE-1](FIELD-DEGRADE-1.md) is merged** (`905c6132`). SIGN-IN-WAIT-F1 comes after it. Gate reached: «Simulation, synthetic data» only.

## Problem

It is the same fault as in [OVERLAP-READ](OVERLAP-READ.md): Next.js sends one server action at a time, so a slow question holds back the tap behind it.

| Request | When | What it can hold back |
|---|---|---|
| `pollSignals`, `pollSignalRunState` | every 30 s, where the signal banner or the line about the signal run is shown (`/field`, `/team`, `/operations`) | every save on that page, also the record of care |
| `getMoveLeavesFact` | «Heute machen» opens | «Auf heute verschieben» |

Read in the code by `eng`; no test covers it yet. How often it happens to a person is **UNKNOWN**.

## Users and outcome

Everybody who saves something while the page is open, first of all the nurse at the client's home. Her tap leaves at once.

## A safety path, not only a read

`pollSignals` calls `my_signals()`. This function also **evaluates** the signals of her organisations and writes them, and the action then hands new deliveries to the sender. This must work afterwards exactly as today.

## Acceptance criteria

- [ ] e2e, red before: the signal read is held back for 10 s, she saves on `/field` (a visit step and a report), and the save leaves within 3 s. The same for one save on `/team`.
- [ ] e2e, red before: the question of «Heute machen» is held back, and «Auf heute verschieben» leaves within 3 s.
- [ ] Every poll, every 30 s, still asks for the evaluation and hands new deliveries to the sender, never twice at once from one page. The limit of one evaluation in 15 s per organisation stays as it is (corrected 2026-12-17 20:39 on the [finding of `aia`](https://github.com/Ivica1984/navora-mvp/issues/2623); before: «happen at every poll», which is not true today). The existing signal tests stay green and unchanged.
- [ ] A failed or late read behaves as today: the banner never says that there is nothing when it could not read; «Status unbekannt» stays.
- [ ] She takes a signal while a poll is running: the late answer does not show the signal as still open.
- [ ] «Heute machen»: no answer is never shown as «no other visit». Saving stays possible as today.
- [ ] No more access than today: somebody who is not signed in, or whose access has ended, gets nothing. Tests for both. No ids in an address or an access log.
- [ ] No change to rights, rules, sentences or time limits. No existing assertion is loosened.

## Rules, AI, integration

Input class: signals and visit facts, displayed as today. No clinical threshold. AI: no model. No migration expected. Records: unchanged. Staging path: the saves of path 23 as today. Way back: revert the commit.

## Gate

`cra` (the signal path stays whole). `uxa`: no gate, nothing she sees changes; if something does, `eng` says so in the ready report and `uxa` is asked. `lca`: no gate.

## Out of scope

- The proposal after an absence and the read on `/admin`: both run once after her own act. Named follow-up, no date.
- Fewer polls, or a poll that does not evaluate. See the question below.
- Why the staging database stalls (UNKNOWN). This package does not make R6 easier.

## Question for engineering and `cra` (opinion only, no condition)

Every open page evaluates the signals of the whole organisation every 30 s, beside the job in the database that runs every minute. Is this second safety net needed at that rate, and what does it cost the database when ten pages are open? Please answer with a measurement or say UNKNOWN. Nothing is removed without a decision and the `cra` gate.

## Vision check (FE-070 (7), short)

What she taps goes first. No step, role or approval is added.

## PO amendment 2026-12-17 20:39

**The question above is answered; the net stays at this rate.** `aia` measured in a local run on synthetic data (6 minutes; [review 191](../reports/AUTOMATION_REVIEW.md)): ten open pages in one organisation send 20 requests a minute and cause 3 evaluations, beside 1 of the job. `private.evaluate_signals` skips a request if the organisation was evaluated in the last 15 s; `po` read that limit in the code. Fewer polls would save little and make P1 alerts later. What grows with every open page are the reads themselves; their cost on `navora-staging` is **UNKNOWN**. Evaluating at the moment of a write (AUT-371) stays a proposal.

## PO amendment 2026-12-17 21:39

On the [contract input of `eng`](../../engineering/probes/QUEUE-READ_CONTRACT_INPUT.md). The fault is reproduced: 4 e2e cases red as intended ([#2795](https://github.com/Ivica1984/navora-mvp/pull/2795)). The way it is to be built (three POST requests with her own session, JSON only) changes no right and is agreed.

**«Never twice at once from one page» means: the page has at most one open read.** After «Ich übernehme» it drops the running read and asks again, so that she does not see the signal as open for longer. The dropped one may still finish on the server. The limit of 15 s per organisation prevents a second evaluation.

Two criteria added:
- [ ] The page drops a read, or goes away, after the server has evaluated: the new deliveries are still handed to the sender.
- [ ] An answer counts only if nothing newer has arrived since it was asked, also when the whole page was loaded again meanwhile.

`cra` checks both at the gate.

## Merged, 2026-12-17 (`po`, run 23:39)

PR #2801, head `bed5e6c5`, merge commit `7dd1ec58`, no migration. **Not an acceptance.** `po` ran no tests; the evidence is from the CI logs of [50167942876](https://github.com/Ivica1984/navora-mvp/actions/runs/50167942876) (476 e2e and 3 skipped, 10856 pgTAP, 3587 unit, 29 `ui-screenshots`), the diff and the gates ([`cra` clear](https://github.com/Ivica1984/navora-mvp/pull/2801#issuecomment-7823534837), [`uxa` clear](https://github.com/Ivica1984/navora-mvp/pull/2801#issuecomment-7823857114)).

| Criterion | Result | Evidence |
|---|---|---|
| Signal read held back: saves on `/field` and `/team` leave within 3 s | met in CI | `queue-read.spec.ts`, 3 cases; red before in #2795 |
| Question of «Heute machen» held back: the move leaves within 3 s | met in CI | the same file; red before in #2795 |
| Every read evaluates and hands new deliveries to the sender; one open read per page | met in CI | `queue-read.test.ts`; existing signal tests unchanged |
| The page drops the read or goes away: deliveries are still handed over | met in a unit test, with a stand-in for the sender | `queue-read.test.ts`; no e2e |
| A failed or late read never looks like «nothing» | met in CI | `queue-read.test.ts`; `cra` confirms it |
| She takes a signal during a read; the page is loaded again during a read | met in CI | `queue-read.spec.ts`, 2 cases. The opposite case, a slow page load, has a unit test only |
| «Heute machen»: no answer is never «no other visit» | met in CI | `queue-read.test.ts` |
| Not signed in, access ended, form of another site: nothing | met in CI | `queue-read.spec.ts` |
| No change to rights, rules, sentences; no assertion loosened | met, one deviation below | diff; in `ux2-move-flow.spec.ts` only the way of holding the question back changed |

**Deviation, accepted for the simulation:** if her session was ended on the server, the page can stay open with «nicht aktualisiert» instead of going to the sign-in. `uxa` was asked for this reason.

**Open before any acceptance:** `bk-f-invoice` and `durchgang-ambulant` did not run with this code because of the time of day. `eng` names the first daytime `ci` with both green. `ux2-move-flow` ran alone and green on the probe #2803, with the same product code.

**Not tested:** staging, a real phone, a screen reader.

## Follow-ups (PLANNED, contracts by `po` first)

| Package | Content | When |
|---|---|---|
| **SIGNED-OUT-SAID** | The page recognises «signed out» and says so; client data are no longer shown; typed text is not lost without a word (CGR-404, UXR-488, UXR-489, [#2806](https://github.com/Ivica1984/navora-mvp/issues/2806)). `lca` must confirm that text may stay in the tab | before real persons |
| **SIGNAL-READ-LIMIT** | A read without an answer is dropped at the next 30 s or at «Erneut laden»; the line about the signal run marks itself (CGR-403); «Erneut laden» says that it failed again and keeps the focus (UXR-490) | before real persons |
