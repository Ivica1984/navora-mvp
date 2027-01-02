import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PRECONDITIONS, grepInvert, missingPreconditions, outputLines } from "../../scripts/staging-smoke-preconditions.mjs";
import { verdict } from "../../scripts/staging-smoke-verdict.mjs";
import { AG1_PASSWORD_VAR, STATION_PASSWORD_VARS, TEAM_FLOW_PASSWORD_VARS } from "../staging-smoke/target";

// STG-SMK-PRE (PO 2026-12-02 22:39, `eng` option (b) of #2116 7359593039): a missing precondition of a click path
// (secrets of accounts the founder makes by hand, FE-067) is its own non-green verdict «Vorbedingung fehlt», never a
// silent skip and never green; the paths that need it are the last ones, so leaving them out leaves no later path unrun.
// Evidence before the fix: staging-smoke 46970055625 on 06452ceb, paths 1–18 green, path 19 red «missing secrets»,
// the run red exactly like a regression.

const root = join(__dirname, "..", "..");
const spec = readFileSync(join(root, "tests/staging-smoke/founder-click-paths.spec.ts"), "utf8");
const workflow = readFileSync(join(root, ".github/workflows/staging-smoke.yml"), "utf8");
/** Titles of the top-level tests in file order (the file runs serially). */
const titles = [...spec.matchAll(/^test\("([^"]+)"/gm)].map((m) => m[1]);
const STATION = ["STAGING_SMOKE_PW_STATIONSLEITUNG", "STAGING_SMOKE_PW_STATIONSLEITUNG2", "STAGING_SMOKE_PW_MITARBEIT"];
const OPSBS = "STAGING_SMOKE_PW_OPSBS";
const ASSISTBS = "STAGING_SMOKE_PW_ASSISTBS";
const AG1 = "STAGING_SMOKE_PW_AG1";
const all = Object.fromEntries([...STATION, OPSBS, ASSISTBS, AG1].map((s) => [s, "synthetic-not-a-password"]));
const before = "1aeb5459f0c3d2e1b4a5968778695a4b3c2d1e0f";
const after = "de0d10f5a1b2c3d4e5f60718293a4b5c6d7e8f90";
/** 2026-12-05 12:00 Zurich (UTC+1): inside every day window (TEAM-1-F1), so these tests do not depend on the clock. */
const noon = Date.parse("2026-12-05T11:00:00Z");

describe("the precondition table matches the click paths", () => {
  it("names exactly the station, TEAM-1 and AG-1 secrets the paths read (target.ts)", () => {
    const names = new Set(PRECONDITIONS.flatMap((p) => p.secrets));
    expect([...names].sort()).toEqual([...Object.values(STATION_PASSWORD_VARS), ...Object.values(TEAM_FLOW_PASSWORD_VARS), AG1_PASSWORD_VAR].sort());
  });
  it("every named path exists exactly once in the spec", () => {
    for (const p of PRECONDITIONS.flatMap((x) => x.paths)) {
      expect(titles.filter((t) => t.startsWith(`${p}:`)), p).toHaveLength(1);
    }
  });
  it("the station paths are the last tests; the TEAM-1 paths stand together before path 18, and leaving any of them out keeps every other path in the run (SMK-ORDER)", () => {
    const [station, team] = PRECONDITIONS.map((x) => [...x.paths]);
    const labels = titles.map((t) => t.split(":")[0]);
    expect(labels.slice(-station.length)).toEqual(station);
    const at = labels.indexOf(team[0]);
    expect(labels.slice(at, at + team.length + 1)).toEqual([...team, "path 18"]);
    for (const p of PRECONDITIONS) {
      const env = Object.fromEntries(Object.keys(all).filter((k) => !p.secrets.includes(k)).map((k) => [k, "synthetic-not-a-password"]));
      const re = new RegExp(grepInvert(missingPreconditions(env)));
      // Every entry that needs one of these secrets is left out too (AG-2 S6 path 29 needs the AG-1 and the TEAM-1 secret).
      const out = PRECONDITIONS.filter((q) => q.secrets.some((s) => p.secrets.includes(s))).flatMap((q) => q.paths);
      expect(titles.filter((t) => !re.test(t)).map((t) => t.split(":")[0]), p.id).toEqual(labels.filter((l) => !out.includes(l)));
    }
  });
});

describe("missingPreconditions and the grep pattern", () => {
  it("nothing missing → no output, every path runs", () => {
    expect(missingPreconditions(all)).toEqual([]);
    expect(grepInvert([])).toBe("");
    expect(outputLines(all, noon)).toEqual(["missing=", "paths=", "outside=", "grep_invert="]);
  });
  it("an empty or whitespace-only secret counts as missing; only the names are reported", () => {
    const env = { ...all, STAGING_SMOKE_PW_MITARBEIT: "  ", STAGING_SMOKE_PW_STATIONSLEITUNG2: "" };
    const m = missingPreconditions(env);
    expect(m).toHaveLength(1);
    expect(m[0].missing).toEqual(["STAGING_SMOKE_PW_STATIONSLEITUNG2", "STAGING_SMOKE_PW_MITARBEIT"]);
    expect(m[0].paths).toEqual(["path 19", "path 20", "path 21"]);
  });
  it("no secret value ever reaches the output lines", () => {
    const env = { STAGING_SMOKE_PW_STATIONSLEITUNG: "synthetic-value-xyz" };
    const out = outputLines(env, noon).join("\n");
    expect(out).not.toContain("synthetic-value-xyz");
    expect(out).toContain("missing=STAGING_SMOKE_PW_STATIONSLEITUNG2,STAGING_SMOKE_PW_MITARBEIT,STAGING_SMOKE_PW_OPSBS,STAGING_SMOKE_PW_ASSISTBS,STAGING_SMOKE_PW_AG1");
  });
  it("the pattern leaves out exactly paths 19–21, 23–26, 28 and 29 of the real titles (not path 1, 2 or 3)", () => {
    const re = new RegExp(grepInvert(missingPreconditions({})));
    const left = titles.filter((t) => re.test(t)).map((t) => t.split(":")[0]);
    expect(left).toEqual(["path 23", "path 24", "path 25", "path 26", "path 28", "path 29", "path 19", "path 20", "path 21"]);
    expect(titles.filter((t) => !re.test(t))).toHaveLength(titles.length - 9);
  });
  it("TEAM-1, TEAM-2, TEAM-AUTOPLAN-1, TEAM-AUTOPLAN-3, AG-2 S6: only the Operations secret missing → only paths 23–26 and 29 are left out, paths 19–21 run", () => {
    const m = missingPreconditions({ ...all, [OPSBS]: "" });
    expect(m).toEqual([
      { id: "team-1-operations-account", label: expect.any(String), paths: ["path 23", "path 24", "path 25", "path 26"], missing: [OPSBS] },
      { id: "ag-2-care-request-send", label: expect.any(String), paths: ["path 29"], missing: [OPSBS] },
    ]);
    const re = new RegExp(grepInvert(m));
    expect(titles.filter((t) => re.test(t)).map((t) => t.split(":")[0])).toEqual(["path 23", "path 24", "path 25", "path 26", "path 29"]);
  });
  it("TEAM-1 C5, TEAM-2 A4, TEAM-AUTOPLAN-3 R7: only the care-assistant secret missing → only paths 23–26 are left out, named by that secret alone", () => {
    const m = missingPreconditions({ ...all, [ASSISTBS]: " " });
    expect(m).toEqual([{ id: "team-1-operations-account", label: expect.any(String), paths: ["path 23", "path 24", "path 25", "path 26"], missing: [ASSISTBS] }]);
  });
  it("AG-1 S6, AG-2 S6: only the AG-1 secret missing → only paths 28 and 29 are left out, named by that secret alone", () => {
    const m = missingPreconditions({ ...all, [AG1]: "" });
    expect(m).toEqual([
      { id: "ag-1-client-kind-accounts", label: expect.any(String), paths: ["path 28"], missing: [AG1] },
      { id: "ag-2-care-request-send", label: expect.any(String), paths: ["path 29"], missing: [AG1] },
    ]);
    const re = new RegExp(grepInvert(m));
    expect(titles.filter((t) => re.test(t)).map((t) => t.split(":")[0])).toEqual(["path 28", "path 29"]);
    // A secret in two entries is named once in the output lines, and so is each path.
    expect(outputLines({ ...all, [AG1]: "", [OPSBS]: "" }, noon).slice(0, 2)).toEqual([
      `missing=${OPSBS},${AG1}`,
      "paths=path 23,path 24,path 25,path 26,path 28,path 29",
    ]);
  });
  it("AG-1 S6: the precondition step and every step that runs the click paths get the AG-1 secret", () => {
    expect(workflow.match(/STAGING_SMOKE_PW_AG1: \$\{\{ secrets\.STAGING_SMOKE_PW_AG1 \}\}/g)).toHaveLength(3);
  });
  it("TEAM-1 C5: every step that runs the click paths gets the care-assistant secret", () => {
    expect(workflow.match(/STAGING_SMOKE_PW_ASSISTBS: \$\{\{ secrets\.STAGING_SMOKE_PW_ASSISTBS \}\}/g)).toHaveLength(3);
  });
});

describe("verdict with a missing precondition (own non-green state)", () => {
  const missing = "STAGING_SMOKE_PW_STATIONSLEITUNG,STAGING_SMOKE_PW_MITARBEIT";
  const skipped = "path 19,path 20,path 21";
  it("everything that ran is green → «precondition-missing», not green, names paths and secret names", () => {
    const v = verdict({ paths: "success", rerun: "", before, after: before, failed: 0, missing, skipped });
    expect(v).toMatchObject({ green: false, state: "precondition-missing" });
    expect(v.message).toMatch(/^Vorbedingung fehlt: path 19, path 20, path 21 not run; missing secrets STAGING_SMOKE_PW_STATIONSLEITUNG, STAGING_SMOKE_PW_MITARBEIT/);
  });
  it("green only after a deploy-switch rerun → still «precondition-missing»", () => {
    const v = verdict({ paths: "failure", rerun: "success", before, after, failed: 2, missing, skipped });
    expect(v).toMatchObject({ green: false, rerun: true, state: "precondition-missing" });
  });
  it("a path that ran is red → «red» (a regression is never reported as a missing precondition)", () => {
    for (const input of [
      { paths: "failure", rerun: "skipped", before, after: before, failed: 1 },
      { paths: "failure", rerun: "failure", before, after, failed: 1 },
      { paths: "", rerun: "" },
    ]) {
      const v = verdict({ ...input, missing, skipped });
      expect(v).toMatchObject({ green: false, state: "red" });
      expect(v.message).toMatch(/; also Vorbedingung fehlt/);
    }
  });
  it("without a missing precondition the verdict is unchanged and carries its state", () => {
    expect(verdict({ paths: "success", rerun: "", before, after: before, failed: 0 })).toMatchObject({ green: true, state: "green" });
    expect(verdict({ paths: "success", rerun: "", before, after: before, failed: 0, missing: "", skipped: "" }).state).toBe("green");
    expect(verdict({ paths: "failure", rerun: "skipped", before, after: before, failed: 1 }).state).toBe("red");
  });
});

describe("workflow wiring (staging-smoke.yml)", () => {
  it("the first run and the one rerun leave out the same paths, from the precondition step only", () => {
    expect(workflow).toContain("run: node scripts/staging-smoke-preconditions.mjs >> \"$GITHUB_OUTPUT\"");
    expect(workflow.match(/GREP_INVERT: \$\{\{ steps\.pre\.outputs\.grep_invert \}\}/g)).toHaveLength(2);
    expect(workflow.match(/\$\{GREP_INVERT:\+--grep-invert "\$GREP_INVERT"\}/g)).toHaveLength(2);
  });
  it("the verdict reads the precondition and the report names its class", () => {
    expect(workflow).toContain("PRECONDITION_MISSING: ${{ steps.pre.outputs.missing }}");
    expect(workflow).toContain("verdict: ${{ steps.verdict.outputs.state }}");
    expect(workflow).toContain('if [ "$VERDICT" = "precondition-missing" ]; then');
  });
});
