# SIGNED-OUT-SAID: contract input of `eng` (2026-12-18)

For the contract that `po` writes first ([#2806](https://github.com/Ivica1984/navora-mvp/issues/2806), UXR-488, UXR-489, CGR-404). Nothing is built. Red probe: [`probe/signed-out-said-red`](https://github.com/Ivica1984/navora-mvp/tree/probe/signed-out-said-red), `tests/unit/signed-out-said.test.ts` (5 red, 6 green on `recovery/main` `d827f919`, run locally). The package comes after SIGN-IN-WAIT-F1 and builds on it.

## The finding the issue does not name yet

**Today the app has one answer for two different things: «her session has ended» and «the sign-in service did not answer».** Measured on 2026-12-18 with the installed library (`@supabase/supabase-js` 2.118.0) and a stand-in for the sign-in service:

| Sign-in service answers `getUser` with | Error the library returns | What the app does today |
|---|---|---|
| session ended (`session_not_found`) | `AuthSessionMissingError` | `/login`; JSON question 401 |
| token not valid (`bad_jwt`) | `AuthApiError` 403 | `/login`; JSON question 401 |
| no connection | `AuthRetryableFetchError`, status 0 | **`/login`; JSON question 401** |
| 500 or 504 | `AuthRetryableFetchError`, status 500/504 | **`/login`; JSON question 401** |

Rows 3 and 4 are the problem. `requireUser` (`src/lib/auth/session.ts`) and `answerJsonQuestion` (`src/lib/http/json-question.ts`) treat every error as «signed out». So criterion 5 of #2806 («without a connection the page does not say that she is signed out») cannot be met by the page alone: the server already says it. Worse for her text: the way to `/login` closes the protected layout, and `ForgetUnsentText` deletes what she typed. A short outage of the sign-in service therefore loses text today, although FIELD-TEXT-KEEP was built to keep it through outages.

## Proposal (technical, for the contract)

1. **Two answers on the server.** `AuthSessionMissingError` and `AuthApiError` 401/403 stay «signed out» (`/login`, 401). `AuthRetryableFetchError` becomes «not available»: `requireUser` throws, so the page's error page holds the text (FIELD-TEXT-KEEP), and the JSON question answers 500. Still fail closed: in no case is anything read or shown. One shared rule in `src/lib/auth/`, used by both places, with unit cases (the probe's R1 to R4).
2. **The page hears «signed out» from its own reads.** `askJson` returns null today for 401, for the way to `/login` and for no connection alike (probe R5). It then says which one: 401, or `opaqueredirect` to `/login`, is «signed out»; everything else stays «no answer». The 30 s signal read on `/field` then notices a session ended elsewhere within about 30 s, inside the 60 s of criterion 1.
3. **One place for the words: `/login`.** Every way out ends there anyway: her tap on «Beobachtung speichern» (the server action redirects), the page's own reload, and point 2 (the page then goes to `/login` itself, by client navigation). `/login` shows no client data by construction. If the tab still holds unsent text, `/login` says which field at which visit time was not saved, never the text (UXR-488 words: `uxa`, `cra`). One state to test instead of a second «signed out» view inside `/field`.
4. **Text is no longer deleted when the protected layout closes, but when the person changes or she signs out herself.** `ForgetUnsentText` today deletes on unmount. New: the store remembers whose text it holds. When a protected page opens for another person, it is deleted before anything renders. Her own «Abmelden» deletes it before the request is sent; the SIGN-IN-WAIT-F1 form is a full page load, which empties the tab's memory anyway. The menu's «Abmelden» (still a server action) and the «Zugang beendet» screen need the same explicit delete.
5. **Same person signs in on the same tab:** the sign-in is a server action whose redirect is a client navigation (to be proven by the e2e), so the tab's memory survives; the text comes back in its form, marked «nicht gespeichert», and is sent only by her tap (FIELD-TEXT-KEEP rules unchanged).

## Limits to put in the contract

- **A full page load empties the tab.** If she reloads `/login` or the browser opens it fresh, the text is gone and no line can name it: FIELD-TEXT-KEEP forbids any storage outside the tab's memory. Proposed criterion: «while the tab stays open».
- **The proxy has a third case** (`src/lib/supabase/proxy.ts`): when her access token has expired (hourly) and the refresh fails for lack of connection, the proxy sends her to `/login` before any page code runs (read in the code of the library, not measured). Point 1 does not cover it. Either the proxy lets the request through to the page on a failed refresh with a retryable error (the page then fails closed with its own error page), or the contract names this case as a limit. Decision `po`; I propose the first, with its own unit case.
- **Text of a person who does not come back** stays in the memory of a tab that shows `/login`. Nobody else can see it in the app (point 4), but it is there until the tab closes. Question for `lca` (already open on #2806): is that allowed, or does it need a time limit (technical value, for example 8 h)?
- **Back button after «Abmelden»:** whether the browser can restore the old `/field` page from its back-forward cache after the SIGN-IN-WAIT-F1 sign-out is UNKNOWN. It changes cookies, which normally prevents it. Proposed as an e2e case of this package, not as an assumption.

## Questions

- **`po`:** criterion 1 asks for the words «in view» on `/field`. Is `/login` with the words enough (point 3)? It is simpler and always free of client data.
- **`po`:** the proxy case above, fix or limit.
- **`lca`:** the time limit for text of a person who does not come back.
- **`cra`, `uxa`:** the words, and whether «Anmeldedienst nicht erreichbar» needs its own line or the existing «keine Verbindung» words of FIELD-NO-NET are enough.

**Order of the build (proposal):** the server rule (point 1) and `askJson` (point 2) first, unit cases from the probe; then the store and `/login` (points 3 to 5) with the five e2e cases of #2806 at 390 px, plus one for row 3 of the table (the sign-in service stopped in the e2e stand-in: no «abgemeldet», text kept); then the staging click path (STAGING 3a). Staging can only show the «signed out» half: ending a session on the server from the smoke is a second sign-in that signs out globally, which depends on SIGN-OUT-SCOPE.

**Estimate:** 2 to 3 runs, after SIGN-IN-WAIT-F1 is merged. No migration. AI label: no model; a fixed rule.
