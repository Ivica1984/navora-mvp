// @vitest-environment jsdom
// PROBE (do not merge): red reproduction of `tests/e2e/signal-read-limit.spec.ts:128` (red once in `ci` 50633985820,
// job 156238964854, on `8fabcb77`; root cause named UNKNOWN on #2877). Hypothesis tested here: the team's run-state
// line («Erneut laden») is SignalBanner's `after` slot, and SignalBanner renders that slot in different tree positions
// depending on its own signals read: as the second child of a Fragment while the read is current and empty, as a child
// of a single <section> while a notice («nicht aktualisiert») stands. When the banner's own 30 s read flips between the
// two, React unmounts the old <section> and mounts a new one: the focused «Erneut laden» button is replaced, focus falls
// to <body>, and an Enter pressed then does nothing (no retry read, no «erneut versucht» line) — the e2e snapshot.
// Synthetic only; no network (fetch is a stub), no database.
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: () => undefined, refresh: () => undefined }) }));
vi.mock("next/link", () => ({ default: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/features/signals/commands", () => ({ takeSignal: async () => ({ ok: true }) }));

import SignalBanner from "@/components/signals/SignalBanner";
import { SIGNAL_POLL_MS } from "@/features/signals/rules";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
let answer: "ok" | "fail" = "ok";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "setTimeout", "clearTimeout", "Date"] });
  vi.stubGlobal("fetch", vi.fn(async () => answer === "ok"
    ? new Response(JSON.stringify({ rows: [], readAt: Date.now() }), { status: 200, headers: { "Content-Type": "application/json" } })
    : new Response("", { status: 500 })));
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

async function bannerTick() {
  await act(async () => { await vi.advanceTimersByTimeAsync(SIGNAL_POLL_MS); });
  await act(async () => { await Promise.resolve(); });
}

describe("PROBE signal-retry-focus: «Erneut laden» of the run-state line keeps its element and focus when the banner's own read flips", () => {
  const after = createElement("button", { type: "button", "data-testid": "run-retry" }, "Erneut laden");
  const initial = { rows: [], unavailable: false, notCurrentOrgs: [], readAt: Date.now() };

  it("current+empty → not current: the focused button is the same element and still focused", async () => {
    await act(async () => { root.render(createElement(SignalBanner, { initial, after })); });
    const before = retryButton()!;
    before.focus();
    expect(document.activeElement).toBe(before);

    answer = "fail";
    await bannerTick(); // the banner's own read fails → «nicht aktualisiert» notice
    expect(host.querySelector('[data-testid="safety-signals-unavailable"], [data-testid="safety-signals-not-current"]'), "control: the notice stands").not.toBeNull();

    expect(retryButton(), "same element (not re-mounted)").toBe(before);
    expect(document.activeElement, "focus stays on «Erneut laden»").toBe(before);
  });

  it("not current → current+empty: the focused button is the same element and still focused", async () => {
    answer = "fail";
    await act(async () => { root.render(createElement(SignalBanner, { initial, after })); });
    await bannerTick();
    const before = retryButton()!;
    before.focus();
    expect(document.activeElement).toBe(before);

    answer = "ok";
    await bannerTick(); // the banner's own read is answered → empty marker branch
    expect(host.querySelector('[data-testid="safety-signals-empty"]'), "control: current and empty").not.toBeNull();

    expect(retryButton(), "same element (not re-mounted)").toBe(before);
    expect(document.activeElement, "focus stays on «Erneut laden»").toBe(before);
  });
});
