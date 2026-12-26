import { describe, expect, it } from "vitest";
import { OWN_CONTRACT_TEXT, offerCommandText } from "@/features/orders/offer-rules";

// CONTRACT-END-COVER (migration 0232): the database sends `own_reason` only to the person herself (pgTAP 240 H1, H2).
describe("a refused take outside her recorded contract", () => {
  it("she herself reads why", () => {
    expect(offerCommandText("member_not_eligible", "outside_contract")).toBe(OWN_CONTRACT_TEXT);
  });
  it("a colleague reads no cause and nothing about a contract", () => {
    const text = offerCommandText("member_not_eligible");
    expect(text).toBe("Die gewählte Person kann diese Schicht zurzeit nicht übernehmen. Bitte eine andere Person wählen.");
    expect(text).not.toMatch(/Vertrag/);
  });
  it("the cause changes no other refusal", () => {
    expect(offerCommandText("already_taken", "outside_contract")).not.toBe(OWN_CONTRACT_TEXT);
  });
});
