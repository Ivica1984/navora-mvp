import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { formatDayLabel } from "@/features/field/rules";
import {
  PATH23_LEFTOVER_OLDER_MAX,
  PATH23_LEFTOVER_TODAY_MAX,
  path23Leftovers,
  path23Names,
  path24Names,
  path25Names,
  path26Names,
  type TeamCaseCard,
} from "../staging-smoke/target";

// SMK-P23-LEFTOVER (`po` 2026-12-17 11:39 on #2623, brief docs/agents/briefs/SMK-P23-LEFTOVER.md): path 23 closes only
// cases its own earlier runs left open, at most five with an open visit today and three older ones per run.
const NOW = Date.UTC(2026, 11, 17, 11, 0); // 12:00 Zurich
const TODAY = formatDayLabel("2026-12-17");
const YESTERDAY = formatDayLabel("2026-12-16");
const OWN = path23Names(1900, 1, NOW);

const card = (last: string, ...visits: string[]): TeamCaseCard => ({ name: `Fall Test ${last}`, visits });
const ofRun = (run: number, attempt = 1, at = NOW) => path23Names(run, attempt, at).last;
const open = `${TODAY} 13:15–13:45 · Geplant`;
const pick = (cards: TeamCaseCard[], own = OWN) => path23Leftovers(cards, own, TODAY);

describe("SMK-P23-LEFTOVER: which cases path 23 closes", () => {
  it("closes a case of an earlier run that has an open visit today", () => {
    expect(pick([card(ofRun(1899), open)])).toEqual({ close: [{ client: `Test ${ofRun(1899)}`, run: 1899, today: true }], found: 1, foundToday: 1 });
  });

  it("leaves every other case untouched", () => {
    const others = [
      path24Names(1890, 1, NOW).last, path25Names(1890, 1, NOW).last, path26Names(1890, 1, NOW).last, // the other paths
      "Teamablauf", "Teamablaufmeier", "Teamablaufabc", // no key, a key with other letters, a key that is too short
      `${ofRun(1890)} Meier`, "Muster",
      "Teamablaufbijabjjjj", // minute 9999 does not exist
    ].map((last) => card(last, open));
    const named = [{ name: `Fall Anna ${ofRun(1890)}`, visits: [open] }, { name: `Abgeschlossen Test ${ofRun(1890)}`, visits: [open] }, { name: "", visits: [open] }];
    expect(pick([...others, ...named])).toEqual({ close: [], found: 0, foundToday: 0 });
  });

  it("leaves its own case and a later run's case untouched; an earlier attempt of the same run counts as earlier", () => {
    expect(pick([card(OWN.last, open), card(ofRun(1901), open), card(ofRun(1900, 2), open), card(ofRun(1900, 1, NOW + 60_000), open)]).found).toBe(0);
    const second = path23Names(1900, 2, NOW);
    expect(pick([card(ofRun(1900, 1), open)], second).close).toHaveLength(1);
    expect(pick([card(ofRun(1900, 1, NOW - 600_000), open)]).close, "the rerun of failed paths inside one run").toHaveLength(1);
  });

  it("closes nothing when it has no run number of its own", () => {
    expect(pick([card(ofRun(1899), open)], path23Names(0, 1, NOW))).toEqual({ close: [], found: 0, foundToday: 0 });
  });

  it("at most five with an open visit today, newest first, then at most three older ones, oldest first", () => {
    const todays = [1880, 1881, 1882, 1883, 1884, 1885, 1886].map((run) => card(ofRun(run), open));
    const older = [950, 1870, 998, 1000, 1001].map((run) => card(ofRun(run)));
    const { close, found, foundToday } = pick([...older, ...todays]);
    expect([PATH23_LEFTOVER_TODAY_MAX, PATH23_LEFTOVER_OLDER_MAX]).toEqual([5, 3]);
    expect(close.map((c) => c.run)).toEqual([1886, 1885, 1884, 1883, 1882, 950, 998, 1000]);
    expect(close.filter((c) => c.today)).toHaveLength(5);
    expect([found, foundToday]).toEqual([12, 7]);
  });

  it("a visit of yesterday or an ended visit of today is no open visit today", () => {
    const { close, foundToday } = pick([
      card(ofRun(1890), `${YESTERDAY} 13:15–13:45 · Geplant`),
      card(ofRun(1891), `${TODAY} 08:00–08:30 · Abgeschlossen`, `${TODAY} 09:00–09:30 · Abgesagt`),
      card(ofRun(1892), `${TODAY} 08:00–08:30 · Abgeschlossen`, `${TODAY} 10:00–10:30 · Gestartet`),
    ]);
    expect(foundToday).toBe(1);
    expect(close.map((c) => [c.run, c.today])).toEqual([[1892, true], [1890, false], [1891, false]]);
  });
});

describe("SMK-P23-LEFTOVER: wiring in path 23", () => {
  const spec = readFileSync(join(process.cwd(), "tests/staging-smoke/founder-click-paths.spec.ts"), "utf8");
  const helper = spec.slice(spec.indexOf("async function closePath23Leftovers"), spec.indexOf('test("path 23: referral'));
  const path = spec.slice(spec.indexOf('test("path 23: referral'));

  it("runs before the nurse's day is read and before anything is planned", () => {
    const at = path.indexOf("await closePath23Leftovers(page, names)");
    expect(at).toBeGreaterThan(0);
    expect(at).toBeLessThan(path.indexOf("await nurseBusyOn("));
  });

  it("closes in the app as the nurse and names a failure in the log", () => {
    expect(helper).toContain('signIn(page, "pflegeBs")');
    expect(helper).toContain('name: "Fall abschliessen"');
    expect(helper).toMatch(/catch \(failed\)[\s\S]*FAILED[\s\S]*does not count for R6/);
  });
});
