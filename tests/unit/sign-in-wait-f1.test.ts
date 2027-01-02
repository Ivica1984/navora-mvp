import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// SIGN-IN-WAIT-F1 (ADR-275): «Abmelden» on /start. The real route, proxy and Supabase library against a real HTTP server
// that stands in for Supabase, as in sign-in-wait.test.ts. Synthetic values only.
vi.mock("server-only", () => ({}));

type Reply = (res: ServerResponse) => void;
const json = (status: number, body: unknown): Reply => (res) =>
  void res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
const noContent: Reply = (res) => void res.writeHead(204).end();
const hang: Reply = () => undefined;

const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
const UID = "00000000-0000-4000-8000-000000000001";
/** A session cookie as @supabase/ssr writes it. `expiresIn` < 0 makes the library renew it before use. */
function sessionCookie(expiresIn = 3600): string {
  const exp = Math.floor(Date.now() / 1000) + expiresIn;
  const session = {
    access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: UID, exp, role: "authenticated" })}.c3ludGhldGlj`,
    refresh_token: "synthetic-refresh",
    token_type: "bearer",
    expires_in: expiresIn,
    expires_at: exp,
    user: { id: UID, aud: "authenticated", email: "synthetisch@navora.test", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" },
  };
  return `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`;
}
const AUTH = "sb-127-auth-token"; // storage key for a Supabase URL on 127.0.0.1

let server: Server;
let replies: Record<string, Reply>;
let asked: string[];
let lines: string[];

beforeEach(async () => {
  asked = [];
  lines = [];
  replies = { "/auth/v1/logout": noContent };
  server = createServer((req: IncomingMessage, res) => {
    const path = new URL(req.url ?? "/", "http://x").pathname;
    asked.push(path);
    req.resume();
    req.on("end", () => (replies[path] ?? json(404, {}))(res));
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  vi.stubEnv("SUPABASE_URL", `http://127.0.0.1:${(server.address() as AddressInfo).port}`);
  vi.stubEnv("SUPABASE_ANON_KEY", "synthetic-anon-key");
  for (const level of ["info", "warn", "error"] as const) {
    vi.spyOn(console, level).mockImplementation((line: unknown) => void lines.push(String(line)));
  }
});

afterEach(async () => {
  server.closeAllConnections();
  await new Promise((done) => server.close(done));
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const APP = "http://127.0.0.1:3000";
function signOutRequest(headers: Record<string, string> = {}): NextRequest {
  return new NextRequest(`${APP}/auth/sign-out`, {
    method: "POST",
    headers: { host: "127.0.0.1:3000", origin: APP, cookie: `${AUTH}=${sessionCookie()}; other=kept`, ...headers },
  });
}
async function signOut(request = signOutRequest()) {
  const { POST } = await import("@/app/auth/sign-out/route");
  const started = Date.now();
  const response = await POST(request);
  return { response, ms: Date.now() - started, cookies: response.headers.getSetCookie() };
}
const deleted = (cookies: string[], name: string) => cookies.some((c) => c.startsWith(`${name}=;`) && /Max-Age=0/i.test(c));
const set = (cookies: string[], name: string) => cookies.find((c) => c.startsWith(`${name}=1`));

describe("SIGN-IN-WAIT-F1: the rules", () => {
  it("R1: names the session cookies of @supabase/ssr, and nothing else", async () => {
    const { isAuthCookie } = await import("@/lib/auth/sign-out-rules");
    for (const name of [AUTH, `${AUTH}.0`, `${AUTH}.12`, `${AUTH}-code-verifier`, "sb-abcdefghijkl-auth-token"]) {
      expect(isAuthCookie(name), name).toBe(true);
    }
    for (const name of ["yl-signed-out", "sb-127-other", "auth-token", `x${AUTH}`, `${AUTH}.x`]) {
      expect(isAuthCookie(name), name).toBe(false);
    }
  });

  it("R2: only a request of our own site may sign her out (fail closed)", async () => {
    const { isSameOriginRequest } = await import("@/lib/auth/sign-out-rules");
    const h = (values: Record<string, string>) => new Headers(values);
    expect(isSameOriginRequest(h({ host: "app.example", origin: "https://app.example" }))).toBe(true);
    expect(isSameOriginRequest(h({ host: "internal:10000", "x-forwarded-host": "app.example", origin: "https://app.example" }))).toBe(true);
    expect(isSameOriginRequest(h({ host: "app.example", "sec-fetch-site": "same-origin" }))).toBe(true);
    // Another site, another port of the same host (same site, so the browser sends the cookies), or no answer at all.
    expect(isSameOriginRequest(h({ host: "app.example", origin: "https://evil.example" }))).toBe(false);
    expect(isSameOriginRequest(h({ host: "127.0.0.1:3000", origin: "http://127.0.0.1:4000" }))).toBe(false);
    expect(isSameOriginRequest(h({ host: "app.example", origin: "null" }))).toBe(false);
    expect(isSameOriginRequest(h({ host: "app.example", origin: "not a url" }))).toBe(false);
    expect(isSameOriginRequest(h({ origin: "https://app.example" }))).toBe(false);
    expect(isSameOriginRequest(h({ host: "app.example", "sec-fetch-site": "same-site" }))).toBe(false);
    expect(isSameOriginRequest(h({ host: "app.example" }))).toBe(false);
  });

  it("R3: the line about the wait covers both limits of the start page", async () => {
    const { START_NOT_LOADED, START_WAIT_MAX_S } = await import("@/features/auth/schema");
    const { HOME_LIMIT_MS, INVITATIONS_LIMIT_MS } = await import("@/lib/auth/home");
    expect(START_WAIT_MAX_S * 1000).toBeGreaterThanOrEqual(INVITATIONS_LIMIT_MS + HOME_LIMIT_MS);
    expect(START_NOT_LOADED.slow).toContain(`${START_WAIT_MAX_S} Sekunden`);
    // The sentence after the second failure names no number and no person (brief: whom she calls is UNKNOWN).
    expect(START_NOT_LOADED.otherWay).not.toMatch(/\d/);
  });

  it("R4: the sign-out route is not in PUBLIC_PATHS (the proxy lets it through before its session check; it can only delete cookies), and the limits are as agreed", async () => {
    const { isPublicPath } = await import("@/lib/auth/paths");
    const rules = await import("@/lib/auth/sign-out-rules");
    expect(isPublicPath(rules.SIGN_OUT_PATH)).toBe(false);
    expect(rules.SIGN_OUT_SERVER_LIMIT_MS).toBe(1_500);
    expect(rules.SIGN_OUT_CLIENT_LIMIT_MS).toBeGreaterThan(rules.SIGN_OUT_SERVER_LIMIT_MS);
  });
});

describe("SIGN-IN-WAIT-F1: «Abmelden» signs this device out, whatever Supabase answers", () => {
  it("S1: Supabase confirms: /login, the session cookie is deleted, the marker is set, no line", async () => {
    const { response, cookies } = await signOut();
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/login");
    expect(asked).toEqual(["/auth/v1/logout"]);
    expect(deleted(cookies, AUTH)).toBe(true);
    expect(set(cookies, "yl-signed-out")).toMatch(/HttpOnly/i);
    expect(set(cookies, "yl-sign-out-unconfirmed")).toBeUndefined();
    expect(cookies.some((c) => c.startsWith("other="))).toBe(false); // other cookies stay as they are
    expect(lines.join("\n")).not.toContain("auth.sign_out_unconfirmed");
  });

  it("S2: Supabase answers 500: still signed out on this device; /login gets the line; the log names it without an id", async () => {
    replies["/auth/v1/logout"] = json(500, { code: "unexpected_failure", message: "synthetic" });
    const { response, cookies } = await signOut();
    expect(response.status).toBe(303);
    expect(deleted(cookies, AUTH)).toBe(true);
    expect(set(cookies, "yl-signed-out")).toBeDefined();
    expect(set(cookies, "yl-sign-out-unconfirmed")).toMatch(/Path=\/login/i);
    const log = lines.find((line) => line.includes("auth.sign_out_unconfirmed"));
    expect(log).toBeDefined();
    expect(log).not.toContain(UID);
    expect(log).not.toContain("synthetisch@navora.test");
  });

  it("S3: Supabase does not answer: the route answers within the limit and this device is signed out", async () => {
    replies["/auth/v1/logout"] = hang;
    const { response, cookies, ms } = await signOut();
    expect(ms).toBeLessThan(2_500);
    expect(response.status).toBe(303);
    expect(deleted(cookies, AUTH)).toBe(true);
    expect(set(cookies, "yl-sign-out-unconfirmed")).toBeDefined();
    expect(lines.find((line) => line.includes("auth.sign_out_unconfirmed"))).toContain("NO_ANSWER");
  });

  it("S4: nothing the library writes reaches the answer, also not a renewed session", async () => {
    // The access token has expired: the library renews it before it signs out, and would write the new session.
    replies["/auth/v1/token"] = json(200, { access_token: "renewed", refresh_token: "renewed", expires_in: 3600, token_type: "bearer", user: { id: UID } });
    const { cookies } = await signOut(signOutRequest({ cookie: `${AUTH}=${sessionCookie(-60)}` }));
    expect(cookies.filter((c) => c.startsWith(`${AUTH}=`))).toEqual([expect.stringMatching(new RegExp(`^${AUTH}=;`))]);
    expect(cookies.join("\n")).not.toContain("renewed");
  });

  it("S5: the page's own request gets JSON with /login, and the same cookies", async () => {
    const { response, cookies } = await signOut(signOutRequest({ "x-yunelora-sign-out": "1" }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ to: "/login" });
    expect(deleted(cookies, AUTH)).toBe(true);
    expect(set(cookies, "yl-signed-out")).toBeDefined();
  });

  it("S6: a form of another site cannot sign her out", async () => {
    for (const headers of [{ origin: "https://evil.example" }, { origin: "http://127.0.0.1:4000" }, { origin: "null" }]) {
      const { response, cookies } = await signOut(signOutRequest(headers));
      expect(response.status, headers.origin).toBe(403);
      expect(cookies, headers.origin).toEqual([]);
    }
    expect(asked).toEqual([]); // her session on the server was not touched either
  });
});

describe("SIGN-IN-WAIT-F1: the proxy", () => {
  async function proxied(path: string, cookie: string) {
    const { updateSession } = await import("@/lib/supabase/proxy");
    return updateSession(new NextRequest(`${APP}${path}`, { headers: { host: "127.0.0.1:3000", cookie } }));
  }

  it("P1: after the sign-out a session cookie that came back late signs nobody in: /login, and it is deleted", async () => {
    const response = await proxied("/field", `yl-signed-out=1; ${AUTH}=${sessionCookie()}; ${AUTH}.0=chunk`);
    expect(response.status).toBe(307);
    expect(new URL(response.headers.get("location") ?? "").pathname).toBe("/login");
    const cookies = response.headers.getSetCookie();
    expect(deleted(cookies, AUTH)).toBe(true);
    expect(deleted(cookies, `${AUTH}.0`)).toBe(true);
    expect(asked).toEqual([]); // the stale session was not even checked or renewed
  });

  it("P2: on /login the page does not see the stale session cookie, so it shows the sign-in", async () => {
    const response = await proxied("/login", `yl-signed-out=1; ${AUTH}=${sessionCookie()}; other=kept`);
    expect(response.status).toBe(200);
    const forwarded = response.headers.get("x-middleware-request-cookie") ?? "";
    expect(forwarded).not.toContain(AUTH);
    expect(forwarded).toContain("other=kept");
    expect(asked).toEqual([]);
  });

  it("P3: the proxy does not renew the session on the sign-out route", async () => {
    replies["/auth/v1/token"] = json(200, { access_token: "renewed", refresh_token: "renewed", expires_in: 3600, token_type: "bearer", user: { id: UID } });
    const { updateSession } = await import("@/lib/supabase/proxy");
    const response = await updateSession(
      new NextRequest(`${APP}/auth/sign-out`, { method: "POST", headers: { host: "127.0.0.1:3000", cookie: `${AUTH}=${sessionCookie(-60)}` } })
    );
    expect(asked).toEqual([]);
    expect(response.headers.getSetCookie()).toEqual([]);
  });
});

describe("SIGN-IN-WAIT-F1: only a sign-in ends the marker", () => {
  it("I1: a successful sign-in deletes it; a failed one keeps it", async () => {
    const jar = new Map<string, string>([["yl-signed-out", "1"]]);
    vi.doMock("next/headers", () => ({
      cookies: async () => ({
        getAll: () => [...jar].map(([name, value]) => ({ name, value })),
        set: (name: string, value: string) => void jar.set(name, value),
        delete: (name: string) => void jar.delete(name),
      }),
    }));
    vi.doMock("next/navigation", () => ({
      redirect: (to: string) => {
        throw new Error(`redirect ${to}`);
      },
    }));
    vi.resetModules();
    const { signIn } = await import("@/features/auth/actions");
    const form = new FormData();
    form.set("email", "synthetisch@navora.test");
    form.set("password", "synthetic-password");

    replies["/auth/v1/token"] = json(400, { code: "invalid_credentials", message: "synthetic" });
    expect((await signIn({ error: null }, form)).error).toBeTruthy();
    expect(jar.has("yl-signed-out")).toBe(true);

    const exp = Math.floor(Date.now() / 1000) + 3600;
    replies["/auth/v1/token"] = json(200, {
      access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: UID, exp, role: "authenticated" })}.c3ludGhldGlj`,
      refresh_token: "synthetic-refresh",
      token_type: "bearer",
      expires_in: 3600,
      expires_at: exp,
      user: { id: UID, aud: "authenticated", email: "synthetisch@navora.test", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" },
    });
    replies["/rest/v1/rpc/accept_my_invitations"] = json(200, 0);
    replies["/rest/v1/organization_memberships"] = json(200, [{ role: "nurse" }]);
    await expect(signIn({ error: null }, form)).rejects.toThrow("redirect /field");
    expect(jar.has("yl-signed-out")).toBe(false);
    expect([...jar.keys()].some((name) => name.startsWith("sb-127-auth-token"))).toBe(true);
    vi.doUnmock("next/headers");
    vi.doUnmock("next/navigation");
  });
});
