// READ-COST-2 (brief docs/agents/briefs/READ-COST-2.md, ADR-290): one page open of /field or /team keeps at most
// PAGE_READS_AT_ONCE reads in flight, starts the safety-first group before any other read, and still runs every read.
// The loaders run with every read stubbed; nothing reaches a database. Fixed, checkable rule; no AI.
import { beforeEach, describe, expect, it, vi } from "vitest";

const started: string[] = [];
let inFlight = 0;
let maxInFlight = 0;
// The reads that answer `{ rows, unavailable }` (FIELD-DEGRADE-1, TEAM-DEGRADE).
const ROW_READS = new Set([
  "getTeamVisitAlerts", "getSinceLast", "getLookBackSeen", "getCountersignQueue", "getReturnedReports", "getTeamOpenReports",
]);

// A stub read: it starts when called, stays in flight for a few ticks, then answers with an empty value.
function stub(name: string) {
  return async () => {
    started.push(name);
    inFlight += 1;
    maxInFlight = Math.max(maxInFlight, inFlight);
    await new Promise((done) => setTimeout(done, 2));
    inFlight -= 1;
    if (name === "getAbsenceView") return { open: [], absences: [], colleagues: [] };
    if (name === "getMyTeamAdmissions") return { views: [], incomplete: false };
    if (ROW_READS.has(name)) return { rows: [], unavailable: false };
    return [];
  };
}

// Every export of a stubbed query module is a stub read named after the export.
function readModule() {
  return new Proxy({}, {
    has: () => true,
    // `toTeamLookbackStops` is a pure mapping on the page, not a read.
    get: (_t, key) =>
      key === "toTeamLookbackStops" ? (v: unknown) => v : typeof key === "string" && key !== "then" ? stub(key) : undefined,
  });
}

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/lib/auth/session", () => ({ requireUser: async () => ({ user: { id: "u-1" }, supabase: {} }) }));
for (const m of [
  "@/features/field/queries", "@/features/quality/queries", "@/features/lifecycle/queries", "@/features/cover/queries",
  "@/features/team/queries", "@/features/absence/queries", "@/features/signals/queries", "@/features/push/queries",
  "@/features/assessment/queries", "@/features/invoices/queries", "@/features/billing/queries",
  "@/features/planning/queries", "@/features/gp/queries", "@/features/admission/queries",
  "@/features/contract-end/queries", "@/features/ai/queries", "@/features/orders/team-queries",
]) vi.doMock(m, readModule);
vi.mock("@/app/(protected)/field/field-client", () => ({ default: () => null }));
vi.mock("@/app/(protected)/team/team-client", () => ({ default: () => null }));
vi.mock("@/components/layout/hydration-gate", () => ({ HydrationGate: () => null }));

const { PAGE_READS_AT_ONCE } = await import("@/lib/bounded-all");
const { default: FieldPage } = await import("@/app/(protected)/field/page");
const { default: TeamPage } = await import("@/app/(protected)/team/page");

beforeEach(() => {
  started.length = 0;
  inFlight = 0;
  maxInFlight = 0;
});

describe("READ-COST-2: one page open no longer fills the pool by itself", () => {
  it("K is 4 (changed only with po's word after a measured window)", () => {
    expect(PAGE_READS_AT_ONCE).toBe(4);
  });

  it("/field: never more than K reads at once, every read still runs, the safety-first group starts first", async () => {
    await FieldPage({ searchParams: Promise.resolve({}) } as never);
    expect(maxInFlight).toBeLessThanOrEqual(PAGE_READS_AT_ONCE);
    // 21 reads of the day plus the invoice-state read; no read is dropped (P2).
    expect(started).toHaveLength(22);
    expect(new Set(started.slice(0, 5))).toEqual(
      new Set(["getFieldVisits", "getSafetyAlerts", "getDoorNotes", "getMySignals", "getTeamVisitAlerts"]),
    );
  });

  it("/team: never more than K reads at once, every read still runs, the safety-first group starts first", async () => {
    await TeamPage();
    expect(maxInFlight).toBeLessThanOrEqual(PAGE_READS_AT_ONCE);
    // The plan refresh, then 16 reads, then 7 (P2: none dropped).
    expect(started).toHaveLength(24);
    expect(started[0]).toBe("getPlanStatus");
    expect(new Set(started.slice(1, 4))).toEqual(new Set(["getTeamVisitAlerts", "getMySignals", "getTeamCases"]));
  });
});

// READ-COST-2-F1a (scope 4, Q1, Q3): each page open logs one `page.reads_settled` line per read group, platform level.
describe("READ-COST-2-F1a: each page open says how long its reads waited", () => {
  const settledLines = (spy: { mock: { calls: unknown[][] } }) =>
    spy.mock.calls.map((c) => JSON.parse(String(c[0]))).filter((l) => l.event === "page.reads_settled");

  it("/field: one line for the day's reads, page field, group 1, 21 reads, limit K", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    await FieldPage({ searchParams: Promise.resolve({}) } as never);
    const out = settledLines(info);
    info.mockRestore();
    // No carried night visit in the stubs, so no «carried» group.
    expect(out.map((l) => [l.page, l.group, l.reads, l.limit])).toEqual([["field", "1", 21, PAGE_READS_AT_ONCE]]);
  });

  it("/team: one line per group, 16 then 7 reads", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    await TeamPage();
    const out = settledLines(info);
    info.mockRestore();
    expect(out.map((l) => [l.page, l.group, l.reads, l.limit])).toEqual([
      ["team", "1", 16, PAGE_READS_AT_ONCE],
      ["team", "2", 7, PAGE_READS_AT_ONCE],
    ]);
  });
});
