// @vitest-environment jsdom
// TEAM-FOLLOWUPS (founder order #3011): LOOK-BACK-UNSEEN-F1 (UXR-504). After the start, the closed section «Seit deinem
// letzten Einsatz» says how many entries were not on her screen; when she opens it, those entries carry a short text
// mark («Vorher nicht zu sehen»), nothing re-ordered or filtered. Opening empties the count at once (LOOK-BACK-UNSEEN),
// so the mark keeps what the line had counted. UXR-503 (target stability) is an e2e case in look-back-unseen.spec.ts.
// Red on recovery/main 6251f1ae (no mark). Synthetic only; the report is a stub; no database.
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: () => undefined, refresh: () => undefined }) }));
vi.mock("next/link", () => ({ default: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/features/handover/look-back-opened", async (orig) => ({
  ...(await orig<typeof import("@/features/handover/look-back-opened")>()),
  reportLookBackOpened: async () => true,
}));

import SinceLastSection from "@/app/(protected)/field/since-last-section";
import { UNSEEN_ENTRY_MARK, unseenMarks } from "@/features/handover/look-back-unseen";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const entry = (id: string, author: string) => ({
  id, kind: "observation", at: "2026-12-26T07:00:00Z", sourceVisitDate: null, sourceVisitStart: null, author,
  detail: { content: `Synthetische Beobachtung ${id}` }, missed: false,
});
const BLOCK = { rule: "last_visit", sinceDate: "2026-12-25", lookback: 7, entries: [entry("a", "member:2"), entry("b", "me"), entry("c", "member:3")] };

describe("unseenMarks (pure)", () => {
  it("adds what counts now and keeps what was marked", () => {
    expect([...unseenMarks(new Set(), ["a", "c"])]).toEqual(["a", "c"]);
    const m = new Set(["a"]);
    expect(unseenMarks(m, ["a"]), "unchanged set is the same object").toBe(m);
    expect([...unseenMarks(m, [])]).toEqual(["a"]);
  });
});

describe("LOOK-BACK-UNSEEN-F1 (UXR-504): counted entries carry a mark in the opened list", () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });

  it("after the start: «a» was on her screen at the start; «c» was not; opening marks «c» only and keeps the order", async () => {
    await act(async () => {
      root.render(createElement(SinceLastSection, {
        visitId: "v1", block: BLOCK, visitStatus: "started", onShown: () => undefined,
        known: { recorded: new Set<string>(), startedByHer: true, atStart: { state: "loaded" as const, seen: new Set(["a"]) } },
      }));
    });
    expect(host.querySelector('[data-testid="since-last-unseen"]')?.textContent).toContain("1 Eintrag");
    const details = host.querySelector("details")!;
    await act(async () => { details.open = true; details.dispatchEvent(new Event("toggle")); });
    for (let i = 0; i < 4; i++) await act(async () => { await Promise.resolve(); });
    const items = Array.from(host.querySelectorAll("li"));
    expect(items.map((li) => li.getAttribute("data-kind"))).toHaveLength(3);
    const marks = items.map((li) => li.querySelector('[data-testid="since-last-unseen-mark"]')?.textContent ?? null);
    expect(marks).toEqual([null, null, UNSEEN_ENTRY_MARK]);
    expect(host.querySelector('[data-testid="since-last-unseen"]'), "the count goes when she opens (as before)").toBeNull();
  });

  it("before the start: no mark (the start records what stood on her screen)", async () => {
    await act(async () => {
      root.render(createElement(SinceLastSection, { visitId: "v1", block: BLOCK, visitStatus: "planned", onShown: () => undefined }));
    });
    expect(host.querySelector('[data-testid="since-last-unseen-mark"]')).toBeNull();
  });
});
