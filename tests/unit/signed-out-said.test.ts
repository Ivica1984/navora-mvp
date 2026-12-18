import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthApiError, AuthRetryableFetchError, AuthSessionMissingError } from "@supabase/supabase-js";

/**
 * PROBE, do not merge. SIGNED-OUT-SAID (#2806, UXR-488, UXR-489, CGR-404; contract by `po` still to come):
 * red reproduction on `recovery/main` of the part the page cannot fix by itself. Today the app has one answer for two
 * different things: «her session has ended» and «the sign-in service did not answer». So the page can never say
 * «abgemeldet» without also saying it, wrongly, when only the connection failed (criterion 5 of #2806).
 *
 * Red today (expected):
 *   R1, R2: the JSON questions answer 401 «unauthenticated» when the sign-in service is down (no connection, 504).
 *   R3, R4: every protected page and command sends her to /login when the sign-in service is down; the protected
 *           layout then closes and `ForgetUnsentText` deletes what she typed.
 *   R5:     the page's own question cannot tell «signed out» from «no connection»: both are `null`.
 * Green today (guards that must stay green): G1 to G3, a real end of the session stays «signed out», fail closed.
 *
 * The error classes are the ones the installed library returns; measured on 2026-12-18 with @supabase/supabase-js
 * 2.118.0 against a stand-in for the sign-in service: no connection → AuthRetryableFetchError status 0; 500 and 504 →
 * AuthRetryableFetchError; «session_not_found» → AuthSessionMissingError; «bad_jwt» → AuthApiError 403.
 * Synthetic ids only; no database, no AI model.
 */

let authError: Error | null = null;
const REDIRECT = "NEXT_REDIRECT_PROBE";

vi.mock("server-only", () => ({}));
vi.mock("@/features/push/dispatch", () => ({ kickDispatch: () => {} }));
vi.mock("react", async (importOriginal) => ({ ...(await importOriginal<typeof import("react")>()), cache: <F>(f: F) => f }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw Object.assign(new Error(REDIRECT), { to });
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: {
      getUser: async () => (authError ? { data: { user: null }, error: authError } : { data: { user: { id: "u-1" } }, error: null }),
    },
    rpc: async () => ({ data: [], error: null }),
  }),
}));
vi.mock("@/lib/log", () => ({ logEvent: () => {}, errorFields: () => ({}) }));

import * as mine from "@/app/api/signals/mine/route";
import { requireUser } from "@/lib/auth/session";
import { askJson } from "@/lib/http/ask-json";

const down = {
  "no connection to the sign-in service": () => new AuthRetryableFetchError("fetch failed", 0),
  "the sign-in service answers 504": () => new AuthRetryableFetchError("gateway timeout", 504),
};
const ended = {
  "the session was ended (session_not_found)": () => new AuthSessionMissingError(),
  "the token is not valid (bad_jwt)": () => new AuthApiError("invalid JWT", 403, "bad_jwt"),
};

const ask = () =>
  mine.POST(new Request("http://localhost/api/signals/mine", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }));

async function whereRequireUserGoes(): Promise<string> {
  try {
    await requireUser();
    return "page";
  } catch (e) {
    return (e as Error).message === REDIRECT ? `redirect ${(e as { to: string }).to}` : "error page";
  }
}

beforeEach(() => {
  authError = null;
});
afterEach(() => vi.unstubAllGlobals());

describe("R1, R2 (red): a JSON question does not answer «signed out» when only the sign-in service is down", () => {
  it.each(Object.entries(down))("%s: 500 «unavailable», not 401", async (_, make) => {
    authError = make();
    const res = await ask();
    expect(res.status).toBe(500);
  });
});

describe("G1 (green): a real end of the session stays 401", () => {
  it.each(Object.entries(ended))("%s: 401", async (_, make) => {
    authError = make();
    expect((await ask()).status).toBe(401);
  });
});

describe("R3, R4 (red): a protected page does not send her to /login when only the sign-in service is down", () => {
  it.each(Object.entries(down))("%s: the error page (her text stays, FIELD-TEXT-KEEP), never /login", async (_, make) => {
    authError = make();
    expect(await whereRequireUserGoes()).toBe("error page");
  });
});

describe("G2 (green): fail closed, a real end of the session still leads to /login and shows nothing", () => {
  it.each(Object.entries(ended))("%s: /login", async (_, make) => {
    authError = make();
    expect(await whereRequireUserGoes()).toBe("redirect /login");
  });
  it("signed in: the page", async () => {
    expect(await whereRequireUserGoes()).toBe("page");
  });
});

describe("R5 (red): the page's own question can tell «signed out» from «no connection»", () => {
  const signal = new AbortController().signal;
  const answerOf = async (make: () => Response | Promise<Response>) => {
    vi.stubGlobal("fetch", async () => make());
    return askJson("/api/signals/mine", {}, signal);
  };
  it("401 and a failed request give two different answers", async () => {
    const signedOut = await answerOf(() => Response.json({ error: "unauthenticated" }, { status: 401 }));
    const noConnection = await answerOf(() => Promise.reject(new TypeError("Failed to fetch")));
    expect(signedOut).not.toEqual(noConnection);
  });
  it("G3 (green): neither of them is an answer with rows", async () => {
    expect((await answerOf(() => Response.json({ error: "unauthenticated" }, { status: 401 })))?.rows).toBeUndefined();
    expect((await answerOf(() => Promise.reject(new TypeError("Failed to fetch"))))?.rows).toBeUndefined();
  });
});
