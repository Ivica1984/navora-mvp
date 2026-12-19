---
id: SIGNAL-READ-LIMIT
title: A signal read that gets no answer is given up after 30 s, the line about the signal run says so, and «Erneut laden» works and says when it failed again
author: eng (contract draft, founder order #2830, FE-170); approved by po 2026-12-19 08:39
status: approved
updated: 2026-12-19
---

# SIGNAL-READ-LIMIT

**Approved by `po` in the scheduled run of 2026-12-19 08:39 CET, with the amendments below** (founder order FE-170, [#2830](https://github.com/Ivica1984/navora-mvp/issues/2830)). Third of the six packages of FE-170. The text below is the draft of `eng` from [`contract-drafts/SIGNAL-READ-LIMIT.md`](../../engineering/contract-drafts/SIGNAL-READ-LIMIT.md) (merged as `58db651c` (#2834)), copied word for word; where an amendment and the draft differ, the amendment holds. Feature code starts only after the package before it in FE-170 order is merged (one package in build, PO_MERGE_PROCESS §4a (6)); a red reproduction probe (unmerged) may open earlier.

### PO amendments (2026-12-19 08:39)

- **C1 (scope approved):** the QUEUE-READ follow-up row, CGR-403, UXR-490 and the two points found by `eng` (the banner never asks again; «Erneut laden» does nothing while a read hangs). One rule in `oneRead`, dropped at the next tick; no new time, no new threshold.
- **C2 (staging limit accepted for the simulation gate):** a read without an answer is not caused on staging; no fault switch is added. The held-route e2e cases are the evidence; the existing staging paths with the banner and `/team` stay green; the ready report names the limit. Before real persons this limit is looked at again.
- **C3 (words):** the two retry sentences stay PROPOSED; `uxa` chooses the words and `cra` confirms them in the gate window. `po` does not choose wording.
- **C4 (out of scope, recorded):** a time limit for every other JSON question (`askJson`) is named as a later proposal ASK-JSON-LIMIT (PLANNED, not placed, no build).
- **C5 (gates at merge):** `cra`, `uxa`, in one gate window on one head.

**Why `eng` writes this draft:** FE-170 (founder order of 2026-12-18, about 18:45, live to `eng`, relayed on [#2830](https://github.com/Ivica1984/navora-mvp/issues/2830)), option «Vertragsentwurf von eng». Third of the six packages, after SIGNED-OUT-SAID and FIELD-DEGRADE-1-F1. `po` approves, amends or rejects it and copies the approved text into `docs/agents/briefs/SIGNAL-READ-LIMIT.md` (PO-owned). Nothing here is a new rule: every point comes from the follow-up row «SIGNAL-READ-LIMIT» in [`briefs/QUEUE-READ.md`](../../agents/briefs/QUEUE-READ.md) (line 108), from CGR-403 (`cra`, `reports/CLINICAL_GOVERNANCE.md`; PS-333, H-58) and from UXR-490 (`uxa`, `reports/UX_REVIEW.md`, gate of #2801 on `bed5e6c5`). Words in quotes are existing UI words or are marked PROPOSED.

Block TEAM (FE-153). Before real persons (as `po` named it on 2026-12-18 00:00). No migration, no database function. AI label: no model; fixed rules on synthetic data.

## Problem (IMPLEMENTED code on `recovery/main` `ce32251d`, read by `eng`; points 1 to 3 to be shown red first)

Both reads every 30 s go through `oneRead` (`src/features/signals/signal-reads.ts`): one open read per page part, and `askJson` (`src/lib/http/ask-json.ts`) has no time limit, so a request that never gets an answer (a dead connection the browser has not given up yet, a server that stalls) stays «open» for as long as the browser waits.

1. **The banner never asks again (found by `eng`, read in the code).** `SignalBanner.tsx`: when the next 30 s come while a read is still open, the banner is marked failed (`onReadFailed`, S-1, correct), but the open read is neither dropped nor asked anew. Every later tick only marks it failed again. The banner can therefore stay «nicht aktualisiert» until she reloads the whole page, also after the connection is back.
2. **«Erneut laden» does nothing while a read hangs (found by `eng`).** `retry()` in `SignalBanner.tsx` and in `useSignalRunState` (`SignalRunLine.tsx`) returns at once when `isOpen()`. The button is there and shows «Erneut laden», but a tap neither asks nor says anything.
3. **CGR-403 (S3, PS-333, H-58).** `useSignalRunState`: the interval asks only `if (!stateRead.isOpen())`. If a read never gets an answer, the line about the signal run on `/team` stays as it was, and no later read starts. When all was well the line is empty (`teamRunLine` returns `null`), and an empty line then looks like «the check is running».
4. **UXR-490 (low).** When «Erneut laden» of the banner fails again, no word says so (the text before and after is the same), and the focus falls to `body`, because the button is `disabled` while it reads. The `NotLoaded` box already does it right (`aria-disabled`, focus stays; `src/components/feedback/NotLoaded.tsx`).

## Users and journey step

Everybody who sees the P1 signals: carer on `/field`, team on `/team`, Operations on `/operations`; phone at 390 px and keyboard. Step: the page is open, the connection or the server stops answering for a while, and she waits or taps «Erneut laden».

## Outcome

No signal read waits longer than one interval. At the latest after 60 s the banner says that the signals are not current and the line about the signal run says «Status unbekannt» (or both are current again); as soon as the server answers again, the next tick or her tap brings the current state without a page reload. «Erneut laden» always asks at once, keeps the focus, and when it fails again says so with the time.

## Acceptance criteria

The limit (one shared rule, in `oneRead`, used by both reads; no second timer per component):
- [ ] Unit (red first on `recovery/main`): a read without an answer is dropped (its `AbortController` aborted) when the next tick comes; the tick counts it as failed and asks anew. Its late answer, if it ever comes, changes nothing (the existing «only the read asked last» rule, unchanged).
- [ ] Unit (red first): `retry` while a read is open drops it and asks anew at once; it never returns without asking.
- [ ] Unit: with no hanging read, ticks and taps behave as today (one open read, `readCounts` / `loadCounts` unchanged; the QUEUE-READ unit cases stay green unchanged).

Banner (S-1 unchanged in its words and its order):
- [ ] e2e (red first): `/api/signals/mine` answers once, then never (route held open) → after at most 60 s the banner says «Sicherheitssignale konnten nicht aktualisiert werden. Stand hh:mm.», the last known cards stay; the route answers again → within the next 30 s the banner is current, without a page reload.
- [ ] e2e (red first): with the read held open, «Erneut laden» sends a new request at once (the test counts requests).

Line about the signal run (CGR-403):
- [ ] e2e (red first) on `/team`: `/api/signals/run-state` answers «all well» (no line), then never → after at most 60 s the line says «Status unbekannt» with «Erneut laden»; the route answers again → the line goes back to its state (or none) within the next 30 s.
- [ ] Unit: `teamRunLine(null)` stays «Status unbekannt»; a dropped read sets `rows` to `null` the same way as a failed one.

«Erneut laden» (UXR-490):
- [ ] The button of the banner and of the run line stays focusable while it reads (`aria-disabled` and `aria-busy`, as in `NotLoaded`), and a second tap while it reads does not start a third read. e2e with the keyboard: focus on the button before and after a failed retry.
- [ ] After a failed retry a line says that it failed again, with the time of that read. Words PROPOSED: «Um hh:mm erneut versucht: Die Signale sind weiterhin nicht aktuell.» for the banner, «Um hh:mm erneut versucht: Der Zustand ist weiterhin unbekannt.» for the run line; `uxa` chooses the words, `cra` confirms them (UXR-490 asks for it). The line goes when a read succeeds. e2e for both places.

Negative and permission cases:
- [ ] A dropped or failed read never empties the banner and never sets the hidden «no open signal» marker (`showsEmptyMarker` false); never «no signal» (CR-316 sentence unchanged).
- [ ] A dropped read sends nothing that changes data; «Ich übernehme» keeps its own path (`takeSignal`), and after it the read is asked anew as today.
- [ ] Who may read what stays with the two JSON routes and the database (unchanged); this package changes no route, no RLS, no grant. A `signedOut` answer (from SIGNED-OUT-SAID) is not a failed read and is handled as that package defines.

Staging (STAGING 3a): a read without an answer cannot be caused on staging without a fault switch, which this package does not add. The ready report names this limit; the existing staging paths that show the banner and `/team` must stay green, and the e2e cases above (held route in Playwright) are the evidence. `po` may decide otherwise.

## Rules and their input class

- 30 s: the existing interval `SIGNAL_POLL_MS` (CR-253, CR-297), unchanged; this package adds no new time and no new threshold. «At most 60 s» is the bound `cra` named in CGR-403; with the drop at the next tick it is met by construction (one interval to notice, one to show).
- The evaluation limit of one in 15 s per organisation in the database is unchanged; a dropped read may still finish on the server, as today (`signal-reads.ts` point 1).
- Words: UX wording from `uxa`, confirmed by `cra`. No rule of the class *clinical content*.

## AI leverage

No AI. Reason: whether a read answered in time is a fixed technical rule and must fail closed (never «no signal»). Remove: she no longer reloads the whole page to see current signals after a short outage. Monitor: unchanged (no new log line on the client). Human decides and signs: unchanged.

## Integration (FE-136)

1. Views: `/field`, `/team`, `/operations` (every place of `SignalBanner`), `/team` (run line). No other view.
2. Shared records: none written; reads unchanged.
3. Downstream: none.
4. Notifications, audit: none new; push delivery of signals unchanged.
5. Deterministic rules: no RLS or function change, no migration.
6. Staging path: see the limit above.

## Technical design (for the ADR at build)

- `oneRead` gets one more method, for example `tick()`: if a read is open, drop it and report «failed» to the caller (the banner: `onReadFailed`; the run line: `rows = null`), then ask anew; otherwise ask. `read()` used by «Erneut laden» drops an open read instead of returning. Both components call `tick()` from their existing interval; no `setTimeout` per request, no change to `askJson` (a general time limit for every JSON question is a separate proposal, see below).
- Why at the tick and not a fixed time limit per request: the page already has one clock for this (30 s), S-1 already treats «still open at the next tick» as failed, and one rule in one place cannot disagree with itself.
- The retry line and the focus follow `NotLoaded` (`aria-disabled`, live text separate from the button, UXR-276).

## Dependencies

- Stacks after SIGNED-OUT-SAID (#2833): that package changes `signal-reads.ts` (`signedOut` in `ReadAnswer`) and `ask-json.ts`. Build starts from `recovery/main` after its merge, and after FIELD-DEGRADE-1-F1 is reported ready (one package in build at a time, FE-170).

## Gates and open questions before the build

- **`po`:** approve the scope (the QUEUE-READ follow-up row plus points 1 and 2 found by `eng`); decide whether the staging limit is accepted for this package.
- **`uxa`:** the words of the retry line (two PROPOSED sentences above).
- **`cra`:** confirm the words (UXR-490) and that «dropped at the next tick, at most 60 s» meets CGR-403.
- Gates at merge (proposal): `cra`, `uxa`.

## Out of scope

- A time limit for every other JSON question (`askJson` in `move-leaves-read.ts`, the QUEUE-READ routes): proposal for `po` as a later item, not in this package.
- H-58 «evaluator health not shown on Operations» beyond the `/team` line (`EvaluatorHealthNotice`): own item, not named in this follow-up.
- Any change of the 30 s, of the evaluation limit, of push delivery or of the signal rules.

## Plan and estimate (estimate)

Order: red unit cases for `oneRead` (tick, retry) and red e2e with a held route for banner and run line → `tick()` and `read()` change → both components → retry line and focus → e2e at 390 and 1440 px. 1 to 2 hourly runs after approval and after the dependencies above. Branch `feature/signal-read-limit`, one draft PR, `Writer:` line.

## PO record

- 2026-12-19 08:39 CET (`po`, scheduled run, signal (b) `aia` gate on #2833, followed by the merge of SIGNED-OUT-SAID): approved with the amendments above. Residual list for the merge: the acceptance criteria above and the amendments; findings after the gate window go to named follow-ups. AI label: no model; fixed rules on synthetic data.
- 2026-12-19 18:39 CET (`po`, scheduled run, signal (a) `Paket prüfbereit:` on #2850, head `db0ad3cf`): gate window opened 18:40 ([7871672823](https://github.com/Ivica1984/navora-mvp/pull/2850#issuecomment-7871672823)); `uxa` clear 18:41 (both retry sentences chosen as written), `cra` clear 18:44 (words confirmed; CGR-403 met; re-ask every 30 s acceptable for the simulation). Merged as `3f5609d2` ([record](https://github.com/Ivica1984/navora-mvp/pull/2850#issuecomment-7871764404)). Gate «Simulation, synthetic data»; not an acceptance. Follow-up UXR-498 (low), PLANNED, no merge condition. `po` ran no test. AI label: no model; fixed rule on synthetic data.
