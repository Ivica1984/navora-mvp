// AG-2 AUT-485 (migration 0261): the care need on a team offer card always names its source, as the urgency does.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { servicesWithSource } from "@/features/intake/rules";

describe("offer card: care need with its source (AUT-485)", () => {
  it("names who stated the list", () => {
    expect(servicesWithSource(["Grundpflege"], "operations_entered")).toBe(
      "Leistungen: Grundpflege (von Operations erfasst, vor der Abklärung)",
    );
    expect(servicesWithSource(["Grundpflege", "Hauswirtschaft"], "referrer_stated")).toBe(
      "Leistungen: Grundpflege, Hauswirtschaft (vom Zuweiser angegeben)",
    );
  });

  it("never guesses a source: missing or unknown reads «Quelle nicht erfasst»", () => {
    expect(servicesWithSource(["Grundpflege"], null)).toBe("Leistungen: Grundpflege (Quelle nicht erfasst)");
    expect(servicesWithSource(["Grundpflege"], undefined)).toBe("Leistungen: Grundpflege (Quelle nicht erfasst)");
    expect(servicesWithSource(["Grundpflege"], "intake_assessed")).toBe("Leistungen: Grundpflege (Quelle nicht erfasst)");
  });

  it("an empty list stays «nicht angegeben», without a source", () => {
    expect(servicesWithSource([], "operations_entered")).toBe("Leistungen: nicht angegeben");
    expect(servicesWithSource(null, "referrer_stated")).toBe("Leistungen: nicht angegeben");
  });

  it("the /team card renders the line through the rule, never the bare list", () => {
    const src = readFileSync("src/app/(protected)/team/team-client.tsx", "utf8");
    expect(src).toContain("servicesWithSource(offer.required_services, offer.required_services_source)");
    expect(src).not.toContain('offer.required_services.join(", ")');
  });
});
