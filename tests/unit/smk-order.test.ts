import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PRECONDITIONS, TIME_WINDOWS, grepInvert, missingPreconditions, outputLines, outsideWindows } from "../../scripts/staging-smoke-preconditions.mjs";
import { SIGN_IN, pathNumbers, select } from "../../scripts/staging-smoke-select.mjs";
import { rerunLabels } from "../../scripts/staging-smoke-verdict.mjs";
import { path27SignOutScopeLine } from "../staging-smoke/target";

// SMK-ORDER (`po` 2026-12-15 17:39 on #2623; brief docs/agents/briefs/SMK-ORDER.md): the care paths 23 to 26 run before
// the home month path 18. Only the order changes. The paths run in series, so the order decides which path still gets a
// run on the weak staging host; paths 24 to 26 had rarely been reached.

const spec = readFileSync(join(__dirname, "..", "staging-smoke", "founder-click-paths.spec.ts"), "utf8");
const titles = [...spec.matchAll(/^test\("([^"]+)"/gm)].map((m) => m[1]);
const label = (t: string) => t.split(":")[0];
const CARE = [23, 24, 25, 26];
const HOME_AFTER = [18, 22, 19, 20, 21];
/** SIGN-IN-WAIT-F1 path 27: «Abmelden» ends the session of `pflegeNord` on all devices; it stands after 22, before 19–21. */
const SIGN_OUT = 27;
/** AG-1 S6 path 28: one client per kind reads /order (read-only); after 27, before the station paths 19–21. */
const AG1 = 28;
/** AG-2 S6 path 29: the household sends her own care request, the team takes and closes it; after 28, before 19–21. */
const AG2 = 29;
const AFTER = [18, 22, SIGN_OUT, AG1, AG2, 19, 20, 21];
const names = (ns: number[]) => ns.map((n) => `path ${n}`);
/** The source of one path's test, from its title to its own closing line (without the comments before the next path). */
const body = (n: number) => {
  const start = spec.indexOf(`\ntest("path ${n}:`);
  expect(start, `path ${n}`).toBeGreaterThan(0);
  const end = spec.indexOf("\n});\n", start);
  expect(end, `path ${n} ends`).toBeGreaterThan(start);
  return spec.slice(start, end);
};

describe("SMK-ORDER: the order of the serial file", () => {
  it("is the sign-in check, 1–17 as before, the care paths 23–26, then 18, 22, the sign-out path 27, the AG-1 path 28, the AG-2 path 29 and the station paths 19–21", () => {
    expect(titles.map(label)).toEqual([
      SIGN_IN,
      ...names([1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15, 16, 17]),
      ...names(CARE),
      ...names(AFTER),
    ]);
  });
  it("keeps the paths that need the station secrets last (STG-SMK-PRE)", () => {
    const station = PRECONDITIONS.find((p) => p.id === "heim-acl-station-accounts")!;
    expect(titles.slice(-3).map(label)).toEqual(station.paths);
  });
});

describe("SMK-ORDER: a left-out path is removed from the run, so the paths after it still run", () => {
  const left = (pattern: string) => titles.filter((t) => !new RegExp(pattern).test(t)).map(label);
  it("care paths left out by missing secrets or at night: 18, 22 and 19–21 stay", () => {
    const missing = missingPreconditions(Object.fromEntries(PRECONDITIONS.filter((p) => p.id !== "team-1-operations-account")
      .flatMap((p) => p.secrets).map((s) => [s, "synthetic-not-a-password"])));
    expect(left(grepInvert(missing)).slice(-AFTER.length)).toEqual(names(AFTER));
    const night = outsideWindows(Date.parse("2026-12-05T22:30:00+01:00"));
    expect(left(grepInvert([], night)).slice(-(AFTER.length + 1))).toEqual(names([17, ...AFTER]));
  });
});

describe("SMK-ORDER: windows, selection and verdict name the same paths as before", () => {
  it("the window table and the output lines are unchanged", () => {
    expect(TIME_WINDOWS.map((w) => [...w.paths, w.fromMinute, w.toMinute])).toEqual([
      ["path 3", 30, 1270], ["path 23", 140, 1270], ["path 24", 140, 1250], ["path 25", 140, 1230], ["path 26", 140, 1210],
    ]);
    expect(outputLines({}, Date.parse("2026-12-05T22:30:00+01:00"))).toEqual([
      "missing=STAGING_SMOKE_PW_STATIONSLEITUNG,STAGING_SMOKE_PW_STATIONSLEITUNG2,STAGING_SMOKE_PW_MITARBEIT,STAGING_SMOKE_PW_OPSBS,STAGING_SMOKE_PW_ASSISTBS,STAGING_SMOKE_PW_AG1",
      "paths=path 19,path 20,path 21,path 23,path 24,path 25,path 26,path 28,path 29",
      "outside=path 3,path 23,path 24,path 25,path 26",
      "grep_invert=(path 19:|path 20:|path 21:|path 23:|path 24:|path 25:|path 26:|path 28:|path 29:|path 3:)",
    ]);
  });
  it("a selection of moved and unmoved paths hits exactly these tests", () => {
    const known = pathNumbers(spec);
    expect([...known].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29]);
    const r = select("18, 23, 26", known);
    expect(r).toMatchObject({ ok: true, selected: names([18, 23, 26]) });
    if (!r.ok) return;
    expect(titles.filter((t) => new RegExp(r.grep).test(t)).map(label)).toEqual([SIGN_IN, ...names([23, 26, 18])]);
  });
  it("a red care path names the later home paths in the rerun line", () => {
    const report = { suites: [{ specs: titles.map((title, i) => ({ id: `t${i}`, title })) }] };
    const from = titles.findIndex((t) => t.startsWith("path 24:"));
    const lastRun = { failedTests: titles.slice(from).map((_, i) => `t${from + i}`) };
    expect(rerunLabels(report, lastRun)).toEqual(names([24, 25, 26, ...AFTER]));
  });
});

describe("SMK-ORDER: the paths that changed places share no account that writes and no page", () => {
  it("the care paths never open the home's plan", () => {
    for (const n of CARE) expect(body(n), `path ${n}`).not.toMatch(/\/heim|heim-|heimAcl|station\(\)/);
  });
  it("the home paths never act as a care account and never open the care pages", () => {
    for (const n of HOME_AFTER) expect(body(n), `path ${n}`).not.toMatch(/pflegeBs|pflegeNord|teamFlow\(\)|["'`]\/(field|team|intake|order)\b/);
  });
  it("the shared home-lead account only reads in the care paths: one look at /intake in path 23", () => {
    expect(CARE.filter((n) => /signIn\(page, "kunde"\)/.test(body(n)))).toEqual([23]);
    expect(body(23).match(/signIn\(page, "kunde"\)/g)).toHaveLength(1);
    expect(body(23)).toMatch(/signIn\(page, "kunde"\);\n\s*await gotoChecked\(page, "\/intake"\);\n\s*await expect\([^\n]*toHaveCount\(0\);/);
  });
});

describe("SIGN-IN-WAIT-F1 path 27: the global sign-out of `pflegeNord` disturbs no later path", () => {
  it("no path after path 27 signs in as `pflegeNord`; path 27 signs in as nobody else and writes nothing", () => {
    const at = titles.findIndex((t) => t.startsWith(`path ${SIGN_OUT}:`));
    expect(at).toBeGreaterThan(0);
    for (const t of titles.slice(at + 1)) expect(body(Number(label(t).slice(5))), label(t)).not.toMatch(/pflegeNord/);
    const own = body(SIGN_OUT);
    expect(own.match(/signIn(As)?\(page, [^)]*\)/g)).toEqual(['signIn(page, "pflegeNord")']);
    // SIGNED-OUT-SAID (A5): her other device is the same account in its own browser context, nobody else.
    expect(own.match(/signIn(As)?\((?!page)\w+, [^)]*\)/g)).toEqual(['signIn(elsewhere, "pflegeNord")']);
    expect(own).not.toMatch(/submitAndWait|clickAndSettle|guardedStored|\.fill\(/);
  });

  it("condition 1 of `po` (2026-12-18 09:39): the log says in one sentence that every session of the account ended on all devices", () => {
    const line = path27SignOutScopeLine("pflegeNord");
    expect(line).toBe("[smoke-action] path 27: this run ended every session of pflege.test@navora.test on all devices; whoever was signed in with this account on staging is signed out and signs in again.");
    expect(line.match(/[.;]\s/g) ?? []).toHaveLength(1); // one sentence: one «;», ends with «.»
    const own = body(SIGN_OUT);
    const ok = own.indexOf("toBe(200)");
    const said = own.indexOf('console.log(path27SignOutScopeLine("pflegeNord"))');
    expect(ok).toBeGreaterThan(0);
    expect(said, "logged once the route has accepted «Abmelden»").toBeGreaterThan(ok);
  });

  it("SIGNED-OUT-SAID (A5): the other device is checked only after a confirmed end, and an unconfirmed one is logged, not claimed", () => {
    const own = body(SIGN_OUT);
    const said = own.indexOf('console.log(path27SignOutScopeLine("pflegeNord"))');
    const skip = own.indexOf("if (unconfirmed > 0) {");
    const words = own.indexOf('elsewhere.getByRole("heading", { name: "Du bist abgemeldet" })');
    expect(skip).toBeGreaterThan(said);
    expect(words).toBeGreaterThan(skip);
    expect(own.slice(skip, words)).toContain("signed-out words on the other device NOT checked");
    expect(own).toContain("finally {\n    await other.close();");
  });
});
