// @vitest-environment jsdom
// SIGNAL-RETRY-FOCUS (brief docs/agents/briefs/SIGNAL-RETRY-FOCUS.md, ADR-286). The team's run-state line («Erneut
// laden») is SignalBanner's `after` slot. Before the fix SignalBanner rendered that slot in three different tree
// positions depending on its own signals read:
//   (A) no signals, read current      → Fragment [hidden empty marker, <section>{after}</section>]
//   (B) no signals, a notice stands   → <section>{noticeLine}{after}</section> (after = 2nd child)
//   (C) open or taken signals listed  → <section aria-live>{notice}{open}{taken}{error}{after}</section> (5th child)
// so every change between them re-mounted the slot: the focused button was replaced and focus fell to <body> (red on
// probe #2881, head 76d89d53: 6 of 6 changes; the red e2e signal-read-limit.spec.ts:128 on 8fabcb77). This file checks
// all six changes, each reached through the banner's own 30 s read only, plus what must stay as it was (the empty
// marker, the section only where it stood, aria-live only while signals are listed, the screen order).
// (C)→(B) is reached by a successful read that brings only a state row of an organisation whose evaluation failed
// (SIG-RUN-ISOLATE-F1 «partial» notice, no signal rows): a failed read never empties the cards (S-1).
// The DOM comes from jsdom for this file only (`@vitest-environment` above); every other unit file runs in node.
// Synthetic only; no network (fetch is a stub), no database.
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: () => undefined, refresh: () => undefined }) }));
vi.mock("next/link", () => ({ default: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/features/signals/commands", () => ({ takeSignal: async () => ({ ok: true }) }));

import SignalBanner from "@/components/signals/SignalBanner";
import { SIGNAL_POLL_MS, type SignalRow } from "@/features/signals/rules";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Synthetic rows (no real person, no real organisation).
const SIGNAL: SignalRow = {
  signal_id: "00000000-0000-4000-8000-0000000000a1",
  signal_kind: "visit_overdue",
  visit_id: "00000000-0000-4000-8000-0000000000b1",
  visit_date: "2026-10-26",
  time_start: "21:00:00",
  team_name: "Testteam Nord",
  reason: "",
  delivered_at: "2026-10-26T20:05:00Z",
  taken_by_me: false,
  taken_by_name: null,
  taken_at: null,
  organization_id: "00000000-0000-4000-8000-0000000000c1",
} as SignalRow;
const STATE_ROW_ONLY = [{ signal_id: null, organization_id: "00000000-0000-4000-8000-0000000000c1" }] as unknown as SignalRow[];

type Answer = { rows: SignalRow[] } | "fail";
const ANSWER: Record<"A" | "B" | "C" | "B-partial", Answer> = {
  A: { rows: [] },
  B: "fail",
  "B-partial": { rows: STATE_ROW_ONLY },
  C: { rows: [SIGNAL] },
};

let host: HTMLDivElement;
let root: Root;
let answer: Answer = { rows: [] };

beforeEach(() => {
  answer = { rows: [] };
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "setTimeout", "clearTimeout", "Date"] });
  vi.stubGlobal("fetch", vi.fn(async () => answer === "fail"
    ? new Response("", { status: 500 })
    : new Response(JSON.stringify({ rows: answer.rows, readAt: Date.now() }), { status: 200, headers: { "Content-Type": "application/json" } })));
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const retryButton = () => host.querySelector<HTMLButtonElement>('[data-testid="run-retry"]');

async function bannerTick(next: Answer) {
  answer = next;
  await act(async () => { await vi.advanceTimersByTimeAsync(SIGNAL_POLL_MS); });
  await act(async () => { await Promise.resolve(); });
}

/** Which of the three shapes is on screen (control: the change really happened). */
function shape(): "A" | "B" | "C" {
  if (host.querySelector('[data-testid="safety-signal"], [data-testid="safety-signal-taken"]')) return "C";
  if (host.querySelector('[data-testid="safety-signals-unavailable"], [data-testid="safety-signals-not-current"]')) return "B";
  if (host.querySelector('[data-testid="safety-signals-empty"]')) return "A";
  throw new Error("unknown banner shape");
}

const CHANGES: Array<{ from: keyof typeof ANSWER; to: keyof typeof ANSWER }> = [
  { from: "A", to: "B" },
  { from: "B", to: "A" },
  { from: "A", to: "C" },
  { from: "C", to: "A" },
  { from: "B", to: "C" },
  { from: "C", to: "B-partial" },
];

describe("SIGNAL-RETRY-FOCUS: «Erneut laden» of the run-state line keeps its element and focus when the banner's own state changes", () => {
  const after = createElement("button", { type: "button", "data-testid": "run-retry" }, "Erneut laden");
  const initial = { rows: [], unavailable: false, notCurrentOrgs: [], readAt: Date.now() };

  it.each(CHANGES)("$from → $to: the focused button is the same element and still focused", async ({ from, to }) => {
    await act(async () => { root.render(createElement(SignalBanner, { initial, after })); });
    if (from !== "A") await bannerTick(ANSWER[from]);
    expect(shape(), "control: start shape").toBe(from.slice(0, 1));
    const before = retryButton()!;
    before.focus();
    expect(document.activeElement).toBe(before);

    await bannerTick(ANSWER[to]); // only the banner's own read changes
    expect(shape(), "control: the change happened").toBe(to.slice(0, 1));

    expect(retryButton(), "same element (not re-mounted)").toBe(before);
    expect(document.activeElement, "focus stays on «Erneut laden»").toBe(before);
  });

  it("control: within (C) a notice coming and going does not move the slot (green on the base)", async () => {
    await act(async () => { root.render(createElement(SignalBanner, { initial, after })); });
    await bannerTick(ANSWER.C);
    const before = retryButton()!;
    before.focus();
    await bannerTick("fail"); // cards stay, stale notice appears; slot stays the 5th child
    expect(shape()).toBe("C");
    expect(host.querySelector('[data-testid="safety-signals-unavailable"]')).not.toBeNull();
    expect(retryButton()).toBe(before);
    expect(document.activeElement).toBe(before);
  });

  it("(A)→(C): the section that stood for the slot becomes the live region (aria-live polite only while signals are listed)", async () => {
    await act(async () => { root.render(createElement(SignalBanner, { initial, after })); });
    const section = () => host.querySelector('[data-testid="safety-signals"]');
    expect(section()!.getAttribute("aria-live")).toBeNull();
    await bannerTick(ANSWER.C);
    expect(section()!.getAttribute("aria-live")).toBe("polite");
    await bannerTick(ANSWER.A);
    expect(section()!.getAttribute("aria-live")).toBeNull();
  });

  it("screen order unchanged: notice, open list, taken list, run line (slot last)", async () => {
    await act(async () => { root.render(createElement(SignalBanner, { initial, after })); });
    await bannerTick(ANSWER.C);
    await bannerTick("fail"); // cards stay, the S-1 line stands above them
    const kids = Array.from(host.querySelector('[data-testid="safety-signals"]')!.children);
    expect(kids.map((k) => k.getAttribute("data-testid") ?? k.tagName.toLowerCase())).toEqual([
      "safety-signals-unavailable",
      "ol",
      "run-retry",
    ]);
  });
});

describe("SIGNAL-RETRY-FOCUS regression: without an `after` slot (/field, /operations) the page shows what it showed", () => {
  const initial = { rows: [], unavailable: false, notCurrentOrgs: [], readAt: Date.now() };

  it("current and empty: only the hidden empty marker, no section", async () => {
    await act(async () => { root.render(createElement(SignalBanner, { initial })); });
    expect(host.querySelectorAll('[data-testid="safety-signals-empty"]')).toHaveLength(1);
    expect(host.querySelector('[data-testid="safety-signals"]')).toBeNull();
  });

  it("current and empty with a slot: the hidden empty marker before the section that holds the slot", async () => {
    const after = createElement("button", { type: "button", "data-testid": "run-retry" }, "Erneut laden");
    await act(async () => { root.render(createElement(SignalBanner, { initial, after })); });
    const kids = Array.from(host.children);
    expect(kids.map((k) => k.getAttribute("data-testid"))).toEqual(["safety-signals-empty", "safety-signals"]);
  });

  it("a failed read: the section with the S-1 line, no empty marker, not a live region", async () => {
    await act(async () => { root.render(createElement(SignalBanner, { initial })); });
    await bannerTick("fail");
    expect(host.querySelector('[data-testid="safety-signals-empty"]')).toBeNull();
    const section = host.querySelector('[data-testid="safety-signals"]')!;
    expect(section.querySelector('[data-testid="safety-signals-unavailable"]')).not.toBeNull();
    expect(section.getAttribute("aria-live")).toBeNull();
  });

  it("signals listed: the live region with the card, no empty marker; back to the marker alone when they are gone", async () => {
    await act(async () => { root.render(createElement(SignalBanner, { initial })); });
    await bannerTick(ANSWER.C);
    expect(host.querySelector('[data-testid="safety-signals-empty"]')).toBeNull();
    expect(host.querySelector('[data-testid="safety-signals"]')!.getAttribute("aria-live")).toBe("polite");
    expect(host.querySelectorAll('[data-testid="safety-signal"]')).toHaveLength(1);
    await bannerTick(ANSWER.A);
    expect(host.querySelector('[data-testid="safety-signals"]')).toBeNull();
    expect(host.querySelectorAll('[data-testid="safety-signals-empty"]')).toHaveLength(1);
  });
});
