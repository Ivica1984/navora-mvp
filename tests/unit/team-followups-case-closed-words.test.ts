// TEAM-FOLLOWUPS (founder order #3011): CASE-CLOSED-WORDS (UXR-499, UXR-500). Fixed words, no rule.
// UXR-499: the refused move on /team uses one form of address and names the page and control that cancel.
// UXR-500: the /field card of an open visit of a closed case names the next step only where «Einsatz absagen» is offered.
// Words PROPOSED by `uxa`; `cra` confirms. Synthetic only.
import { describe, expect, it } from "vitest";
import { CANCEL_PAGE, CASE_MOVE_REFUSED } from "@/features/lifecycle/pause-text";
import { CASE_CLOSED_NEXT_STEP, caseClosedLine, caseClosedNextStep } from "@/features/field/case-closed";
import { PAGE_LABEL } from "@/lib/auth/nav";
import { fieldMoreItems } from "@/features/field/more-actions";

describe("UXR-499: the refused move names where to cancel, in one form of address", () => {
  it("names the page by its label and the control by its words", () => {
    expect(CANCEL_PAGE).toBe(PAGE_LABEL.field);
    expect(CASE_MOVE_REFUSED.case_closed).toContain(`«${PAGE_LABEL.field}»`);
    expect(CASE_MOVE_REFUSED.case_closed).toContain("«Mehr» → «Einsatz absagen»");
  });
  it("one form of address across the refusals («ihr»), never «du»-imperatives", () => {
    for (const text of Object.values(CASE_MOVE_REFUSED)) expect(text).not.toMatch(/\bsage\b|\bdu\b|\bdein/i);
    expect(CASE_MOVE_REFUSED.case_closed).toMatch(/\bsagt\b/);
    expect(CASE_MOVE_REFUSED.case_not_ready).toMatch(/\bihr\b/);
  });
});

describe("UXR-500: next step on the /field card", () => {
  const line = caseClosedLine("2026-12-19", "planned");
  it("a planned visit of a closed case that offers «Einsatz absagen»: the next step", () => {
    expect(caseClosedNextStep(line, true)).toBe(CASE_CLOSED_NEXT_STEP);
    expect(CASE_CLOSED_NEXT_STEP).toContain("«Mehr» → «Einsatz absagen»");
  });
  it("no cancel offered (take visit, started visit) or no closing line: nothing", () => {
    expect(caseClosedNextStep(line, false)).toBeNull();
    expect(caseClosedNextStep(null, true)).toBeNull();
  });
  it("the card's own rule decides: a take visit offers no cancel, so no step that sends her there", () => {
    expect(fieldMoreItems({ status: "planned", fromTake: true, takeEnded: false, holdOpen: false })).not.toContain("cancel");
    expect(fieldMoreItems({ status: "planned", fromTake: false, takeEnded: false, holdOpen: false })).toContain("cancel");
  });
});
