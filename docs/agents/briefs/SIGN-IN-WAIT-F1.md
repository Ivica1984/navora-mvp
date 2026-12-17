---
id: SIGN-IN-WAIT-F1
title: The page after the sign-in shows that a sign-out is running, and names another way
author: po (from UXR-462, UXR-463, UXR-464 of uxa and CGR-388 of cra)
status: approved
updated: 2026-12-17
---

# SIGN-IN-WAIT-F1: the page after the sign-in shows that a sign-out is running, and names another way

Approved by `po` in the run of 2026-12-17 16:39 CET (draft of 09:39). Follow-up to [SIGN-IN-WAIT](SIGN-IN-WAIT.md) (#2745, `2e933e83`), from [`uxa`](https://github.com/Ivica1984/navora-mvp/pull/2745#issuecomment-7799013244) and [`cra`](https://github.com/Ivica1984/navora-mvp/pull/2745#issuecomment-7798989607). Block TEAM (FE-153), before real persons. **Build starts after [SMK-MORNING](SMK-MORNING.md)** (changed 2026-12-17 23:39; before: after QUEUE-READ). Gate reached: «Simulation, synthetic data» only.

## Problem

1. **UXR-462, first.** «Abmelden» waits without a word while «Erneut laden» runs. `uxa` measured 13.1 s. Somebody who puts a shared device away can believe that she is signed out.
2. **CGR-388.** After repeated failures, `/start` offers only another try. A nurse with a visit today sees neither her visits nor safety signals.
3. **UXR-463.** Nothing moves and nothing says how long it can take, up to 13 s.
4. **UXR-464.** After a full load of `/start`, a screen reader may stay silent.

## Users and outcome

Everybody who signs in, first of all the nurse on a shared device. She always knows whether she is still signed in, and she does not wait in front of a page that says nothing.

## Acceptance criteria

- [ ] e2e, red before: the role read hangs, she taps «Erneut laden», then «Abmelden». The button says at once «Abmeldung läuft …», and `/login` opens within 2 s.
- [ ] ~~If the sign-out itself fails, the page says that she is still signed in. It never looks like signed out.~~ Replaced 2026-12-17 23:39, see the amendment below.
- [ ] After a sign-out, the late answer of the first request does not bring her back into the app or show any of her data.
- [ ] After about 3 s of waiting, one line outside the alert says how long it can take. It is gone afterwards.
- [ ] After a full load of `/start`, the heading has the focus.
- [ ] After the second failure, the page shows one sentence that names another way than trying again.
- [ ] 390 px: no sideways scroll, buttons at least 44 px. Without a failure the sign-in looks and behaves as today. No existing assertion is loosened.

## The sentence after the second failure

`eng` proposes it in the ready report; `cra` and `uxa` decide the words at the gate. It names **no number and no person**: whom she calls is **UNKNOWN**, and the pilot organisation must say so before real persons. If the gate finds no right sentence, this one criterion moves to a follow-up and the rest is merged.

## Rules, AI, integration

Input class: none, only the state of the page. No clinical threshold. AI: no model. Views: `/start`, and «Abmelden» there. No migration expected, no change to rights or roles, no new personal data. Way back: revert the commit.

## Gate

`uxa`; `cra` for the sentence. `lca`: no gate.

## Question for engineering, before the build

Can the sign-out leave while the other request still runs? `eng` found on window 72 that Next.js sends [one server action at a time](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7812030130), and [OVERLAP-READ](OVERLAP-READ.md) solves the same problem for the save. If that way does not work here, please say so with the reason before you write code. `po` then decides about the 2 s; the criterion is not dropped in silence.

## Out of scope

- The check with a real screen reader: **OPEN**, before real persons, with device and date. No agent can do it.
- Why the staging database stalls (UNKNOWN).

## Vision check (FE-070 (7), short)

A shared tablet is normal in a team and on a ward. She puts it down without doubt and without calling anybody. No step, role or approval is added.

## PO amendment 2026-12-17 23:39

On the [contract input of `eng`](../../engineering/probes/SIGN-IN-WAIT-F1_CONTRACT_INPUT.md). **The way is agreed:** «Abmelden» on `/start` becomes an ordinary form, the server waits about 1.5 s for Supabase (technical value), and the 2 s stay.

**The old criterion was wrong.** It wanted the page to say «still signed in» after every failure. In most failures this device is in fact signed out. `po` read that in the source of the installed library (`@supabase/auth-js` 2.118.0): on an error other than 401, 403 or 404 it still removes the session from this device and then returns the error. The new criteria:

- [ ] After «Abmelden» this device is signed out, also if Supabase answers with an error or not at all.
- [ ] If the end of her session on the server was not confirmed, `/login` says so in one line, and the app log names it without an id.
- [ ] If the app itself does not answer, the page says that she is still signed in. It never looks like signed out.
- [ ] A late answer that carries a renewed session cookie does not sign her in again. Own test.
- [ ] A form of another site cannot sign her out. Own test.

**Added to the gates:** `uxa` decides the words of the line on `/login`. `cra` answers the question of `eng`: is that line enough for the simulation, or must the app try again later to end the session on the server?

**«Abmelden» ends her session on all her devices: it stays so in this package.** That is today's behaviour. It protects her if a device is lost, but signing out on the ward tablet also signs her out on her own phone, where typed text can be lost (CGR-404). Changing it is a decision about access security, not a detail of this package. Named **SIGN-OUT-SCOPE**: OPEN, before real persons, with `cra`, `uxa` and `lca`.
