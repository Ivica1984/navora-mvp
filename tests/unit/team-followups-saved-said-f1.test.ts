// @vitest-environment jsdom
// TEAM-FOLLOWUPS (founder order #3011): SAVED-SAID-F1.
// UXR-501: the «gespeichert» region of the /team plan form keeps its DOM node from open to closed, so a screen reader
// announces the saved sentence as a change (not a region inserted with its content).
// UXR-502: after an ok save the saved sentence takes the focus once; after a refusal the focus does not move.
// Red on recovery/main 6251f1ae (region re-mounted; focus on <body>). Synthetic only; commands and fetch are stubs.
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: () => undefined, refresh: () => undefined, push: () => undefined }), usePathname: () => "/team" }));
vi.mock("server-only", () => ({}));
vi.mock("next/link", () => ({ default: ({ children }: { children: ReactNode }) => children }));
let planAnswer: unknown = { ok: true, flags: [], overlap: null, memberOverlap: null };
vi.mock("@/features/team/commands", () => ({
  planVisit: async () => planAnswer,
  addCarePlanItem: async () => ({ ok: true }), completeCaseTask: async () => ({ ok: true }), decideMatchingRequest: async () => ({ ok: true }),
  removePlannedVisit: async () => ({ ok: true }), rescheduleVisit: async () => ({ ok: true }), retireCarePlanItem: async () => ({ ok: true }),
  setPrimaryNurse: async () => ({ ok: true }),
}));

import { PlanForm } from "@/app/(protected)/team/team-client";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  planAnswer = { ok: true, flags: [], overlap: null, memberOverlap: null };
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ rows: [] }), { status: 200, headers: { "Content-Type": "application/json" } })));
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => { cb(0); return 1; });
  vi.stubGlobal("cancelAnimationFrame", () => undefined);
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.unstubAllGlobals(); });

const MEMBERS = [{ user_id: "00000000-0000-4000-8000-0000000007a1", qualification: "HF", me: true, name: "Testperson A" }];
const region = () => host.querySelector('[data-testid="saved-after-save"]');
const button = (name: RegExp) => Array.from(host.querySelectorAll("button")).find((b) => name.test(b.textContent ?? "")) as HTMLButtonElement;

async function settle() { for (let i = 0; i < 6; i++) await act(async () => { await Promise.resolve(); }); }

async function openAndSave() {
  await act(async () => { root.render(createElement(PlanForm, { caseId: "00000000-0000-4000-8000-0000000007b1", assessmentDone: true, members: MEMBERS })); });
  const closedRegion = region();
  await act(async () => { button(/Einsatz planen/).click(); });
  const openRegion = region();
  const form = host.querySelector("form")!;
  button(/Einsatz speichern/).focus();
  await act(async () => { form.requestSubmit(); });
  await settle();
  return { closedRegion, openRegion };
}

describe("SAVED-SAID-F1", () => {
  it("UXR-501: the status region is the same node closed → open → closed, and holds the saved sentence", async () => {
    const { closedRegion, openRegion } = await openAndSave();
    expect(closedRegion).not.toBeNull();
    expect(openRegion, "same node when the form opens").toBe(closedRegion);
    expect(region(), "same node after the save closed the form").toBe(closedRegion);
    expect(region()!.getAttribute("role")).toBe("status");
    expect(host.querySelector('[data-testid="saved-sentence"]')).not.toBeNull();
  });

  it("UXR-502: after an ok save the saved sentence has the focus, not <body>", async () => {
    await openAndSave();
    const sentence = host.querySelector('[data-testid="saved-sentence"]');
    expect(document.activeElement).toBe(sentence);
  });

  it("UXR-502: after a refusal the form stays open and the focus does not move to a sentence", async () => {
    planAnswer = { ok: false, error: "Synthetische Ablehnung." };
    await openAndSave();
    expect(host.querySelector("form"), "the form stays").not.toBeNull();
    expect(host.querySelector('[data-testid="saved-sentence"]')).toBeNull();
    expect(document.activeElement).toBe(button(/Einsatz speichern/));
  });
});
