import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TIME_WINDOWS, grepInvert, missingPreconditions, outputLines, outsideWindows, zurichMinute } from "../../scripts/staging-smoke-preconditions.mjs";
import { verdict } from "../../scripts/staging-smoke-verdict.mjs";
import { durchgangSlots } from "../e2e/support/durchgang-time";

// TEAM-1-F1 (PO 2026-12-05 02:39 on #2219): path 23 can run only between 02:20 and about 22:00 Zurich at its own start
// (durchgangSlots). A full staging-smoke started at night ended red on the path's own guard, the same class as a broken
// product. Now the window is read before the click paths: outside it, path 23 is left out by name and the verdict is
// the own non-green state «ausserhalb Zeitfenster» (never green, never a silent skip, not a regression).

const root = join(__dirname, "..", "..");
const spec = readFileSync(join(root, "tests/staging-smoke/founder-click-paths.spec.ts"), "utf8");
const workflow = readFileSync(join(root, ".github/workflows/staging-smoke.yml"), "utf8");
const titles = [...spec.matchAll(/^test\("([^"]+)"/gm)].map((m) => m[1]);
const secrets = Object.fromEntries(missingPreconditions({}).flatMap((m) => m.missing).map((s) => [s, "synthetic-not-a-password"]));
const sha = "1aeb5459f0c3d2e1b4a5968778695a4b3c2d1e0f";
/** A Zurich wall time on 2026-12-05 (UTC+1, winter) and on 2026-07-01 (UTC+2, summer). */
const winter = (hhmm: string) => Date.parse(`2026-12-05T${hhmm}:00+01:00`);
const summer = (hhmm: string) => Date.parse(`2026-07-01T${hhmm}:00+02:00`);
/** The TEAM-1-F1 class windows (paths 23–26); STG-SMK-P3-WINDOW adds path 3's window in front of them. */
const teamWindows = () => TIME_WINDOWS.filter((w) => !w.paths.includes("path 3"));
const team = <T extends { paths: string[] }>(o: T[]) => o.filter((w) => !w.paths.includes("path 3"));

describe("the day window table", () => {
  it("path 23 has one window 02:20–21:10, path 24 (TEAM-2) one 02:20–20:50, path 25 (TEAM-AUTOPLAN-1) one 02:20–20:30, path 26 (TEAM-AUTOPLAN-3) one 02:20–20:10; their paths stand together in the serial file, right before path 18 (SMK-ORDER)", () => {
    // STG-SMK-P3-WINDOW: path 3 (00:30–21:10, SMK-P3-WINDOW) is the one window of a middle path; its own tests are in stg-smk-p3-window.test.ts.
    expect(TIME_WINDOWS.map((w) => [w.paths, w.fromMinute, w.toMinute])).toEqual([[["path 3"], 30, 1270], [["path 23"], 140, 1270], [["path 24"], 140, 1250], [["path 25"], 140, 1230], [["path 26"], 140, 1210]]);
    const paths = teamWindows().flatMap((w) => w.paths);
    const end = titles.findIndex((t) => t.startsWith("path 18: "));
    expect(titles.slice(end - paths.length, end).map((t) => t.split(":")[0])).toEqual(paths);
  });
  it("the window lies inside what durchgangSlots accepts, with ≥ 45 minutes left for paths 1–22 before its end", () => {
    const [w] = teamWindows();
    expect(durchgangSlots(winter("02:19"))).toBeNull();
    expect(durchgangSlots(winter("02:20"))).not.toBeNull();
    const startOfLastSlot = winter(`${String(Math.floor(w.toMinute / 60)).padStart(2, "0")}:${String(w.toMinute % 60).padStart(2, "0")}`);
    expect(durchgangSlots(startOfLastSlot + 45 * 60_000)).not.toBeNull();
  });
});

describe("outsideWindows (Zurich time, both offsets)", () => {
  it("reads the Zurich minute in winter and summer", () => {
    expect(zurichMinute(winter("02:20"))).toBe(140);
    expect(zurichMinute(summer("21:10"))).toBe(1270);
  });
  it("bounds are inclusive; before 02:20 and after 21:10 path 23 is outside; path 24 already after 20:50, path 25 after 20:30, path 26 after 20:10", () => {
    for (const t of ["02:20", "12:00", "20:10"]) {
      expect(outsideWindows(winter(t)), t).toEqual([]);
      expect(outsideWindows(summer(t)), t).toEqual([]);
    }
    for (const t of ["20:11", "20:30"]) {
      const o = outsideWindows(winter(t));
      expect(o.map((w) => w.paths), t).toEqual([["path 26"]]);
      expect(o[0]).toMatchObject({ now: t, window: "02:20–20:10" });
    }
    for (const t of ["20:31", "20:50"]) {
      const o = outsideWindows(winter(t));
      expect(o.map((w) => w.paths), t).toEqual([["path 25"], ["path 26"]]);
      expect(o[0]).toMatchObject({ now: t, window: "02:20–20:30" });
    }
    for (const t of ["20:51", "21:10"]) {
      const o = outsideWindows(winter(t));
      expect(o.map((w) => w.paths), t).toEqual([["path 24"], ["path 25"], ["path 26"]]);
      expect(o[0]).toMatchObject({ now: t, window: "02:20–20:50" });
    }
    for (const t of ["00:00", "02:19", "21:11", "23:59"]) {
      const o = team(outsideWindows(winter(t)));
      expect(o, t).toHaveLength(4);
      expect(o[0]).toMatchObject({ paths: ["path 23"], now: t, window: "02:20–21:10" });
      expect(o[1]).toMatchObject({ paths: ["path 24"], now: t, window: "02:20–20:50" });
      expect(o[2]).toMatchObject({ paths: ["path 25"], now: t, window: "02:20–20:30" });
      expect(o[3]).toMatchObject({ paths: ["path 26"], now: t, window: "02:20–20:10" });
    }
  });
  it("fails closed on an invalid time", () => {
    expect(() => outsideWindows(Number.NaN)).toThrow();
  });
});

describe("output lines and the grep pattern", () => {
  it("inside the window with every secret: nothing left out", () => {
    expect(outputLines(secrets, winter("12:00"))).toEqual(["missing=", "paths=", "outside=", "grep_invert="]);
  });
  it("outside every TEAM-1-F1 window with every secret: only paths 23–26 are left out (paths 1–22 still run)", () => {
    // SMK-P3-WINDOW: path 3's window now ends with path 23's at 21:10, so «only 23–26» is the time 00:30–02:19.
    const lines = outputLines(secrets, winter("01:00"));
    expect(lines.slice(0, 3)).toEqual(["missing=", "paths=", "outside=path 23,path 24,path 25,path 26"]);
    const re = new RegExp(lines[3].slice("grep_invert=".length));
    expect(titles.filter((t) => re.test(t)).map((t) => t.split(":")[0])).toEqual(["path 23", "path 24", "path 25", "path 26"]);
  });
  it("STG-SMK-P3-WINDOW: at 23:30 path 3 is left out too (its window ends 21:10)", () => {
    const lines = outputLines(secrets, winter("23:30"));
    expect(lines.slice(0, 3)).toEqual(["missing=", "paths=", "outside=path 3,path 23,path 24,path 25,path 26"]);
    const re = new RegExp(lines[3].slice("grep_invert=".length));
    expect(titles.filter((t) => re.test(t)).map((t) => t.split(":")[0])).toEqual(["path 3", "path 23", "path 24", "path 25", "path 26"]);
  });
  it("between 20:51 and 21:10 only paths 24–26 are left out; path 23 still runs", () => {
    const lines = outputLines(secrets, winter("21:00"));
    expect(lines.slice(0, 3)).toEqual(["missing=", "paths=", "outside=path 24,path 25,path 26"]);
    const re = new RegExp(lines[3].slice("grep_invert=".length));
    expect(titles.filter((t) => re.test(t)).map((t) => t.split(":")[0])).toEqual(["path 24", "path 25", "path 26"]);
  });
  it("between 20:31 and 20:50 only paths 25 and 26 are left out; paths 23 and 24 still run", () => {
    const lines = outputLines(secrets, winter("20:40"));
    expect(lines.slice(0, 3)).toEqual(["missing=", "paths=", "outside=path 25,path 26"]);
  });
  it("between 20:11 and 20:30 only path 26 is left out; paths 23–25 still run", () => {
    const lines = outputLines(secrets, winter("20:20"));
    expect(lines.slice(0, 3)).toEqual(["missing=", "paths=", "outside=path 26"]);
  });
  it("missing secret and outside the windows name paths 23–26 once each in the pattern (and path 29, which needs the Operations secret too, AG-2 S6)", () => {
    const m = missingPreconditions({ ...secrets, STAGING_SMOKE_PW_OPSBS: "" });
    const o = outsideWindows(winter("01:00"));
    expect(grepInvert(m, o)).toBe("(path 23:|path 24:|path 25:|path 26:|path 29:)");
  });
});

// SMK-WINDOW (i) (PO 2026-12-11 04:39, #2468): the window-only case was the own non-green state `outside-window`; it is
// now `not-run-window`: job success with a warning, never full evidence (full=no, «kein Liefernachweis»).
describe("verdict «ausserhalb Zeitfenster» (SMK-WINDOW: not-run-window, never full)", () => {
  it("everything that ran is green → «not-run-window», job success but never full, names the path", () => {
    const v = verdict({ paths: "success", rerun: "", before: sha, after: sha, failed: 0, outside: "path 23" });
    expect(v).toMatchObject({ green: true, full: false, state: "not-run-window" });
    expect(v.message).toMatch(/kein Liefernachweis/);
    expect(v.message).toMatch(/^ausserhalb Zeitfenster: path 23 not run/);
    expect(v.message).toMatch(/not a regression/);
  });
  it("a path that ran is red → «red», the window is named too", () => {
    const v = verdict({ paths: "failure", rerun: "skipped", before: sha, after: sha, failed: 1, outside: "path 23" });
    expect(v).toMatchObject({ green: false, full: false, state: "red" });
    expect(v.message).toMatch(/; also ausserhalb Zeitfenster: path 23/);
  });
  it("a missing precondition stays «precondition-missing» (the founder step is the more important message)", () => {
    const v = verdict({ paths: "success", before: sha, after: sha, failed: 0, missing: "STAGING_SMOKE_PW_OPSBS", skipped: "path 23", outside: "path 23" });
    expect(v).toMatchObject({ green: false, full: false, state: "precondition-missing" });
    expect(v.message).toMatch(/also ausserhalb Zeitfenster/);
  });
  it("STG-SMK-SELECT: a selection without path 23 ignores the window; with path 23 it does not", () => {
    expect(verdict({ paths: "success", before: sha, after: sha, failed: 0, outside: "path 23", selected: "path 5" }).state).toBe("green-selected");
    expect(verdict({ paths: "success", before: sha, after: sha, failed: 0, outside: "path 23", selected: "path 23" }).state).toBe("not-run-window");
  });
  it("without a window the verdict is unchanged", () => {
    expect(verdict({ paths: "success", before: sha, after: sha, failed: 0, outside: "" })).toMatchObject({ state: "green", full: true });
  });
});

describe("workflow wiring", () => {
  it("the verdict and the red report read the window class (a window-only run no longer reaches the red report)", () => {
    expect(workflow).toContain("OUTSIDE_PATHS: ${{ steps.pre.outputs.outside }}");
    expect(workflow).toContain("outside_paths: ${{ steps.pre.outputs.outside }}");
    expect(workflow).not.toContain('"outside-window"');
    expect(workflow).toContain('elif [ -n "$OUTSIDE_PATHS" ]; then');
  });
});
