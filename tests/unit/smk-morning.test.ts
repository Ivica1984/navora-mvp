import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  closedMessage,
  inHours,
  lastMorning,
  mayStart,
  missedTitle,
  morningState,
  startedInMorning,
} from "../../scripts/staging-smoke-hours.mjs";
import { decideAt } from "../../scripts/staging-smoke-scope.mjs";
import { verdict } from "../../scripts/staging-smoke-verdict.mjs";

// SMK-MORNING (brief docs/agents/briefs/SMK-MORNING.md, trial of three days, approved by `po` 2026-12-17 23:39): after a
// merge the staging click paths start by themselves only between 06:00 and 13:00 Europe/Zurich.

const MAIN = "refs/heads/recovery/main";
const winter = (hhmm: string, day = "2026-12-18") => Date.parse(`${day}T${hhmm}:00+01:00`);
const summer = (hhmm: string, day = "2027-07-01") => Date.parse(`${day}T${hhmm}:00+02:00`);
const code = ["src/app/field/page.tsx"];

describe("SMK-MORNING: the hours, Europe/Zurich", () => {
  it("05:59 no, 06:00 yes, 12:59 yes, 13:00 no (winter time)", () => {
    expect([inHours(winter("05:59")), inHours(winter("06:00")), inHours(winter("12:59")), inHours(winter("13:00"))]).toEqual([
      false,
      true,
      true,
      false,
    ]);
  });
  it("summer time: the same local hours (UTC+2)", () => {
    expect([inHours(summer("05:59")), inHours(summer("06:00")), inHours(summer("12:59")), inHours(summer("13:00"))]).toEqual([
      false,
      true,
      true,
      false,
    ]);
    // 04:30 UTC is 06:30 in summer, 05:30 in winter
    expect(inHours(Date.parse("2027-07-01T04:30:00Z"))).toBe(true);
    expect(inHours(Date.parse("2026-12-18T04:30:00Z"))).toBe(false);
  });
  it("the days on which the clocks change", () => {
    expect(inHours(Date.parse("2027-03-28T04:00:00Z"))).toBe(true); // 06:00 CEST, first day of summer time
    expect(inHours(Date.parse("2027-03-28T03:59:00Z"))).toBe(false);
    expect(inHours(Date.parse("2026-10-25T05:00:00Z"))).toBe(true); // 06:00 CET, first day of winter time
    expect(inHours(Date.parse("2026-10-25T04:59:00Z"))).toBe(false);
  });
  it("an unreadable time is refused, never read as inside", () => {
    expect(() => inHours(Number.NaN)).toThrow();
  });
});

describe("SMK-MORNING: only a merge is held back; a start by hand works as today", () => {
  it("a merge outside the hours may not start, inside it may", () => {
    expect(mayStart("push", MAIN, winter("21:00"))).toBe(false);
    expect(mayStart("push", MAIN, winter("09:00"))).toBe(true);
  });
  it("a staging-smoke/** push and workflow_dispatch start at any hour", () => {
    expect(mayStart("push", "refs/heads/staging-smoke/daily-2026-12-18", winter("21:00"))).toBe(true);
    expect(mayStart("workflow_dispatch", MAIN, winter("03:00"))).toBe(true);
  });
  it("scope: a code merge outside the hours gets run=false and hours=closed, never a docs-only skip", () => {
    expect(decideAt("push", MAIN, code, winter("21:00"))).toMatchObject({ run: false, hours: "closed" });
    expect(decideAt("push", MAIN, code, winter("12:59"))).toMatchObject({ run: true, hours: "open" });
    expect(decideAt("push", MAIN, [], winter("21:00"))).toMatchObject({ run: false, hours: "closed" }); // unreadable diff
  });
  it("scope: a docs-only merge stays a quiet skip at any hour; a start by hand always runs", () => {
    expect(decideAt("push", MAIN, ["docs/a.md"], winter("21:00"))).toMatchObject({ run: false, hours: "open" });
    expect(decideAt("push", "refs/heads/staging-smoke/x", ["docs/a.md"], winter("21:00"))).toMatchObject({ run: true, hours: "open" });
    expect(decideAt("workflow_dispatch", MAIN, [], winter("21:00"))).toMatchObject({ run: true, hours: "open" });
  });
});

describe("SMK-MORNING: the result outside the hours", () => {
  it("the waits lasted past 13:00: own state, never green, never full", () => {
    const v = verdict({ paths: "", hoursOpen: "no" });
    expect(v).toMatchObject({ state: "not-run-hours", green: false, full: false });
    expect(v.message).toContain("Nicht gelaufen (Uhrzeit)");
    expect(v.message).toContain("kein R6-Fenster");
  });
  it("hoursOpen yes or missing leaves the table unchanged", () => {
    expect(verdict({ paths: "success", hoursOpen: "yes" }).state).toBe("green");
    expect(verdict({ paths: "success" }).state).toBe("green");
    expect(verdict({ paths: "", hoursOpen: "" }).state).toBe("red"); // the hours step did not run: red as before
  });
  it("a host that was not ready keeps its own state", () => {
    expect(verdict({ paths: "", hostReady: "no", hoursOpen: "no" }).state).toBe("host-not-ready");
  });
  it("the text of the job says not run, not green, and names the morning", () => {
    const m = closedMessage({ day: "2026-12-18", state: "missed" });
    expect(m).toContain("Nicht gelaufen (Uhrzeit)");
    expect(m).toContain("auch nicht grün");
    expect(m).toContain("kein Rundgang gestartet");
    expect(closedMessage({ day: "2026-12-18", state: "unknown" })).toContain("nicht lesbar");
  });
});

describe("SMK-MORNING: a morning without any run is visible", () => {
  const stepAt = (iso: string, conclusion = "success") => ({ name: "Click paths on navora-staging", conclusion, started_at: iso });
  const job = (steps: object[]) => ({ name: "staging smoke (founder click paths 1 and 2)", steps });
  const run = (id: number, created: string, event = "push") => ({ id, event, created_at: created });

  it("the last morning: today from 13:00 on, yesterday before", () => {
    expect(lastMorning(winter("13:00"))).toBe("2026-12-18");
    expect(lastMorning(winter("12:59"))).toBe("2026-12-17");
    expect(lastMorning(winter("00:10"))).toBe("2026-12-17");
    expect(lastMorning(Date.parse("2027-03-28T10:00:00Z"))).toBe("2027-03-27"); // 12:00 CEST on the day of the change
  });
  it("paths begun in the hours count, also when red; skipped or outside do not", () => {
    expect(startedInMorning([job([stepAt("2026-12-18T07:10:00Z", "failure")])], "2026-12-18")).toBe(true);
    expect(startedInMorning([job([stepAt("2026-12-18T07:10:00Z", "skipped")])], "2026-12-18")).toBe(false);
    expect(startedInMorning([job([stepAt("2026-12-18T12:00:00Z")])], "2026-12-18")).toBe(false); // 13:00 Zurich
    expect(startedInMorning([job([stepAt("2026-12-17T08:00:00Z")])], "2026-12-18")).toBe(false); // other day
    expect(startedInMorning([{ name: "host readiness (pg_cron on navora-staging)", steps: [stepAt("2026-12-18T07:10:00Z")] }], "2026-12-18")).toBe(false);
  });
  it("started, missed, unknown", () => {
    const jobs: Record<number, object[] | null> = { 1: [job([stepAt("2026-12-18T07:10:00Z")])], 2: [job([])], 3: null };
    const of = (id: number) => jobs[id] as never;
    expect(morningState({ day: "2026-12-18", runs: [run(2, "2026-12-18T06:00:00Z"), run(1, "2026-12-18T06:30:00Z")], jobsOf: of })).toMatchObject({
      state: "started",
      runId: 1,
    });
    expect(morningState({ day: "2026-12-18", runs: [run(2, "2026-12-18T06:00:00Z")], jobsOf: of }).state).toBe("missed");
    expect(morningState({ day: "2026-12-18", runs: [run(3, "2026-12-18T06:00:00Z")], jobsOf: of }).state).toBe("unknown");
    expect(morningState({ day: "2026-12-18", runs: null, jobsOf: of }).state).toBe("unknown");
  });
  it("a selection by hand and a run created after the morning are not read", () => {
    const seen: number[] = [];
    const of = (id: number) => {
      seen.push(id);
      return [job([stepAt("2026-12-18T07:10:00Z")])] as never;
    };
    const s = morningState({
      day: "2026-12-18",
      runs: [run(5, "2026-12-18T07:00:00Z", "workflow_dispatch"), run(6, "2026-12-18T12:30:00Z")],
      jobsOf: of,
    });
    expect(s.state).toBe("missed");
    expect(seen).toEqual([]);
  });
  it("one issue title per day", () => {
    expect(missedTitle("2026-12-18")).toBe("staging-smoke: am 2026-12-18 ist zwischen 06:00 und 13:00 kein Rundgang gestartet");
  });
});

// Text slice of one top-level job of the workflow (2-space indent), as in the other wiring tests.
function jobText(wf: string, name: string): string {
  const start = wf.indexOf(`\n  ${name}:\n`);
  if (start < 0) return "";
  const rest = wf.slice(start + 1);
  const next = rest.slice(1).search(/\n  [a-z][a-z0-9-]*:\n/);
  return next < 0 ? rest : rest.slice(0, next + 1);
}

describe("SMK-MORNING: workflow wiring", () => {
  const wf = readFileSync(".github/workflows/staging-smoke.yml", "utf8");
  const smoke = jobText(wf, "smoke");
  const out = jobText(wf, "outside-hours");
  it("the scope gives hours; the job outside the hours runs only then, holds no secret and is no click-path job", () => {
    expect(jobText(wf, "scope")).toContain("hours: ${{ steps.scope.outputs.hours }}");
    expect(out).toContain("if: needs.scope.outputs.hours == 'closed'");
    expect(out).toContain("run: node scripts/staging-smoke-hours.mjs closed");
    expect(out).not.toMatch(/secrets\./);
    expect(out).not.toContain("continue-on-error");
    const name = /name: (.*)\n/.exec(out)?.[1] ?? "";
    expect(name.startsWith("staging smoke")).toBe(false);
    expect(name.startsWith("host readiness")).toBe(false);
  });
  it("the paths start only after a second look at the clock, right before them", () => {
    expect(smoke).toContain("run: node scripts/staging-smoke-hours.mjs check");
    expect(smoke.indexOf("staging-smoke-hours.mjs check")).toBeGreaterThan(smoke.indexOf("staging-smoke-after-merge.mjs"));
    expect(smoke.indexOf("staging-smoke-hours.mjs check")).toBeLessThan(smoke.indexOf("id: t0"));
    expect(smoke.match(/if: needs\.host-ready\.outputs\.ready == 'yes' && steps\.hours\.outputs\.open == 'yes'/g)).toHaveLength(2);
    expect(smoke).toContain("HOURS_OPEN: ${{ steps.hours.outputs.open }}");
  });
  it("nothing else is weakened: the click-path job and the full evidence job are as they were", () => {
    expect(smoke).toContain("timeout-minutes: 90");
    expect(smoke).toContain("needs: [scope, host-ready]");
    expect(smoke).toContain("if: needs.scope.outputs.run == 'true'");
    expect(jobText(wf, "full")).toContain("if: needs.smoke.outputs.full == 'yes'");
  });
});
