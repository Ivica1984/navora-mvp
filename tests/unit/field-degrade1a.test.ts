import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * FIELD-DEGRADE-1a (contract docs/agents/briefs/FIELD-DEGRADE-1.md; ADR-271): the start reports what stood on the screen of
 * «Seit deinem letzten Einsatz», and a section opened after the start is reported by an ordinary request. Synthetic ids; the
 * fake client stands in for the database (pgTAP 247). The real path is tests/e2e/field-degrade-look-back.spec.ts.
 */
type Answer = { data: unknown; error: { code: string; message: string } | null };
const calls: Array<[string, Record<string, unknown>]> = [];
const logged: unknown[] = [];
let answers: Answer[] = [];
let user: { id: string } | null = { id: "u-1" };

const rpc = async (name: string, args: Record<string, unknown>) => {
  calls.push([name, args]);
  return answers.shift() ?? { data: "ok", error: null };
};
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("@/lib/auth/session", () => ({ requireUser: async () => ({ user, supabase: { rpc } }) }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ auth: { getUser: async () => ({ data: { user }, error: null }) }, rpc }),
}));
vi.mock("@/lib/log", () => ({
  logEvent: (...entry: unknown[]) => { logged.push(entry); },
  errorFields: (e: { code?: string }) => ({ code: e.code }),
}));

import * as route from "@/app/api/visits/look-back/route";
import { getSinceLast } from "@/features/field/queries";
import { LOOK_BACK_OPENED_PATH, reportLookBackOpened, reportsOpening } from "@/features/handover/look-back-opened";
import { groupSinceLast, SINCE_LAST_MISSING_HINT, SINCE_LAST_MISSING_TEXT } from "@/features/handover/rules";
import { startVisit } from "@/features/visits/commands";

const VISIT = "0a5e5c00-0000-4000-8000-000000000001";
const KEY = "0a5e5c00-0000-4000-8000-000000000002";
const step = { visitId: VISIT, idempotencyKey: KEY };
const plain = { p_visit_id: VISIT, p_idempotency_key: KEY };

beforeEach(() => {
  calls.length = 0;
  logged.length = 0;
  answers = [];
  user = { id: "u-1" };
});
afterEach(() => vi.unstubAllGlobals());

describe("«Einsatz starten» says what was on the screen", () => {
  it.each([
    ["loaded, with the ids she saw", { state: "loaded", seen: ["a", "audit:7"] }, { p_look_back: "loaded", p_entries_seen: ["a", "audit:7"] }],
    ["loaded and empty", { state: "loaded", seen: [] }, { p_look_back: "loaded", p_entries_seen: [] }],
    ["not loaded", { state: "not_loaded" }, { p_look_back: "not_loaded" }],
    ["nothing said (an old page, /visits)", undefined, {}],
    ["an unknown state", { state: "seen it all" }, {}],
    ["loaded without ids", { state: "loaded" }, {}],
    ["ids that are none", { state: "loaded", seen: [1] }, {}],
  ])("%s", async (_, lookBack, sent) => {
    expect(await startVisit({ ...step, lookBack })).toEqual({ ok: true });
    expect(calls).toEqual([["start_visit", { ...plain, ...sent }]]);
  });

  it("before migration 0238 the start is sent again without the state, with the same key", async () => {
    answers = [{ data: null, error: { code: "PGRST202", message: "x" } }, { data: "ok", error: null }];
    expect(await startVisit({ ...step, lookBack: { state: "not_loaded" } })).toEqual({ ok: true });
    expect(calls).toEqual([["start_visit", { ...plain, p_look_back: "not_loaded" }], ["start_visit", plain]]);
  });

  it("any other error is not sent again", async () => {
    answers = [{ data: null, error: { code: "57014", message: "x" } }];
    expect((await startVisit({ ...step, lookBack: { state: "not_loaded" } })).ok).toBe(false);
    expect(calls).toHaveLength(1);
  });
});

describe("the read", () => {
  it("a failure is said and logged, never an empty list", async () => {
    answers = [{ data: null, error: { code: "57014", message: "x" } }];
    expect(await getSinceLast("2027-01-06")).toEqual({ rows: [], unavailable: true });
    expect(logged).toEqual([["error", "field.since_last_load_failed", { code: "57014" }]]);
    answers = [{ data: [], error: null }];
    expect(await getSinceLast("2027-01-06")).toEqual({ rows: [], unavailable: false });
  });

  it("the words in its place never say that there is nothing new", () => {
    expect(`${SINCE_LAST_MISSING_TEXT} ${SINCE_LAST_MISSING_HINT}`).not.toMatch(/nichts neues|noch nichts erfasst/i);
  });

  it("an entry she missed before carries its mark", () => {
    const row = { visit_id: "v", rule: "since_own_visit", since_date: "2027-01-05", lookback: 3, kind: "observation", at: "2027-01-04T08:00:00Z",
      source_visit_date: null, source_visit_start: null, author: "member:2" };
    const block = groupSinceLast([{ ...row, entry_id: "1", detail: { content: "x", missed: true } }, { ...row, entry_id: "2", detail: { content: "y" } }]).get("v");
    expect(block?.entries.map((e) => e.missed)).toEqual([true, false]);
  });
});

describe("POST /api/visits/look-back", () => {
  const post = (body: unknown, type = "application/json") =>
    route.POST(new Request(`http://localhost${LOOK_BACK_OPENED_PATH}`, { method: "POST", headers: { "Content-Type": type }, body: JSON.stringify(body) }));
  const body = { visitId: VISIT, seen: ["a"] };

  it("stores with her own session and is never cached", async () => {
    const res = await post(body);
    expect([res.status, res.headers.get("cache-control"), await res.json()]).toEqual([200, "no-store", { result: "ok" }]);
    expect(calls).toEqual([["record_look_back_opened", { p_visit_id: VISIT, p_entries_seen: ["a"] }]]);
  });

  it("without a sign-in: 401, and nothing is stored", async () => {
    user = null;
    expect((await post(body)).status).toBe(401);
    expect(calls).toEqual([]);
  });

  it.each([
    ["no visit", { seen: [] }, undefined],
    ["an id that is none", { visitId: "1 or 1=1", seen: [] }, undefined],
    ["no ids", { visitId: VISIT }, undefined],
    ["too many ids", { visitId: VISIT, seen: Array(2001).fill("a") }, undefined],
    ["a form of another site", body, "text/plain"],
  ])("%s: 400, and nothing is stored", async (_, value, type) => {
    expect((await post(value, type)).status).toBe(400);
    expect(calls).toEqual([]);
  });

  it("a failure is 500, and the log names no id", async () => {
    answers = [{ data: null, error: { code: "57014", message: VISIT } }];
    expect((await post(body)).status).toBe(500);
    expect(JSON.stringify(logged)).not.toContain(VISIT);
  });

  it("has no GET", () => expect(Object.keys(route)).toEqual(["POST"]));
});

describe("the report after the start", () => {
  it("only for a visit that has been started", () => {
    expect(["planned", "on_the_way", "cancelled", "no_show", null].filter(reportsOpening)).toEqual([]);
    expect(["started", "paused", "completed", "interrupted"].every(reportsOpening)).toBe(true);
  });

  it("is an ordinary request and no server action, so the next step she taps does not wait for it", async () => {
    const sent = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => Response.json({ result: "ok" }));
    vi.stubGlobal("fetch", sent);
    expect(await reportLookBackOpened(VISIT, ["a"])).toBe(true);
    expect(sent.mock.calls[0][0]).toBe(LOOK_BACK_OPENED_PATH);
    expect(JSON.parse(String(sent.mock.calls[0][1].body))).toEqual({ visitId: VISIT, seen: ["a"] });
    expect(readFileSync("src/app/(protected)/field/since-last-section.tsx", "utf8")).not.toMatch(/from "@\/features\/[^"]*commands"/);
  });

  it("no answer: nothing breaks, and the next opening asks again", async () => {
    vi.stubGlobal("fetch", async () => { throw new TypeError("fetch failed"); });
    expect(await reportLookBackOpened(VISIT, [])).toBe(false);
    vi.stubGlobal("fetch", async () => new Response(null, { status: 500 }));
    expect(await reportLookBackOpened(VISIT, [])).toBe(false);
  });
});
