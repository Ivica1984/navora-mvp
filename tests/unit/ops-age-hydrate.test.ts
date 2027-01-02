import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// OPS-AGE-HYDRATE (approved by `po` 2026-12-17 08:47 on #2623). Same class as TEAM-HOURS-HYDRATE on /team: the exception
// card on /operations wrote «seit N min» from the clock at render. When the rounded minute turned between the server
// render and React's hydration pass, the two texts differed and React built the whole page again (React error 418,
// `ui-screenshots` 154101770526 on `cf8243a4`).
//
// `renderToString` uses the server snapshot of `useHydrated` (false), the value the hydration pass uses as well. So two
// renders at two clock times with the same `renderedAt` are the hydration check: the markup must be the same.

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
  usePathname: () => "/operations",
  useSearchParams: () => new URLSearchParams(),
}));

const { default: OperationsClient } = await import("@/app/(protected)/operations/operations-client");

const RENDERED_AT = Date.parse("2026-12-17T06:40:30.900Z");
const HYDRATION_LAG_MS = 300;

function exception(sinceMsBefore: number) {
  return {
    exception_key: "k1",
    exception_type: "visit_uncovered",
    priority: "P2",
    label: "Einsatz ohne zuständige Person",
    detail: null,
    case_label: "Fall Synth",
    region: "Basel-Stadt",
    team_name: "Team Synth",
    since: new Date(RENDERED_AT - sinceMsBefore).toISOString(),
    flags: [],
    next_step: "Synthetisch",
    taken: false,
    taken_by_me: false,
    closable: false,
    comments: [],
    entity_id: null,
  };
}

function markupAt(clock: number, sinceMsBefore: number, renderedAt: number | undefined = RENDERED_AT) {
  vi.setSystemTime(clock);
  return renderToString(
    createElement(OperationsClient, {
      dashboard: { cases: [], teams: [], exceptions: [exception(sinceMsBefore)] },
      holds: [],
      continuity: [],
      billing: [],
      month: "2026-12",
      lifecycle: [],
      signals: { rows: [], unavailable: false, notCurrentOrgs: [] },
      renderedAt,
    } as never),
  );
}

const MIN = 60_000;

describe("OPS-AGE-HYDRATE: the age on an exception card hydrates as the server rendered it", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ["minute", 12 * MIN + 29_900, "seit 12 min"],
    ["minute to hour", 59 * MIN + 29_900, "seit 59 min"],
    ["hour to day", 2879 * MIN + 29_900, "seit 48 h"],
    ["still to come", -(12 * MIN + 30_100), "in 13 min"],
  ])("same markup although the rounded %s turned in between", (_name, before, text) => {
    const server = markupAt(RENDERED_AT, before);
    expect(server).toContain(text);
    expect(markupAt(RENDERED_AT + HYDRATION_LAG_MS, before)).toBe(server);
  });

  it("a later server render shows its own age, not the first one", () => {
    const later = RENDERED_AT + 5 * MIN;
    expect(markupAt(later, 12 * MIN, later)).toContain("seit 17 min");
  });

  it("without a usable instant the clock is read as before, never «NaN»", () => {
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY]) {
      const html = markupAt(RENDERED_AT, 12 * MIN, bad);
      expect(html).toContain("seit 12 min");
      expect(html).not.toContain("NaN");
    }
  });
});

// Guard: no new clock read at render in the client files of /operations. `formatAge` itself has no default clock any
// more, so the compiler asks every caller for the instant.
const OPERATIONS_DIR = join(process.cwd(), "src/app/(protected)/operations");
const CLOCK_READ = /\bDate\.now\s*\(|\bnew\s+Date\s*\(\s*\)|\bnew\s+Date\b(?!\s*\()|\btodayInZurich\s*\(\s*\)/;

function clientFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return clientFiles(path);
    return name.endsWith(".tsx") && /^\s*["']use client["']/.test(readFileSync(path, "utf8")) ? [path] : [];
  });
}

describe("OPS-AGE-HYDRATE guard", () => {
  it("no client file under operations/ reads the clock", () => {
    const files = clientFiles(OPERATIONS_DIR);
    expect(files.length).toBeGreaterThan(0);
    const found = files.flatMap((path) =>
      readFileSync(path, "utf8")
        .split("\n")
        .flatMap((text, i) => (CLOCK_READ.test(text) ? [`${relative(OPERATIONS_DIR, path)}:${i + 1}: ${text.trim()}`] : [])),
    );
    expect(found).toEqual([]);
  });
});
