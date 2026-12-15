import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { path23Names, path24Names, path25Names, PATH25_SLOT, PATH25_WINDOW_REFUSAL, WEEK_STATE_LINE } from "../staging-smoke/target";
import { weekState } from "@/features/planning/week-strip";

// TEAM-AUTOPLAN-1 R7 (brief docs/agents/briefs/TEAM-AUTOPLAN-1.md R7; contract input §5): staging-smoke path 25. The
// path itself runs only against navora-staging after the merge; these checks keep its names, slot, state-line pattern
// and place in the serial file honest in CI.
const root = join(__dirname, "..", "..");
const spec = readFileSync(join(root, "tests/staging-smoke/founder-click-paths.spec.ts"), "utf8");
const titles = [...spec.matchAll(/^test\("([^"]+)"/gm)].map((m) => m[1]);
const body = spec.slice(spec.indexOf('test("path 25:'));

describe("path 25 names", () => {
  it("are the run's own and differ from paths 23 and 24 (no path reads another path's case)", () => {
    const now = Date.parse("2026-12-07T09:41:00+01:00");
    const a = path23Names(4711, 1, now);
    const b = path24Names(4711, 1, now);
    const c = path25Names(4711, 1, now);
    expect(c.title).toMatch(/^Testlauf Wochenvorschlag \d+$/);
    expect(c.last).toMatch(/^Wochenvorschlag[a-j]+$/);
    expect(c.first).toBe("Test");
    for (const other of [a, b]) {
      expect(c.title).not.toBe(other.title);
      expect(c.last).not.toBe(other.last);
    }
  });
});

describe("path 25 in the spec file", () => {
  it("comes after paths 23 and 24 in the serial file (same precondition and window class); path 26 follows it", () => {
    const at = (n: number) => titles.findIndex((t) => t.startsWith(`path ${n}: `));
    expect(at(25)).toBeGreaterThan(at(24));
    expect(at(24)).toBeGreaterThan(at(23));
    expect(titles.at(-2)).toMatch(/^path 25: /);
    expect(titles.at(-1)).toMatch(/^path 26: /);
  });
  it("refuses outside its day window with the named precondition, never a skip", () => {
    // SMK-P24-BUSY: before her /field day is read, and again on the slot chosen from it.
    expect(body).toContain("if (durchgangSlots() === null) throw new Error(PATH25_WINDOW_REFUSAL);");
    expect(body).toContain("if (assessment === null) throw new Error(PATH25_WINDOW_REFUSAL);");
    expect(PATH25_WINDOW_REFUSAL).toContain("Vorbedingung fehlt: zu nahe an Mitternacht");
    expect(body).not.toMatch(/test\.skip|test\.fixme/);
  });
  it("presses «Woche jetzt vorschlagen», confirms one line and closes the case", () => {
    expect(body).toContain('page.getByTestId("week-propose")');
    expect(body).toContain('"Bestätigen", exact: true');
    expect(body).toContain('"Fall abschliessen"');
  });
  it("plans a 30-minute slot at midday, away from path 24's 12:00", () => {
    expect(PATH25_SLOT).toEqual({ from: "13:00", to: "13:30" });
  });
});

describe("the state-line pattern path 25 reads", () => {
  it("accepts every line the strip can show and nothing with a person", () => {
    const today = "2026-12-07";
    const base = { status: "ok", failed_step: null as unknown as string, first_day: "2026-12-08", days: 7, lines_written: 1, lines_kept: 0, lines_closed: 0, not_found: 0, finished_at: "2026-12-07T01:15:00Z" };
    const lines = [
      weekState([{ ...base, trigger: "night" }], today).line,
      weekState([{ ...base, trigger: "member" }], today).line,
      weekState([{ ...base, trigger: "absence" }], today).line,
      weekState([{ ...base, trigger: "night", status: "failed", failed_step: "plan2" }], today).line,
      weekState([], today).line,
    ];
    for (const l of lines) expect(l).toMatch(WEEK_STATE_LINE);
    expect("Vorschlag von heute, 09:05 (Pflegekraft Basel)").not.toMatch(WEEK_STATE_LINE);
  });
});
