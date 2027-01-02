// PAUSE-MOVE-F2 (CGR-392, UXR-474; brief docs/agents/briefs/PAUSE-MOVE-F2.md, D1 option (a); ADR-281). Fixed words, no rule.
import { describe, expect, it } from "vitest";
import { CASE_MOVE_REFUSED, MISSING_ENTRIES_NEXT_STEP, caseNotPlannableText } from "@/features/lifecycle/pause-text";
import { INTAKE_PAGE_ROLES, PAGE_LABEL } from "@/lib/auth/nav";

describe("PAUSE-MOVE-F2 words", () => {
  it("CGR-392: a closed case speaks of no return and names what to do with a visit that did not take place", () => {
    // CASE-CLOSED-WORDS (UXR-499): the same sentence in one form of address («ihr»), naming where to cancel.
    expect(CASE_MOVE_REFUSED.case_closed).toBe(
      "Nicht verschoben: Der Fall ist abgeschlossen. Solange er abgeschlossen ist, sind ab heute keine Einsätze möglich. Hat dieser Einsatz nicht stattgefunden, sagt ihn in «Mein Tag» auf der Einsatzkarte unter «Mehr» → «Einsatz absagen» ab.",
    );
    expect(CASE_MOVE_REFUSED.case_closed).not.toMatch(/wieder betreut|eröffne/);
  });

  it("UXR-474: the refused move and the refused new visit name the same next step and who takes it", () => {
    const nv003 = caseNotPlannableText({ code: "NV003", message: "the reopened case is not ready (J1 readiness check)" });
    expect(nv003).toContain(MISSING_ENTRIES_NEXT_STEP);
    expect(CASE_MOVE_REFUSED.case_not_ready).toContain(MISSING_ENTRIES_NEXT_STEP);
    for (const text of [nv003 ?? "", CASE_MOVE_REFUSED.case_not_ready]) expect(text).not.toContain("Ergänzt sie zuerst");
  });

  it("UXR-474: the next step names the roles that open the intake page and the page's own label, no other", () => {
    expect([...INTAKE_PAGE_ROLES].sort()).toEqual(["admin", "operations"]);
    expect(MISSING_ENTRIES_NEXT_STEP).toContain("Admin oder Operations");
    expect(MISSING_ENTRIES_NEXT_STEP).toContain(`«${PAGE_LABEL.intake}»`);
  });
});
