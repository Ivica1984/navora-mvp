import { createServer, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// SIGN-IN-WAIT (request of `po` on #2623, 2026-12-17): a correct password must lead on within a limit, also when the
// database does not answer, and never to a page that was only guessed. The real action, client factory and Supabase
// library against a real HTTP server, as in ci-red-1216.test.ts. Synthetic values only.
//
// PROPOSED limit: 5 s for the invitations and 8 s for the start page; 2 s on top for a slow runner.
const LIMIT_MS = 15_000;

const jar = new Map<string, string>();
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string) => void jar.set(name, value),
  }),
}));
class Redirected extends Error {
  constructor(readonly to: string) {
    super(`redirect ${to}`);
  }
}
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Redirected(to);
  },
}));

type Reply = (res: ServerResponse) => void;
const json = (status: number, body: unknown): Reply => (res) =>
  void res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
const hang: Reply = () => undefined;

const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
const UID = "00000000-0000-4000-8000-000000000001";
const session = () => {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return {
    access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: UID, exp, role: "authenticated" })}.c3ludGhldGlj`,
    refresh_token: "synthetic-refresh",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: exp,
    user: { id: UID, aud: "authenticated", email: "synthetisch@navora.test", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" },
  };
};

let server: Server;
let replies: Record<string, Reply>;
let asked: string[];

beforeEach(async () => {
  jar.clear();
  asked = [];
  replies = {
    "/auth/v1/token": json(200, session()),
    "/rest/v1/rpc/accept_my_invitations": json(200, 0),
    "/rest/v1/organization_memberships": json(200, [{ role: "nurse" }]),
    "/rest/v1/rpc/my_client_accounts": json(200, []),
    "/rest/v1/rpc/my_institutions": json(200, []),
  };
  server = createServer((req, res) => {
    const path = new URL(req.url ?? "/", "http://x").pathname;
    asked.push(path);
    req.resume();
    req.on("end", () => (replies[path] ?? json(404, {}))(res));
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  vi.stubEnv("SUPABASE_URL", `http://127.0.0.1:${(server.address() as AddressInfo).port}`);
  vi.stubEnv("SUPABASE_ANON_KEY", "synthetic-anon-key");
  for (const level of ["info", "warn", "error"] as const) vi.spyOn(console, level).mockImplementation(() => undefined);
});

afterEach(async () => {
  server.closeAllConnections();
  await new Promise((done) => server.close(done));
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

/** Where the sign-in leads, the message it shows, or STILL WAITING after the limit. */
async function signInResult(): Promise<string> {
  const { signIn } = await import("@/features/auth/actions");
  const form = new FormData();
  form.set("email", "synthetisch@navora.test");
  form.set("password", "synthetic-password");
  const outcome = signIn({ error: null }, form).then(
    (state) => `message: ${state.error}`,
    (thrown) => (thrown instanceof Redirected ? thrown.to : `thrown: ${String(thrown)}`)
  );
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<string>((done) => (timer = setTimeout(() => done("STILL WAITING"), LIMIT_MS)));
  const result = await Promise.race([outcome, limit]);
  clearTimeout(timer);
  return result;
}

const PATIENCE = LIMIT_MS + 10_000;

describe("SIGN-IN-WAIT: no answer from the database (red today)", () => {
  it("W1: the invitations do not answer, her role is readable: «Mein Tag»", async () => {
    replies["/rest/v1/rpc/accept_my_invitations"] = hang;
    expect(await signInResult()).toBe("/field");
  }, PATIENCE);

  it("W2: the role does not answer: she is led on, and not to a guessed page", async () => {
    replies["/rest/v1/organization_memberships"] = hang;
    const to = await signInResult();
    expect(to).not.toBe("STILL WAITING");
    expect(["/operations", "/field"]).not.toContain(to);
  }, PATIENCE);

  it("W3: first invitation still open because the call does not answer: not «Ausnahmen» without a word", async () => {
    replies["/rest/v1/rpc/accept_my_invitations"] = hang;
    replies["/rest/v1/organization_memberships"] = json(200, []);
    const to = await signInResult();
    expect(to).not.toBe("STILL WAITING");
    expect(to).not.toBe("/operations");
  }, PATIENCE);

  it("W4: the role read fails at once (57014): not «Ausnahmen» without a word", async () => {
    replies["/rest/v1/organization_memberships"] = json(500, { code: "57014", message: "synthetic" });
    expect(await signInResult()).not.toBe("/operations");
  }, PATIENCE);
});

describe("SIGN-IN-WAIT: what must stay as it is (green today)", () => {
  it("C1: everything answers: the nurse lands on «Mein Tag»", async () => {
    expect(await signInResult()).toBe("/field");
    expect(asked).toContain("/rest/v1/rpc/accept_my_invitations");
  });

  it("C2: a wrong password: the known message, and no database call", async () => {
    replies["/auth/v1/token"] = json(400, { code: "invalid_credentials", message: "synthetic" });
    expect(await signInResult()).toMatch(/^message: /);
    expect(asked).toEqual(["/auth/v1/token"]);
  });

  // LEAVE1-3/6: the database refuses the invitations (42501) and returns no membership. She must reach the protected
  // layout, which shows «Zugang beendet». A refusal is an answer; it must never lead to a «load again» page.
  it("C3: her access has ended: still the protected page that says so", async () => {
    replies["/rest/v1/rpc/accept_my_invitations"] = json(403, { code: "42501", message: "access_ended" });
    replies["/rest/v1/organization_memberships"] = json(200, []);
    expect(await signInResult()).toBe("/operations");
  });

  it("C4: no role, no invitation, every read answered: as today", async () => {
    replies["/rest/v1/organization_memberships"] = json(200, []);
    expect(await signInResult()).toBe("/operations");
  });
});
