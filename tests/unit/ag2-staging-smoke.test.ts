import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PRECONDITIONS } from "../../scripts/staging-smoke-preconditions.mjs";
import { PATH_NEEDS, SIGN_IN_CHECK } from "../staging-smoke/go-on";
import {
  AG1_PASSWORD_VAR, AG2_RERUN_PASS, AG2_SEND_FIRST_OFFSET, PATH29_LIMIT_MS, AG2_SEND_OFFSET_SPAN, AG2_SEND_PASSWORD_VARS, AG2_SELF_OFFER_TITLE, AG2_SELF_TITLE,
  TEAM_FLOW_PASSWORD_VARS, ag2SendNotRun, path29IntakeStartLine, path29Pass, path29Names, path29OwnCardError, path29ResidueLine, path29RowDay, path29WishedOffset, path29WithdrawLine,
} from "../staging-smoke/target";

// AG-2 S6 sending path 29 (contract docs/engineering/contract-drafts/AG-2.md §3 S6): the household sends her own care
// request on staging, Operations opens the case, the Basel team takes and closes it. Own records only: the run's wished
// start and the run's case name mark what the path may act on.

const spec = readFileSync(join(__dirname, "..", "staging-smoke", "founder-click-paths.spec.ts"), "utf8");
const workflow = readFileSync(join(__dirname, "..", "..", ".github", "workflows", "staging-smoke.yml"), "utf8");
const canonical = readFileSync(join(__dirname, "..", "..", "supabase", "schema", "functions", "public.request_care_at_home.sql"), "utf8");
const body = (() => {
  const start = spec.indexOf('\ntest("path 29:');
  return spec.slice(start, spec.indexOf("\n});\n", start));
})();

describe("path 29 preconditions", () => {
  it("needs the household secret and the Operations secret, and names only the missing names", () => {
    expect(AG2_SEND_PASSWORD_VARS).toEqual([AG1_PASSWORD_VAR, TEAM_FLOW_PASSWORD_VARS.ops]);
    expect(ag2SendNotRun({ [AG1_PASSWORD_VAR]: "synthetic-x", [TEAM_FLOW_PASSWORD_VARS.ops]: "synthetic-y" })).toBeNull();
    expect(ag2SendNotRun({ [AG1_PASSWORD_VAR]: " ", [TEAM_FLOW_PASSWORD_VARS.ops]: "synthetic-y" })).toBe("path 29: not-run (secret missing): STAGING_SMOKE_PW_AG1");
    const none = ag2SendNotRun({});
    expect(none).toBe("path 29: not-run (secret missing): STAGING_SMOKE_PW_AG1, STAGING_SMOKE_PW_OPSBS");
    expect(ag2SendNotRun({ [AG1_PASSWORD_VAR]: "synthetic-secret-value" })).not.toContain("synthetic-secret-value");
  });
  it("is a named precondition on both secrets, needs only the sign-in check and stands after path 28, before 19–21", () => {
    const p = PRECONDITIONS.find((x) => x.id === "ag-2-care-request-send");
    expect(p?.paths).toEqual(["path 29"]);
    expect(p?.secrets).toEqual([...AG2_SEND_PASSWORD_VARS]);
    expect(PATH_NEEDS["path 29"]).toEqual([SIGN_IN_CHECK]);
    const labels = [...spec.matchAll(/^test\("([^"]+)"/gm)].map((m) => m[1].split(":")[0]);
    expect(labels.indexOf("path 29")).toBe(labels.indexOf("path 28") + 1);
    expect(labels.indexOf("path 29")).toBeLessThan(labels.indexOf("path 19"));
    expect(body).toContain("if (notRun || !ag1) throw new Error(notRun ?? AG1_NOT_RUN);");
    expect(body).not.toMatch(/test\.skip|test\.fixme/);
  });
});

describe("path 29 marks its own records", () => {
  it("the wished start lies 20 to 79 days ahead and differs between consecutive runs", () => {
    expect(path29WishedOffset(0)).toBe(AG2_SEND_FIRST_OFFSET);
    expect(path29WishedOffset(1234)).toBe(AG2_SEND_FIRST_OFFSET + ((2 * 1234) % AG2_SEND_OFFSET_SPAN));
    for (let run = 1; run < 200; run++) {
      expect(path29WishedOffset(run)).not.toBe(path29WishedOffset(run + 1));
      expect(path29WishedOffset(run)).toBeGreaterThanOrEqual(20);
      expect(path29WishedOffset(run)).toBeLessThanOrEqual(79);
    }
    expect(path29WishedOffset(-3)).toBe(20);
    expect(path29WishedOffset(Number.NaN)).toBe(20);
  });
  // 03:12 review on #3115, finding (2): the one rerun runs in the same job with the same run number, so a first-pass
  // residue after the send (an open request with the same wished start) made the rerun red by construction.
  it("the rerun of the same run gets its own wished start, and no later run takes it either", () => {
    for (let run = 1; run < 200; run++) {
      const first = path29WishedOffset(run, 1);
      const rerun = path29WishedOffset(run, 2);
      expect(rerun).not.toBe(first);
      expect(rerun).toBeGreaterThanOrEqual(20);
      expect(rerun).toBeLessThanOrEqual(79);
      // consecutive runs (either pass) never repeat an offset of the run before them until the span wraps
      expect(path29WishedOffset(run + 1, 1)).not.toBe(rerun);
      expect(path29WishedOffset(run + 1, 1)).not.toBe(first);
    }
    expect(path29WishedOffset(7)).toBe(path29WishedOffset(7, 1));
    expect(path29WishedOffset(7, 0)).toBe(path29WishedOffset(7, 1));
    expect(path29WishedOffset(7, Number.NaN)).toBe(path29WishedOffset(7, 1));
  });
  it("reads the pass from the rerun step's own marker, and the workflow sets it only on the rerun", () => {
    expect(path29Pass({})).toBe(1);
    expect(path29Pass({ STAGING_SMOKE_PASS: "first" })).toBe(1);
    expect(path29Pass({ STAGING_SMOKE_PASS: AG2_RERUN_PASS })).toBe(2);
    const rerun = workflow.slice(workflow.indexOf("- name: Rerun the failed click paths once"), workflow.indexOf("- name: Rerun paths not run or not finished"));
    expect(rerun).toContain(`STAGING_SMOKE_PASS: ${AG2_RERUN_PASS}`);
    expect(workflow.split(`STAGING_SMOKE_PASS: ${AG2_RERUN_PASS}`).length).toBe(2);
    expect(body).toContain("path29WishedOffset(run, path29Pass(process.env))");
  });
  it("the case name carries the run key as letters only and says «Test»", () => {
    const n = path29Names(4711, 2, Date.parse("2027-01-01T09:05:00+01:00"));
    expect(n.first).toBe("Test");
    expect(n.last).toMatch(/^Pflegeanfrage[a-j]+$/);
    expect(n.last).toBe(`Pflegeanfrage${"471120545".replace(/\d/g, (d) => String.fromCharCode(97 + Number(d)))}`);
    expect(path29Names(4712, 2, Date.parse("2027-01-01T09:05:00+01:00")).last).not.toBe(n.last);
  });
  it("reads the wished start as the /intake card prints it", () => {
    expect(path29IntakeStartLine("2027-02-03")).toMatch(/^Gewünschter Beginn \(laut Zuweiser\): .*3.*/);
  });
  it("fails by name unless exactly one own card is found, and never reads a name into the residue line", () => {
    expect(path29OwnCardError("/intake", 1)).toBeNull();
    expect(path29OwnCardError("/intake", 0)).toBe("staging-smoke path 29: 0 own card(s) with this run's wished start on /intake, expected exactly 1");
    expect(path29OwnCardError("/team", 2)).toContain("residue of an earlier run with the same wished start; not touched");
    expect(path29ResidueLine(3, 1)).toBe("[smoke-residue] path 29: before the send, 3 household request card(s) on /intake and 1 household offer(s) on /team are open (earlier runs; not touched)");
  });
  it("uses the fixed title of request_care_at_home and its team search", () => {
    expect(canonical).toContain(`'${AG2_SELF_TITLE}'`);
    expect(AG2_SELF_OFFER_TITLE).toBe(`Teamsuche: ${AG2_SELF_TITLE}`);
  });
});

describe("path 29 has its own time limit", () => {
  // 03:12 review on #3115, finding (1): without its own limit the path inherits the config's 180 s, while the paths of
  // the same shape (sign-ins of three roles, a take, a close) ran 2.1–7.6 min on staging (job 163194480877).
  it("sets the same 10 minutes as paths 24–26 as its first statement", () => {
    expect(PATH29_LIMIT_MS).toBe(600_000);
    expect(body.split("\n")[2].trim()).toBe("test.setTimeout(PATH29_LIMIT_MS);");
  });
  it("marks the request as possibly sent before the send is pressed, so a late «sent» text still names the residue", () => {
    expect(body.indexOf('stage: "send-pressed"')).toBeGreaterThan(-1);
    expect(body.indexOf('stage: "send-pressed"')).toBeLessThan(body.indexOf('"path 29 care request"'));
    const hook = spec.slice(spec.indexOf("if (!/^path 29:/.test(info.title)) return;"));
    expect(hook).toContain('own.stage === "send-pressed"');
  });
});

describe("path 29 acts only on its own records and closes what it opened", () => {
  it("picks the /intake card and the /team offer by the run's wished start, the case by the run's name", () => {
    expect(body).toContain("intakeCards(page).filter({ hasText: startLine })");
    expect(body).toContain("teamOffers(page).filter({ hasText: formatDayLabel(wished) })");
    expect(body).toContain('getByRole("article", { name: `Fall ${client}`, exact: true })');
    expect(body).toContain('closeTeamCase(page, 29, client, "Ende des Testlaufs")');
  });
  it("saves no visit: the assessment-first check only opens the planning form", () => {
    expect(body).toContain('toBeDisabled()');
    expect(body).not.toContain('name: "Einsatz speichern"');
  });
  it("has an afterEach that closes an unfinished run's own case and never throws", () => {
    const hook = spec.slice(spec.indexOf("if (!/^path 29:/.test(info.title)) return;"));
    expect(hook).toContain('closeTeamCase(page, 29, own.client, "Eigener Testfall nach Abbruch")');
    expect(hook).toContain("own clean-up FAILED");
  });
});

// AG-2 withdrawal (migration 0263): a run stopped after the send but before the conversion withdraws its own request.
describe("path 29 withdraws its own unconverted request", () => {
  it("finds her row by the run's wished start as /order prints it", () => {
    expect(path29RowDay("2027-02-03")).toBe("ab 03.02.2027");
    expect(path29RowDay("2027-12-31")).toBe("ab 31.12.2027");
  });

  it("names the clean-up of a sent request in one residue line, counts only", () => {
    expect(path29WithdrawLine(1, 812)).toBe("[smoke-residue] path 29: own clean-up: send pressed, 1 own request withdrawn by the household in 812 ms");
    expect(path29WithdrawLine(0, 90)).toBe("[smoke-residue] path 29: own clean-up: send pressed, 0 own request(s) open on /order (nothing withdrawn) in 90 ms");
  });
});
