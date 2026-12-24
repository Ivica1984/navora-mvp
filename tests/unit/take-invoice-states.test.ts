// READ-COST-2-F1b (scope 3, Q2, Q3; AUT-437 (b)): the invoice line under the taken shifts of a /field day is one set read
// `my_take_invoice_states(uuid[])`, not one request per visit. Above the cap the database refuses with 22023; the app logs
// one platform-level line (count only) and hides the line as before. Supabase is stubbed; nothing reaches a database.
// Fixed, checkable rule; no AI.
import { afterEach, describe, expect, it, vi } from "vitest";

type RpcResult = { data: unknown; error: { message: string; code?: string } | null };
const calls: { fn: string; args: unknown }[] = [];
let answer: RpcResult = { data: [], error: null };

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => ({
    user: { id: "u-1" },
    supabase: {
      rpc: async (fn: string, args: unknown) => {
        calls.push({ fn, args });
        return answer;
      },
    },
  }),
}));

const { getTakeInvoiceStates, TAKE_INVOICE_STATES_CAP } = await import("@/features/invoices/queries");

const lines = (spy: { mock: { calls: unknown[][] } }) => spy.mock.calls.map((c) => JSON.parse(String(c[0])));

afterEach(() => {
  calls.length = 0;
  answer = { data: [], error: null };
  vi.restoreAllMocks();
});

describe("READ-COST-2-F1b: the invoice states of a day's taken shifts are one read", () => {
  it("no taken visit: no request at all", async () => {
    expect(await getTakeInvoiceStates([])).toEqual({});
    expect(calls).toHaveLength(0);
  });

  it("three taken visits: one request with all three ids, rows keyed by visit", async () => {
    answer = {
      data: [
        { visit_id: "v-1", state: "draft", refusal_reason: null, amount_chf: 84.5 },
        { visit_id: "v-3", state: "refused", refusal_reason: "Preis fehlt", amount_chf: null },
      ],
      error: null,
    };
    const out = await getTakeInvoiceStates(["v-1", "v-2", "v-3"]);
    expect(calls).toEqual([{ fn: "my_take_invoice_states", args: { p_visit_ids: ["v-1", "v-2", "v-3"] } }]);
    expect(out).toEqual({
      "v-1": { state: "draft", refusal_reason: null, amount_chf: 84.5 },
      "v-3": { state: "refused", refusal_reason: "Preis fehlt", amount_chf: null },
    });
  });

  it("a row for a visit that was not asked is ignored (display only, never trusted beyond the ask)", async () => {
    answer = { data: [{ visit_id: "v-x", state: "draft", refusal_reason: null, amount_chf: 1 }], error: null };
    expect(await getTakeInvoiceStates(["v-1"])).toEqual({});
  });

  it("the cap is 200, the same as the database guard", () => {
    expect(TAKE_INVOICE_STATES_CAP).toBe(200);
  });

  it("a failed read hides the line and logs bk_f.take_invoice_state_failed as before", async () => {
    answer = { data: null, error: { message: "canceling statement due to statement timeout", code: "57014" } };
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await getTakeInvoiceStates(["v-1"])).toEqual({});
    expect(lines(warn).map((l) => l.event)).toEqual(["bk_f.take_invoice_state_failed"]);
  });

  it("above the cap (22023): one platform-level line with the count only, the line is hidden (Q2, Q3)", async () => {
    answer = { data: null, error: { message: "my_take_invoice_states: at most 200 visits", code: "22023" } };
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const ids = Array.from({ length: 201 }, (_, i) => `v-${i}`);
    expect(await getTakeInvoiceStates(ids)).toEqual({});
    const out = lines(warn);
    expect(out.map((l) => l.event)).toEqual(["bk_f.take_invoice_states_cap"]);
    // Field allow-list: exactly these keys, no id, no person, team or visit field.
    expect(Object.keys(out[0]).sort()).toEqual(["code", "count", "event", "level", "ts"].sort());
    expect(out[0].count).toBe(201);
    expect(JSON.stringify(out[0])).not.toContain("v-");
  });
});
