import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// TEAM-HOURS-HYDRATE (eng proposal 2026-12-10 10:09 on #2427, placed by `po` 2026-12-10 12:39; contract on #2464 approved
// by `po` 2026-12-11 00:39). Cases (1)–(3) are the red probe of #2464 (red on `recovery/main` 936bc868, CI app job
// 149594190277), kept unchanged; the fix (`useServerInstant` in `src/lib/ui/use-render-instant.ts`) turns them green.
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
const { instantOrClock, renderInstant } = await import("@/lib/ui/use-render-instant");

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

describe("TEAM-HOURS-HYDRATE: /team text hydrates as the server rendered it", () => {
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

const OFFER = {
  request_id: "r1",
  request_title: "Synthetische Anfrage",
  region: "Basel-Stadt",
  team_id: "t1",
  team_name: "Team Synth",
  urgency: "normal",
  my_team_declined: false,
};

describe("TEAM-HOURS-HYDRATE: the instant the text is derived from", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("positive: a later server render (router.refresh) shows its own instant, not the first one", () => {
    const created = new Date(RENDERED_AT - 2 * 3_600_000).toISOString(); // 2 h before the first render
    const offer = { ...OFFER, created_at: created };
    const first = teamMarkupAt(RENDERED_AT, { offers: [offer] });
    expect(first).toContain("seit <!-- -->2<!-- --> h offen");
    const laterRenderedAt = RENDERED_AT + 3_600_000; // the next server render, one hour later
    vi.setSystemTime(laterRenderedAt);
    const later = renderToString(createElement(TeamClient, { ...base, renderedAt: laterRenderedAt, offers: [offer] } as never));
    expect(later).toContain("seit <!-- -->3<!-- --> h offen");
  });

  it("positive: the text follows renderedAt, not the clock, while not hydrated (clock a day later)", () => {
    const offer = { ...OFFER, created_at: new Date(RENDERED_AT - 5 * 3_600_000).toISOString() };
    expect(teamMarkupAt(RENDERED_AT + 86_400_000, { offers: [offer] })).toContain("seit <!-- -->5<!-- --> h offen");
  });

  it("negative: without renderedAt the server render uses the device clock and does not crash (old path)", () => {
    const offer = { ...OFFER, created_at: new Date(RENDERED_AT - 4 * 3_600_000).toISOString() };
    vi.setSystemTime(RENDERED_AT + 3_600_000);
    const html = renderToString(createElement(TeamClient, { ...base, renderedAt: undefined, offers: [offer] } as never));
    expect(html).toContain("seit <!-- -->5<!-- --> h offen");
  });

  it("negative: a non-finite renderedAt falls back to the device clock, never NaN text", () => {
    const offer = { ...OFFER, created_at: new Date(RENDERED_AT - 4 * 3_600_000).toISOString() };
    vi.setSystemTime(RENDERED_AT);
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY]) {
      const html = renderToString(createElement(TeamClient, { ...base, renderedAt: bad, offers: [offer] } as never));
      expect(html).toContain("seit <!-- -->4<!-- --> h offen");
      expect(html).not.toContain("NaN");
    }
  });

  it("negative: after hydration (or for a card mounted on the client) the device clock is read, as before", () => {
    expect(renderInstant(true, RENDERED_AT)).toBeUndefined();
    vi.setSystemTime(RENDERED_AT + 42);
    expect(instantOrClock(renderInstant(true, RENDERED_AT))).toBe(RENDERED_AT + 42);
    expect(instantOrClock(renderInstant(false, RENDERED_AT))).toBe(RENDERED_AT);
  });
});

// Guard: a new render-time clock read in /team text must fail CI. Every `Date.now()` and argument-less `new Date()` in
// `src/app/(protected)/team/**/*.tsx` must be on this allow-list (event handlers only); render text reads the instant
// through `useServerInstant` + `instantOrClock` (`src/lib/ui/use-render-instant.ts`).
const TEAM_DIR = join(process.cwd(), "src/app/(protected)/team");
const CLOCK_READ = /\bDate\.now\s*\(|\bnew\s+Date\s*\(\s*\)|\bnew\s+Date\b(?!\s*\()/;
const ALLOWED: { file: string; line: string; why: string }[] = [
  { file: "team-client.tsx", line: "setDone({ decision, at: Date.now() });", why: "OfferCard decide handler, after the write answered" },
];

function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return tsxFiles(path);
    return name.endsWith(".tsx") ? [path] : [];
  });
}

describe("TEAM-HOURS-HYDRATE guard: no render-time clock read in /team", () => {
  it("every Date.now() / argument-less new Date() under team/ is on the handler allow-list", () => {
    const found: string[] = [];
    for (const path of tsxFiles(TEAM_DIR)) {
      const file = relative(TEAM_DIR, path);
      readFileSync(path, "utf8")
        .split("\n")
        .forEach((text, i) => {
          if (!CLOCK_READ.test(text)) return;
          if (text.trim().startsWith("//") || text.trim().startsWith("*")) return; // comments
          if (ALLOWED.some((a) => a.file === file && text.trim() === a.line)) return;
          found.push(`${file}:${i + 1}: ${text.trim()}`);
        });
    }
    expect(found).toEqual([]);
  });

  it("formatAge under team/ always gets the instant (its default argument reads the device clock)", () => {
    // `formatAge(sinceIso, now = Date.now())` lives in src/features/operations/exceptions.ts, so the read above cannot see it.
    const oneArg = /\bformatAge\(\s*[^,()]*(\([^()]*\))?[^,()]*\)/;
    expect(oneArg.test("formatAge(a.since)")).toBe(true);
    expect(oneArg.test("formatAge(a.since, now)")).toBe(false);
    const found: string[] = [];
    for (const path of tsxFiles(TEAM_DIR)) {
      readFileSync(path, "utf8")
        .split("\n")
        .forEach((text, i) => {
          if (oneArg.test(text)) found.push(`${relative(TEAM_DIR, path)}:${i + 1}: ${text.trim()}`);
        });
    }
    expect(found).toEqual([]);
  });

  it("each allow-list entry still exists (a stale entry would hide nothing but mislead)", () => {
    for (const a of ALLOWED) {
      const lines = readFileSync(join(TEAM_DIR, a.file), "utf8").split("\n").map((l) => l.trim());
      expect(lines, `${a.file}: ${a.why}`).toContain(a.line);
    }
  });

  it("the pattern catches the three read forms and leaves new Date(x) alone", () => {
    expect(CLOCK_READ.test("const t = Date.now();")).toBe(true);
    expect(CLOCK_READ.test("new Date().toISOString()")).toBe(true);
    expect(CLOCK_READ.test("const d = new Date;")).toBe(true);
    expect(CLOCK_READ.test("new Date(iso).getTime()")).toBe(false);
    expect(CLOCK_READ.test("new Date(instantOrClock(now))")).toBe(false);
  });
});
