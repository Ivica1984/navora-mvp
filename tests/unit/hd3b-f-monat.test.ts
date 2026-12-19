// HD-3b-F-MONAT (founder decision 2026-12-01 ca. 01:30, #1994 7296174841): the month proposal is stored like the week
// proposal; a newer overlapping proposal replaces an older one (migration 0199). Pure parts only. Synthetic; no AI.
import { describe, expect, it } from "vitest";
import { periodOf } from "@/features/home-plan/draft-screen";
import { dayCounts, parseStoredProposal } from "@/features/home-plan/proposal";
import { messageText, withProposal, withoutProposal } from "@/features/home-plan/rules";

const ID = "00000000-0000-4000-b3f2-000000000001";

describe("periodOf: the period of a stored proposal from its days (fail closed)", () => {
  it("a Monday-to-Sunday week, a calendar month, a February, and anything else", () => {
    expect(periodOf("2026-12-07", "2026-12-13")).toBe("woche");
    expect(periodOf("2026-12-01", "2026-12-31")).toBe("monat");
    expect(periodOf("2027-02-01", "2027-02-28")).toBe("monat");
    expect(periodOf("2026-12-08", "2026-12-14")).toBeNull();
    expect(periodOf("2026-12-01", "2026-12-30")).toBeNull();
    // A month that starts on a Monday and a week are never confused.
    expect(periodOf("2027-03-01", "2027-03-07")).toBe("woche");
    expect(periodOf("2027-03-01", "2027-03-31")).toBe("monat");
  });
});

describe("URLs of the month proposal", () => {
  it("withProposal carries the period; the week stays the default", () => {
    expect(withProposal("/heim", "2026-12-01", ID, "monat")).toBe(`/heim?ansicht=vorschlag&bereich=monat&datum=2026-12-01&vorschlag=${ID}`);
    expect(withProposal("/heim?bereich=monat", "2026-12-07", ID)).toBe(`/heim?bereich=woche&ansicht=vorschlag&datum=2026-12-07&vorschlag=${ID}`);
  });
  it("after «übernehmen» a month proposal returns to the month plan, a week proposal to the week plan", () => {
    expect(withoutProposal(`/heim?ansicht=vorschlag&bereich=monat&datum=2026-12-01&vorschlag=${ID}`)).toBe("/heim?ansicht=monat&datum=2026-12-01");
    expect(withoutProposal(`/heim?ansicht=vorschlag&bereich=woche&datum=2026-12-07&vorschlag=${ID}`)).toBe("/heim?ansicht=woche&datum=2026-12-07");
  });
});

describe("read-back of migration 0199", () => {
  const base = {
    result: "ok", proposal_id: ID, from: "2026-12-01", to: "2026-12-31", solver: "optimizer", reason: "improved",
    class_held: false, applied: false, diff: null, compute_ms: 40, newer_proposal_id: null, rows: [],
  };
  it("newer_from: absent before 0199, null, a date; anything else is no proposal", () => {
    expect(parseStoredProposal(base)?.newer_from).toBeNull();
    expect(parseStoredProposal({ ...base, newer_from: null })?.newer_from).toBeNull();
    expect(parseStoredProposal({ ...base, newer_proposal_id: ID, newer_from: "2026-12-07" })?.newer_from).toBe("2026-12-07");
    expect(parseStoredProposal({ ...base, newer_from: "7.12." })).toBeNull();
    expect(parseStoredProposal({ ...base, newer_from: 7 })).toBeNull();
  });
});

describe("day groups and texts", () => {
  it("each day names its counts; a zero part is left out", () => {
    expect(dayCounts(3, 1)).toBe("3 Dienste · 1 Lücke");
    expect(dayCounts(1, 0)).toBe("1 Dienst");
    expect(dayCounts(0, 2)).toBe("2 Lücken");
    expect(dayCounts(0, 0)).toBe("nichts vorzuschlagen");
  });
  it("the superseded texts no longer say «diese Woche» (the newer one may be of the other period)", () => {
    for (const code of ["proposal_superseded", "proposal_superseded_week"]) {
      const t = messageText(code)?.text ?? "";
      expect(t).toContain("für diesen Zeitraum oder einen Teil davon");
      expect(t).not.toContain("diese Woche");
    }
  });
});
