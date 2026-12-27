// @vitest-environment jsdom
// PROBE (do not merge): CGR-420 / FORM-KEEP-INVENTORY point 1, candidate TEAM-FOLLOWUPS-F1 (PLANNED, not approved).
// /team «Leistung beenden»: the item to end is held in component state (`retiring`) and the form never names it.
// Tapping «Beenden» on a second row while the form is open with a typed reason switches the target silently;
// the next send ends the second item. Expected red on recovery/main ee438ce9 (cases 1 and 2); case 3 records the
// current behaviour (green). Synthetic only; commands and fetch are stubs. No clinical rule involved.
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: () => undefined, refresh: () => undefined, push: () => undefined }), usePathname: () => "/team" }));
vi.mock("server-only", () => ({}));
vi.mock("next/link", () => ({ default: ({ children }: { children: ReactNode }) => children }));
const retired: Array<{ itemId: string; reason: string }> = [];
vi.mock("@/features/team/commands", () => ({
  planVisit: async () => ({ ok: true, flags: [], overlap: null, memberOverlap: null }),
  addCarePlanItem: async () => ({ ok: true }), completeCaseTask: async () => ({ ok: true }), decideMatchingRequest: async () => ({ ok: true }),
  removePlannedVisit: async () => ({ ok: true }), rescheduleVisit: async () => ({ ok: true }),
  retireCarePlanItem: async (input: { itemId: string; reason: string }) => { retired.push({ itemId: input.itemId, reason: input.reason }); return { ok: true }; },
  setPrimaryNurse: async () => ({ ok: true }),
}));

import { CarePlan } from "@/app/(protected)/team/team-client";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const A = { id: "00000000-0000-4000-8000-0000000009a1", service: "Synthetische Leistung Alpha", category: "b", minutes: 15, frequency: "täglich", review_date: "2027-01-31", goal: null };
const B = { id: "00000000-0000-4000-8000-0000000009b2", service: "Synthetische Leistung Beta", category: "c", minutes: 20, frequency: "wöchentlich", review_date: "2027-01-31", goal: null };

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  retired.length = 0;
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ rows: [] }), { status: 200, headers: { "Content-Type": "application/json" } })));
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => { cb(0); return 1; });
  vi.stubGlobal("cancelAnimationFrame", () => undefined);
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.unstubAllGlobals(); });

async function settle() { for (let i = 0; i < 6; i++) await act(async () => { await Promise.resolve(); }); }
const rowEnd = (service: string) => {
  const li = Array.from(host.querySelectorAll("li")).find((l) => (l.textContent ?? "").includes(service))!;
  return Array.from(li.querySelectorAll("button")).find((b) => /Beenden/.test(b.textContent ?? "")) as HTMLButtonElement;
};
const retireForm = () => host.querySelector('form[aria-label="Leistung beenden"]') as HTMLFormElement | null;
function typeReason(text: string) {
  const input = retireForm()!.querySelector('input[name="reason"]') as HTMLInputElement;
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  set.call(input, text);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

async function mount() {
  await act(async () => { root.render(createElement(CarePlan, { caseId: "00000000-0000-4000-8000-0000000009c3", items: [A, B] })); });
}

describe("probe FORM-KEEP «Leistung beenden» (red on recovery/main)", () => {
  it("1: the open «Leistung beenden» form names the item it will end", async () => {
    await mount();
    await act(async () => { rowEnd(A.service).click(); });
    expect(retireForm()).not.toBeNull();
    expect(retireForm()!.textContent ?? "").toContain(A.service);
  });

  it("2: after switching rows with a typed reason, the item sent is the item the form names", async () => {
    await mount();
    await act(async () => { rowEnd(A.service).click(); });
    typeReason("Synthetischer Grund für Alpha");
    await act(async () => { rowEnd(B.service).click(); });
    const shown = retireForm()!.textContent ?? "";
    await act(async () => { retireForm()!.requestSubmit(); });
    await settle();
    expect(retired).toHaveLength(1);
    const sent = retired[0].itemId === A.id ? A : B;
    expect(shown).toContain(sent.service);
  });

  it("3 (records current behaviour): the reason typed for A is sent for B without a word", async () => {
    await mount();
    await act(async () => { rowEnd(A.service).click(); });
    typeReason("Synthetischer Grund für Alpha");
    await act(async () => { rowEnd(B.service).click(); });
    await act(async () => { retireForm()!.requestSubmit(); });
    await settle();
    expect(retired).toEqual([{ itemId: B.id, reason: "Synthetischer Grund für Alpha" }]);
  });
});
