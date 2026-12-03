import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SIGN_IN, SPEC, pathNumbers, select } from "../../scripts/staging-smoke-select.mjs";
import { verdict } from "../../scripts/staging-smoke-verdict.mjs";

// STG-SMK-SELECT (founder decision 2026-12-03, live session with `eng`): a manual staging-smoke may run a named subset
// of click paths. A selection is never a full green, never selects nothing by mistake, and keeps the sign-in check.

const source = readFileSync(SPEC, "utf8");
const known = pathNumbers(source);
const titles = [...source.matchAll(/^test\("([^"]+)"/gm)].map((m) => m[1]);
const matches = (grep: string) => titles.filter((t) => new RegExp(grep).test(t));

describe("selection of click paths", () => {
  it("reads the path numbers of the spec file, path 22 among them", () => {
    expect(known.has(22)).toBe(true);
    expect(known.has(1)).toBe(true);
    expect(known.has(10)).toBe(false); // there is no path 10 in the file
  });
  it("empty input = every path, no --grep", () => {
    for (const input of ["", "   ", undefined]) expect(select(input as string, known)).toEqual({ ok: true, selected: [], grep: "" });
  });
  it('"22" selects exactly the sign-in check and path 22', () => {
    const r = select("22", known);
    expect(r).toMatchObject({ ok: true, selected: ["path 22"] });
    if (!r.ok) throw new Error("unreachable");
    const hit = matches(r.grep);
    expect(hit).toHaveLength(2);
    expect(hit[0]).toBe(SIGN_IN);
    expect(hit[1]).toMatch(/^path 22: /);
  });
  it('"2" never matches path 12 or path 22; "1" never matches 11–19', () => {
    for (const n of [1, 2]) {
      const r = select(String(n), known);
      if (!r.ok) throw new Error(r.error);
      const hit = matches(r.grep).filter((t) => t !== SIGN_IN);
      expect(hit).toHaveLength(1);
      expect(hit[0].startsWith(`path ${n}: `)).toBe(true);
    }
  });
  it("several paths, spaces and duplicates are accepted and sorted", () => {
    const r = select(" 22, 12 ,22", known);
    expect(r).toMatchObject({ ok: true, selected: ["path 12", "path 22"] });
    if (!r.ok) throw new Error("unreachable");
    expect(matches(r.grep)).toHaveLength(3);
  });
  it("fails closed on malformed input or an unknown path (never an empty selection)", () => {
    for (const bad of ["22;rm -rf /", "path 22", "22,", "a", "-1", "22 23", "$(id)", "10", "999"]) {
      expect(select(bad, known).ok, bad).toBe(false);
    }
  });
});

describe("verdict of a selection", () => {
  const sha = "1aeb5459f0c3d2e1b4a5968778695a4b3c2d1e0f";
  const base = { rerun: "", before: sha, after: sha, failed: 0 };
  it("green selected paths → green-selected (job success), named as not a full smoke", () => {
    const v = verdict({ ...base, paths: "success", selected: "path 22" });
    expect(v).toMatchObject({ green: true, state: "green-selected" });
    expect(v.message).toMatch(/path 22/);
    expect(v.message).toMatch(/not a full staging-smoke/);
  });
  it("a red selected path → red", () => {
    const v = verdict({ ...base, paths: "failure", failed: 1, selected: "path 22" });
    expect(v).toMatchObject({ green: false, state: "red" });
    expect(v.message).toMatch(/selection: only path 22/);
  });
  it("a precondition of a path not selected does not count", () => {
    const v = verdict({ ...base, paths: "success", selected: "path 22", missing: "STAGING_SMOKE_PW_MITARBEIT", skipped: "path 19,path 20,path 21" });
    expect(v.state).toBe("green-selected");
  });
  it("a precondition of a selected path still makes it non-green", () => {
    const v = verdict({ ...base, paths: "success", selected: "path 19,path 22", missing: "STAGING_SMOKE_PW_MITARBEIT", skipped: "path 19,path 20,path 21" });
    expect(v).toMatchObject({ green: false, state: "precondition-missing" });
    expect(v.message).toMatch(/path 19/);
    expect(v.message).not.toMatch(/path 20/);
  });
  it("without a selection nothing changes: full green stays green, a missing precondition stays non-green", () => {
    expect(verdict({ ...base, paths: "success" }).state).toBe("green");
    expect(verdict({ ...base, paths: "success", missing: "X", skipped: "path 19" }).state).toBe("precondition-missing");
  });
});

describe("workflow wiring", () => {
  const wf = readFileSync(".github/workflows/staging-smoke.yml", "utf8");
  it("the dispatch input reaches the script only as an environment value, never inside shell text", () => {
    expect(wf).toMatch(/SMOKE_PATHS: \$\{\{ github\.event_name == 'workflow_dispatch' && inputs\.paths \|\| '' \}\}/);
    expect(wf).not.toMatch(/run:[^\n]*inputs\.paths/);
  });
  it("first run and rerun use the selection; the verdict reads it", () => {
    expect(wf.match(/GREP: \$\{\{ steps\.select\.outputs\.grep \}\}/g)).toHaveLength(2);
    expect(wf.match(/\$\{GREP:\+--grep "\$GREP"\}/g)).toHaveLength(2);
    expect(wf).toMatch(/SELECTED_PATHS: \$\{\{ steps\.select\.outputs\.selected \}\}/);
  });
});
