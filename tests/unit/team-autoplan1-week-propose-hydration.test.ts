import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// TEAM-AUTOPLAN-1 R5, F3-R2 (`po` #2261 2026-12-07 14:39; TEAM-1-F3 product rule: a write tap on /team is never lost
// silently): the server HTML and the hydration pass render «Woche jetzt vorschlagen» disabled; it becomes tappable only
// once React has hydrated it (useHydrated). AUT-337's e2e guard covers the browser path.
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("@/features/planning/day-plan-commands", () => ({ proposeWeek: async () => ({ ok: false, error: "x" }) }));

const { default: WeekStrip } = await import("@/app/(protected)/team/tagesplan/week-strip");

const strip = { current: null, stateLine: "Noch kein Wochenvorschlag.", days: [] } as never;

function buttonHtml(canPropose: boolean): string | null {
  const html = renderToString(createElement(WeekStrip, { teamId: "t1", strip, failed: false, selectedDate: null, canPropose }));
  return /<button[^>]*data-testid="week-propose"[^>]*>/.exec(html)?.[0] ?? null;
}

describe("«Woche jetzt vorschlagen» before hydration (F3-R2)", () => {
  it("is rendered disabled in the server HTML", () => {
    const b = buttonHtml(true);
    expect(b).not.toBeNull();
    expect(b).toMatch(/\sdisabled=""/);
  });

  it("is not rendered for a person who may not propose", () => {
    expect(buttonHtml(false)).toBeNull();
  });
});
