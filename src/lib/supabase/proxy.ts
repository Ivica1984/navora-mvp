import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isPublicPath, LOGIN_PATH } from "@/lib/auth/paths";
import { SIGN_OUT_PATH, SIGNED_OUT_COOKIE, isAuthCookie } from "@/lib/auth/sign-out-rules";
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
  const { data } = await supabase.auth.getClaims();
  const isAuthenticated = Boolean(data?.claims?.sub);

  if (!isAuthenticated && !isPublicPath(request.nextUrl.pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = LOGIN_PATH;
    loginUrl.search = "";

    const redirect = NextResponse.redirect(loginUrl);
    for (const cookie of response.cookies.getAll()) {
      redirect.cookies.set(cookie);
    }
    return redirect;
  }

  return response;
}
