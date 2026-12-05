import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PATH23_WINDOW_REFUSAL, billableVisitCount, path23Names, teamFlowAccounts } from "../staging-smoke/target";

// TEAM-1 (brief docs/agents/briefs/TEAM-1.md C2–C4, C7): the pure parts of staging-smoke path 23. The path itself runs
// only on navora-staging (staging-smoke workflow); these tests prove its account, naming and counting helpers.

const at = (iso: string) => Date.parse(iso);

describe("teamFlowAccounts (Operations of Testorganisation S, TEAM-1 C1)", () => {
  it("returns opsbs with the trimmed secret", () => {
    expect(teamFlowAccounts({ STAGING_SMOKE_PW_OPSBS: " x-synthetic " }).ops).toEqual({ email: "opsbs.test@navora.test", password: "x-synthetic" });
  });
  it("fails naming only the variable, never a value; blank counts as missing", () => {
    expect(() => teamFlowAccounts({})).toThrow("staging-smoke: missing secrets STAGING_SMOKE_PW_OPSBS");
    expect(() => teamFlowAccounts({ STAGING_SMOKE_PW_OPSBS: "   " })).toThrow("STAGING_SMOKE_PW_OPSBS");
  });
});

describe("path23Names (C3: each run its own referral and client)", () => {
  const now = at("2026-12-05T09:07:00Z"); // 10:07 Zurich → minute 607
  it("says «Test», carries no digit in the name fields and the run key in the title", () => {
    const n = path23Names(4711, 2, now);
    expect(n.first).toBe("Test");
    expect(n.last).toMatch(/^Teamablauf[a-j]+$/);
    expect(n.title).toBe("Testlauf Teamablauf 4711" + "2" + "0607");
    expect(n.last).toBe("Teamablaufehbbcagah"); // 4711 2 0607 as letters (a = 0 … j = 9)
  });
  it("differs for another run, another attempt and another minute", () => {
    const a = path23Names(4711, 1, now);
    expect(path23Names(4712, 1, now).last).not.toBe(a.last);
    expect(path23Names(4711, 2, now).last).not.toBe(a.last);
    expect(path23Names(4711, 1, now + 60_000).last).not.toBe(a.last);
  });
  it("a local run without run number or attempt still gives valid names", () => {
    const n = path23Names(Number.NaN, Number.NaN, now);
    expect(n.title).toBe("Testlauf Teamablauf 010607");
    expect(n.last).toMatch(/^Teamablauf[a-j]+$/);
  });
});

describe("billableVisitCount (step 9 read from the team's billing preview)", () => {
  it("reads the count of the preview line", () => {
    expect(billableVisitCount("Testteam Basel\n12 abrechenbare Einsätze · A 45 min · B 0 min · C 30 min")).toBe(12);
    expect(billableVisitCount("0 abrechenbare Einsätze")).toBe(0);
  });
  it("null when the line is missing (the path then counts from 0 and still needs +2)", () => {
    expect(billableVisitCount("Keine Teams.")).toBeNull();
  });
});

describe("path 23 in the spec file", () => {
  const spec = readFileSync(join(__dirname, "..", "staging-smoke", "founder-click-paths.spec.ts"), "utf8");
  const titles = [...spec.matchAll(/^test\("([^"]+)"/gm)].map((m) => m[1]);
  it("is the last test of the serial file (a missing secret leaves out no later path)", () => {
    expect(titles.at(-1)).toMatch(/^path 23: /);
  });
  it("refuses outside its day window with the named precondition, never a skip", () => {
    expect(spec).toContain("if (slots === null) throw new Error(PATH23_WINDOW_REFUSAL);");
    expect(PATH23_WINDOW_REFUSAL).toContain("Vorbedingung fehlt: zu nahe an Mitternacht");
    const body = spec.slice(spec.indexOf('test("path 23:'));
    expect(body).not.toMatch(/test\.skip|test\.fixme/);
  });
});
