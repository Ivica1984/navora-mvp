// @vitest-environment jsdom
// TEAM-FOLLOWUPS (founder order #3011): REOPEN-FORM-KEEP and INTAKE-LINK-RESET.
// A form with a function `action` is reset by React after the action returns; after a refusal her input was gone.
// REOPEN-FORM-KEEP: the «Begründung» of «Wiedereröffnen» stays after a refusal.
// INTAKE-LINK-RESET: after a refused «Fall fortsetzen», the select still shows the chosen earlier case, and the next
// submit links exactly the case the select shows.
// Red on recovery/main 6251f1ae. Synthetic only; commands are stubs; no database.
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: () => undefined, refresh: () => undefined, push: () => undefined }) }));
vi.mock("next/link", () => ({ default: ({ children }: { children: ReactNode }) => children }));
const reopenCase = vi.fn(async () => ({ ok: false, error: "Synthetische Ablehnung." }));
vi.mock("@/features/lifecycle/commands", () => ({
  reopenCase: (...a: unknown[]) => (reopenCase as (...x: unknown[]) => unknown)(...a),
  closeCase: async () => ({ ok: true }), extendPause: async () => ({ ok: true }), pauseCase: async () => ({ ok: true }), resumeCase: async () => ({ ok: true }),
}));
const linkReturningReferral = vi.fn(async (x: { caseId: string }) => x &&  ({ ok: false, error: "Synthetische Ablehnung." }));
const convertPartnerRequest = vi.fn(async () => ({ ok: false, error: "Synthetische Ablehnung." }));
vi.mock("@/features/intake/commands", () => ({
  linkReturningReferral: (x: { caseId: string }) => linkReturningReferral(x),
  convertPartnerRequest: () => convertPartnerRequest(),
  recordPartnerRequest: async () => ({ ok: true }), updateCaseIntake: async () => ({ ok: true }),
}));
vi.mock("@/features/door/commands", () => ({ readAlertCategories: async () => ({ ok: true, rows: [] }), recordSafetyAlertValue: async () => ({ ok: true }) }));

import { ClosedCases } from "@/app/(protected)/team/case-lifecycle";
import { RequestCard } from "@/app/(protected)/intake/intake-client";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); reopenCase.mockClear(); linkReturningReferral.mockClear(); convertPartnerRequest.mockClear(); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

async function settle() { for (let i = 0; i < 8; i++) await act(async () => { await Promise.resolve(); }); }
const buttonNamed = (name: RegExp) => Array.from(host.querySelectorAll("button")).find((b) => name.test(b.textContent ?? "")) as HTMLButtonElement;
function type(el: HTMLInputElement | HTMLSelectElement, value: string) {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value);
  el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
}
async function submit(form: HTMLFormElement) { await act(async () => { form.requestSubmit(); }); await settle(); }

describe("REOPEN-FORM-KEEP", () => {
  const CLOSED = {
    case_id: "00000000-0000-4000-8000-0000000008a1", changed_at: "2026-12-01T08:00:00Z", client_name: "Test Klientin A",
    expected_end: "", last_kind: "close", last_reason: "other", lifecycle: "closed", suspended_visits: 0, team_name: "Testteam Nord",
  };
  it("after a refusal the reason she typed is still in the field, and the refusal is shown", async () => {
    await act(async () => { root.render(createElement(ClosedCases, { items: [CLOSED] })); });
    await act(async () => { buttonNamed(/Wiedereröffnen/).click(); });
    const input = host.querySelector<HTMLInputElement>('input[name="reason"]')!;
    await act(async () => { type(input, "Synthetischer Grund: Klientin wieder zuhause"); });
    await submit(host.querySelector("form")!);
    expect(reopenCase).toHaveBeenCalledTimes(1);
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("Synthetische Ablehnung.");
    expect(host.querySelector<HTMLInputElement>('input[name="reason"]')!.value).toBe("Synthetischer Grund: Klientin wieder zuhause");
  });
});

describe("INTAKE-LINK-RESET", () => {
  const REQUEST = {
    id: "00000000-0000-4000-8000-0000000008b1", created_at: "2026-12-20T08:00:00Z", partner_name: "Testspital", partner_type: null,
    region: "Basel-Stadt", city: null, urgency: "normal", urgency_source: "referrer_stated", referrer_requested_start: null,
    time_info: null, request_title: "Synthetische Anfrage", need_summary: "Synthetischer Bedarf", requested_services: null,
  };
  const EARLIER = { case_id: "00000000-0000-4000-8000-0000000008c1", client_name: "Test Klient B", lifecycle: "paused", reason_code: "hospital", since: "2026-12-01", team_name: "Testteam Nord" };
  it("after a refused submit the select still shows the earlier case, and the next submit links that case", async () => {
    await act(async () => { root.render(createElement(RequestCard as never, { request: REQUEST, linkable: [EARLIER] })); });
    await act(async () => { buttonNamed(/Prüfen und in Fall überführen/).click(); });
    const select = host.querySelector<HTMLSelectElement>('select[name="linkCaseId"]')!;
    await act(async () => { type(select, EARLIER.case_id); });
    const reason = host.querySelector<HTMLInputElement>('input[name="linkReason"]')!;
    await act(async () => { type(reason, "Synthetisch: gleiche Person"); });
    const consent = host.querySelector<HTMLInputElement>('input[name="consent"]')!;
    await act(async () => { consent.click(); });
    await submit(host.querySelector("form")!);
    expect(linkReturningReferral).toHaveBeenCalledTimes(1);
    expect(host.querySelector<HTMLSelectElement>('select[name="linkCaseId"]')!.value, "the select shows the linked case").toBe(EARLIER.case_id);
    expect(host.querySelector<HTMLInputElement>('input[name="linkReason"]')!.value).toBe("Synthetisch: gleiche Person");
    await submit(host.querySelector("form")!);
    expect(linkReturningReferral).toHaveBeenCalledTimes(2);
    expect(linkReturningReferral.mock.calls[1]![0].caseId).toBe(host.querySelector<HTMLSelectElement>('select[name="linkCaseId"]')!.value);
    expect(convertPartnerRequest).not.toHaveBeenCalled();
  });
});
