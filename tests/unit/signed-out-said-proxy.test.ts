import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// SIGNED-OUT-SAID (ADR-278, AUT-409): the proxy. The real proxy and Supabase library against a real HTTP server that
// stands in for the sign-in service, as in sign-in-wait-f1.test.ts. The token is signed with a symmetric key (HS256), so
// the library asks the sign-in service on every request (the case of AUT-409); an expired token is renewed first (the
// case that also occurs with the asymmetric key of staging). Synthetic values only; no database, no AI model.
vi.mock("server-only", () => ({}));

type Reply = (res: ServerResponse) => void;
const json = (status: number, body: unknown): Reply => (res) =>
  void res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
/** The connection is closed without an answer: the library sees a failed request (status 0). */
const drop: Reply = (res) => void res.socket?.destroy();

const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
const UID = "00000000-0000-4000-8000-000000000001";
const USER = { id: UID, aud: "authenticated", email: "synthetisch@navora.test", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
function sessionCookie(expiresIn = 3600): string {
  const exp = Math.floor(Date.now() / 1000) + expiresIn;
  const session = {
    access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: UID, exp, role: "authenticated" })}.c3ludGhldGlj`,
    refresh_token: "synthetic-refresh",
    token_type: "bearer",
    expires_in: expiresIn,
    expires_at: exp,
    user: USER,
  };
  return `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`;
}
const AUTH = "sb-127-auth-token";
const APP = "http://127.0.0.1:3000";

let server: Server;
let replies: Record<string, Reply>;
let asked: string[];
let lines: string[];

beforeEach(async () => {
  asked = [];
  lines = [];
  replies = {};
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

async function proxied(path: string, cookie?: string) {
  const { updateSession } = await import("@/lib/supabase/proxy");
  const headers: Record<string, string> = { host: "127.0.0.1:3000" };
  if (cookie) headers.cookie = cookie;
  return updateSession(new NextRequest(`${APP}${path}`, { headers }));
}
const toLogin = (response: Response) =>
  response.status === 307 && new URL(response.headers.get("location") ?? "").pathname === "/login";
const sessionDeleted = (response: Response) =>
  response.headers.getSetCookie().some((c) => c.startsWith(`${AUTH}=;`) || /^sb-127-auth-token=.*Max-Age=0/i.test(c));

describe("AUT-409: the sign-in service does not answer → the request goes on to the page, which refuses it itself", () => {
  const cases: Record<string, Reply> = {
    "no connection": drop,
    "504": json(504, { message: "synthetic" }),
    "503": json(503, { message: "synthetic" }),
  };

  it.each(Object.entries(cases))("valid token, the check of the token gets %s: not /login, the session stays", async (_, reply) => {
    replies["/auth/v1/user"] = reply;
    for (const path of ["/field", "/api/signals/mine"]) {
      const response = await proxied(path, `${AUTH}=${sessionCookie()}`);
      expect(toLogin(response), path).toBe(false);
      expect(response.status, path).toBe(200);
      expect(sessionDeleted(response), path).toBe(false);
    }
    expect(asked).toContain("/auth/v1/user");
    const log = lines.find((line) => line.includes("auth.unavailable"));
    expect(log).toBeDefined();
    expect(log).not.toContain(UID);
    expect(log).not.toContain("synthetic-refresh");
  });

  // The library retries a failed renewal with a growing pause for up to 30 s (AUTO_REFRESH_TICK_DURATION_MS of
  // @supabase/auth-js 2.118.0) before it answers; so did the proxy before this package, only then it went to /login.
  // One case only, to keep the run short; the rule is the same for every retryable answer (see the cases above).
  it("expired token, its renewal gets 504 until the library gives up: not /login, the session stays", async () => {
    replies["/auth/v1/token"] = json(504, { message: "synthetic" });
    const response = await proxied("/field", `${AUTH}=${sessionCookie(-60)}`);
    expect(asked.filter((path) => path === "/auth/v1/token").length).toBeGreaterThan(1);
    expect(toLogin(response)).toBe(false);
    expect(sessionDeleted(response)).toBe(false);
  }, 45_000);
});

describe("her session has ended → /login, as before (fail closed)", () => {
  it("no session cookie at all: /login without the signed-out mark (she never had a session here)", async () => {
    const response = await proxied("/field");
    expect(toLogin(response)).toBe(true);
    expect(new URL(response.headers.get("location") ?? "").search).toBe("");
    expect(asked).toEqual([]);
  });

  it("session_not_found: the session was ended on the server; /login is marked so that it says so (part 2)", async () => {
    replies["/auth/v1/user"] = json(403, { code: "session_not_found", message: "synthetic" });
    const response = await proxied("/field", `${AUTH}=${sessionCookie()}`);
    expect(toLogin(response)).toBe(true);
    expect(new URL(response.headers.get("location") ?? "").search).toBe("?abgemeldet=1");
  });

  it("bad_jwt: the token is not valid", async () => {
    replies["/auth/v1/user"] = json(403, { code: "bad_jwt", message: "synthetic" });
    expect(toLogin(await proxied("/field", `${AUTH}=${sessionCookie()}`))).toBe(true);
  });

  it("expired token whose renewal is refused (refresh_token_not_found)", async () => {
    replies["/auth/v1/token"] = json(400, { code: "refresh_token_not_found", message: "synthetic" });
    expect(toLogin(await proxied("/field", `${AUTH}=${sessionCookie(-60)}`))).toBe(true);
  });

  it("signed in: the page, nothing is deleted", async () => {
    replies["/auth/v1/user"] = json(200, USER);
    const response = await proxied("/field", `${AUTH}=${sessionCookie()}`);
    expect(response.status).toBe(200);
    expect(sessionDeleted(response)).toBe(false);
  });

  it("/login stays reachable when the sign-in service is down, and nothing is logged for it", async () => {
    replies["/auth/v1/user"] = drop;
    const response = await proxied("/login", `${AUTH}=${sessionCookie()}`);
    expect(response.status).toBe(200);
    expect(lines.some((line) => line.includes("auth.unavailable"))).toBe(false);
  });
});
