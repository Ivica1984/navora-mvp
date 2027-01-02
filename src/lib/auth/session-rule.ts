// SIGNED-OUT-SAID (ADR-278, brief docs/agents/briefs/SIGNED-OUT-SAID.md): one rule for what an answer of the sign-in
// service means. Used by the proxy, `requireUser` and every JSON question, so the three can never disagree.
//
//   signed_in    she has a valid session.
//   signed_out   her session has ended (signed out elsewhere, revoked, no or a bad token): /login, JSON 401.
//   unavailable  the sign-in service did not answer (no connection, 5xx): her own error page, JSON 500.
//
// Fail closed in every case: only `signed_in` lets anything be read or shown. `unavailable` is never a way in; it only
// changes which refusal she gets, so a short outage does not send her to /login and delete what she typed.
// Only an error the library marks as a failed request counts as `unavailable`; anything it does not know is
// `signed_out`, the safer of the two for what stays on her screen.
// No Next or server-only import: the proxy runs this too. Pure, unit-tested.

import { isAuthError, isAuthRetryableFetchError } from "@supabase/supabase-js";

export type SessionState = "signed_in" | "signed_out" | "unavailable";

/** Did the sign-in service fail to answer (as opposed to answering «no session»)? */
export function isSignInUnavailable(error: unknown): boolean {
  if (isAuthRetryableFetchError(error)) return true;
  if (!isAuthError(error) || typeof error.status !== "number") return false;
  // The library makes every 5xx a retryable error today; a 5xx it passes on in another class is still no answer.
  // 429 (review F2, 2026-12-18 21:13): the service is too busy to answer; that says nothing about her session.
  return error.status >= 500 || error.status === 429;
}

/** What the answer of `getUser()` or `getClaims()` means. `found`: the answer named a user or claims. */
export function sessionState(found: boolean, error: unknown): SessionState {
  if (error) return isSignInUnavailable(error) ? "unavailable" : "signed_out";
  return found ? "signed_in" : "signed_out";
}
