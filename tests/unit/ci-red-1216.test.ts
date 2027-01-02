import { createServer, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// CI-RED-1216 (brief docs/agents/briefs/CI-RED-1216.md): a database function answered with an error that carries no
// database code leaves ONE log line with the function name and the HTTP status. Real client factory of the app, real
// Supabase library, real HTTP server, as in read-retry.test.ts. Synthetic values only.
// Event `db.answer_failed`, codes NO_DB_CODE, BODY_LOST, BODY_UNREADABLE (ADR-259).

const cookieJar: { name: string; value: string }[] = [];
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ getAll: () => cookieJar, set: () => undefined }) }));

const SECRET = "Synthetischer Klient 4711";
const PARAM = "2026-12-15";
let server: Server;
let requests: number;
let answer: (res: ServerResponse) => void;
let lines: Record<string, unknown>[];

const whole = (status: number, body: string, type = "application/json") => (res: ServerResponse) =>
  void res.writeHead(status, { "content-type": type }).end(body);
/** Headers and a part of the body arrive, then the connection is cut. */
const cut = (status: number) => (res: ServerResponse) => {
  res.writeHead(status, { "content-type": "application/json", "content-length": "5000" });
  res.write(`[{"name":"${SECRET}"`, () => setTimeout(() => res.socket?.destroy(), 20));
};

beforeEach(async () => {
  requests = 0;
  lines = [];
  server = createServer((req, res) => {
    req.resume();
    req.on("end", () => {
      requests += 1;
      answer(res);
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

async function read() {
  const { createSupabaseServerClient } = await import("@/lib/supabase/server");
  return (await createSupabaseServerClient()).rpc("field_visits", { p_date: PARAM });
}

describe("CI-RED-1216: an answer without a database code names the function and the status", () => {
  it.each([
    ["502, HTML of a gateway", whole(502, `<html>${SECRET}</html>`, "text/html"), 502, "NO_DB_CODE"],
    ["503, JSON without a code", whole(503, JSON.stringify({ message: SECRET })), 503, "NO_DB_CODE"],
    ["500, empty", whole(500, ""), 500, "NO_DB_CODE"],
    ["200, cut while the body is read", cut(200), 200, "BODY_LOST"],
    ["502, cut while the body is read", cut(502), 502, "BODY_LOST"],
    ["200, complete but not readable", whole(200, `[{"name":"${SECRET}"`), 200, "BODY_UNREADABLE"],
  ])("%s", async (_name, reply, status, code) => {
    answer = reply;
    const { data, error } = await read();
    expect(data, "what the page gets is as today").toBeNull();
    expect(error, "what the page gets is as today").not.toBeNull();
    expect(error?.code ?? "", "the fixture: no code reaches the page").toBe("");
    expect(requests, "nothing is repeated").toBe(1);
    expect(lines).toEqual([expect.objectContaining({ event: "db.answer_failed", op: "field_visits", status, code })]);
    const keys = Object.keys(lines[0]).filter((key) => !["ts", "level", "event", "op", "status", "code", "durationMs"].includes(key));
    expect(keys, "no other field").toEqual([]);
    expect(JSON.stringify(lines)).not.toMatch(/Klient|4711|2026-12-15"|127\.0\.0\.1/);
  });

  it.each([
    ["57014", whole(500, JSON.stringify({ code: "57014", message: SECRET }))],
    ["42501", whole(403, JSON.stringify({ code: "42501", message: SECRET }))],
    ["a code of the API itself", whole(404, JSON.stringify({ code: "PGRST202", message: SECRET }))],
    ["a good answer", whole(200, "[]")],
    ["a good empty answer", (res: ServerResponse) => void res.writeHead(204).end()],
  ])("no line for %s", async (_name, reply) => {
    answer = reply;
    await read();
    expect(requests).toBe(1);
    expect(lines).toEqual([]);
  });

  it.each([
    ["a number is not a database code", whole(502, JSON.stringify({ code: 502, message: SECRET })), 502],
    ["404, empty: the library reports no error at all", whole(404, ""), 404],
  ])("%s", async (_name, reply, status) => {
    answer = reply;
    await read();
    expect(requests).toBe(1);
    expect(lines).toEqual([expect.objectContaining({ event: "db.answer_failed", op: "field_visits", status, code: "NO_DB_CODE" })]);
  });

  it("a lost connection, then a gateway answer to the repeat: both are named, no third request", async () => {
    answer = (res) => (requests === 1 ? void res.socket?.destroy() : whole(502, SECRET, "text/plain")(res));
    const { error } = await read();
    expect(error).not.toBeNull();
    expect(requests).toBe(2);
    expect(lines.map(({ event, code, status }) => [event, code, status])).toEqual([
      ["db.no_answer", "REPEAT_ERROR", 502],
      ["db.answer_failed", "NO_DB_CODE", 502],
    ]);
  });

  it("a read given up by the caller is not a lost answer", async () => {
    const { createSupabaseServerClient } = await import("@/lib/supabase/server");
    const stop = new AbortController();
    answer = (res) => {
      res.writeHead(200, { "content-type": "application/json", "content-length": "5000" });
      res.write("[", () => setTimeout(() => stop.abort(), 50));
    };
    const { error } = await (await createSupabaseServerClient()).rpc("field_visits", { p_date: PARAM }).abortSignal(stop.signal);
    expect(error).not.toBeNull();
    expect(lines).toEqual([]);
  });
});
