// @vitest-environment jsdom
// PROBE (do not merge): red reproduction of `tests/e2e/signal-read-limit.spec.ts:128` (red once in `ci` 50633985820,
// job 156238964854, on `8fabcb77`; root cause named UNKNOWN on #2877). The team's run-state line («Erneut laden») is
// SignalBanner's `after` slot, and SignalBanner renders that slot in three different tree positions depending on its
// own signals read:
//   (A) no signals, read current      → Fragment [hidden empty marker, <section>{after}</section>]
//   (B) no signals, a notice stands   → <section>{noticeLine}{after}</section> (after = 2nd child)
//   (C) open or taken signals listed  → <section aria-live>{notice}{open}{taken}{error}{after}</section> (5th child)
// Every change between (A), (B) and (C) unmounts the slot and mounts it anew: the focused «Erneut laden» button is
// replaced, focus falls to <body>, and an Enter pressed then does nothing — the e2e snapshot. This file checks all six
// changes as named in the SIGNAL-RETRY-FOCUS contract draft (docs/engineering/contract-drafts/SIGNAL-RETRY-FOCUS.md on
// #2884), each reached through the banner's own 30 s read only. (C)→(B) is reached by a successful read that brings
// only a state row of an organisation whose evaluation failed (SIG-RUN-ISOLATE-F1 «partial» notice, no signal rows):
// a failed read never empties the cards (S-1), so it cannot reach (B) from (C).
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

describe("PROBE signal-retry-focus: «Erneut laden» of the run-state line keeps its element and focus when the banner's own state changes", () => {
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
});
