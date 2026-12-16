import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TIME_WINDOWS, missingPreconditions, outputLines, outsideWindows } from "../../scripts/staging-smoke-preconditions.mjs";
import { verdict } from "../../scripts/staging-smoke-verdict.mjs";
import { path2Night, smokePath3SlotSearch } from "../staging-smoke/target";

// STG-SMK-P3-WINDOW (PO 2026-12-10 00:39, follow-up (3) on #2404): path 3 has its own time guard in
// smokePath3SlotSearch (its own start between 00:30 and 23:20 Zurich). The full smokes 48422786448 (click paths from
// 00:16:22, path 3 at 00:18:29) and 48422885749 (from 00:20:35, path 3 at 00:23:06) were red only because path 3 threw
// that guard: the run read like a broken product. Paths 23–26 are left out by name in that case (TIME_WINDOWS,
// TEAM-1-F1) and the verdict is the own non-green state «ausserhalb Zeitfenster». Path 3 now gets the same treatment.
// Its guard in the spec stays and still refuses red if path 3 itself starts outside 00:30–23:20 (for example in the
// one rerun after a deploy change).

const root = join(__dirname, "..", "..");
const spec = readFileSync(join(root, "tests/staging-smoke/founder-click-paths.spec.ts"), "utf8");
const config = readFileSync(join(root, "playwright.staging-smoke.config.ts"), "utf8");
const titles = [...spec.matchAll(/^test\("([^"]+)"/gm)].map((m) => m[1]);
const secrets = Object.fromEntries(missingPreconditions({}).flatMap((m) => m.missing).map((s) => [s, "synthetic-not-a-password"]));
const sha = "1aeb5459f0c3d2e1b4a5968778695a4b3c2d1e0f";
/** A Zurich wall time on 2026-12-09/10 (UTC+1, winter) and on 2026-07-01 (UTC+2, summer). */
const winter = (hhmm: string) => Date.parse(`2026-12-10T${hhmm}:00+01:00`);
const summer = (hhmm: string) => Date.parse(`2026-07-01T${hhmm}:00+02:00`);
const at = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
const path3 = () => TIME_WINDOWS.find((w) => w.paths.includes("path 3"));
const free = async () => false;

// SMK-P3-WINDOW (PO 2026-12-16 on #2623): since FIELD-57014c-C3 path 2 orders the night 22:00–07:00 of day +1, so the
// night ordered yesterday covers tonight from 22:00. Staging-smoke 49900599036 (click paths from 22:08, path 3 at 22:10)
// was red only because of that: the one order in path 3's search range was 16.12. 22:00 – 17.12. 07:00, made on 15.12.
/** The reader rule of `client_order_days()` (starts_at < slot end and ends_at >= slot start) for the given orders. */
const busyWith = (...orders: Array<[number, number]>) => async (fromMs: number, toMs: number) =>
  orders.some(([s, e]) => s < toMs && e >= fromMs);
/** Tonight's night, ordered by path 2 of an earlier run: `path2Night` of yesterday, from its real start 22:00. */
const winterNight: [number, number] = [Date.parse("2026-12-10T22:00:00+01:00"), Date.parse("2026-12-11T07:00:00+01:00")];
const summerNight: [number, number] = [Date.parse("2026-07-01T22:00:00+02:00"), Date.parse("2026-07-02T07:00:00+02:00")];
/** Path 3 starts at most this long after the click paths (three earlier tests of at most 180 s each, proven below). */
const BEFORE_PATH3_MS = 3 * 180_000;

describe("path 3 has its own day window (read at the start of the click paths)", () => {
  it("one window 00:30–21:10 Zurich names exactly path 3", () => {
    const w = path3();
    expect(w).toBeDefined();
    expect(w).toMatchObject({ paths: ["path 3"], fromMinute: 30, toMinute: 21 * 60 + 10 });
  });

  it("the window lies inside the path's own guard: the lower bound is the guard's, the upper leaves ≥ the timeouts of every test before path 3", async () => {
    const w = path3()!;
    // The tests before path 3 (sign-in check, paths 1 and 2) set no own timeout, so each ends within the config
    // timeout; path 3 therefore starts at most (number of earlier tests × config timeout) after the click paths.
    const before = spec.slice(spec.indexOf('test("staging is up'), spec.indexOf('test("path 3:'));
    expect(before).not.toMatch(/test\.setTimeout\(/);
    const earlier = titles.slice(0, titles.findIndex((t) => t.startsWith("path 3:")));
    expect(earlier.map((t) => t.split(":")[0])).toEqual(["staging is up and each demo account can sign in", "path 1", "path 2"]);
    const timeoutMs = Number(/\btimeout: (\d+)_?(\d*),/.exec(config)!.slice(1).join(""));
    expect(timeoutMs).toBe(180_000);
    const latestPath3Start = winter(at(w.toMinute)) + earlier.length * timeoutMs;
    await expect(smokePath3SlotSearch(latestPath3Start, free)).resolves.toMatchObject({ day: "2026-12-10" });
    await expect(smokePath3SlotSearch(winter(at(w.fromMinute)), free)).resolves.toMatchObject({ day: "2026-12-10" });
    await expect(smokePath3SlotSearch(winter(at(w.fromMinute - 1)), free)).rejects.toThrow(/run it between 00:30 and 23:20/);
  });
});

describe("SMK-P3-WINDOW: the night path 2 ordered yesterday covers this evening", () => {
  it("that night is tonight 22:00–07:00, and it alone leaves path 3 no slot at 22:10 (smoke 49900599036)", async () => {
    const ordered = path2Night(winter("22:10") - 24 * 60 * 60_000);
    expect(ordered).toMatchObject({ day: "2026-12-10", toMs: winterNight[1] });
    expect(ordered.fromMs - winterNight[0]).toBe(60_000); // path2Night reads from one minute after the start
    await expect(smokePath3SlotSearch(winter("22:10"), free)).resolves.toMatchObject({ from: "22:30" });
    await expect(smokePath3SlotSearch(winter("22:10"), busyWith(winterNight))).rejects.toThrow(/no free 10-minute slot/);
  });

  it("every start the window allows finds a slot before that night, also at the latest start of path 3 (winter and summer)", async () => {
    const w = path3()!;
    for (const [clock, night] of [[winter, winterNight], [summer, summerNight]] as const) {
      const red: string[] = [];
      for (let m = w.fromMinute; m <= w.toMinute; m++) {
        for (const late of [0, BEFORE_PATH3_MS]) {
          const slot = await smokePath3SlotSearch(clock(at(m)) + late, busyWith(night)).catch(() => null);
          if (!slot || slot.to > "22:00") red.push(at(m));
        }
      }
      expect([...new Set(red)]).toEqual([]);
    }
  });

  it("at the latest start one slot of an earlier smoke may be in the way; a full evening stays a red error, not a skip", async () => {
    const latest = winter(at(path3()!.toMinute)) + BEFORE_PATH3_MS;
    const earlier: [number, number] = [latest + 15 * 60_000, latest + 25 * 60_000];
    await expect(smokePath3SlotSearch(latest, busyWith(winterNight, earlier))).resolves.toMatchObject({ day: "2026-12-10" });
    await expect(smokePath3SlotSearch(latest, busyWith(winterNight, [latest, winterNight[0]]))).rejects.toThrow(/no free 10-minute slot/);
  });

  it("the red smoke's start 22:08 leaves out path 3 by name, every path after it still runs, and the verdict is no proof", () => {
    const lines = outputLines(secrets, winter("22:08"));
    expect(lines.slice(0, 3)).toEqual(["missing=", "paths=", "outside=path 3,path 23,path 24,path 25,path 26"]);
    const re = new RegExp(lines[3].slice("grep_invert=".length));
    const left = ["path 3", "path 23", "path 24", "path 25", "path 26"];
    const labels = titles.map((t) => t.split(":")[0]);
    expect(titles.filter((t) => !re.test(t)).map((t) => t.split(":")[0])).toEqual(labels.filter((l) => !left.includes(l)));
    const v = verdict({ paths: "success", rerun: "", before: sha, after: sha, failed: 0, outside: lines[2].slice("outside=".length) });
    expect(v).toMatchObject({ full: false, state: "not-run-window" });
  });
});

describe("outsideWindows names path 3 by the Zurich clock (both offsets)", () => {
  it("the two red smokes of 2026-12-10 (click paths from 00:16 and 00:20) leave out path 3", () => {
    for (const t of ["00:16", "00:20"]) {
      const o = outsideWindows(winter(t));
      expect(o.find((x) => x.paths.includes("path 3")), t).toMatchObject({ paths: ["path 3"], now: t, window: "00:30–21:10" });
    }
  });
  it("bounds are inclusive: 00:30, 12:00 and 21:10 keep path 3; 00:00, 00:29, 21:11 and 23:59 leave it out", () => {
    for (const t of ["00:30", "12:00", "21:10"]) {
      expect(outsideWindows(winter(t)).flatMap((x) => x.paths), t).not.toContain("path 3");
      expect(outsideWindows(summer(t)).flatMap((x) => x.paths), t).not.toContain("path 3");
    }
    for (const t of ["00:00", "00:29", "21:11", "23:59"]) {
      expect(outsideWindows(winter(t)).flatMap((x) => x.paths), t).toContain("path 3");
      expect(outsideWindows(summer(t)).flatMap((x) => x.paths), t).toContain("path 3");
    }
  });
});

describe("output lines and the grep pattern", () => {
  it("at 00:16 with every secret: paths 3 and 23–26 are left out, every other path runs", () => {
    const lines = outputLines(secrets, winter("00:16"));
    expect(lines.slice(0, 3)).toEqual(["missing=", "paths=", "outside=path 3,path 23,path 24,path 25,path 26"]);
    const re = new RegExp(lines[3].slice("grep_invert=".length));
    expect(titles.filter((t) => re.test(t)).map((t) => t.split(":")[0])).toEqual(["path 3", "path 23", "path 24", "path 25", "path 26"]);
    expect(titles.filter((t) => !re.test(t))).toHaveLength(titles.length - 5);
  });
  it("at 12:00 nothing is left out (path 3 runs in every full smoke inside its window)", () => {
    expect(outputLines(secrets, winter("12:00"))).toEqual(["missing=", "paths=", "outside=", "grep_invert="]);
  });
});

describe("verdict", () => {
  // SMK-WINDOW (i) (PO 2026-12-11 04:39): job success with a warning, never full evidence.
  it("everything that ran is green, path 3 left out → «ausserhalb Zeitfenster» as not-run-window, never full, not a regression", () => {
    const v = verdict({ paths: "success", rerun: "", before: sha, after: sha, failed: 0, outside: "path 3,path 23,path 24,path 25,path 26" });
    expect(v).toMatchObject({ green: true, full: false, state: "not-run-window" });
    expect(v.message).toMatch(/^ausserhalb Zeitfenster: path 3, path 23, path 24, path 25, path 26 not run/);
  });
  it("a path that ran is red → still «red» (the window never hides a regression)", () => {
    const v = verdict({ paths: "failure", rerun: "skipped", before: sha, after: sha, failed: 1, outside: "path 3" });
    expect(v).toMatchObject({ green: false, full: false, state: "red" });
  });
});
