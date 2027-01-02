import { createServer, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// SIGN-IN-WAIT (request of `po` on #2623, 2026-12-17): a correct password must lead on within a limit, also when the
// database does not answer, and never to a page that was only guessed. The real action, client factory and Supabase
// library against a real HTTP server, as in ci-red-1216.test.ts. Synthetic values only.
//
// Limit: 5 s for the invitations and 8 s for the start page (decided by `po`, 2026-12-17); 2 s on top for a slow runner.
const LIMIT_MS = 15_000;

const jar = new Map<string, string>();
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string) => void jar.set(name, value),
    delete: (name: string) => void jar.delete(name), // SIGN-IN-WAIT-F1: the sign-in removes the signed-out marker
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
  return resultOf(signIn({ error: null }, form).then((state) => `message: ${state.error}`));
}

async function resultOf(work: Promise<string>): Promise<string> {
  const outcome = work.catch((thrown) => (thrown instanceof Redirected ? thrown.to : `thrown: ${String(thrown)}`));
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<string>((done) => (timer = setTimeout(() => done("STILL WAITING"), LIMIT_MS)));
  const result = await Promise.race([outcome, limit]);
  clearTimeout(timer);
  return result;
}

const PATIENCE = LIMIT_MS + 10_000;

describe("SIGN-IN-WAIT: no answer from the database (red before the fix, probe #2738)", () => {
  it("W1: the invitations do not answer, her role is readable: «Mein Tag»", async () => {
    replies["/rest/v1/rpc/accept_my_invitations"] = hang;
    expect(await signInResult()).toBe("/field");
  }, PATIENCE);

  it("W2: the role does not answer: she is led on, and not to a guessed page", async () => {
    replies["/rest/v1/organization_memberships"] = hang;
    expect(await signInResult()).toBe("/start");
  }, PATIENCE);

  it("W3: first invitation still open because the call does not answer: not «Ausnahmen» without a word", async () => {
    replies["/rest/v1/rpc/accept_my_invitations"] = hang;
    replies["/rest/v1/organization_memberships"] = json(200, []);
    expect(await signInResult()).toBe("/start");
  }, PATIENCE);

  it("W4: the role read fails at once (57014): not «Ausnahmen» without a word", async () => {
    replies["/rest/v1/organization_memberships"] = json(500, { code: "57014", message: "synthetic" });
    expect(await signInResult()).toBe("/start");
  }, PATIENCE);
});

describe("SIGN-IN-WAIT: what must stay as it is", () => {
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

const FAILS = json(500, { code: "57014", message: "synthetic" });

describe("SIGN-IN-WAIT: further answers after the password", () => {
  it("S1: the invitations fail, but she has a role: her page", async () => {
    replies["/rest/v1/rpc/accept_my_invitations"] = FAILS;
    expect(await signInResult()).toBe("/field");
  });

  it("S2: the invitations fail and nothing is assigned yet: not a guess", async () => {
    replies["/rest/v1/rpc/accept_my_invitations"] = FAILS;
    replies["/rest/v1/organization_memberships"] = json(200, []);
    expect(await signInResult()).toBe("/start");
  });

  for (const read of ["my_client_accounts", "my_institutions"]) {
    it(`S3: no role, and ${read} fails: not a guess`, async () => {
      replies["/rest/v1/organization_memberships"] = json(200, []);
      replies[`/rest/v1/rpc/${read}`] = FAILS;
      expect(await signInResult()).toBe("/start");
    });

    it(`S3: no role, and ${read} does not answer: not a guess, and the log names the read`, async () => {
      replies["/rest/v1/organization_memberships"] = json(200, []);
      replies[`/rest/v1/rpc/${read}`] = hang;
      expect(await signInResult()).toBe("/start");
      const lines = vi.mocked(console.warn).mock.calls.map(([line]) => JSON.parse(String(line)));
      expect(lines).toEqual([expect.objectContaining({ event: "auth.home_path_failed", op: read, code: "NO_ANSWER", durationMs: 8_000 })]);
      expect(JSON.stringify(lines)).not.toContain("navora.test");
    }, PATIENCE);
  }

  it("S4: a client and a home member keep their pages, also when the invitations fail", async () => {
    replies["/rest/v1/rpc/accept_my_invitations"] = FAILS;
    replies["/rest/v1/organization_memberships"] = json(200, []);
    replies["/rest/v1/rpc/my_institutions"] = json(200, [{ id: UID }]);
    expect(await signInResult()).toBe("/heim");
    replies["/rest/v1/rpc/my_client_accounts"] = json(200, [{ id: UID }]);
    expect(await signInResult()).toBe("/order");
  });

  it("S5: her access has ended and the role does not answer: the protected page that says so, not «load again»", async () => {
    replies["/rest/v1/rpc/accept_my_invitations"] = json(403, { code: "42501", message: "access_ended" });
    replies["/rest/v1/organization_memberships"] = hang;
    expect(await signInResult()).toBe("/operations");
  }, PATIENCE);

  it("S6: the 8 s count for all three reads together", async () => {
    const slow = (body: unknown): Reply => (res) => void setTimeout(() => json(200, body)(res), 5_000);
    replies["/rest/v1/organization_memberships"] = slow([]);
    replies["/rest/v1/rpc/my_client_accounts"] = slow([]);
    const start = Date.now();
    expect(await signInResult()).toBe("/start");
    expect(Date.now() - start).toBeLessThan(10_000);
    expect(asked).not.toContain("/rest/v1/rpc/my_institutions");
  }, PATIENCE);
});

describe("SIGN-IN-WAIT: «Erneut laden» on /start", () => {
  const again = async (failed = 0) => {
    const { loadStartAgain } = await import("@/features/auth/actions");
    return resultOf(loadStartAgain({ failed }).then((state) => `failed: ${state.failed}`));
  };

  it("A1: repeats both steps, invitations first, and leads to her page", async () => {
    expect(await again()).toBe("/field");
    expect(asked.slice(-2)).toEqual(["/rest/v1/rpc/accept_my_invitations", "/rest/v1/organization_memberships"]);
  });

  it("A2: fails again: she stays, and the page can say so", async () => {
    replies["/rest/v1/organization_memberships"] = FAILS;
    expect(await again(1)).toBe("failed: 2");
  });
});

describe("SIGN-IN-WAIT: first access after a late or missing invitation", () => {
  it("A3: the first invitation was still open: after the tap she has her access", async () => {
    replies["/rest/v1/rpc/accept_my_invitations"] = hang;
    replies["/rest/v1/organization_memberships"] = json(200, []);
    expect(await signInResult()).toBe("/start");
    // Now the database answers: the role exists only once the invitation is accepted (0035).
    replies["/rest/v1/rpc/accept_my_invitations"] = (res) => {
      replies["/rest/v1/organization_memberships"] = json(200, [{ role: "nurse" }]);
      json(200, 1)(res);
    };
    const { loadStartAgain } = await import("@/features/auth/actions");
    expect(await resultOf(loadStartAgain({ failed: 0 }).then((state) => `failed: ${state.failed}`))).toBe("/field");
  }, PATIENCE);

  it("A4: access ended, coming from /start: the protected page that says so", async () => {
    replies["/rest/v1/rpc/accept_my_invitations"] = json(403, { code: "42501", message: "access_ended" });
    replies["/rest/v1/organization_memberships"] = json(200, []);
    const { loadStartAgain } = await import("@/features/auth/actions");
    expect(await resultOf(loadStartAgain({ failed: 0 }).then((state) => `failed: ${state.failed}`))).toBe("/operations");
  });
});

describe("SIGN-IN-WAIT: the start address `/`", () => {
  const home = async () => {
    await signInResult(); // sets the session cookies
    asked = [];
    const { getHomePath } = await import("@/lib/auth/home");
    return resultOf(getHomePath());
  };
  beforeEach(() => {
    replies["/auth/v1/user"] = json(200, session().user);
  });

  it("H1: leads to her page and accepts nothing", async () => {
    expect(await home()).toBe("/field");
    expect(asked).not.toContain("/rest/v1/rpc/accept_my_invitations");
  });

  it("H2: the role read fails: /start", async () => {
    replies["/rest/v1/organization_memberships"] = FAILS;
    expect(await home()).toBe("/start");
  });

  it("H3: the role does not answer: /start within the limit", async () => {
    replies["/rest/v1/organization_memberships"] = hang;
    const { HOME_LIMIT_MS, INVITATIONS_LIMIT_MS } = await import("@/lib/auth/home");
    expect([INVITATIONS_LIMIT_MS, HOME_LIMIT_MS]).toEqual([5_000, 8_000]);
    expect(await home()).toBe("/start");
  }, 2 * PATIENCE);
});

describe("SIGN-IN-WAIT: /start needs a session", () => {
  it("is not a public path", async () => {
    const { isPublicPath, START_PATH } = await import("@/lib/auth/paths");
    expect(isPublicPath(START_PATH)).toBe(false);
  });
});
