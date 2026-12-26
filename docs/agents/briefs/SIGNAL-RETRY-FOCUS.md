---
id: SIGNAL-RETRY-FOCUS
title: «Erneut laden» of the run-state line on /team keeps its place and the focus when the safety-signal banner changes; the e2e no longer races the banner's own read
author: eng (contract draft, scheduled run 2026-12-20 19:10); approved by po 2026-12-21 09:39
status: approved
updated: 2026-12-21
---

**Approved by `po` in the scheduled run of 2026-12-21 09:39 CET, with the amendments H1 to H4 below.** Block TEAM (FE-153). Placed by `po` on 2026-12-20 17:39 as the next package for `eng`, beside the TEAM hand-over preparation. The text below is the draft of `eng` from [`contract-drafts/SIGNAL-RETRY-FOCUS.md`](../../engineering/contract-drafts/SIGNAL-RETRY-FOCUS.md) (merged with #2884 as `69b93e57`), copied word for word without its front matter; where an amendment and the draft differ, the amendment holds. No migration, no route, no right, no new words. AI label: no model; fixed rules on synthetic data.

## PO amendments (2026-12-21 09:39)

- **H1 (open point 1): approved; build may start now.** SMK-GO-ON is merged (`0613d306`), so this is the one package in build (README rule 12). The TEAM hand-over preparation (`ci-repeat`, smoke `full=yes` after Render deploys) runs beside it; it is no build work. Value: no step is added for a carer; a keyboard or screen-reader user on `/team` keeps her place while the safety view updates itself, and the one known race in `e2e` that endangers `ci-repeat` 10/10 of the TEAM hand-over goes away.
- **H2 (open point 2): `jsdom` as a devDependency, per file, is approved** (ADR-286 in the package; how it is wired is `eng`'s decision). Conditions, all checked in the PR: exact version pinned in `package.json` and lockfile; only `devDependencies`; no import of it from `src/`; every other unit file still runs in `node` (`// @vitest-environment jsdom` only on the new file); the `app` job, including `npm audit`, stays green. The e2e-only alternative is not chosen, because it cannot reach state (C).
- **H3 (open point 3): gate `uxa` only**, with the three questions of the draft. `cra` is not needed: no words, no clinical rule, no change to what S-1 shows or when; the order of notice, lists, error and run line stays as today. `aia` is not needed: no automation, no AI, no load change. If the package head changes what S-1 shows, or any word, `cra` becomes required and `eng` names it in the ready report.
- **H4 (residual list):** fixed at the acceptance criteria below and H1 to H3. A `uxa` answer that asks for more than the stable place and focus (for example a stronger announcement of a new signal, question (3)) becomes a named follow-up, not a merge condition, unless it is a substantial defect in the agreed flow (BK BUILD PHASE 3). The ready report names the `ui-screenshots` difference, if any, and the staging limit (no fault switch; short browser test for the founder after the merge).


# SIGNAL-RETRY-FOCUS: contract draft of `eng`

**Why `eng` writes this draft:** *Active now* (`po`, 2026-12-20 17:39, merged as `fe2379d1`) places SIGNAL-RETRY-FOCUS next for `eng`, beside the TEAM hand-over preparation: «`eng` drafts the contract (red first from #2881, fix, `uxa` gate), `po` approves before any feature code». `po` copies an approved text into `docs/agents/briefs/SIGNAL-RETRY-FOCUS.md`. Nothing here is a new rule; the defect is the one reproduced red in probe [#2881](https://github.com/Ivica1984/navora-mvp/pull/2881) (draft, do not merge) from the red `e2e` case `tests/e2e/signal-read-limit.spec.ts:128` on `8fabcb77` (`ci` 50633985820, job 156238964854).

Block TEAM (FE-153). No migration, no database function, no new route, no new right, no new words. AI label: no model; fixed rules on synthetic data.

## Problem (IMPLEMENTED code on `recovery/main` `fe2379d1`, read by `eng`)

On `/team` the line about the signal run («Status unbekannt», «Erneut laden»; `SignalRunLineView`) is passed to `SignalBanner` as its `after` slot (`team-client.tsx` l. 233 f.). `SignalBanner` (`src/components/signals/SignalBanner.tsx` l. 155 to 233) puts that slot in **three different places in the tree**, depending on the banner's own read:

| Banner state | What it returns | Place of `after` |
|---|---|---|
| (A) no signals, read current | Fragment: hidden marker `safety-signals-empty`, then `<section>` | 2nd child of a Fragment, inside a `<section>` without `aria-live` |
| (B) no signals, notice «nicht aktualisiert» | one `<section>` at the root | 2nd child of that `<section>` (after the notice line) |
| (C) open or taken signals | one `<section aria-live="polite">` at the root | 5th child (after notice, open list, taken list, error) |

React keeps an element only when its type and position stay the same. Every change between (A), (B) and (C) therefore removes the run line and builds it anew:
1. **Focus is lost** (reproduced red in #2881 for (A)→(B) and (B)→(A); (A)↔(C) and (B)↔(C) found by reading, same cause): she has «Erneut laden» focused with the keyboard or a screen reader, the banner's 30 s read flips or a signal arrives or is taken, the button is replaced, focus falls to `<body>`, Enter does nothing. Keyboard and screen-reader users on `/team` (UXR, severity for `uxa`).
2. **The run line (`role=status`, or `role=alert` for «läuft nicht») is mounted anew**, so a screen reader may announce it again without anything having changed (read in the code; not measured).
3. **The e2e case `:128` races on this** (cause of the one red on `8fabcb77`): its two `fastForward(30 s)` ticks come milliseconds apart; the banner's tick-1 read is dropped by tick 2 (notice) and the tick-2 read answers later (current again). If that answer lands between `retry.focus()` and `Enter`, Enter goes to `<body>`. Green in `ci-repeat` 10/10 on `a944f9f1`, but a risk to the 10/10 of the TEAM hand-over.

`/field` and `/operations` pass no `after` slot; they are not affected by point 1 (read; the e2e below keeps it so).

## User flow and benefit

Team member on `/team` (390 px and desktop, keyboard or screen reader). The line says «Status unbekannt» with «Erneut laden»; she moves the focus to the button. Meanwhile the banner above changes (its read fails or recovers, a signal arrives, a colleague takes one). **After the package:** the button stays where it is and keeps the focus; Enter asks again as SIGNAL-READ-LIMIT promised. No step is added, nothing new to read.

## Scope

1. `SignalBanner` returns one stable structure in every state: the `after` slot always at the same place of the same element, so it is never re-mounted by a change of the banner's own state. The empty marker and the notice line stay as today (same test ids, same words, same order on screen, S-1 unchanged). Where nothing is to be shown (no signals, read current, no `after`) the page shows what it shows today (`safety-signals` absent on `/field` and `/operations`; the existing e2e that counts it stay green unchanged).
2. `aria-live` stays where it is today in effect: polite only while signals are listed. How it is set on the one element (attribute on the stable `<section>`, or an inner wrapper around the lists) is `eng`'s choice; `uxa` question (1) below.
3. The e2e case `:128` waits until the banner's own tick-1 read has answered before tick 2, so it proves the run line and not the race; its assertions stay as strong as today (no weaker check, TESTS 5).

## Non-goals

- No change to `oneRead`, the 30 s interval, the time limit of SIGNAL-READ-LIMIT, the words of S-1 or of the retry lines.
- No change to `/field` or `/operations` beyond what the shared component needs (their tests stay green unchanged).
- ASK-JSON-LIMIT, GUARD-ORDER, PAGE-GUARD: not here.
- No new staging fault switch (as SIGNAL-READ-LIMIT C2).

## Acceptance criteria

Red first (TESTS 1), on `recovery/main` before the fix:

*Shown red on probe [#2881](https://github.com/Ivica1984/navora-mvp/pull/2881) head `76d89d53` (`recovery/main` `fe2379d1` merged in; `ci` [50687075861](https://github.com/Ivica1984/navora-mvp/actions/runs/50687075861)): unit 6 of 6 red on «same element» with every shape control passing (job 156405511120); e2e red at `toBeFocused()` after both controls passed (job 156405511069; 520 other cases passed). (C)→(B) is reached by a good read that brings only a state row («partial», no cards), since a failed read never empties the cards (S-1). Added 2026-12-20 23:56.*
- [ ] **Component render (unit, jsdom)**, from probe #2881, widened: for each change (A)→(B), (B)→(A), (A)→(C), (C)→(A), (B)→(C), (C)→(B) the focused `after` button is the same element afterwards and still has the focus. Red on the base for every change that moves the slot; green after the fix. Signals rows in (C) are synthetic and come from a stubbed `fetch` (no network, no database).
- [ ] **e2e, keyboard, deterministic** on `/team`: run-state route held → «Status unbekannt»; focus on «Erneut laden»; then the banner's route `/api/signals/mine` fails and one tick comes (banner notice appears) → `toBeFocused()` still holds and Enter sends one run-state request (the test counts requests). Then the banner route passes again and one tick comes → focus still on the button. Red on the base (focus on `<body>`), green after the fix.

Kept as they are (regression):
- [ ] All cases of `signal-read-limit.spec.ts`, `s1-safety-signals-unavailable.spec.ts`, `signals.spec.ts` green unchanged, except the one wait added to `:128` (scope 3), shown in the PR diff.
- [ ] `/field` and `/operations`: with no signals and a current read, `safety-signals` is absent as today; the empty marker is there as today.
- [ ] The screen order of notice, open list, taken list, error and run line is unchanged (screenshot job `ui-screenshots` unchanged or the difference named).

Permission and data (negative):
- [ ] No route, server command, RPC, grant, RLS policy or audit path changes (the diff touches `src/components/signals/SignalBanner.tsx`, tests, and at most `package.json`/lockfile for the test environment); AUT-415's unit test stays green unchanged, which proves no route or command lost its session check.

Stability:
- [ ] `e2e` green in `ci` on the ready head; the PO's `ci-repeat` 10/10 (`db`, `e2e`) for the TEAM hand-over then runs on a head without this race.

## Technical decision to name (ADR in the package)

The component render needs a DOM in `vitest`. None exists today (`vitest.config` `environment: "node"`); the probe added `jsdom@25` as a devDependency on the probe branch only. Proposal: keep `jsdom` as a devDependency and use it per file (`// @vitest-environment jsdom`), so every other unit file still runs in `node`. Benefit: the six transitions in milliseconds, without a server, deterministic; an e2e alone can make only some of them (a signal arriving needs data). Cost: one devDependency (no runtime, no production bundle), about 0.5 s per such file. Way back: delete the file and the dependency. Alternative if `po` or `aia` prefer no new dependency: the e2e only, which covers (A)↔(B) deterministically and (C) not at all. Recorded as ADR-286 with the package.

## Views, data and what is missing

- Works afterwards: `/team` run line with keyboard and screen reader during banner changes. `/field`, `/operations`: unchanged.
- Data between views: none new.
- Still missing (named, not here): a time limit for every other JSON question (ASK-JSON-LIMIT); `aria-describedby` on «Erneut laden» (UXR-496).

## Gates

- **`uxa`** (focus and announcement). Questions: (1) Is `aria-live="polite"` only while signals are listed still right, now that the element stays the same and only the attribute changes (an existing region that turns live may announce differently from a new one)? (2) Should the run line keep `role=status` inside the banner section, or stand as its own region after it? (3) Is the focus behaviour in the e2e (stays on the button through a banner change) the expected one, or should a new signal arriving move the focus or announce itself more strongly (S-1 says a signal is shown, not that focus moves)?
- `cra`: not needed in my reading (no words, no clinical rule, no signal logic changes); `po` decides. `aia`: only if `po` wants the dependency decision reviewed.

## Staging

No new `staging-smoke` path: the flip cannot be caused on staging without a fault switch (SIGNAL-READ-LIMIT C2, accepted then for the simulation gate); keyboard focus is not part of the smoke today. The existing `/team` paths stay green. Short browser test for the founder after the merge (role team, `/team`, Tab to «Erneut laden» when the run line shows; nothing else changes visibly). Limit to be named in the ready report.

## Answers to ENGINEERING EXCELLENCE 2 (short)

Steps that disappear: none visible; a keyboard user no longer has to find the button again. Double input: none. Mobile: no cost at 390 px (one element fewer re-created per tick). Growth and operation: removes one known source of a flaky `e2e`, which protects `ci-repeat` 10/10. Distinguishing idea: a safety view that stays operable with assistive technology while it updates itself, which most care software does not test at all.

## Dependencies and estimate

Depends on nothing open; stacks on `recovery/main`. Branch `feature/signal-retry-focus`, one PR. Estimate (labelled as estimate): two hourly runs to a ready report (red first, fix, e2e, ADR), plus CI time.

## Open for `po`

1. Approve, amend or reject; order beside the TEAM hand-over (*Active now* places it there).
2. The dependency decision (jsdom, ADR-286) or the e2e-only alternative.
3. Whether `cra` is needed (my reading: no).
