// @vitest-environment jsdom
// TEAM-FOLLOWUPS (founder order #3011): CGR-408 (`cra`, advisory): a kept non-access alert row whose alerts could not
// be read says «nicht geladen» in the neutral tone and hides the earlier value, note and meta line. UXR-496: with
// `buttonFirst`, «Erneut laden» has the notice lines as its accessible description.
// Synthetic only; no network, no database.
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: () => undefined, refresh: () => undefined }) }));
vi.mock("next/link", () => ({ default: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/features/door/commands", () => ({ recordSafetyAlertValue: async () => ({ ok: true }) }));

import { SafetyAlertRow } from "@/components/door/SafetyAlertForm";
import NotLoaded from "@/components/feedback/NotLoaded";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

const CATEGORY = { code: "fall_risk", label: "Sturzgefahr", help_text: null, refuses_codes: false };
const EARLIER = {
  value: "ja", note: "Synthetische Notiz: Teppich im Flur", source: "team",
  recorded_at: "2026-10-26T07:00:00Z", actor_kind: "member", actor_name: "Testperson A",
};

describe("CGR-408: a kept non-access alert row with `notLoaded`", () => {
  it("renders «nicht geladen», tone none, no alert-note and no alert-meta", async () => {
    await act(async () => {
      root.render(createElement(SafetyAlertRow, { caseId: "00000000-0000-4000-8000-0000000006a1", category: CATEGORY, current: EARLIER, notLoaded: true }));
    });
    const value = host.querySelector('[data-testid="alert-value"]')!;
    expect(value.textContent).toBe("nicht geladen");
    expect(value.getAttribute("data-tone")).toBe("none");
    expect(host.querySelector('[data-testid="alert-note"]')).toBeNull();
    expect(host.querySelector('[data-testid="alert-meta"]')).toBeNull();
    expect(host.textContent).not.toContain(EARLIER.note);
  });

  it("control: the same row loaded shows the earlier value, note and meta", async () => {
    await act(async () => {
      root.render(createElement(SafetyAlertRow, { caseId: "00000000-0000-4000-8000-0000000006a1", category: CATEGORY, current: EARLIER }));
    });
    expect(host.querySelector('[data-testid="alert-value"]')!.textContent).not.toBe("nicht geladen");
    expect(host.querySelector('[data-testid="alert-note"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="alert-meta"]')).not.toBeNull();
  });
});

describe("UXR-496: «Erneut laden» is described by the lines", () => {
  it.each([true, false])("buttonFirst=%s: aria-describedby names the live lines", async (buttonFirst) => {
    await act(async () => {
      root.render(createElement(NotLoaded, { lines: ["Deine Einsätze konnten nicht geladen werden."], testId: "nl", buttonFirst }));
    });
    const button = host.querySelector("button")!;
    const id = button.getAttribute("aria-describedby");
    expect(id).toBeTruthy();
    const lines = document.getElementById(id!)!;
    expect(lines.getAttribute("role")).toBe("status");
    expect(lines.textContent).toContain("Deine Einsätze konnten nicht geladen werden.");
    expect(lines.contains(button), "the button stays outside the live region").toBe(false);
  });
});
