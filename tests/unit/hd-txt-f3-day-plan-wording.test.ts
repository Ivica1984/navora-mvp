import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { dayPlanRefusalText, heldByTakeLine } from "@/features/planning/day-plan-labels";

// HD-TXT-F3 (founder decision 2026-11-30, #1994 7278483686; `uxa` UXR-329, UXR-330; `cra` CGR-296 (a)): the answer of
// «Tag vorschlagen» names the asked day and comes before its reason; the take line is true for several takes and persons
// and sits in a live region that exists before the request. Synthetic values only.
describe("HD-TXT-F3 wording", () => {
  it("names the asked day in the nothing_open refusal (UXR-329 (b))", () => {
    expect(dayPlanRefusalText("nothing_open", "2026-12-07")).toBe("Am 07.12.2026 ist kein Einsatz offen.");
    // Without a valid ISO date the old wording stays (never a wrong day).
    expect(dayPlanRefusalText("nothing_open")).toBe("An diesem Tag ist kein Einsatz offen.");
    expect(dayPlanRefusalText("nothing_open", "7.12.2026")).toBe("An diesem Tag ist kein Einsatz offen.");
    // Other refusals do not take a day.
    expect(dayPlanRefusalText("team_off", "2026-12-07")).toBe("Der Tagesvorschlag ist für euer Team ausgeschaltet.");
  });

  it("words the plural per visit, true for one take and for takes of several persons (CGR-296 (a))", () => {
    const t = heldByTakeLine(3) ?? "";
    expect(t).toBe("3 Einsätze gehören je zu einer laufenden Übernahme und bleiben jeweils bei der Person, die ihn übernommen hat.");
    expect(t).not.toMatch(/bei der übernehmenden Person\./);
    // Still only the number (CGR-137): no time, no further digit.
    expect(t.replace(/^3 /, "")).not.toMatch(/\d/);
    expect(heldByTakeLine(1)).toBe("1 Einsatz gehört zu einer laufenden Übernahme und bleibt bei der übernehmenden Person.");
  });

  it("renders the refusal before the live region, and the live region before any line (UXR-329 (a), UXR-330)", () => {
    const client = readFileSync(join(process.cwd(), "src/app/(protected)/team/tagesplan/day-plan-client.tsx"), "utf8");
    const form = client.slice(client.indexOf("function AskForm"), client.indexOf("function formatDay"));
    const alert = form.indexOf('data-testid="day-plan-error"');
    const region = form.indexOf('data-testid="day-plan-status"');
    const line = form.indexOf('data-testid="day-plan-held-by-take"');
    expect(alert).toBeGreaterThan(0);
    expect(region).toBeGreaterThan(alert);
    expect(line).toBeGreaterThan(region);
    // The region is not conditional: it is not inside `{… && (` like the line.
    expect(form.slice(region - 80, region)).not.toMatch(/&&\s*\(\s*$/);
  });
});
