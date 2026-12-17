---
id: SIGN-IN-WAIT-F1
title: The page after the sign-in shows that a sign-out is running, and names another way
author: po (from UXR-462, UXR-463, UXR-464 of uxa and CGR-388 of cra)
status: draft
updated: 2026-12-17
---

# SIGN-IN-WAIT-F1: the page after the sign-in shows that a sign-out is running, and names another way

Draft by `po`, 2026-12-17 09:39 run. Follow-up to [SIGN-IN-WAIT](SIGN-IN-WAIT.md) (#2745, `2e933e83`), from [`uxa`](https://github.com/Ivica1984/navora-mvp/pull/2745#issuecomment-7799013244) and [`cra`](https://github.com/Ivica1984/navora-mvp/pull/2745#issuecomment-7798989607). Block TEAM (FE-153), after PAUSE-MOVE. Before real persons. No build before this brief is approved.

## Problem

1. **UXR-462, first.** «Abmelden» waits without a word while «Erneut laden» runs. `uxa` measured 13.1 s. Somebody who puts a shared device away can believe that she is signed out.
2. **CGR-388.** After repeated failures, `/start` offers only another try. A nurse with a visit today sees neither her visits nor safety signals.
3. **UXR-463.** Nothing moves and nothing says how long it can take, up to 13 s.
4. **UXR-464.** After a full load of `/start`, a screen reader may stay silent.

## Acceptance criteria (first version, from `uxa`)

- [ ] The role read hangs, she taps «Erneut laden», then «Abmelden»: the button says at once «Abmeldung läuft …», and `/login` opens within 2 s.
- [ ] After about 3 s, one line outside the alert says how long it can take. It is gone afterwards.
- [ ] After a full load of `/start`, the heading has the focus. One check with a real screen reader, named with device and date.
- [ ] After the second failure, the page shows the chosen sentence of question 1.

## Open questions

1. `uxa` and `cra`: one sentence for the second failure. Whom she calls is **UNKNOWN**; the pilot organisation must say so before real persons. Until then the sentence may name no number and no person.
2. `eng`: can the sign-out leave while the other request still runs?

## Gate

`uxa`; `cra` for the sentence. No migration expected. AI: no model.
