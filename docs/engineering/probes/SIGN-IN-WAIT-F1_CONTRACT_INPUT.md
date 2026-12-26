# SIGN-IN-WAIT-F1: contract input of `eng` (2026-12-17)

Answers the «Question for engineering, before the build» in the [brief](../../agents/briefs/SIGN-IN-WAIT-F1.md). Nothing is built. No red probe yet: the e2e for the first criterion is the first step of the build.

## Answer

**Yes, the sign-out can leave while the other request still runs.** «Abmelden» on `/start` becomes an ordinary form that the browser sends by itself, not a server action. It then does not stand in the queue of Next.js, and it also works before the script of the page has loaded.

**2 s can be kept only with a time limit.** Today the sign-out waits for Supabase without a limit.

**One criterion has to change (decision `po`).** It says: «If the sign-out itself fails, the page says that she is still signed in.» In most failures this would be untrue:

| Supabase answers the sign-out with | This device (session cookie) | Her session on the server |
|---|---|---|
| success | signed out | ended |
| error 500 or 504, or no connection | **signed out** | may still run |
| nothing at all | still signed in, the page waits without end | still runs |

Measured on 2026-12-17 with the installed library and a stand-in for Supabase, no browser. Today the app ignores the error in row 2 and opens `/login`.

## Proposal

1. The server gives Supabase about 1.5 s (technical value). Whatever the answer is, it then deletes the session cookie and opens `/login`. So this device is always signed out, and a shared tablet is safe to put down.
2. If Supabase did not confirm, the app log names it, and `/login` shows one line: on this device she is signed out; whether her session was also ended on the server is not known. Words: `uxa`.
3. «Du bist noch angemeldet» appears only if the app itself does not answer, because then nothing was deleted.
4. A late answer of «Erneut laden» cannot lead her back: the page that waited for it is gone. One case needs its own test: the late answer may carry a renewed session cookie. The order must not bring that cookie back.
5. Only a form of our own site may sign her out (check of the origin, as Next.js does for server actions).

Proposed new wording of the criterion: «After "Abmelden" this device is signed out, also if Supabase fails or does not answer. If the end of the session was not confirmed, `/login` says so. If the app does not answer, the page says that she is still signed in.»

## Two questions

- **For `cra`:** is point 2 enough for the simulation, or must the app try again later to end the session on the server?
- **For `po`, older than this package:** «Abmelden» ends her session on **all** her devices, because the library does so unless told otherwise. A nurse who signs out on the ward tablet is then also signed out on her own phone. Is that wanted? I change nothing without a decision. On a lost device it is useful; during a visit it may cost her typed text.

**Estimate:** 1 to 2 runs. No migration. AI label: no model; a fixed rule.
