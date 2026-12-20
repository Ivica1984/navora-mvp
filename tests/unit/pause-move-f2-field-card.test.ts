// PAUSE-MOVE-F2 (CGR-394; ADR-281): the line on the /field card of an open visit of a closed case. Display only.
import { describe, expect, it } from "vitest";
import { caseClosedLine } from "@/features/field/case-closed";

describe("PAUSE-MOVE-F2 case-closed line on /field", () => {
  it("names the closing day of an open visit of a closed case", () => {
    expect(caseClosedLine("2026-12-19", "planned")).toBe("Fall abgeschlossen am 19.12.2026");
    expect(caseClosedLine("2026-12-19", "started")).toBe("Fall abgeschlossen am 19.12.2026");
    expect(caseClosedLine("2026-12-19", "paused")).toBe("Fall abgeschlossen am 19.12.2026");
  });
  it("says nothing on an active, paused or reopened case (no date)", () => {
    expect(caseClosedLine(null, "planned")).toBeNull();
    expect(caseClosedLine(undefined, "planned")).toBeNull();
  });
  it("says nothing on a visit that is done or cancelled", () => {
    expect(caseClosedLine("2026-12-19", "completed")).toBeNull();
    expect(caseClosedLine("2026-12-19", "cancelled")).toBeNull();
  });
  it("fails closed on a value that is not a date (no invented text)", () => {
    expect(caseClosedLine("19.12.2026", "planned")).toBeNull();
    expect(caseClosedLine(20261219, "planned")).toBeNull();
  });
});
