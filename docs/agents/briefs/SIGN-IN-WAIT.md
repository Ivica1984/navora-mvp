---
id: SIGN-IN-WAIT
title: The sign-in no longer waits without a limit and never guesses a start page
author: po (from the proposal of eng and AUT-400 of aia)
status: approved
updated: 2026-12-17
---

# SIGN-IN-WAIT: the sign-in no longer waits without a limit and never guesses a start page

Approved by `po` in the run of 2026-12-17 06:39 CET. Input: [proposal of `eng`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7792593200), [decision of `po`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7792744196), [`aia`](https://github.com/Ivica1984/navora-mvp/pull/2729#issuecomment-7791607508) (AUT-400, start-page part), red probe [#2738](https://github.com/Ivica1984/navora-mvp/pull/2738). Block TEAM (FE-153). Build may start now: TEAM-DEGRADE 2 is merged (`b6b57509`). Gate reached by this package: «Simulation, synthetic data» only.

## Problem

After a correct password, the sign-in waits without a limit for two things: open invitations, and the role that decides the start page. If the role cannot be read, the app guesses. A nurse then lands on «Ausnahmen» with «Keine offenen Ausnahmen.» instead of «Mein Tag», without a word.

Measured by `eng` on `navora-staging` in 24 hours to 17 December, 03:10 CET:

| Call | Calls | 99 % within | Over 5 s | Longest |
|---|---|---|---|---|
| Invitations | 638 | 2.1 s | 1 | 154.6 s |
| Her role (all pages, not only the sign-in) | 6168 | 2.7 s | 26 | 127.0 s |

## Users and journey step

Everybody who signs in: nurse, team member, Operations, administration, client, home member. Before every step of the care journey.

## Outcome

She reaches her own start page, or within a known time a page that says it could not be loaded and lets her try again. She never lands on a page that was only guessed.

## Scope and decisions

| Case after a correct password | What happens |
|---|---|
| Everything answers | as today |
| Invitations do not answer within 5 s, or fail with an error that is not a refusal; a role is readable | she goes to her page. An open invitation stays open and is accepted at her next sign-in |
| The same, and she has no role, client account or home membership | the new page. Not «Ausnahmen», because the open invitation may be her first access |
| Role, client account or home membership not read within 8 s for all reads together, or one of them fails | the new page |
| Access has ended (the database refuses the invitations with `42501` and returns no membership) | as today: the protected page with «Zugang beendet». A refusal is an answer |
| No role and no invitation, every read answered | as today |
| Wrong password | as today; no database call |

- **The start address `/` uses the same reads** (`getHomePath`) and guesses in the same way. It gets the same limit of 8 s and the same page.
- **The limits are 5 s and 8 s.** They hold with the repeated read after a lost connection included. They may be changed later from measurements, not per person.
- **The new page.** Proposed words, the same for clients and for staff: «Die Startseite konnte nicht geladen werden.» and «Die Anmeldung hat funktioniert.» Two buttons: «Erneut laden» and «Abmelden». No name, no role, no count and no client data. It does not say why, because the app does not know.
- **«Erneut laden»** repeats both steps with the same limits. The invitations are accepted only after a tap, never because the page was opened.
- **No address from the request** decides where she goes (no open redirect), as today.

## Acceptance criteria

- [ ] The four red cases of #2738 are green, and its four controls stay green.
- [ ] Each of the three reads (role, client account, home membership) fails alone, and each does not answer alone: the new page, never `/operations`, `/field`, `/order` or the home plan.
- [ ] The limit of 8 s holds for all reads together, also when every read is slow but answers.
- [ ] `/` with a failed role read: the new page, and no redirect loop.
- [ ] «Erneut laden»: once the reads work, she lands on her own page. With a first invitation still open, she has her access after the tap.
- [ ] While it loads, the button says so and a second tap starts nothing.
- [ ] An invitation whose answer came too late is stored once; a second acceptance changes nothing.
- [ ] Access ended: «Zugang beendet» as today, also when she comes from the new page.
- [ ] Browser case at 390 px: the words, both buttons at least 44 px, no sideways scroll, the text is announced.
- [ ] The log names which step had no answer and how long it took, without an e-mail address or a name.
- [ ] The comment in `signIn` «Never blocks the sign-in» is true afterwards.
- [ ] No existing assertion is removed or loosened.

## Rules, AI, integration

- **Input class:** account fact. No clinical, planning, billing or signal rule is added or changed.
- **AI:** no model; a fixed rule is enough. Removed work: no call to ask why the app is empty. Baseline: the start-page read failed once in the staging log since 10 December (`eng`); the number of people who waited is UNKNOWN.
- **Views:** sign-in, `/` and one new page. Day, week, month, staff, management and order views: unchanged.
- **Records, audit, notifications:** none new. **No migration.** No change of rights.
- **Staging path:** sign in as a nurse, as Operations and as a client, and land where you do today. A missing answer is proven in CI, not on staging.
- **Way back:** revert the commit.

## Gate

After `Paket prüfbereit:` on a stable green head (FE-089 (2)), one window:

- `uxa`: the new page and its words at 390 px; is it clear that the password was right?
- `cra`: no guessed page; «Zugang beendet» stays; a nurse with a visit today is not kept from «Mein Tag» longer than needed.

`lca`: no gate now. The page shows no personal data. The sign-in text of AUT-401 is a separate point.

## Out of scope

- **Known limit:** the password check itself, the access check and the menu on protected pages have no limit either. If the whole host stands still, the page after the sign-in can still hang (AUT-401 and the menu part of AUT-400, READ-HONEST-REST).
- **Before real persons, INVITE-REPEAT:** a second invitation of somebody who stays signed in must be accepted before its 14 days run out.
- Why the staging database stands still (R6). This package does not make R6 green.

## Vision check (FE-070 (7), short)

A self-organised team has no help desk. So the first page must lead on or say plainly that it cannot. No new step, role or approval.

## Open question for engineering

The new page can stand inside or outside the protected layout. The layout itself waits for two reads without a limit, so `po` proposes outside. If that makes «Zugang beendet» harder to prove, say so before the build.

## Gate result and merge, 2026-12-17 08:39 and 09:39 runs (`po`)

Both gates are `clear` on `4406f832`, without a merge condition: [`cra`](https://github.com/Ivica1984/navora-mvp/pull/2745#issuecomment-7798989607), [`uxa`](https://github.com/Ivica1984/navora-mvp/pull/2745#issuecomment-7799013244). Level: «Simulation, synthetic data». Merged as `2e933e83` ([record](https://github.com/Ivica1984/navora-mvp/pull/2745#issuecomment-7799031381)). On the merge commit, `ci` [50003665993](https://github.com/Ivica1984/navora-mvp/actions/runs/50003665993) is green in all five jobs: 3418 unit, 10590 pgTAP and 434 e2e passed (read in the job logs). `po` ran no test. **Not an acceptance.**

| Criterion | Result | Evidence |
|---|---|---|
| The four red cases of #2738 green, its four controls too | met | unit W1 to W4, C1 to C4 |
| Each of the three reads fails alone, or does not answer alone | met | W2, W4, S3 (four cases) |
| 8 s for all reads together | met | S6 |
| `/` with a failed role read, no loop | met | H2, H3; e2e E2 |
| «Erneut laden» leads to her page, also with a first invitation still open | met | A1, A3; e2e E1 |
| While it loads, the button says so and a second tap starts nothing | met | e2e E1 |
| A late invitation is stored once | met for two calls one after the other; two at the same time only by hand (second `eng` session, local) | pgTAP 035; [comment](https://github.com/Ivica1984/navora-mvp/pull/2745#issuecomment-7798349745) |
| «Zugang beendet» stays, also from the new page | met; if the access check itself fails, it is missing (older than this package, CGR-387) | C3, S5, A4 |
| 390 px: words, buttons of 44 px, no sideways scroll, announced | met after the sign-in; after a full load the announcement is not certain (UXR-464) | e2e E1; `uxa` |
| The log names the step and the time, without e-mail or name | met | S3 |
| The comment «Never blocks the sign-in» is true | met: it was replaced, and the limit stands in `home.ts` | source diff |
| No assertion removed or loosened | met; three cases of the probe now name the exact page | ready report |

**Staging:** no migration. The `staging` job found the database up to date; app and database match at 0235; Render serves `2e933e83`. The normal sign-in ran there in every click path of smoke [50000496064](https://github.com/Ivica1984/navora-mvp/actions/runs/50000496064). The page `/start` was not shown on staging; CI proves it.

| Follow-up | Goes to | When |
|---|---|---|
| UXR-462, UXR-463, UXR-464, CGR-388 | [SIGN-IN-WAIT-F1](SIGN-IN-WAIT-F1.md) | before real persons |
| CGR-387; the back link of the AI record page still guesses (`aia`, review 189) | READ-HONEST-REST | before real persons |
