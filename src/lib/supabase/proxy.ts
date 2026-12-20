import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isPublicPath, LOGIN_PATH, SIGNED_OUT_MARK } from "@/lib/auth/paths";
import { sessionState } from "@/lib/auth/session-rule";
import { SIGN_OUT_PATH, SIGNED_OUT_COOKIE, isAuthCookie } from "@/lib/auth/sign-out-rules";
import { errorFields, logEvent } from "@/lib/log";
import { getSupabaseEnv } from "./env";

/**
 * Runs on every matched request (src/proxy.ts):
 * 1. refreshes the Supabase session and writes rotated cookies to the response;
 * 2. redirects requests without a valid session to /login.
 *
 * SIGN-IN-WAIT-F1 (ADR-275): on the sign-out route it does not refresh the session (the route deletes it, and a
 * refreshed cookie on the same response could bring it back). While the signed-out marker is on this device, every
 * session cookie is ignored until she signs in again: a late answer that carried a renewed cookie signs nobody in.
 *
 * SIGNED-OUT-SAID (ADR-278, AUT-409): only a session that has ended goes to /login. When the sign-in service does not
 * answer (no connection while the expired token is renewed, or every request with a symmetric signing key), the request
 * goes on to the page, and the page's own requireUser() refuses it by the same rule (her error page, JSON 500). That
 * grants nothing: every page, query and command checks the session again, and the database refuses every read without a
 * valid token (RLS). It only keeps a short outage from sending her to /login and deleting what she typed.
 *
 * This is the coarse outer guard. It is not the only one: the (protected) layout
 * and every query/command call requireUser() again (ADR-017).
 */
export async function updateSession(
  request: NextRequest,
  extraRequestHeaders: Record<string, string> = {}
) {
  // Forwards the (possibly refreshed) cookies AND extra headers such as the
  // per-request CSP nonce (T11) to the page render.
  const next = () => {
    const headers = new Headers(request.headers);
    for (const [name, value] of Object.entries(extraRequestHeaders)) {
      headers.set(name, value);
    }
    return NextResponse.next({ request: { headers } });
  };

  const pathname = request.nextUrl.pathname;
  if (pathname === SIGN_OUT_PATH) return next();

  if (request.cookies.has(SIGNED_OUT_COOKIE)) {
    const stale = request.cookies.getAll().map(({ name }) => name).filter(isAuthCookie);
    for (const name of stale) request.cookies.delete(name); // the page never sees them
    if (isPublicPath(pathname)) return next(); // /login: the sign-in removes the marker
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = LOGIN_PATH;
    loginUrl.search = "";
    const redirect = NextResponse.redirect(loginUrl);
    for (const name of stale) redirect.cookies.set(name, "", { path: "/", maxAge: 0 });
    return redirect;
  }

  // SIGNED-OUT-SAID: a request that carried a session cookie had a session; if it has ended, /login says so.
  const hadSession = request.cookies.getAll().some(({ name }) => isAuthCookie(name));
  let response = next();
  const { url, key } = getSupabaseEnv();

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers?: Record<string, string>) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = next();
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        // Cache headers supplied by @supabase/ssr so responses carrying a
        // refreshed session are never cached by a CDN.
        for (const [header, headerValue] of Object.entries(headers ?? {})) {
          response.headers.set(header, headerValue);
        }
      },
    },
  });

  // Do not run code between createServerClient and this call: it validates the
  // JWT and triggers the token refresh. Never use getSession() for authorization.
  const { data, error } = await supabase.auth.getClaims();
  const state = sessionState(Boolean(data?.claims?.sub), error);

  if (state === "unavailable") {
    if (!isPublicPath(pathname)) logEvent("warn", "auth.unavailable", { op: "proxy", ...errorFields(error) });
    return response;
  }

  if (state === "signed_out" && !isPublicPath(pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = LOGIN_PATH;
    loginUrl.search = hadSession ? `?${SIGNED_OUT_MARK}=1` : "";

    const redirect = NextResponse.redirect(loginUrl);
    for (const cookie of response.cookies.getAll()) {
      redirect.cookies.set(cookie);
    }
    return redirect;
  }

  return response;
}
