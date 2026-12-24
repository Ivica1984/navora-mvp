// READ-COST-2 (brief docs/agents/briefs/READ-COST-2.md, ADR-290): one page open of /field or /team keeps at most
// PAGE_READS_AT_ONCE reads in flight, starts the safety-first group before any other read, and still runs every read.
// The loaders run with every read stubbed; nothing reaches a database. Fixed, checkable rule; no AI.
import { beforeEach, describe, expect, it, vi } from "vitest";

const started: string[] = [];
let inFlight = 0;
let maxInFlight = 0;
let withTakenVisit = false;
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
    // READ-COST-2-F1b: one taken visit with a final report on the day, so the invoice-state read runs (AUT-437 (b)).
    if (name === "getFieldVisits") return withTakenVisit ? [{ visit_id: "v-take", case_id: null, from_take: true, visit_date: "2026-12-24" }] : [];
    if (name === "getFieldReports") return withTakenVisit ? [{ visit_id: "v-take", status: "final" }] : [];
    if (name === "getTakeInvoiceStates") return {};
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
  withTakenVisit = false;
});

describe("READ-COST-2: one page open no longer fills the pool by itself", () => {
  it("K is 4 (changed only with po's word after a measured window)", () => {
    expect(PAGE_READS_AT_ONCE).toBe(4);
  });

  it("/field: never more than K reads at once, every read still runs, the safety-first group starts first", async () => {
    await FieldPage({ searchParams: Promise.resolve({}) } as never);
    expect(maxInFlight).toBeLessThanOrEqual(PAGE_READS_AT_ONCE);
    // 21 reads of the day; no read is dropped (P2). No taken visit with a final report in the stubs, so no invoice-state
    // read (READ-COST-2-F1b: it never sent a request for an empty list; now it is not called at all).
    expect(started).toHaveLength(21);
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
    // READ-COST-2-F1b (CGR-414 (a)): the first wave is visit alerts, signals, the evaluator's run state and cases.
    expect(new Set(started.slice(1, 5))).toEqual(
      new Set(["getTeamVisitAlerts", "getMySignals", "getMySignalRunState", "getTeamCases"]),
    );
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

// READ-COST-2-F1b (scopes 1 to 3; CGR-414 (a), (b); AUT-437 (b)): the reads that carry safety or continuity meaning start
// before offers, billing, invoices and prices; the invoice line of taken shifts is one read inside the bound.
describe("READ-COST-2-F1b: safety and continuity reads start first; the invoice line is one bounded read", () => {
  const before = (first: readonly string[], later: readonly string[]) => {
    for (const a of first) {
      expect(started, `${a} was not read`).toContain(a);
      for (const b of later) {
        expect(started, `${b} was not read`).toContain(b);
        expect(started.indexOf(a), `${a} must start before ${b}`).toBeLessThan(started.indexOf(b));
      }
    }
  };

  it("/team group 1: cra's safety and continuity reads start before offers, continuity, billing and the rest", async () => {
    await TeamPage();
    before(
      ["getTeamVisitAlerts", "getMySignals", "getMySignalRunState", "getTeamCases", "getVisitsOutsideWatchedHours",
        "getGpNotices", "getSuccessorItems", "getContractEndHandover"],
      ["getTeamOffers", "getContinuity", "getBillingPreview", "getCaseLifecycle", "getMyTeamAdmissions",
        "getTeamCaseAssessments", "getAssessmentInstruments", "getTeamPushStatus"],
    );
  });

  it("/team group 2: client overlaps and leaver reports start before shift offers, invoice drafts and prices", async () => {
    await TeamPage();
    before(["getTeamClientOverlaps", "getLeaverOpenReports"], ["getTeamShiftOffers", "getMyTeamInvoiceDrafts", "getMyTeamPrices"]);
  });

  it("/field: the four continuity reads start before the four documentation reads; the five safety reads stay first", async () => {
    await FieldPage({ searchParams: Promise.resolve({}) } as never);
    expect(new Set(started.slice(0, 5))).toEqual(
      new Set(["getFieldVisits", "getSafetyAlerts", "getDoorNotes", "getMySignals", "getTeamVisitAlerts"]),
    );
    before(
      ["getSinceLast", "getVisitStatusNotes", "getCover", "getAbsenceView"],
      ["getFieldQuality", "getQualityEventTypes", "getCountersignQueue", "getReturnedReports"],
    );
  });

  it("/field: the invoice states of taken visits are one read, inside the bound, with its own settled line", async () => {
    withTakenVisit = true;
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    await FieldPage({ searchParams: Promise.resolve({}) } as never);
    const lines = info.mock.calls.map((c) => JSON.parse(String(c[0]))).filter((l) => l.event === "page.reads_settled");
    info.mockRestore();
    expect(started.filter((n) => n === "getTakeInvoiceStates")).toHaveLength(1);
    expect(maxInFlight).toBeLessThanOrEqual(PAGE_READS_AT_ONCE);
    expect(lines.map((l) => [l.page, l.group, l.reads, l.limit])).toEqual([
      ["field", "1", 21, PAGE_READS_AT_ONCE],
      ["field", "invoice", 1, PAGE_READS_AT_ONCE],
    ]);
  });
});
