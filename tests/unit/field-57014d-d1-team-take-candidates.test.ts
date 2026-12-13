import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TeamOrderOfferRow } from "@/features/orders/offer-rules";

/**
 * FIELD-57014d D1 (brief docs/agents/briefs/FIELD-57014c.md §PO decision on the FIELD-57014d proposal, 2026-12-13 04:39;
 * design docs/engineering/FIELD-57014d_PROPOSAL.md §3 D1): `/team` reads the take candidates of all open offers in ONE
 * database call (`team_take_candidates()`), not one `order_take_candidates` call per open offer.
 * Red first on recovery/main 94939e19: getTeamShiftOffers() made N candidate calls for N open offers.
 * The database decides every candidate (step 4 only, AUT-132; LEAVE1-3 inside); the fake client returns what it would.
 * Synthetic ids only.
 */

type Call = { fn: string; args: unknown };
const calls: Call[] = [];
const logs: { level: string; event: string }[] = [];
let offerRows: TeamOrderOfferRow[] = [];
let candidateRows: { order_id: string; team_id: string; user_id: string; is_caller: boolean }[] = [];
let candidateError: { code: string; message: string } | null = null;

const ME = "00000000-0000-4000-a232-000000000001";
const OTHER = "00000000-0000-4000-a232-000000000002";
const T1 = "00000000-0000-4000-b232-000000000001";
const T2 = "00000000-0000-4000-b232-000000000002";

const fakeClient = {
  rpc: (fn: string, args?: unknown) => {
    calls.push({ fn, args });
    if (fn === "team_order_offers") return Promise.resolve({ data: offerRows, error: null });
    if (fn === "team_take_candidates") {
      return Promise.resolve(candidateError ? { data: null, error: candidateError } : { data: candidateRows, error: null });
    }
    // The per-offer read of today: answered from the same rows, so the red case fails on the count, not on the data.
    if (fn === "order_take_candidates") {
      const a = args as { p_order_id: string; p_team_id: string };
      const data = candidateRows
        .filter((c) => c.order_id === a.p_order_id && c.team_id === a.p_team_id)
        .map((c) => ({ user_id: c.user_id, is_caller: c.is_caller }));
      return Promise.resolve(candidateError ? { data: null, error: candidateError } : { data, error: null });
    }
    return Promise.resolve({ data: null, error: { code: "42883", message: `unexpected rpc ${fn}` } });
  },
  from: () => ({
    select: () => ({
      in: () =>
        Promise.resolve({
          data: [
            { user_id: ME, display_name: "Mira Synthetisch" },
            { user_id: OTHER, display_name: "Olga Synthetisch" },
          ],
          error: null,
        }),
    }),
  }),
};

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/session", () => ({ requireUser: async () => ({ supabase: fakeClient, user: { id: ME } }) }));
vi.mock("@/lib/log", () => ({
  logEvent: (level: string, event: string) => logs.push({ level, event }),
  errorFields: () => ({}),
}));

function offer(i: number, team: string, state = "open"): TeamOrderOfferRow {
  const start = new Date(Date.UTC(2027, 0, 4, 7, 0) + i * 3_600_000).toISOString();
  const end = new Date(Date.UTC(2027, 0, 4, 11, 0) + i * 3_600_000).toISOString();
  return {
    order_id: `00000000-0000-4000-e232-${String(i).padStart(12, "0")}`,
    team_id: team,
    sentence: "Synthetischer Einsatz",
    starts_at: start,
    ends_at: end,
    duration_minutes: 240,
    postcode: "4102",
    place_name: "Binningen",
    grade: "fage_efz",
    activity_tags: ["C1"],
    required_tags: ["C1"],
    distance_km: 2,
    limit_km: 10,
    offer_state: state,
    taken_member_id: state === "taken_by_us" ? OTHER : null,
    taken_by: state === "taken_by_us" ? OTHER : null,
    taken_at: state === "taken_by_us" ? start : null,
    acknowledged_at: null,
    latest_cover_at: start,
    caller_free: state === "open",
    release_kind: null,
    released_member_id: null,
    reasons: [],
  };
}

function candidateCalls(): Call[] {
  return calls.filter((c) => c.fn === "team_take_candidates" || c.fn === "order_take_candidates");
}

describe("FIELD-57014d D1: getTeamShiftOffers reads the take candidates in one call", () => {
  beforeEach(() => {
    calls.length = 0;
    logs.length = 0;
    candidateError = null;
    // 20 open offers (as the CI fixture of pgTAP 232) over two teams of the caller, plus one taken row.
    offerRows = [
      ...Array.from({ length: 15 }, (_, i) => offer(i + 1, T1)),
      ...Array.from({ length: 5 }, (_, i) => offer(i + 16, T2)),
      offer(21, T1, "taken_by_us"),
    ];
    candidateRows = offerRows
      .filter((r) => r.offer_state === "open")
      .flatMap((r) => [
        { order_id: r.order_id, team_id: r.team_id, user_id: ME, is_caller: true },
        ...(r.team_id === T1 ? [{ order_id: r.order_id, team_id: r.team_id, user_id: OTHER, is_caller: false }] : []),
      ]);
  });

  it("makes exactly one candidate call for 20 open offers, and no per-offer call", async () => {
    const { getTeamShiftOffers } = await import("@/features/orders/team-queries");
    const list = await getTeamShiftOffers();
    expect(list).not.toBeNull();
    expect(candidateCalls()).toEqual([{ fn: "team_take_candidates", args: undefined }]);
    expect(calls.filter((c) => c.fn === "order_take_candidates")).toHaveLength(0);
  });

  it("gives every open card exactly its own pair's candidates, caller first", async () => {
    const { getTeamShiftOffers } = await import("@/features/orders/team-queries");
    const list = (await getTeamShiftOffers()) ?? [];
    expect(list).toHaveLength(21);
    for (const o of list) {
      const view = o.view as { candidates?: { userId: string }[] };
      if (o.row.offer_state !== "open") continue;
      const want = o.row.team_id === T1 ? [ME, OTHER] : [ME];
      expect(view.candidates?.map((c) => c.userId)).toEqual(want);
    }
  });

  it("a candidate error keeps every card, shows no candidate names and logs orders.take_candidates_failed once", async () => {
    candidateError = { code: "57014", message: "canceling statement due to statement timeout" };
    const { getTeamShiftOffers } = await import("@/features/orders/team-queries");
    const list = (await getTeamShiftOffers()) ?? [];
    expect(list).toHaveLength(21);
    for (const o of list) {
      const view = o.view as { candidates?: { userId: string }[] };
      if (o.row.offer_state === "open") expect(view.candidates ?? []).toEqual([]);
    }
    expect(logs.filter((l) => l.event === "orders.take_candidates_failed")).toEqual([
      { level: "warn", event: "orders.take_candidates_failed" },
    ]);
  });

  it("no open offer: no candidate call at all", async () => {
    offerRows = [offer(21, T1, "taken_by_us")];
    candidateRows = [];
    const { getTeamShiftOffers } = await import("@/features/orders/team-queries");
    await getTeamShiftOffers();
    expect(candidateCalls()).toHaveLength(0);
  });

  it("the offer list still fails alone (ORDER-F1-F3 (c)): null, and no candidate call", async () => {
    const original = fakeClient.rpc;
    fakeClient.rpc = (fn: string, args?: unknown) =>
      fn === "team_order_offers"
        ? (calls.push({ fn, args }), Promise.resolve({ data: null, error: { code: "57014", message: "timeout" } }))
        : original(fn, args);
    try {
      const { getTeamShiftOffers } = await import("@/features/orders/team-queries");
      expect(await getTeamShiftOffers()).toBeNull();
      expect(candidateCalls()).toHaveLength(0);
      expect(logs.some((l) => l.event === "orders.team_offers_failed")).toBe(true);
    } finally {
      fakeClient.rpc = original;
    }
  });
});
