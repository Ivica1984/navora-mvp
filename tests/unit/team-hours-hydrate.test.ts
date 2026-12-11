import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// TEAM-HOURS-HYDRATE (eng proposal 2026-12-10 10:09 on #2427, placed by `po` 2026-12-10 12:39 after
// SIG-RUN-ISOLATE-FLAKE). RED PROBE on the base code: do not merge.
//
// Same class as UX1-20 on /field (`tests/unit/ux1-20-field-hydration-clock.test.ts`): text on /team that is derived
// from "now" during render differs between the server HTML and React's hydration pass when a unit boundary (minute,
// hour, Zurich day) falls between the two. React then discards the server HTML and renders the root again on the
// client. `renderToString` uses the server snapshot of `useHydrated` (false), the same value the hydration pass uses,
// so rendering the markup at two clock times with the same `renderedAt` is the hydration check: the markup must depend
// only on the instant the server rendered at, never on when it is rendered.
//
// Inventory of render-time clock reads in the text of /team (read in code 2026-12-11, `recovery/main` 936bc868):
//   (1) `hoursSince(offer.created_at)` team-client.tsx:86/410 «seit N h offen»  (hour boundary, named in the proposal)
//   (2) `formatAge(a.since)` team-client.tsx:319, visit-alert card «seit N min»  (minute boundary, Math.round at :30 s)
//   (3) `today` auto-plan.tsx:29 → `orderNotice` «B-Leistungen geplant bis …»     (Zurich day boundary, 28-day edge)
// Not affected: SignalBanner (its `Date.now()` only feeds `lastOkAt`, shown only in the `stale` state, which exists
// only after a failed client poll, i.e. after hydration); write-guard and committed-write lines (effects or server
// snapshot `false`).

// The client tree imports query modules for their types; their server-only guard is not under test here.
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
  usePathname: () => "/team",
  useSearchParams: () => new URLSearchParams(),
}));

const { default: TeamClient } = await import("@/app/(protected)/team/team-client");
const { default: AutoPlan } = await import("@/app/(protected)/team/auto-plan");
const { RenderMarkerProvider } = await import("@/lib/ui/write-guard");

const RENDERED_AT = Date.parse("2026-12-10T22:59:59.900Z"); // 23:59:59.900 Europe/Zurich
const HYDRATION_LAG_MS = 300;

const base = {
  offers: [],
  cases: [],
  continuity: [],
  billing: [],
  month: "2026-12",
  lifecycle: [],
  planStatus: [],
  signals: { rows: [], unavailable: false, notCurrentOrgs: [] },
  renderedAt: RENDERED_AT,
} as const;

function teamMarkupAt(clock: number, extra: Record<string, unknown>) {
  vi.setSystemTime(clock);
  return renderToString(createElement(TeamClient, { ...base, ...extra } as never));
}

describe("TEAM-HOURS-HYDRATE (red probe): /team text hydrates as the server rendered it", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("(1) offer card «seit N h offen»: same markup although the hour turned between server render and hydration", () => {
    // Created 3 h minus 100 ms before the server render: the server shows «seit 2 h offen», 300 ms later it is 3 h.
    const offer = {
      request_id: "r1",
      request_title: "Synthetische Anfrage",
      region: "Basel-Stadt",
      team_id: "t1",
      team_name: "Team Synth",
      urgency: "normal",
      created_at: new Date(RENDERED_AT - 3 * 3_600_000 + 100).toISOString(),
      my_team_declined: false,
    };
    const server = teamMarkupAt(RENDERED_AT, { offers: [offer] });
    expect(server).toContain("seit <!-- -->2<!-- --> h offen");
    expect(teamMarkupAt(RENDERED_AT + HYDRATION_LAG_MS, { offers: [offer] })).toBe(server);
  });

  it("(2) visit-alert card «seit N min»: same markup although the rounded minute turned in between", () => {
    // 12 min 29.9 s before the server render: Math.round gives 12, 300 ms later 13.
    const alert = {
      exception_key: "k1",
      exception_type: "visit_missed",
      visit_id: "v1",
      priority: "P2",
      label: "Einsatz nicht begonnen",
      detail: "Synthetisch",
      client_name: "Klient:in Synth",
      team_name: "Team Synth",
      since: new Date(RENDERED_AT - 12 * 60_000 - 29_900).toISOString(),
      flags: [],
      taken: null,
    };
    const server = teamMarkupAt(RENDERED_AT, { visitAlerts: [alert] });
    expect(server).toContain("seit 12 min");
    expect(teamMarkupAt(RENDERED_AT + HYDRATION_LAG_MS, { visitAlerts: [alert] })).toBe(server);
  });

  it("(3) auto-plan order notice: same markup although the Zurich day turned in between (28-day edge)", () => {
    // Server: 2026-12-10 23:59:59.900 Zurich, B until 2027-01-08 = 29 days → no notice. 300 ms later it is
    // 2026-12-11 → 28 days → notice. Same `renderedAt` for both passes.
    const status = { b_until: "2027-01-08", auto_planning: true, generated_ahead: 0, blocked_reason: null, order_flagged: 0 };
    const items = [{ id: "i1", service: "Synthetische B-Leistung", category: "B", minutes: 20, freq_period: "week" }];
    const markup = (clock: number) => {
      vi.setSystemTime(clock);
      // AutoPlan has no render instant prop today; on /team it sits under TeamClient's RenderMarkerProvider (renderedAt).
      return renderToString(
        createElement(RenderMarkerProvider, { marker: RENDERED_AT } as never, createElement(AutoPlan, { caseId: "c1", status, items } as never)),
      );
    };
    const server = markup(RENDERED_AT);
    expect(server).not.toContain("plan-order-notice");
    expect(markup(RENDERED_AT + HYDRATION_LAG_MS)).toBe(server);
  });
});
