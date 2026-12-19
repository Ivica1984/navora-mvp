// HEIM-ACL (founder 2026-12-02): who may do what in the home's plan on the screen. The database is the real check
// (pgTAP 203); these rules only decide which forms the page shows and how the header names the visible station.
import { describe, expect, it } from "vitest";
import {
  STATION_ROLES, canEditPlan, canPlan, canSettle, isStaffRole, isStationRole, messageText, roleLabel, scopeText,
  type InstitutionRole, type Plan,
} from "@/features/home-plan/rules";

const plan = (role: InstitutionRole, station_id: string | null, stations = [{ id: "s1", name: "Rhein 2" }]) =>
  ({ institution: { id: "i", display_name: "Testheim", simulation: true, role, station_id }, stations }) as unknown as Pick<Plan, "institution" | "stations">;

describe("HEIM-ACL roles on the screen", () => {
  it("lets a station lead edit by hand but never propose, order or change settings", () => {
    expect(canEditPlan("station_lead")).toBe(true);
    expect(canPlan("station_lead")).toBe(false);
    expect(canSettle("station_lead")).toBe(false);
  });

  it("lets a staff member and a viewer only read", () => {
    for (const r of ["staff", "viewer"] as const) {
      expect(canEditPlan(r)).toBe(false);
      expect(canPlan(r)).toBe(false);
      expect(canSettle(r)).toBe(false);
    }
    expect(isStaffRole("staff")).toBe(true);
    expect(isStaffRole("station_lead")).toBe(false);
  });

  it("keeps the home-wide roles as they were", () => {
    expect(canEditPlan("lead") && canPlan("lead") && canSettle("lead")).toBe(true);
    expect(canEditPlan("planner") && canPlan("planner")).toBe(true);
    expect(canSettle("planner")).toBe(false);
  });

  it("knows exactly the two station roles", () => {
    expect([...STATION_ROLES]).toEqual(["station_lead", "staff"]);
    expect(isStationRole("station_lead") && isStationRole("staff")).toBe(true);
    expect(isStationRole("lead") || isStationRole("planner") || isStationRole("viewer")).toBe(false);
  });

  it("names the role and the one visible station in the header", () => {
    expect(scopeText(plan("station_lead", "s1"))).toBe("Stationsleitung · Station Rhein 2");
    expect(scopeText(plan("staff", "s1"))).toBe("Mitarbeitende · Station Rhein 2");
    expect(scopeText(plan("lead", null, [{ id: "s1", name: "Rhein 2" }, { id: "s2", name: "Birs 1" }]))).toBe("Heimleitung · alle Stationen");
    expect(roleLabel("planner")).toBe("Planung");
  });

  it("never guesses a station that the plan did not return", () => {
    expect(scopeText(plan("station_lead", "other"))).toBe("Stationsleitung");
  });

  it("words the answers of the access form, one neutral text for an account that cannot get access", () => {
    expect(messageText("access_granted")?.kind).toBe("ok");
    expect(messageText("access_revoked")?.kind).toBe("ok");
    const t = messageText("account_not_available");
    expect(t?.kind).toBe("error");
    expect(t?.text).toContain("Nichts wurde gespeichert");
    expect(messageText("has_home_role")?.kind).toBe("error");
  });
});
