import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// READ-RETRY (brief docs/agents/briefs/READ-RETRY.md). These cases use the real client factory of the app, the real
// Supabase library and a real HTTP server that closes the connection without an answer, as in R6 window 22.
// Synthetic values only.

const cookieJar: { name: string; value: string }[] = [];
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ getAll: () => cookieJar, set: () => undefined }) }));

type Seen = { path: string; method: string; auth: string | undefined; body: string };
type Answer = "drop" | "ok" | { status: number; body: unknown };

let server: Server;
let seen: Seen[];
let saved: number;
let plan: Answer[]; // one entry per request; the last one repeats
let lines: Record<string, unknown>[];

beforeEach(async () => {
  seen = [];
  saved = 0;
  plan = ["ok"];
  lines = [];
  cookieJar.length = 0;
  server = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      seen.push({ path: req.url ?? "", method: req.method ?? "", auth: req.headers.authorization, body });
      if (req.url?.endsWith("/start_visit")) saved += 1; // the write is stored before its answer is lost
      const answer = plan.length > 1 ? plan.shift()! : plan[0];
      if (answer === "drop") return void req.socket.destroy();
      const { status, body: out } = answer === "ok" ? { status: 200, body: [{ id: "row" }] } : answer;
      res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(out));
    });
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  vi.stubEnv("SUPABASE_URL", `http://127.0.0.1:${(server.address() as AddressInfo).port}`);
  vi.stubEnv("SUPABASE_ANON_KEY", "synthetic-anon-key");
  for (const level of ["info", "warn", "error"] as const) {
    vi.spyOn(console, level).mockImplementation((line: string) => {
      try {
        lines.push(JSON.parse(line));
      } catch {
        // library output, not one of our log lines
      }
    });
  }
});

afterEach(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  server.closeAllConnections();
  await new Promise((done) => server.close(done));
});

async function client() {
  const { createSupabaseServerClient } = await import("@/lib/supabase/server");
  return createSupabaseServerClient();
}
const noAnswerLines = () => lines.filter((l) => l.event === "db.no_answer");

describe("READ-RETRY: the app's own client against a server that drops connections", () => {
  it("a listed read whose first connection is dropped succeeds on the second attempt", async () => {
    plan = ["drop", "ok"];
    const { data, error } = await (await client()).rpc("team_case_assessments");
    expect(error).toBeNull();
    expect(data).toEqual([{ id: "row" }]);
    expect(seen).toHaveLength(2);
    expect(noAnswerLines()).toEqual([
      expect.objectContaining({ level: "warn", op: "team_case_assessments", code: "REPEAT_OK", status: 200 }),
    ]);
  });

  it("the repeat is the same POST with the same user token and body; no parameter moves into the URL", async () => {
    const token = "synthetic.user.token";
    const session = { access_token: token, refresh_token: "r", token_type: "bearer", expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: "u" } };
    cookieJar.push({ name: "sb-127-auth-token", value: "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url") });
    plan = ["drop", "ok"];
    await (await client()).rpc("field_visits", { p_date: "2026-12-15" });
    expect(seen).toHaveLength(2);
    expect(seen[1]).toEqual(seen[0]);
    expect(seen[0]).toEqual({ path: "/rest/v1/rpc/field_visits", method: "POST", auth: `Bearer ${token}`, body: '{"p_date":"2026-12-15"}' });
    expect(JSON.stringify(noAnswerLines())).not.toMatch(/2026-12-15"|synthetic/);
  });

  it("a second loss gives the error exactly as today, after two attempts", async () => {
    plan = ["drop"];
    const { data, error, status } = await (await client()).rpc("team_case_assessments");
    expect(data).toBeNull();
    expect(error?.code).toBe("");
    expect(error?.message).toBe("TypeError: fetch failed");
    expect(status).toBe(0);
    expect(seen).toHaveLength(2);
    expect(noAnswerLines()).toEqual([expect.objectContaining({ op: "team_case_assessments", code: "REPEAT_LOST" })]);
  });

  it("a write whose answer is lost after it was saved gets exactly one attempt", async () => {
    plan = ["drop", "ok"];
    const { error } = await (await client()).rpc("start_visit" as never, { p_visit_id: "v" } as never);
    expect(error).not.toBeNull();
    expect(saved).toBe(1);
    expect(seen).toHaveLength(1);
    expect(noAnswerLines()).toEqual([expect.objectContaining({ op: "start_visit", code: "NOT_REPEATED" })]);
  });

  it("a read that is not on the list (my_signals evaluates and writes) gets exactly one attempt", async () => {
    plan = ["drop", "ok"];
    const { error } = await (await client()).rpc("my_signals");
    expect(error).not.toBeNull();
    expect(seen).toHaveLength(1);
  });

  it.each([
    ["57014 of the database", 500, { code: "57014", message: "canceling statement due to statement timeout" }],
    ["42501 of the database", 403, { code: "42501", message: "permission denied" }],
    ["502 of the gateway", 502, { message: "bad gateway" }],
    ["503 of the gateway", 503, { message: "unavailable" }],
    ["520 of the gateway", 520, { message: "unknown" }],
  ])("an answer is never repeated: %s", async (_name, status, body) => {
    plan = [{ status, body }, "ok"];
    const { error } = await (await client()).rpc("team_case_assessments");
    expect(error).not.toBeNull();
    expect(seen).toHaveLength(1);
    expect(noAnswerLines()).toEqual([]);
  });

  it("a repeat that gets an error answer passes it on and is not called a success in the log", async () => {
    plan = ["drop", { status: 500, body: { code: "57014", message: "timeout" } }, "ok"];
    const { error } = await (await client()).rpc("team_case_assessments");
    expect(error?.code).toBe("57014");
    expect(seen).toHaveLength(2);
    expect(noAnswerLines()).toEqual([expect.objectContaining({ code: "REPEAT_ERROR", status: 500 })]);
  });
});
