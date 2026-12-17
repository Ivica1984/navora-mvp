import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

// FIELD-ASSESS-COUNT (ADR-254): /field reads only the number and the first id of the nurse's own open confirmations.
const rpc = vi.fn();
const logEvent = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/session", () => ({ requireUser: async () => ({ supabase: { rpc } }) }));
vi.mock("@/lib/log", async (original) => ({ ...(await original<typeof import("@/lib/log")>()), logEvent: (...a: unknown[]) => logEvent(...a) }));

const { getMyAssessmentsToConfirm, getTeamCaseAssessments } = await import("@/features/assessment/queries");

beforeEach(() => {
  rpc.mockReset();
  logEvent.mockReset();
});

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? sources(p) : /\.tsx?$/.test(p) ? [p] : [];
  });
}

describe("FIELD-ASSESS-COUNT", () => {
  it("asks once, for her own number only, and passes no argument", async () => {
    rpc.mockResolvedValue({ data: [{ open_count: 3, first_record_id: "r-1" }], error: null });
    expect(await getMyAssessmentsToConfirm()).toEqual({ count: 3, firstId: "r-1" });
    expect(rpc.mock.calls).toEqual([["my_assessments_to_confirm"]]);
    expect(logEvent).not.toHaveBeenCalled();
  });

  it("nothing open (no row): no line and no log line", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    expect(await getMyAssessmentsToConfirm()).toEqual({ count: 0, firstId: null });
    expect(logEvent).not.toHaveBeenCalled();
  });

  it.each([
    ["a database timeout", { code: "57014", message: "canceling statement" }, { code: "57014" }],
    ["a lost connection", { code: "", message: "fetch failed" }, {}],
  ])("%s: null, which the box on /field names, and one log line with a fixed code", async (_name, error, fields) => {
    rpc.mockResolvedValue({ data: null, error });
    expect(await getMyAssessmentsToConfirm()).toBeNull(); // FIELD-DEGRADE-1b: before, «nothing waits»
    expect(logEvent.mock.calls).toEqual([["error", "assessment.to_confirm_load_failed", fields]]);
  });

  it("/team still reads the whole list through team_case_assessments", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    await getTeamCaseAssessments();
    expect(rpc.mock.calls).toEqual([["team_case_assessments"]]);
    expect(readFileSync("src/app/(protected)/team/page.tsx", "utf8")).toContain("getTeamCaseAssessments(");
  });

  it("no file of /field names the large read", () => {
    const files = [...sources("src/app/(protected)/field"), ...sources("src/features/field")];
    expect(files.length).toBeGreaterThan(5);
    expect(files.filter((f) => /getTeamCaseAssessments|team_case_assessments/.test(readFileSync(f, "utf8")))).toEqual([]);
  });
});
