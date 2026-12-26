import { createServer, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// EMPTY-404 (TEAM-FOLLOWUPS, founder order #3011): the library reads a 404 with an empty body (or a JSON list) as a
// success without data, so a failed read looked like an empty list (a day without visits). Now such an answer reaches
// the page as an error with the code EMPTY_404 (fail closed), for database functions and for table reads. A real 404 of
// the API with its own code (PGRST202) is unchanged. Real client factory, real library, real HTTP server (harness of
// ci-red-1216.test.ts). Red on recovery/main 6251f1ae: error null. Synthetic values only.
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


async function client() {
  const { createSupabaseServerClient } = await import("@/lib/supabase/server");
  return createSupabaseServerClient();
}

describe("EMPTY-404: an answer the library would read as «empty» is a failed read", () => {
  it.each([
    ["404, empty body", whole(404, "")],
    ["404, a JSON list", whole(404, "[]")],
    ["404, a JSON list with rows", whole(404, JSON.stringify([{ name: SECRET }]))],
  ])("database function, %s: error EMPTY_404, no data", async (_name, reply) => {
    answer = reply;
    const { data, error } = await (await client()).rpc("field_visits", { p_date: "2026-12-26" });
    expect(error?.code).toBe("EMPTY_404");
    expect(data).toBeNull();
    expect(requests, "nothing is repeated").toBe(1);
    expect(JSON.stringify(lines)).not.toContain(SECRET);
  });

  it.each([
    ["404, empty body", whole(404, "")],
    ["404, a JSON list", whole(404, "[]")],
  ])("table read, %s: error EMPTY_404, no data", async (_name, reply) => {
    answer = reply;
    const { data, error } = await (await client()).from("care_visits").select("id");
    expect(error?.code).toBe("EMPTY_404");
    expect(data).toBeNull();
  });

  it.each([
    ["a code of the API itself (missing function)", whole(404, JSON.stringify({ code: "PGRST202", message: "x" })), "PGRST202"],
  ])("unchanged: %s", async (_name, reply, code) => {
    answer = reply;
    const { error } = await (await client()).rpc("field_visits", { p_date: "2026-12-26" });
    expect(error?.code).toBe(code);
  });

  it.each([
    ["200 with a list", whole(200, "[]"), []],
    ["204 empty", (res: ServerResponse) => void res.writeHead(204).end(), null],
  ])("unchanged: a good %s", async (_name, reply, data) => {
    answer = reply;
    const r = await (await client()).rpc("field_visits", { p_date: "2026-12-26" });
    expect(r.error).toBeNull();
    expect(r.data).toEqual(data);
  });
});
