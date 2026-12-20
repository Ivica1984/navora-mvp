// Pure route rules for the proxy — no Next or Supabase imports, unit-tested.

/** Routes reachable without a session. Everything else requires sign-in. */
// SIG2 (ADR-076): the service worker script (no data) and the sender's entry point (bearer secret, no session).
// Q1 (a), ADR-220: /api/version (commit, migration number, report draft mode and process start time only, no data).
const PUBLIC_PATHS: ReadonlySet<string> = new Set(["/login", "/sw.js", "/api/push/dispatch", "/api/version"]);

export const LOGIN_PATH = "/login";
/**
 * SIGNED-OUT-SAID (ADR-278): /login after her session ended elsewhere (not after her own «Abmelden»). The page then says
 * that she is signed out; the mark only chooses words and grants nothing.
 */
export const SIGNED_OUT_MARK = "abgemeldet";
export const SIGNED_OUT_LOGIN_PATH = `${LOGIN_PATH}?${SIGNED_OUT_MARK}=1`;
export const HOME_PATH = "/operations";
/** The nurse's day view (F1). */
export const FIELD_PATH = "/field";
/** SIGN-IN-WAIT: signed in, but her start page is not known. Needs a session like every route that is not public. */
export const START_PATH = "/start";

/**
 * Landing page after sign-in, derived from the user's organisation roles
 * (server data, never a request parameter → no open redirect).
 * Users whose only role is `nurse` land in the field tool; everybody else,
 * including users without any membership, lands in Operations.
 * Role names are placeholders until Q4 / D-3.
 */
export function homePathForRoles(roles: ReadonlyArray<string>): string {
  return roles.length > 0 && roles.every((role) => role === "nurse") ? FIELD_PATH : HOME_PATH;
}

export function isPublicPath(pathname: string): boolean {
  const normalized =
    pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;

  return PUBLIC_PATHS.has(normalized);
}
