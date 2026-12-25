---
id: SIGNED-OUT-SAID
title: The page says that she is signed out; typed text is not lost without a word
author: eng (contract draft, founder order #2830, FE-170); approved by po 2026-12-18 19:39
status: approved
updated: 2026-12-18
---

# SIGNED-OUT-SAID

**Approved by `po` in the scheduled run of 2026-12-18 19:39 CET, with the amendments A1 to A5 below** (founder order FE-170, [#2830](https://github.com/Ivica1984/navora-mvp/issues/2830), option «Vertragsentwurf von eng»). The text below is the draft of `eng` from [`contract-drafts/SIGNED-OUT-SAID.md`](../../engineering/contract-drafts/SIGNED-OUT-SAID.md) (merged as `f1d7d871`), copied word for word; where an amendment and the draft differ, the amendment holds. **Build may start now** (first of the six packages of FE-170). Gate «Simulation, synthetic data»; before real persons the open `lca` question below is required.

### PO amendments (2026-12-18 19:39)

- **A1 (decision of `po`, approved):** `/login` is the one place for the signed-out words. The proxy case of AUT-409 is a **fix in this package, not a limit** (as `po` said on 2026-12-18 09:39).
- **A2 (gates at merge):** `cra` and `uxa` as the draft says, **plus `aia`** (`aia-gate:`), because the package changes the session rule of `src/lib/supabase/proxy.ts` and of `requireUser`, the door to every protected page, and AUT-409 is a finding of `aia`. `aia` is not paused; its gate line is still mandatory for this package. One gate window on one head (PO_MERGE_PROCESS §4a).
- **A3 (`lca`, open, no answer by `po`):** whether unsent text of a person who does not come back may stay in the tab's memory, and whether field and visit time may stand on `/login` (#2806, point 2 of the proposed fix). For the simulation the conservative default of the draft holds: delete on any change of person and on her own sign-out; no time limit is invented; `/login` names field and visit time, never the text. Before real persons the `lca` answer is required; the ready report names this as a limit. `po` sets no legal rule.
- **A4 (fail closed, a hard condition):** a «not available» answer of the sign-in service never lets a request read or show data. The unit case «retryable error never grants access» and the e2e case «no client data on `/login`» are required tests, not options.
- **A5 (staging):** if the smoke cannot end a session on the server without a global sign-out of the synthetic pilot accounts (SIGN-OUT-SCOPE), the path covers the «not available» half and the ready report names the limit; no fault switch is added for it.

**Why `eng` writes this draft:** founder order of 2026-12-18 (about 18:45, live to `eng`, relayed on [#2830](https://github.com/Ivica1984/navora-mvp/issues/2830)). For the six packages SIGNED-OUT-SAID, FIELD-DEGRADE-1-F1, SIGNAL-READ-LIMIT, PAUSE-MOVE-F2, SAVED-SAID and LOOK-BACK-UNSEEN, `eng` writes a contract draft from the findings already on record. `po` approves it in its next run, and `eng` builds right after. `po` copies the approved text into `docs/agents/briefs/SIGNED-OUT-SAID.md` (PO-owned). Nothing in this draft is a new rule: every criterion comes from CGR-404 (`cra`), UXR-488 and UXR-489 (`uxa`), AUT-409 (`aia`), [#2806](https://github.com/Ivica1984/navora-mvp/issues/2806) and the contract input of `eng` ([`SIGNED-OUT-SAID_CONTRACT_INPUT.md`](../../engineering/probes/SIGNED-OUT-SAID_CONTRACT_INPUT.md)).

Block TEAM (FE-153). Before real persons. No migration. AI label: no model; a fixed rule.

## Problem (IMPLEMENTED code, read and measured; see the contract input)

1. **One answer for two things.** `requireUser` (`src/lib/auth/session.ts`) and `answerJsonQuestion` (`src/lib/http/json-question.ts`) treat «her session has ended» and «the sign-in service did not answer» alike: `/login` and HTTP 401. A short outage of the sign-in service therefore sends her to `/login`.
2. **The page does not say it.** `askJson` (`src/lib/http/ask-json.ts`) returns the same `null` for 401, for the way to `/login` and for no connection. On `/field`, `/team` and `/operations` the banner then says only «nicht aktualisiert»; «Erneut laden» can never work; client data stay on the screen until her next tap (CGR-404, UXR-488).
3. **Typed text goes without a word.** `ForgetUnsentText` (`src/lib/ui/unsent-text.tsx`) deletes the unsent text when the protected layout closes, so the way to `/login` deletes what she typed. After the sign-in the field is empty and nothing names it (UXR-489).
4. **Proxy case (AUT-409).** `src/lib/supabase/proxy.ts` sends to `/login` whenever `getClaims()` returns no claims, also when the refresh of an expired token fails for lack of connection. With a symmetric signing key it asks the sign-in service on every request. On `navora-staging` the current key is ES256 (read from the edge logs, 2026-12-18 17:09, #2806), so the second half does not occur there today; the code case stays valid for any project with a symmetric key.

## Users and journey step

Carer on `/field` (writing an observation, a report, an interruption follow-up, a safety alert); team member and planner on `/team`; operations on `/operations`. Step: any work in an open page when her session ends elsewhere (signed out on another device, session revoked) or when the sign-in service does not answer.

## Outcome

When her session has ended, she reads that she is signed out, sees no client data any more and can sign in again. What she typed but did not save is named (field and visit time, never the text) and comes back for her alone after she signs in again in the same tab. When only the sign-in service does not answer, nothing says «signed out» and her text stays.

## Acceptance criteria

Server rule (one shared rule in `src/lib/auth/`, used by `requireUser`, `answerJsonQuestion` and the proxy):
- [ ] Unit: `AuthSessionMissingError`, `AuthApiError` 401/403 (`session_not_found`, `bad_jwt`) → «signed out»: page to `/login`, JSON question 401.
- [ ] Unit: `AuthRetryableFetchError` (status 0, 500, 504) → «not available»: the page throws to its own error page (FIELD-TEXT-KEEP holds the text), the JSON question answers 500. Fail closed in every case: nothing is read or shown.
- [ ] Unit (AUT-409): the proxy with a retryable error from the refresh and from `getUser` lets the request through to the page, which fails closed by the rule above; `session_not_found` and `bad_jwt` still go to `/login`.
- [ ] Unit: `askJson` tells «signed out» (401, or `opaqueredirect` to `/login`) from «no answer» (everything else). The red probe cases of [#2814](https://github.com/Ivica1984/navora-mvp/pull/2814) (R1 to R5) turn green.

Pages (e2e at 390 px and 1440 px, synthetic data):
- [ ] Type an observation on `/field`, end the session on the server. After at most 60 s `/login` is in view with the signed-out words, no client data are visible, and the focus is on the heading (#2806 criterion 1; `/login` as the one place for the words, aia review 193 supports this).
- [ ] `/login` names the field and visit time of the unsent text, never the text itself.
- [ ] She signs in again as the same person in the same tab: the text is back in the same form, marked «nicht gespeichert», and is sent only by her tap (#2806 criterion 2).
- [ ] She taps «Beobachtung speichern» before the page has noticed: the same words appear and the text is not lost (#2806 criterion 3).
- [ ] Another person signs in on this tab: nothing of the text is left, before anything renders (#2806 criterion 4).
- [ ] Without a connection, and with the sign-in service stopped in the e2e stand-in, the page does not say «signed out» and the text stays (#2806 criterion 5; row 3 of the contract input), also with an expired access token (aia review 193).
- [ ] `/team` and `/operations`: session ended on the server → after at most 60 s the signed-out words, no client data (CGR-404 names all three pages).
- [ ] Her own «Abmelden» (the `/start` form of SIGN-IN-WAIT-F1, the menu, the «Zugang beendet» screen) deletes the text before the request is sent.
- [ ] Back button after «Abmelden» does not show the old `/field` page with client data (UNKNOWN today; an e2e case of this package).

Negative and permission cases:
- [ ] No path shows the text of one person to another person.
- [ ] No client data on `/login` in any state.
- [ ] A retryable error never grants access (no read, no page data).

Staging (STAGING 3a): one path in `tests/staging-smoke/` for the half staging can show: sign in, open `/field`, the signed-out state after the server ends the session; the logs contain only `alg` and `kid` of the token header, never the token (proposal (2) of #2806). Whether the smoke can end a session on the server without signing out the pilot accounts globally depends on SIGN-OUT-SCOPE; if not, the path covers the «not available» half and the report names the limit.

## Rules and their input class

- «Session ended» vs «sign-in service not available»: a technical fact of the sign-in service, not a care rule. Fail closed.
- Unsent text kept for the same person in the same tab: FIELD-TEXT-KEEP rules unchanged (only the tab's memory, no storage outside it, sent only by her tap).
- No rule of the class *clinical content* or *care-context fact*.

## AI leverage

No AI. Reason: a security and session rule must be deterministic and fail closed. Remove: she no longer types an observation a second time after an unseen sign-out. Rules: the shared session rule above. Monitor: the 30 s signal read notices a session ended elsewhere. Human decides and signs: unchanged (she sends her text by her own tap).

## Integration (FE-136)

1. Views: `/field`, `/team`, `/operations`, `/login`, `/start` (sign-out), the «Zugang beendet» screen. Day, week, month and management plan views unchanged.
2. Shared records: none written; no planning data.
3. Downstream: none.
4. Notifications, audit: no new notification; sign-out audit unchanged.
5. Deterministic rules: the shared session rule; RLS unchanged (the database refuses every read without a valid session regardless).
6. Staging path: as above (STAGING 3a).

## Gates and open questions before the build

- **`po`:** approve `/login` as the one place for the words (proposal; aia supports it) and the proxy case as a fix, not a limit (AUT-409).
- **`lca` (open on #2806):** may text of a person who does not come back stay in the tab's memory while the tab shows `/login`, and does it need a time limit? Until `lca` answers, `eng` proposes the conservative default for the simulation: delete on any change of person and on her own sign-out; no extra time limit is invented. The package is «Simulation, synthetic data» either way; before real persons the `lca` answer is required.
- **`cra`, `uxa`:** the signed-out words and the line that names the unsent field; whether «Anmeldedienst nicht erreichbar» needs its own line or the FIELD-NO-NET words suffice.
- Gates at merge: `cra`, `uxa` (both named in the findings); `lca` before real persons.

## Out of scope

- Which devices «Abmelden» ends (SIGN-OUT-SCOPE, AUT-408) and one sign-out route for all buttons (SIGN-OUT-ONE-PATH): own packages.
- Session lifetime of the production project (CGR-405).
- Any storage of text outside the tab's memory; a reload of `/login` empties the tab (limit, named in the report).
- The signing key of `yunelora-prod` (not read).

## Plan and estimate (estimate)

Order: server rule and `askJson` with unit cases (from the probe) → text store keyed by person and `/login` words → e2e cases → staging path. 2 to 3 hourly runs after approval. Branch `feature/signed-out-said`, one draft PR, `Writer:` line.

## PO record

- 2026-12-18 19:39 CET (`po`, scheduled run, signal (e) founder order on #2830): approved with A1 to A5. Residual list for the merge: the acceptance criteria above and A2 to A5; findings after the gate window go to named follow-ups (PO_MERGE_PROCESS §4a (4)). AI label: no model; a fixed rule on synthetic data.
- 2026-12-19 08:39 CET (`po`, scheduled run, signal (b) `aia-gate: #2833 ebba3b5f clear`): gate lines `cra`, `uxa`, `aia` all `clear` on `ebba3b5f`; section 4 holds; **merged** as `5bbbd14d` ([record](https://github.com/Ivica1984/navora-mvp/pull/2833#issuecomment-7863277490)). Gate «Simulation, synthetic data»; not an acceptance. Follow-ups: UXR-494, UXR-495, CGR-406, AUT-415. CGR-404 closes. `lca` #2806 stays open, required before real persons.
- 2026-12-25 13:39 CET (`po`, scheduled run): **`lca` answer to A3 recorded** ([#2806](https://github.com/Ivica1984/navora-mvp/issues/2806), `docs/agents/journal/2026-12-24-1844-lca.md`, merged with #2990 as `7c645948`). Advisory, not legal advice: Phase A synthetic data compliant under every plausible interpretation; `/login` content stays as built and must not grow (no client, area, case or text). **Placed by `po` (as `lca` asks):** a precondition of «released for real persons and data» on the Phase-B data-security list, owner + controller (D-12): on which devices carers use `/field` (managed, shared or private), with which screen lock, and whether the controller accepts holding the unsent text without a time limit or sets a deletion period; a legal adviser only if private devices (BYOD). `po` sets no number and answers no legal question. Not a condition of any Phase-A merge or of the TEAM hand-over at the gate «Simulation, synthetic data».
