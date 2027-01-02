import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthApiError, AuthRetryableFetchError, AuthSessionMissingError } from "@supabase/supabase-js";

/**
 * SIGNED-OUT-SAID (ADR-278, brief docs/agents/briefs/SIGNED-OUT-SAID.md): the server half of «her session has ended» vs
 * «the sign-in service did not answer». These cases were the red probe of #2814 (R1 to R5, red on `recovery/main`
 * 2026-12-18); they are green with this package, and the guards G1 to G3 stay green.
 *
 *   R1, R2: a JSON question answers 500 «unavailable», not 401, when the sign-in service is down (no connection, 504).
 *   R3, R4: a protected page goes to its own error page, not /login, when the sign-in service is down, so the protected
 *           layout stays and `ForgetUnsentText` does not delete what she typed.
 *   R5:     the page's own question tells «signed out» from «no connection».
 *   G1–G3:  a real end of the session stays «signed out»; fail closed; neither answer carries rows (A4).
 *
 * The error classes are the ones the installed library returns; measured on 2026-12-18 with @supabase/supabase-js
 * 2.118.0 against a stand-in for the sign-in service: no connection → AuthRetryableFetchError status 0; 500 and 504 →
 * AuthRetryableFetchError; «session_not_found» → AuthSessionMissingError; «bad_jwt» → AuthApiError 403.
 * Synthetic ids only; no database, no AI model.
 */

let authError: Error | null = null;
let reads = 0;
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
    rpc: async () => {
      reads += 1;
      return { data: [], error: null };
    },
  }),
}));
vi.mock("@/lib/log", () => ({ logEvent: () => {}, errorFields: () => ({}) }));

import * as mine from "@/app/api/signals/mine/route";
import { requireUser } from "@/lib/auth/session";
import { SIGNED_OUT, askJson } from "@/lib/http/ask-json";
import { sessionState } from "@/lib/auth/session-rule";
import { readMySignals } from "@/features/signals/signal-reads";
import { readMoveLeaves } from "@/features/visits/move-leaves-read";
import { ownerChange } from "@/features/field/unsent-text";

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
  reads = 0;
});
afterEach(() => vi.unstubAllGlobals());

describe("R1, R2: a JSON question does not answer «signed out» when only the sign-in service is down", () => {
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

describe("R3, R4: a protected page does not send her to /login when only the sign-in service is down", () => {
  it.each(Object.entries(down))("%s: the error page (her text stays, FIELD-TEXT-KEEP), never /login", async (_, make) => {
    authError = make();
    expect(await whereRequireUserGoes()).toBe("error page");
  });
});

describe("G2 (green): fail closed, a real end of the session still leads to /login and shows nothing", () => {
  it.each(Object.entries(ended))("%s: /login, marked so that it says she is signed out (part 2)", async (_, make) => {
    authError = make();
    expect(await whereRequireUserGoes()).toBe("redirect /login?abgemeldet=1");
  });
  it("signed in: the page", async () => {
    expect(await whereRequireUserGoes()).toBe("page");
  });
});

describe("R5: the page's own question can tell «signed out» from «no connection»", () => {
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
    const rowsOf = (answer: unknown) => (answer as { rows?: unknown } | null)?.rows;
    expect(rowsOf(await answerOf(() => Response.json({ error: "unauthenticated" }, { status: 401 })))).toBeUndefined();
    expect(rowsOf(await answerOf(() => Promise.reject(new TypeError("Failed to fetch"))))).toBeUndefined();
  });
});

describe("R5 (detail): which answer is «signed out»", () => {
  const signal = new AbortController().signal;
  const answerOf = async (res: Response | (() => Promise<Response>)) => {
    vi.stubGlobal("fetch", async () => (typeof res === "function" ? res() : res));
    return askJson("/api/signals/mine", {}, signal);
  };
  const opaqueRedirect = () => Object.defineProperty(new Response(null, { status: 200 }), "type", { value: "opaqueredirect" });
  it("401 and the proxy's way to /login are SIGNED_OUT", async () => {
    expect(await answerOf(Response.json({ error: "unauthenticated" }, { status: 401 }))).toBe(SIGNED_OUT);
    expect(await answerOf(opaqueRedirect())).toBe(SIGNED_OUT);
  });
  it("a 500 (also «sign-in service unavailable»), a 403, a dropped question and no connection are no answer, never SIGNED_OUT", async () => {
    expect(await answerOf(Response.json({ error: "unavailable" }, { status: 500 }))).toBeNull();
    expect(await answerOf(Response.json({ error: "forbidden" }, { status: 403 }))).toBeNull();
    expect(await answerOf(() => Promise.reject(new DOMException("aborted", "AbortError")))).toBeNull();
    expect(await answerOf(() => Promise.reject(new TypeError("Failed to fetch")))).toBeNull();
  });
  it("the two readers pass it on: the signal read says signedOut, the move sentence shows nothing", async () => {
    vi.stubGlobal("fetch", async () => Response.json({ error: "unauthenticated" }, { status: 401 }));
    expect(await readMySignals(signal)).toEqual({ ok: false, signedOut: true });
    expect(await readMoveLeaves("v-1", signal)).toBeNull();
    vi.stubGlobal("fetch", async () => Promise.reject(new TypeError("Failed to fetch")));
    expect(await readMySignals(signal)).toEqual({ ok: false });
  });
});

describe("the shared rule (session-rule.ts)", () => {
  it("only a user without an error is signed in", () => {
    expect(sessionState(true, null)).toBe("signed_in");
    expect(sessionState(false, null)).toBe("signed_out");
  });
  it.each(Object.entries(down))("%s: unavailable, also when the answer named a user", (_, make) => {
    expect(sessionState(false, make())).toBe("unavailable");
    expect(sessionState(true, make())).toBe("unavailable");
  });
  it.each(Object.entries(ended))("%s: signed out, also when the answer named a user", (_, make) => {
    expect(sessionState(false, make())).toBe("signed_out");
    expect(sessionState(true, make())).toBe("signed_out");
  });
  it("429 of the sign-in service is no answer about her session: unavailable (review F2), never a way in", () => {
    expect(sessionState(false, new AuthApiError("too many requests", 429, "over_request_rate_limit"))).toBe("unavailable");
    expect(sessionState(true, new AuthApiError("too many requests", 429, "over_request_rate_limit"))).toBe("unavailable");
  });
  it("an error the library does not mark as a failed request is signed out (the safer refusal)", () => {
    expect(sessionState(false, new Error("unknown"))).toBe("signed_out");
    expect(sessionState(false, new AuthApiError("unexpected", 500, "unexpected_failure"))).toBe("unavailable");
  });
});

describe("A4: a retryable error never grants access", () => {
  it.each(Object.entries(down))("%s: the JSON question reads nothing", async (_, make) => {
    authError = make();
    const res = await ask();
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "unavailable" });
    expect(reads).toBe(0);
  });
  it("signed in: the same question reads (the counter works)", async () => {
    expect((await ask()).status).toBe(200);
    expect(reads).toBeGreaterThan(0);
  });
});

describe("ForgetUnsentText: «not known right now» deletes nothing; another person does", () => {
  it("first person, the same again, not known, the same again: nothing deleted", () => {
    let known: string | null = null;
    for (const person of ["p-1", "p-1", null, null, "p-1"]) {
      const change = ownerChange(known, person);
      expect(change.clear, String(person)).toBe(false);
      known = change.known;
    }
    expect(known).toBe("p-1");
  });
  it("another person, also after a time when nobody was known: deleted", () => {
    expect(ownerChange("p-1", "p-2")).toEqual({ clear: true, known: "p-2" });
    const unknown = ownerChange("p-1", null);
    expect(unknown).toEqual({ clear: false, known: "p-1" });
    expect(ownerChange(unknown.known, "p-2")).toEqual({ clear: true, known: "p-2" });
  });
});
