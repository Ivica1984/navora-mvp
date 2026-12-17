import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * OVERLAP-READ (contract docs/agents/briefs/OVERLAP-READ.md; ADR-270): the overlap check of a form is an ordinary
 * request, so a save never waits behind it. Here: the route's answers, what it reads and logs, and what the form takes
 * as an answer. Synthetic ids; the fake client stands in for the database. The real path is tests/e2e/overlap-read.spec.ts.
 */
const calls: Array<[string, unknown]> = [];
const logged: unknown[] = [];
let answers: Record<string, { data: unknown; error: { code: string; message: string } | null }> = {};
let user: { id: string } | null = { id: "u-1" };
let throws = false;

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: { getUser: async () => ({ data: { user }, error: null }) },
    rpc: async (name: string, args: unknown) => {
      calls.push([name, args]);
      if (throws) throw new Error("fetch failed");
      return answers[name] ?? { data: null, error: null };
    },
  }),
}));
vi.mock("@/lib/log", () => ({
  logEvent: (...entry: unknown[]) => { logged.push(entry); },
  errorFields: (e: { code?: string }) => ({ code: e.code }),
}));

import { GET as orderDays } from "@/app/api/order/days/route";
import * as route from "@/app/api/visits/overlap/route";
import { OVERLAP_READ_PATH, readClientOverlapFact, readMemberBusyFact } from "@/features/visits/overlap-read";

const ID = "0a5e5c00-0000-4000-8000-00000000000";
const slot = { caseId: `${ID}1`, visitId: null, date: "2027-01-06", start: "08:00", end: "08:45" };
const client = { check: "client", ...slot };
const member = { check: "member", ...slot, memberId: `${ID}2` };
const post = (body: unknown) =>
  route.POST(new Request("http://localhost/api/visits/overlap", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));

beforeEach(() => {
  calls.length = 0;
  logged.length = 0;
  answers = {};
  user = { id: "u-1" };
  throws = false;
});
afterEach(() => vi.unstubAllGlobals());

describe("POST /api/visits/overlap", () => {
  it("reads the client's overlap with her own session and is never cached", async () => {
    answers.client_visit_overlap = { data: { overlap: true, time_start: "08:30", time_end: "09:00", team: "never" }, error: null };
    const res = await post(client);
    expect([res.status, res.headers.get("cache-control")]).toEqual([200, "no-store"]);
    expect(await res.json()).toEqual({ fact: { overlap: true, timeStart: "08:30", timeEnd: "09:00" } });
    expect(calls).toEqual([["client_visit_overlap", {
      p_case_id: slot.caseId, p_visit_id: null, p_visit_date: slot.date, p_time_start: "08:00", p_time_end: "08:45" }]]);
  });

  it("asks for the take window only when the member is busy", async () => {
    answers.member_slot_overlap = { data: false, error: null };
    expect(await (await post(member)).json()).toEqual({ fact: false });
    expect(calls.map(([name]) => name)).toEqual(["member_slot_overlap"]);
    answers = { member_slot_overlap: { data: true, error: null }, member_slot_take_window: { data: true, error: null } };
    expect(await (await post(member)).json()).toEqual({ fact: "take_window" });
    answers.member_slot_take_window = { data: null, error: { code: "57014", message: "x" } };
    expect(await (await post(member)).json()).toEqual({ fact: true });
  });

  it("gives no fact where the database gives none (somebody outside the team)", async () => {
    for (const body of [client, member]) expect(await (await post(body)).json()).toEqual({ fact: null });
  });

  it("without a sign-in: 401, and nothing is read", async () => {
    user = null;
    for (const body of [client, member]) expect((await post(body)).status).toBe(401);
    expect(calls).toEqual([]);
  });

  it.each([
    ["no JSON", "start=08:00"],
    ["null", null],
    ["no check", { ...client, check: undefined }],
    ["neither case nor visit", { ...client, caseId: null }],
    ["a member check without a member", { ...member, memberId: undefined }],
    ["an id that is none", { ...client, caseId: "1 or 1=1" }],
    ["a time that is none", { ...client, start: "8:00" }],
  ])("%s: 400, and nothing is read", async (_, body) => {
    expect((await post(body)).status).toBe(400);
    expect(calls).toEqual([]);
  });

  it("an end that is not after the start has no answer and reads nothing", async () => {
    expect(await (await post({ ...client, end: "08:00" })).json()).toEqual({ fact: null });
    expect(calls).toEqual([]);
  });

  it("a failed read is 500, never «no overlap», and the log names no id", async () => {
    answers.client_visit_overlap = answers.member_slot_overlap = { data: null, error: { code: "57014", message: "x" } };
    for (const body of [client, member]) expect((await post(body)).status).toBe(500);
    throws = true;
    expect((await post(client)).status).toBe(500);
    expect(logged).toHaveLength(3);
    expect(JSON.stringify(logged)).not.toContain(ID);
  });

  it("has no GET: the ids can not be put into an address", () => {
    expect(orderDays).toBeTypeOf("function"); // control: a route with GET exports it
    expect(Object.keys(route)).toEqual(["POST"]);
  });
});

describe("what the form takes as an answer", () => {
  const signal = new AbortController().signal;
  const memberSlot = { ...slot, memberId: `${ID}2` };
  function answerWith(make: () => Response | Promise<Response>) {
    const sent = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => make());
    vi.stubGlobal("fetch", sent);
    return sent;
  }

  it("the times come through, and the ids stay in the body", async () => {
    const sent = answerWith(() => Response.json({ fact: { overlap: true, timeStart: "08:30", timeEnd: "09:00" } }));
    expect(await readClientOverlapFact(slot, signal)).toEqual({ overlap: true, timeStart: "08:30", timeEnd: "09:00" });
    const [url, init] = sent.mock.calls[0];
    expect(url).toBe(OVERLAP_READ_PATH);
    expect(init).toMatchObject({ method: "POST", redirect: "manual", cache: "no-store", signal });
    expect(JSON.parse(String(init.body))).toEqual(client);
  });

  it.each([[true], [false], ["take_window"], [null]] as const)("member: %s", async (fact) => {
    answerWith(() => Response.json({ fact }));
    expect(await readMemberBusyFact(memberSlot, signal)).toBe(fact);
  });

  it.each([
    ["a failed read", () => Response.json({ error: "unavailable" }, { status: 500 })],
    ["the way to /login", () => new Response(null, { status: 307, headers: { location: "/login" } })],
    ["an unexpected answer", () => Response.json({ fact: "yes" })],
    ["an empty answer", () => Response.json(null)],
  ])("%s is no answer", async (_, make) => {
    answerWith(make);
    expect(await readClientOverlapFact(slot, signal)).toBeNull();
    expect(await readMemberBusyFact(memberSlot, signal)).toBeNull();
  });

  it("a slot that is not complete asks nothing", async () => {
    const sent = answerWith(() => Response.json({ fact: true }));
    for (const part of [{ date: "" }, { start: "" }, { end: "" }, { end: "08:00" }]) {
      expect(await readMemberBusyFact({ ...memberSlot, ...part }, signal)).toBeNull();
    }
    expect(sent).not.toHaveBeenCalled();
  });
});

describe("the forms", () => {
  const read = (p: string) => readFileSync(p, "utf8");

  it("neither check is a server action", () => {
    for (const file of ["OverlapNote", "MemberOverlapNote"]) {
      const src = read(`src/components/visits/${file}.tsx`);
      expect(src).toContain('from "@/features/visits/overlap-read"');
      expect(src).not.toMatch(/from "@\/features\/[^"]*commands"/);
    }
    expect(read("src/features/visits/overlap-queries.ts")).not.toContain('"use server"');
  });

  it("every form tells the check when it is saving", () => {
    const pages = ["team/team-client.tsx", "field/field-client.tsx"].map((f) => read(`src/app/(protected)/${f}`)).join("\n");
    const uses = pages.match(/use(?:Member)?OverlapNote\(.*\);/g) ?? [];
    expect(uses).toHaveLength(5);
    for (const use of uses) expect(use).toMatch(/, pending\);$/);
  });
});
