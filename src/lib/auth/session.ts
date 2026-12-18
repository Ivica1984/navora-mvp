import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";
import { errorFields, logEvent } from "@/lib/log";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SIGNED_OUT_LOGIN_PATH } from "./paths";
import { sessionState } from "./session-rule";

/**
 * SIGNED-OUT-SAID (ADR-278): the sign-in service did not answer. Not «signed out»: the page goes to its own error page,
 * which keeps her unsent text (FIELD-TEXT-KEEP), instead of /login. Nothing is read or shown either way.
 */
export class SignInUnavailableError extends Error {
  constructor() {
    super("sign-in service unavailable");
    this.name = "SignInUnavailableError";
  }
}

/**
 * Data-access guard. Call at the start of every query and command, not only in
 * layouts: layouts and pages render independently, so a layout check alone does
 * not protect a page's data (ADR-017).
 *
 * Uses getUser(), which asks the Auth server, so a revoked session is rejected
 * even while its JWT has not expired yet. Memoised per request with React
 * cache() (TD-23): layout, page queries and commands share one Auth round-trip.
 *
 * SIGNED-OUT-SAID (ADR-278): a session that has ended → /login; a sign-in service that does not answer →
 * SignInUnavailableError (her error page). Fail closed in both cases.
 */
export const requireUser = cache(async function requireUser() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  const state = sessionState(Boolean(data.user), error);

  if (state === "unavailable") {
    logEvent("warn", "auth.unavailable", { op: "require_user", ...errorFields(error) });
    throw new SignInUnavailableError();
  }
  if (state !== "signed_in" || !data.user) {
    // The proxy already sent every request without a session to /login, so this one had a session that has ended.
    redirect(SIGNED_OUT_LOGIN_PATH);
  }

  return { user: data.user, supabase };
});

/** For pages that behave differently when a session exists (e.g. /login). */
export async function getOptionalUser() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();

  return data.user ?? null;
}
