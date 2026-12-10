import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * R-SMK-CAP-A (PO decision 2026-12-10 19:39 on #2453): GET /api/order/state?id=<uuid>, the bounded read of ONE order's
 * cover state for the signed-in client, through the existing `client_orders()` (security definer, is_client_member,
 * LEAVE1-3). Answers only the two /order cover lines (`clientCoverLines`), never an empty success:
 *   invalid id → 400; no row (foreign, unknown, past the 30-day window, access ended) → 404 with one identical body;
 *   read error → 500 (`orders.state_failed` logged). Plus the smoke's fail-closed parser of the answer, and the order id
 *   the confirm action hands back (path 1 needs it to read its fresh order at the cap).
 * Synthetic ids only; the fake client stands in for PostgREST. The real database path is tests/e2e/order-state-api.spec.ts.
 */

type Row = {
  cover_state: string;
  cover_detail: string | null;
  starts_at: string;
  latest_cover_at: string | null;
  covered_team_name: string | null;
  taken_at: string | null;
  grade: string | null;
};

const calls: unknown[][] = [];
const logged: Array<[string, string]> = [];
let rows: Row[] | null = [];
let rpcError: { code: string; message: string } | null = null;
let rpcThrows = false;
let user: { id: string } | null = { id: "u-1" };
let confirmData: unknown = null;

const fakeClient = {
  auth: { getUser: async () => ({ data: { user }, error: null }) },
  rpc(name: string, args?: unknown) {
    calls.push(["rpc", name, args]);
    if (rpcThrows) throw new Error("fetch failed");
    if (name === "confirm_client_order") return Promise.resolve({ data: confirmData, error: null });
    const builder = {
      select(cols: string) { calls.push(["select", cols]); return builder; },
      eq(col: string, v: string) { calls.push(["eq", col, v]); return builder; },
      limit(n: number) { calls.push(["limit", n]); return builder; },
      then<T>(ok: (r: { data: Row[] | null; error: typeof rpcError }) => T, ko?: (e: unknown) => T) {
        return Promise.resolve({ data: rpcError ? null : rows, error: rpcError }).then(ok, ko);
      },
    };
    return builder;
  },
};

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: async () => fakeClient }));
vi.mock("@/lib/auth/session", () => ({ requireUser: async () => ({ supabase: fakeClient }) }));
vi.mock("@/lib/log", () => ({
  logEvent: (level: string, event: string) => { logged.push([level, event]); },
  errorFields: () => ({}),
}));

const OWN = "0a5e5c00-0000-4000-8000-000000000001";
const FOREIGN = "0a5e5c00-0000-4000-8000-000000000002";
const UNKNOWN = "0a5e5c00-0000-4000-8000-000000000003";

const COVERED: Row = {
  cover_state: "covered",
  cover_detail: null,
  starts_at: "2027-01-06T08:00:00Z",
  latest_cover_at: null,
  covered_team_name: "Testteam Basel",
  taken_at: "2026-12-10T21:05:00Z",
  grade: "nurse_hf_fh",
};
const OPEN: Row = { ...COVERED, cover_state: "open", cover_detail: null, covered_team_name: null, taken_at: null };

async function get(query: string) {
  const { GET } = await import("@/app/api/order/state/route");
  return GET(new Request(`http://localhost/api/order/state${query}`));
}

beforeEach(() => {
  calls.length = 0;
  logged.length = 0;
  rows = [];
  rpcError = null;
  rpcThrows = false;
  user = { id: "u-1" };
  confirmData = null;
});

describe("parseOrderStateId: exactly one well-formed uuid, nothing else", () => {
  it("accepts one uuid and returns it lower-cased", async () => {
    const { parseOrderStateId } = await import("@/features/orders/rules");
    expect(parseOrderStateId(new URLSearchParams({ id: OWN }))).toBe(OWN);
    expect(parseOrderStateId(new URLSearchParams({ id: OWN.toUpperCase() }))).toBe(OWN);
  });
  it("refuses a missing, empty, malformed, padded or repeated id", async () => {
    const { parseOrderStateId } = await import("@/features/orders/rules");
    for (const q of ["", "id=", "id=abc", `id=${OWN}x`, `id=%20${OWN}`, `id=${OWN}&id=${FOREIGN}`, `id=${OWN.replaceAll("-", "")}`, `ID=${OWN}`]) {
      expect(parseOrderStateId(new URLSearchParams(q)), q).toBeNull();
    }
  });
});

describe("GET /api/order/state (R-SMK-CAP-A)", () => {
  it("answers 400 for an invalid id and reads nothing", async () => {
    const res = await get("?id=not-a-uuid");
    expect(res.status).toBe(400);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ error: "invalid_id" });
    expect(calls).toEqual([]);
  });

  it("reads the client's own order through client_orders() filtered by id, and answers only the two /order lines", async () => {
    const { clientCoverLines } = await import("@/features/orders/offer-rules");
    rows = [COVERED];
    const res = await get(`?id=${OWN}`);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.json();
    expect(Object.keys(body)).toEqual(["headline", "detail"]);
    expect(body).toEqual(clientCoverLines(COVERED));
    expect(body.headline).toBe("Gedeckt · Person benannt, geprüft für HF");
    expect(calls[0]).toEqual(["rpc", "client_orders", undefined]);
    expect(calls).toContainEqual(["eq", "id", OWN]);
    // No team count, no person, no other field of the row leaves the route.
    expect(JSON.stringify(body)).not.toMatch(/nurse_hf_fh|cover_state|latest_cover_at/);
  });

  it("keeps a null detail as null (the /order row then shows no detail line)", async () => {
    rows = [{ ...COVERED, covered_team_name: null, taken_at: null }];
    const body = await (await get(`?id=${OWN}`)).json();
    expect(body).toEqual({ headline: "Gedeckt · Person benannt, geprüft für HF", detail: null });
  });

  it("answers a foreign and an unknown id with the same 404 body and headers (no existence leak)", async () => {
    rows = [];
    const a = await get(`?id=${FOREIGN}`);
    const b = await get(`?id=${UNKNOWN}`);
    expect(a.status).toBe(404);
    expect(b.status).toBe(404);
    const [ta, tb] = [await a.text(), await b.text()];
    expect(ta).toBe(tb);
    expect(JSON.parse(ta)).toEqual({ error: "not_found" });
    expect([...a.headers.entries()]).toEqual([...b.headers.entries()]);
    expect(a.headers.get("cache-control")).toBe("no-store");
  });

  it("a read error is 500 with orders.state_failed logged, never an empty success", async () => {
    rpcError = { code: "57014", message: "canceling statement due to statement timeout" };
    const res = await get(`?id=${OWN}`);
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "unavailable" });
    expect(logged).toContainEqual(["error", "orders.state_failed"]);
  });

  it("a transport failure is 500 as well", async () => {
    rpcThrows = true;
    const res = await get(`?id=${OWN}`);
    expect(res.status).toBe(500);
    expect(logged).toContainEqual(["error", "orders.state_failed"]);
  });

  it("more than one row for one id fails closed (500), it never picks one", async () => {
    rows = [COVERED, OPEN];
    const res = await get(`?id=${OWN}`);
    expect(res.status).toBe(500);
    expect(logged).toContainEqual(["error", "orders.state_failed"]);
  });

  it("without a user (the proxy normally sends to /login first) it reads nothing and answers 401", async () => {
    user = null;
    const res = await get(`?id=${OWN}`);
    expect(res.status).toBe(401);
    expect(calls.filter((c) => c[0] === "rpc")).toEqual([]);
  });
});

describe("confirmClientOrder hands back the new order's id (path 1 reads its fresh order at the cap)", () => {
  const input = {
    clientAccountId: "0a5e5c00-0000-4000-8000-0000000000aa",
    startDate: "2027-01-06",
    startTime: "09:00",
    endTime: "13:00",
    postcode: "4051",
    grade: "nurse_hf_fh",
    activityTags: ["grundpflege"],
    requiredTags: [],
    radiusKm: null,
    idempotencyKey: "0a5e5c00-0000-4000-8000-0000000000bb",
  };
  it("ok → the id the database returned", async () => {
    const { confirmClientOrder } = await import("@/features/orders/commands");
    confirmData = { result: "ok", order_id: OWN };
    expect(await confirmClientOrder(input)).toEqual({ ok: true, orderId: OWN });
  });
  it("duplicate (same idempotency key) → ok without an id; a malformed id is never passed on", async () => {
    const { confirmClientOrder } = await import("@/features/orders/commands");
    confirmData = { result: "duplicate" };
    expect(await confirmClientOrder(input)).toEqual({ ok: true, orderId: null });
    confirmData = { result: "ok", order_id: "<script>" };
    expect(await confirmClientOrder(input)).toEqual({ ok: true, orderId: null });
  });
});

describe("smoke: parseOrderState fails closed on any odd answer", () => {
  it("accepts exactly { headline, detail } with a non-empty headline and a string or null detail", async () => {
    const { parseOrderState } = await import("../staging-smoke/target");
    expect(parseOrderState({ headline: "Gedeckt · Person benannt, geprüft für HF", detail: "Team X · übernommen um 21:05" }))
      .toEqual({ headline: "Gedeckt · Person benannt, geprüft für HF", detail: "Team X · übernommen um 21:05" });
    expect(parseOrderState({ headline: "Zurückgezogen · Beginn Mi 06.01., 09:00", detail: null }))
      .toEqual({ headline: "Zurückgezogen · Beginn Mi 06.01., 09:00", detail: null });
  });
  it("refuses anything else", async () => {
    const { parseOrderState } = await import("../staging-smoke/target");
    for (const bad of [null, [], "x", {}, { headline: "" , detail: null }, { headline: "x" }, { headline: "x", detail: 3 },
      { headline: "x", detail: null, extra: 1 }, { error: "not_found" }]) {
      expect(() => parseOrderState(bad), JSON.stringify(bad)).toThrow(/R-SMK-CAP/);
    }
  });
  it("builds the query of one id only", async () => {
    const { orderStateQuery } = await import("../staging-smoke/target");
    expect(orderStateQuery(OWN)).toBe(`id=${OWN}`);
    expect(() => orderStateQuery("x&id=y")).toThrow(/R-SMK-CAP/);
  });
});
