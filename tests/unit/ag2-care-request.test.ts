import { describe, expect, it } from "vitest";
import {
  ACUTE_TRANSITIONAL_LOCKED,
  REPRESENTATION_LOCKED,
  careProblemText,
  careRefusalText,
  careRequestSection,
  careStateWord,
  canWithdrawCareRequest,
  withdrawRefusalText,
} from "@/features/orders/care-request";

// AG-2 S3 (contract docs/engineering/contract-drafts/AG-2.md): the care request section per client kind, the locked
// options (FE-175 (d)) and the words for the state and each refusal. Fixed rules, no model.
describe("AG-2 care request section per client kind", () => {
  it("a household asks for herself, with the representation option locked", () => {
    const s = careRequestSection("household");
    expect(s.state).toBe("open");
    if (s.state !== "open") return;
    expect(s.kind).toBe("self");
    expect(s.title).toBe("Pflege zu Hause anfragen");
    expect(s.lead).toContain("Pflegefachperson");
    expect(s.locked).toEqual([REPRESENTATION_LOCKED]);
  });

  it("a hospital ward reports a discharge, with acute and transitional care locked", () => {
    const s = careRequestSection("hospital_ward");
    expect(s.state).toBe("open");
    if (s.state !== "open") return;
    expect(s.kind).toBe("hospital_discharge");
    expect(s.locked).toEqual([ACUTE_TRANSITIONAL_LOCKED]);
  });

  it("a home and any unknown kind get no care request path (fail closed)", () => {
    for (const k of ["home", "", "hospital", "HOUSEHOLD"]) expect(careRequestSection(k)).toEqual({ state: "none" });
  });

  it("no section words carry a free-text or care-content field", () => {
    for (const k of ["household", "hospital_ward"]) {
      const s = careRequestSection(k);
      if (s.state !== "open") throw new Error("expected open");
      expect(`${s.title} ${s.lead}`).not.toMatch(/Behandlungspflege|Diagnose|Medikament/);
    }
  });
});

describe("AG-2 care request words", () => {
  it("names each known state and never shows an unknown state as a known one", () => {
    expect(careStateWord("received")).toBe("Eingegangen");
    expect(careStateWord("in_review")).toBe("In Prüfung");
    expect(careStateWord("case_opened")).toBe("Fall eröffnet");
    // AG-2 (migration 0260): a closed case is never read as «Fall eröffnet».
    expect(careStateWord("case_closed")).toBe("Fall abgeschlossen");
    expect(careStateWord("closed")).toBe("Abgeschlossen");
    expect(careStateWord("converted")).toBe("Stand unbekannt");
  });

  it("words every problem the database names, and a generic line for an unknown one", () => {
    for (const p of ["urgency", "missing_start", "start_in_past", "missing_postcode", "postcode_not_in_list", "postcode_outside_regions"]) {
      expect(careProblemText(p)).not.toBe("Bitte die Angaben prüfen.");
    }
    expect(careProblemText("something_else")).toBe("Bitte die Angaben prüfen.");
  });

  it("a refusal names a reason only when the database gave a known one", () => {
    expect(careRefusalText("representation_open")).toBe(REPRESENTATION_LOCKED);
    expect(careRefusalText("kind_not_allowed")).toContain("nicht freigegeben");
    // AG-2 `no_intake`: the refusal says that nothing was sent, never a silent failure.
    expect(careRefusalText("no_intake")).toContain("nicht gesendet");
    expect(careRefusalText(undefined)).toContain("nicht zugeordnet");
    expect(careRefusalText("other")).toContain("nicht zugeordnet");
  });
});

// AG-2 withdrawal (migration 0263): she withdraws her own request before it became a case.
describe("AG-2 care request withdrawal", () => {
  it("an empty refusal reason of a send still names a refusal, never an empty line", () => {
    expect(careRefusalText("")).toBe(careRefusalText(undefined));
    expect(careRefusalText("")).not.toBe("");
  });

  it("names the withdrawn state, never as «Abgeschlossen»", () => {
    expect(careStateWord("withdrawn")).toBe("Zurückgezogen");
  });

  it("offers the withdrawal only before a case exists", () => {
    expect(canWithdrawCareRequest("received")).toBe(true);
    expect(canWithdrawCareRequest("in_review")).toBe(true);
    for (const s of ["case_opened", "case_closed", "closed", "withdrawn", "converted", ""]) {
      expect(canWithdrawCareRequest(s)).toBe(false);
    }
  });

  it("words each refusal and never claims a withdrawal that did not happen", () => {
    expect(withdrawRefusalText("case_opened")).toContain("bereits ein Fall eröffnet");
    expect(withdrawRefusalText("not_open")).toContain("nicht mehr offen");
    for (const r of [undefined, "", "something_else"]) {
      const t = withdrawRefusalText(r);
      expect(t).toMatch(/^Nicht zurückgezogen:/);
      expect(t).not.toMatch(/^Zurückgezogen/);
    }
  });
});
