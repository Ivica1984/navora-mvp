import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DELEGATED_BACK, DELEGATED_MINUTES, PATH23_WINDOW_REFUSAL, billableVisitCount, path23DelegatedSlot, path23Names, teamFlowAccounts } from "../staging-smoke/target";
import { CORRECTION_BACK, correctedSpan, durchgangSlots, sequenceViolations } from "../e2e/support/durchgang-time";

// TEAM-1 (brief docs/agents/briefs/TEAM-1.md C2–C4, C7): the pure parts of staging-smoke path 23. The path itself runs
// only on navora-staging (staging-smoke workflow); these tests prove its account, naming and counting helpers.

const at = (iso: string) => Date.parse(iso);

describe("teamFlowAccounts (Operations of Testorganisation S, TEAM-1 C1)", () => {
  const both = { STAGING_SMOKE_PW_OPSBS: " x-synthetic ", STAGING_SMOKE_PW_ASSISTBS: "y-synthetic" };
  it("returns opsbs and assistbs (C5) with the trimmed secrets", () => {
    expect(teamFlowAccounts(both).ops).toEqual({ email: "opsbs.test@navora.test", password: "x-synthetic" });
    expect(teamFlowAccounts(both).assist).toEqual({ email: "assistbs.test@navora.test", password: "y-synthetic" });
  });
  it("fails naming only the variable, never a value; blank counts as missing", () => {
    expect(() => teamFlowAccounts({})).toThrow("staging-smoke: missing secrets STAGING_SMOKE_PW_OPSBS, STAGING_SMOKE_PW_ASSISTBS");
    expect(() => teamFlowAccounts({ ...both, STAGING_SMOKE_PW_OPSBS: "   " })).toThrow("STAGING_SMOKE_PW_OPSBS");
    expect(() => teamFlowAccounts({ ...both, STAGING_SMOKE_PW_ASSISTBS: "" })).toThrow(/missing secrets STAGING_SMOKE_PW_ASSISTBS$/);
    expect(() => teamFlowAccounts({ ...both, STAGING_SMOKE_PW_ASSISTBS: "" })).not.toThrow("y-synthetic");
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
  it("is followed by paths 24, 25 and 26 (same precondition), then by the home paths, which a missing secret does not leave out (SMK-ORDER), with the sign-out path 27 before the station paths (SIGN-IN-WAIT-F1)", () => {
    const at = titles.findIndex((t) => t.startsWith("path 23: "));
    expect(titles.slice(at).map((t) => t.split(":")[0])).toEqual(["path 23", "path 24", "path 25", "path 26", "path 18", "path 22", "path 27", "path 28", "path 29", "path 19", "path 20", "path 21"]);
  });
  it("refuses outside its day window with the named precondition, never a skip", () => {
    expect(spec).toContain("if (slots === null) throw new Error(PATH23_WINDOW_REFUSAL);");
    expect(PATH23_WINDOW_REFUSAL).toContain("Vorbedingung fehlt: zu nahe an Mitternacht");
    const body = spec.slice(spec.indexOf('test("path 23:'));
    expect(body).not.toMatch(/test\.skip|test\.fixme/);
  });
});

describe("C5: the care assistant's visit between the assessment and the care visit", () => {
  it("takes the 15-minute gap of every run slot set, so no slot of the run moves (TEAM-1-F1 window unchanged)", () => {
    for (let minute = 140; minute < 24 * 60; minute += 7) {
      const now = Date.parse("2026-12-05T00:00:00+01:00") + minute * 60_000;
      const slots = durchgangSlots(now);
      if (slots === null) continue;
      expect(path23DelegatedSlot(slots), `minute ${minute}`).toEqual({ from: slots.assessment.to, to: slots.care.from });
    }
  });
  it("refuses a slot set whose gap is not the planned minutes (null, never a guessed slot)", () => {
    expect(path23DelegatedSlot({ assessment: { from: "10:00", to: "10:45" }, care: { from: "11:10", to: "11:40" } })).toBeNull();
  });
  it("care time = planned minutes, at least the 10-minute minimum (no scaling, no below_minimum)", () => {
    expect(DELEGATED_BACK.started - DELEGATED_BACK.completed).toBe(DELEGATED_MINUTES);
    expect(DELEGATED_MINUTES).toBeGreaterThanOrEqual(10);
  });
  it("effective sequence assessment → care assistant → care visit: no start before the previous end, no overlap (CGR-180 (1))", () => {
    const t0 = Date.parse("2026-12-05T10:00:00+01:00");
    for (const a of [0, 1, 5, 15]) for (const b of [0, 1, 5, 15]) {
      const assessment = correctedSpan(t0, CORRECTION_BACK.assessment);
      const delegated = correctedSpan(t0 + a * 60_000, DELEGATED_BACK);
      const care = correctedSpan(t0 + (a + b) * 60_000, CORRECTION_BACK.care);
      expect(sequenceViolations(assessment, delegated), `a=${a}`).toEqual([]);
      expect(sequenceViolations(delegated, care), `a=${a} b=${b}`).toEqual([]);
      expect(sequenceViolations(assessment, care)).toEqual([]);
    }
  });
});
