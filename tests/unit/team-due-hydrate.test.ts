import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// TEAM-DUE-HYDRATE (approved by `po` 2026-12-17 09:45 on #2623, comment 7800407990). TEAM-HOURS-HYDRATE missed this
// place: the offer card on /team wrote «Antwort in N min» from the clock of whoever rendered. When the rounded value
// turned between the server render and React's hydration pass, the two texts differed and the browser built the page a
// second time. The method is that of team-hours-hydrate.test.ts: `renderToString` uses the value of the hydration pass,
// so the markup at two clock times with one `renderedAt` must be the same.

// The client tree imports query modules for their types; their server-only guard is not under test here.
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
  usePathname: () => "/team",
  useSearchParams: () => new URLSearchParams(),
}));

const { default: TeamClient } = await import("@/app/(protected)/team/team-client");

const RENDERED_AT = Date.parse("2026-12-17T09:00:00.000Z");
const HYDRATION_LAG_MS = 300;

function dueMarkupAt(clock: number, dueIn: number) {
  vi.setSystemTime(clock);
  const offer = {
    request_id: "r1",
    request_title: "Synthetische Anfrage",
    region: "Basel-Stadt",
    team_id: "t1",
    team_name: "Team Synth",
    urgency: "normal",
    created_at: new Date(RENDERED_AT - 600_000).toISOString(),
    response_due_at: new Date(RENDERED_AT + dueIn).toISOString(),
    my_team_declined: false,
  };
  return renderToString(createElement(TeamClient, {
    offers: [offer], cases: [], continuity: [], billing: [], month: "2026-12", lifecycle: [], planStatus: [],
    signals: { rows: [], unavailable: false, notCurrentOrgs: [] }, renderedAt: RENDERED_AT,
  } as never));
}

describe("TEAM-DUE-HYDRATE: the response time on an offer card hydrates as the server rendered it", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  // Each deadline lies 100 ms on the server's side of a boundary that the browser has passed 300 ms later.
  for (const [boundary, dueIn, shown] of [
    ["minute", 12 * 60_000 + 30_100, "Antwort in 13 min"],
    ["hours to minutes", 120 * 60_000 - 30_000 + 100, "Antwort in 2 h"],
    ["to «abgelaufen»", 30_100, "Antwort in 1 min"],
  ] as const) {
    it(`${boundary}: «${shown}» stays until hydration`, () => {
      const server = dueMarkupAt(RENDERED_AT, dueIn);
      expect(server).toContain(shown);
      expect(dueMarkupAt(RENDERED_AT + HYDRATION_LAG_MS, dueIn)).toBe(server);
    });
  }
});
