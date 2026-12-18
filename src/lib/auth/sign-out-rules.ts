// SIGN-IN-WAIT-F1 (ADR-275): pure rules of «Abmelden» on /start. No Next or Supabase imports, unit-tested.

/** An ordinary route, not a server action: Next.js sends one server action at a time, and «Erneut laden» may be one. */
export const SIGN_OUT_PATH = "/auth/sign-out";

/** The page sends this header when it signs out with a request of its own; it then gets JSON instead of a redirect. */
export const SIGN_OUT_FETCH_HEADER = "x-yunelora-sign-out";

/**
 * Set on this device by the sign-out, removed only by a successful sign-in. While it is there, the proxy ignores every
 * session cookie: a late answer that carries a renewed session cookie cannot sign her in again.
 */
export const SIGNED_OUT_COOKIE = "yl-signed-out";

/** Set for /login only when Supabase did not confirm the end of her session on the server. Short-lived. */
export const SIGN_OUT_UNCONFIRMED_COOKIE = "yl-sign-out-unconfirmed";
export const SIGN_OUT_UNCONFIRMED_MAX_AGE_S = 120;

/** Same lifetime as the session cookies of @supabase/ssr (400 days), so the marker never ends before a stale session. */
export const SIGNED_OUT_MAX_AGE_S = 400 * 24 * 60 * 60;

/** Longest wait of the server for Supabase (technical value, brief: «about 1.5 s»). */
export const SIGN_OUT_SERVER_LIMIT_MS = 1_500;

/** Longest wait of the page for the app. After it the page says that she is still signed in on this device. */
export const SIGN_OUT_CLIENT_LIMIT_MS = 6_000;

/** The session cookies of @supabase/ssr: `sb-<ref>-auth-token`, its chunks `.0`, `.1`, …, and the code verifier. */
export function isAuthCookie(name: string): boolean {
  return /^sb-[^.]+-auth-token(?:\.\d+|-code-verifier)?$/.test(name);
}

type HeaderSource = { get(name: string): string | null };

/**
 * Only a form or request of our own site may sign her out (the same check Next.js makes for server actions). The host of
 * the `Origin` header must be the host the request was sent to; without `Origin`, the browser's `Sec-Fetch-Site` must say
 * `same-origin`. Anything else, also a missing answer, is refused: fail closed.
 */
export function isSameOriginRequest(headers: HeaderSource): boolean {
  const host = (headers.get("x-forwarded-host") ?? headers.get("host") ?? "").split(",")[0].trim().toLowerCase();
  const origin = headers.get("origin");
  if (origin !== null) {
    if (!host || origin === "null") return false;
    try {
      return new URL(origin).host.toLowerCase() === host;
    } catch {
      return false;
    }
  }
  return headers.get("sec-fetch-site") === "same-origin";
}
