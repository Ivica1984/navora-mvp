// @vitest-environment jsdom
// TEAM-FOLLOWUPS (founder order #3011): FOLLOWUP-FORM-RESET. The decision form of a visit ended as not completed
// (/field, /team, /operations) had a function `action`; React reset it after the action returned, so after a refused
// save (or the «note required» check) her chosen decision and note were gone from the screen.
// Red on recovery/main 6251f1ae. Synthetic only; the command is a stub; no database.
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: () => undefined, refresh: () => undefined }) }));
vi.mock("next/link", () => ({ default: ({ children }: { children: ReactNode }) => children }));
const record = vi.fn(async () => ({ ok: false, error: "Synthetische Ablehnung." }));
vi.mock("@/features/lifecycle/commands", () => ({ recordInterruptionFollowup: () => record() }));

import InterruptionFollowupForm from "@/components/lifecycle/InterruptionFollowupForm";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); record.mockClear(); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

async function settle() { for (let i = 0; i < 8; i++) await act(async () => { await Promise.resolve(); }); }
function set(el: HTMLSelectElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLTextAreaElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value);
  el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
}

async function openForm() {
  await act(async () => { root.render(createElement(InterruptionFollowupForm, { visitId: "00000000-0000-4000-8000-0000000009a1" })); });
  await act(async () => { host.querySelector("button")!.click(); });
  return {
    select: () => host.querySelector<HTMLSelectElement>('select[name="decision"]')!,
    note: () => host.querySelector<HTMLTextAreaElement>('textarea[name="note"]')!,
    submit: async () => { await act(async () => { host.querySelector("form")!.requestSubmit(); }); await settle(); },
  };
}

describe("FOLLOWUP-FORM-RESET", () => {
  it("after a refused save the decision and the note stay, and the refusal is shown", async () => {
    const f = await openForm();
    await act(async () => { set(f.select(), "follow_up_planned"); set(f.note(), "Synthetische Notiz: morgen früh nachholen"); });
    await f.submit();
    expect(record).toHaveBeenCalledTimes(1);
    expect(host.querySelector('[data-testid="command-error"]')?.textContent).toContain("Synthetische Ablehnung.");
    expect(f.select().value).toBe("follow_up_planned");
    expect(f.note().value).toBe("Synthetische Notiz: morgen früh nachholen");
  });

  it("«Anderer Grund» without a note: the check says so and the choice stays; nothing is sent", async () => {
    const f = await openForm();
    await act(async () => { set(f.select(), "other"); });
    await f.submit();
    expect(record).not.toHaveBeenCalled();
    expect(host.querySelector('[data-testid="command-error"]')).not.toBeNull();
    expect(f.select().value).toBe("other");
  });
});
