import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * QUEUE-READ (contract docs/agents/briefs/QUEUE-READ.md; ADR-273): the two signal reads every 30 s and the question behind
 * «Heute machen» are ordinary requests, so what she taps never waits behind them. Here: what the routes answer, read and
 * log, that the sender gets new deliveries even when the page is gone, and which answer counts when two cross.
 * Synthetic ids; the fake client stands in for the database. The real path is tests/e2e/queue-read.spec.ts.
 */
const calls: Array<[string, unknown]> = [];
const logged: unknown[] = [];
let answers: Record<string, { data: unknown; error: { code: string; message: string } | null }> = {};
let user: { id: string } | null = { id: "u-1" };
let gate: Promise<void> | null = null;
const kicked = vi.hoisted(() => vi.fn());

vi.mock("server-only", () => ({}));
vi.mock("@/features/push/dispatch", () => ({ kickDispatch: kicked }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: { getUser: async () => ({ data: { user }, error: null }) },
    rpc: async (name: string, args?: unknown) => {
      calls.push([name, args]);
      if (gate) await gate;
      return answers[name] ?? { data: null, error: null };
    },
  }),
}));
vi.mock("@/lib/log", () => ({
  logEvent: (...entry: unknown[]) => { logged.push(entry); },
  errorFields: (e: { code?: string }) => ({ code: e.code }),
}));

import * as mine from "@/app/api/signals/mine/route";
import * as runState from "@/app/api/signals/run-state/route";
import * as moveLeaves from "@/app/api/visits/move-leaves/route";
import { loadCounts, oneRead, readCounts, readMySignals, readSignalRunState, SIGNALS_READ_PATH, SIGNAL_RUN_STATE_PATH } from "@/features/signals/signal-reads";
import { MOVE_LEAVES_PATH, readMoveLeaves } from "@/features/visits/move-leaves-read";
import { moveLeavesNote } from "@/features/field/rules";

const VISIT = "0a5e5c00-0000-4000-8000-000000000001";
const ROUTES = [
  { path: SIGNALS_READ_PATH, route: mine, rpc: "my_signals", body: {} },
  { path: SIGNAL_RUN_STATE_PATH, route: runState, rpc: "my_signal_run_state", body: {} },
  { path: MOVE_LEAVES_PATH, route: moveLeaves, rpc: "visit_move_leaves_other_visit", body: { visitId: VISIT } },
] as const;

function post(r: (typeof ROUTES)[number], body: unknown = r.body, init: RequestInit = {}) {
  return r.route.POST(new Request(`http://localhost${r.path}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body), ...init,
  }));
}

beforeEach(() => {
  calls.length = 0;
  logged.length = 0;
  answers = {};
  user = { id: "u-1" };
  gate = null;
  kicked.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

describe.each(ROUTES)("POST $path", (r) => {
  it("asks exactly one database function with her own session and is never cached", async () => {
    const res = await post(r);
    expect([res.status, res.headers.get("cache-control")]).toEqual([200, "no-store"]);
    expect(calls.map(([name]) => name)).toEqual([r.rpc]);
  });

  it("without a sign-in: 401, nothing is read, nothing is handed to the sender", async () => {
    user = null;
    expect((await post(r)).status).toBe(401);
    expect(calls).toEqual([]);
    expect(kicked).not.toHaveBeenCalled();
  });

  it.each([
    ["no JSON", "x=1", {}],
    ["null", null, {}],
    ["a field that is not asked for", { ...r.body, other: 1 }, {}],
    ["a form of another site", JSON.stringify(r.body), { headers: { "Content-Type": "text/plain" } }],
  ])("%s: 400, and nothing is read", async (_, body, init) => {
    expect((await post(r, body, init)).status).toBe(400);
    expect(calls).toEqual([]);
    expect(kicked).not.toHaveBeenCalled();
  });

  it("a failed read is 500, never an empty answer, and the log names no id", async () => {
    answers[r.rpc] = { data: null, error: { code: "57014", message: "x" } };
    const res = await post(r);
    expect(res.status).toBe(500);
    expect(Object.keys((await res.json()) as object)).toEqual(["error"]);
    expect(kicked).not.toHaveBeenCalled();
    expect(logged).toHaveLength(1);
    expect(JSON.stringify(logged)).not.toContain(VISIT);
  });

  it("has no GET", () => {
    expect(Object.keys(r.route)).toEqual(["POST"]);
  });
});

describe("the signal read stays a safety path", () => {
  it("hands new deliveries to the sender once, after the evaluation", async () => {
    let release = () => {};
    gate = new Promise<void>((resolve) => { release = resolve; });
    const answered = post(ROUTES[0]);
    await vi.waitFor(() => expect(calls).toHaveLength(1));
    expect(kicked).not.toHaveBeenCalled();
    release();
    expect((await answered).status).toBe(200);
    expect(kicked).toHaveBeenCalledTimes(1);
  });

  it("does so too when the page dropped the read or went away while the database was working", async () => {
    let release = () => {};
    gate = new Promise<void>((resolve) => { release = resolve; });
    const page = new AbortController();
    const answered = post(ROUTES[0], {}, { signal: page.signal });
    await vi.waitFor(() => expect(calls).toHaveLength(1));
    page.abort();
    release();
    await answered;
    expect(kicked).toHaveBeenCalledTimes(1);
  });

  it("the line about the signal run and the question of «Heute machen» hand nothing over", async () => {
    await post(ROUTES[1]);
    await post(ROUTES[2]);
    expect(kicked).not.toHaveBeenCalled();
  });

  it("the answer says when the server began to read, not when it was done", async () => {
    vi.useFakeTimers({ now: 1_000 });
    try {
      gate = new Promise<void>((resolve) => setTimeout(resolve, 5_000));
      const answered = post(ROUTES[0]);
      await vi.advanceTimersByTimeAsync(5_000);
      expect(await (await answered).json()).toEqual({ rows: [], readAt: 1_000 });
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("«Heute machen»: no answer is never «no other visit»", () => {
  it.each([[true, true], [false, false], [null, null], ["yes", null]])("the database says %s: %s", async (data, leaves) => {
    answers.visit_move_leaves_other_visit = { data, error: null };
    expect(await (await post(ROUTES[2])).json()).toEqual({ leaves });
    expect(calls).toEqual([["visit_move_leaves_other_visit", { p_visit_id: VISIT }]]);
  });

  it("an id that is none: 400, and nothing is read", async () => {
    expect((await post(ROUTES[2], { visitId: "1 or 1=1" })).status).toBe(400);
    expect(calls).toEqual([]);
  });

  it("the form then shows no sentence", () => {
    expect(moveLeavesNote("2027-01-06", false)).toBeTruthy(); // control
    expect(moveLeavesNote("2027-01-06", null)).toBeNull();
  });
});

describe("what the page takes as an answer", () => {
  const signal = new AbortController().signal;
  function answerWith(make: () => Response | Promise<Response>) {
    const sent = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => make());
    vi.stubGlobal("fetch", sent);
    return sent;
  }

  it("the rows and the stamp come through; the id stays in the body", async () => {
    answerWith(() => Response.json({ rows: [{ signal_id: "s1" }], readAt: 7 }));
    expect(await readMySignals(signal)).toEqual({ ok: true, rows: [{ signal_id: "s1" }], readAt: 7 });
    const sent = answerWith(() => Response.json({ leaves: false }));
    expect(await readMoveLeaves(VISIT, signal)).toBe(false);
    const [url, init] = sent.mock.calls[0];
    expect(url).toBe(MOVE_LEAVES_PATH);
    expect(init).toMatchObject({ method: "POST", redirect: "manual", cache: "no-store", signal });
    expect(JSON.parse(String(init.body))).toEqual({ visitId: VISIT });
  });

  it.each([
    ["a failed read", () => Response.json({ error: "unavailable" }, { status: 500 })],
    ["the way to /login", () => new Response(null, { status: 307, headers: { location: "/login" } })],
    ["signed out", () => Response.json({ error: "unauthenticated" }, { status: 401 })],
    ["no rows", () => Response.json({ readAt: 7 })],
    ["an empty answer", () => Response.json(null)],
    ["a page instead of an answer", () => new Response("<html>", { status: 200 })],
    ["no connection", () => Promise.reject(new TypeError("Failed to fetch"))],
  ])("%s is a failed read, never «no signal»", async (name, make) => {
    answerWith(make);
    // SIGNED-OUT-SAID (ADR-278): a 401 is still a failed read, and now also says that her session has ended.
    const failed = name === "signed out" ? { ok: false, signedOut: true } : { ok: false };
    expect(await readMySignals(signal)).toEqual(failed);
    expect(await readSignalRunState(signal)).toEqual(failed);
    expect(await readMoveLeaves(VISIT, signal)).toBeNull();
  });
});

describe("one open read per page", () => {
  type Pending = { signal: AbortSignal; answer: (v: string) => void };
  function setup() {
    const asked: Pending[] = [];
    const got: string[] = [];
    const read = oneRead<string>((signal) => new Promise((answer) => { asked.push({ signal, answer }); }), (a) => { got.push(a); });
    return { asked, got, read };
  }

  it("a new read drops the running one, and only the new one is heard, in either order", async () => {
    for (const order of [[0, 1], [1, 0]]) {
      const { asked, got, read } = setup();
      const both = [read.read(), read.read()];
      expect(asked.map((a) => a.signal.aborted)).toEqual([true, false]);
      for (const i of order) asked[i].answer(`answer ${i}`);
      await Promise.all(both);
      expect(got).toEqual(["answer 1"]);
      expect(read.isOpen()).toBe(false);
    }
  });

  it("the dropped read does not close the new one", async () => {
    const { asked, read } = setup();
    const first = read.read();
    void read.read();
    asked[0].answer("late");
    await first;
    expect(read.isOpen()).toBe(true);
  });

  it("a page that goes away hears nothing more", async () => {
    const { asked, got, read } = setup();
    const only = read.read();
    read.drop();
    expect([asked[0].signal.aborted, read.isOpen()]).toEqual([true, false]);
    asked[0].answer("late");
    await only;
    expect(got).toEqual([]);
  });
});

describe("which answer counts when a read and a page load cross", () => {
  const ok = (readAt: number) => ({ ok: true as const, rows: [], readAt });
  // On screen: a page load the server began at 100; it arrived when this page's own clock said 50.
  const loaded = { readAt: 100, loadedAt: 50 };

  it("a read asked after the page load always counts, also if the server's clock is wrong", () => {
    for (const answer of [ok(200), ok(100), ok(1), { ok: false as const }]) expect(readCounts(loaded, 60, answer)).toBe(true);
  });

  it("a read asked before it counts only if the server began it later", () => {
    expect(readCounts(loaded, 40, ok(101))).toBe(true);
    expect(readCounts(loaded, 40, ok(99)), "she took the signal; the old answer still says open").toBe(false);
    expect(readCounts(loaded, 40, ok(100))).toBe(false);
    expect(readCounts(loaded, 40, { ok: false }), "a fresh page is not «not current» because an older read failed").toBe(false);
    expect(readCounts({ ...loaded, readAt: null }, 40, ok(200))).toBe(false);
  });

  it("a page load the server began before the read on screen does not take a new signal away", () => {
    const read = { readAt: 100, loadedAt: 0 };
    expect(loadCounts(read, 99)).toBe(false);
    expect(loadCounts(read, 100)).toBe(true);
    expect(loadCounts(read, 101)).toBe(true);
    expect(loadCounts(read, null)).toBe(true);
    expect(loadCounts({ ...read, readAt: null }, 1)).toBe(true);
  });
});

describe("the sources", () => {
  const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

  it("none of the three questions is a server action any more", () => {
    for (const file of ["src/features/signals/commands.ts", "src/features/field/commands.ts"]) {
      const src = read(file);
      expect(src).toContain('"use server"'); // control
      expect(src).not.toMatch(/rpc\("(my_signals|my_signal_run_state|visit_move_leaves_other_visit)"/);
    }
  });

  it("the server never stops because the page went away", () => {
    for (const file of ["src/lib/http/json-question.ts", "src/app/api/signals/mine/route.ts"]) {
      expect(read(file).replace(/^\s*\/\/.*$/gm, "")).not.toContain("request.signal");
    }
  });
});
