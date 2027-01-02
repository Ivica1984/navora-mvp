import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { LOGIN_PATH } from "@/lib/auth/paths";
import {
  SIGN_OUT_FETCH_HEADER,
  SIGN_OUT_SERVER_LIMIT_MS,
  SIGN_OUT_UNCONFIRMED_COOKIE,
  SIGN_OUT_UNCONFIRMED_MAX_AGE_S,
  SIGNED_OUT_COOKIE,
  SIGNED_OUT_MAX_AGE_S,
  isAuthCookie,
  isSameOriginRequest,
} from "@/lib/auth/sign-out-rules";
import { errorFields, logEvent } from "@/lib/log";
import { getSupabaseEnv } from "@/lib/supabase/env";

// SIGN-IN-WAIT-F1 (ADR-275): «Abmelden» on /start. An ordinary POST, not a server action, so it never waits behind
// «Erneut laden» in the queue of Next.js, and a plain form reaches it before the page's script has loaded.
// 1. Only a request of our own site (Origin check, fail closed).
// 2. The server gives Supabase SIGN_OUT_SERVER_LIMIT_MS to end her session on the server.
// 3. Whatever the answer, this response deletes every session cookie of this device and sets the signed-out marker,
//    so this device is signed out. Nothing the library writes reaches the response: it could carry a renewed session.
// 4. If the end on the server was not confirmed, the log says so (no id) and /login gets one line.
// The proxy does not refresh the session on this path (src/lib/supabase/proxy.ts).
const NO_STORE = { "Cache-Control": "no-store" } as const;

type Ended = { confirmed: true } | { confirmed: false; code: string; status?: number };

function failed(error: unknown, fallback: string): Ended {
  const { code, status } = errorFields(error);
  return { confirmed: false, code: code ?? fallback, status };
}

async function endServerSession(request: NextRequest): Promise<Ended> {
  let supabase;
  try {
    const { url, key } = getSupabaseEnv();
    supabase = createServerClient(url, key, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: () => undefined, // the response deletes the cookies itself (point 3)
      },
    });
  } catch {
    return { confirmed: false, code: "CLIENT" };
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<"NO_ANSWER">((done) => (timer = setTimeout(() => done("NO_ANSWER"), SIGN_OUT_SERVER_LIMIT_MS)));
  try {
    const answer = await Promise.race([
      supabase.auth.signOut().then(
        ({ error }): Ended => (error ? failed(error, "ERROR") : { confirmed: true }),
        (error: unknown): Ended => failed(error, "THROWN")
      ),
      limit,
    ]);
    return answer === "NO_ANSWER" ? { confirmed: false, code: "NO_ANSWER" } : answer;
  } finally {
    clearTimeout(timer);
  }
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request.headers)) {
    logEvent("warn", "auth.sign_out_refused", { code: "CROSS_SITE" });
    return new NextResponse("Abmeldung abgelehnt.", { status: 403, headers: { ...NO_STORE, "content-type": "text/plain; charset=utf-8" } });
  }

  const started = Date.now();
  const ended = await endServerSession(request);
  if (!ended.confirmed) {
    logEvent("warn", "auth.sign_out_unconfirmed", { code: ended.code, status: ended.status, durationMs: Date.now() - started });
  }

  const response = request.headers.get(SIGN_OUT_FETCH_HEADER) === "1"
    ? NextResponse.json({ to: LOGIN_PATH }, { headers: NO_STORE })
    : new NextResponse(null, { status: 303, headers: { ...NO_STORE, Location: LOGIN_PATH } });

  const secure = request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
  for (const { name } of request.cookies.getAll()) {
    if (isAuthCookie(name)) response.cookies.set(name, "", { path: "/", maxAge: 0 });
  }
  response.cookies.set(SIGNED_OUT_COOKIE, "1", { path: "/", maxAge: SIGNED_OUT_MAX_AGE_S, httpOnly: true, sameSite: "lax", secure });
  if (!ended.confirmed) {
    response.cookies.set(SIGN_OUT_UNCONFIRMED_COOKIE, "1", { path: LOGIN_PATH, maxAge: SIGN_OUT_UNCONFIRMED_MAX_AGE_S, httpOnly: true, sameSite: "lax", secure });
  }
  return response;
}
