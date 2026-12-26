// @vitest-environment jsdom
// TEAM-FOLLOWUPS (founder order #3011, contract docs/engineering/contract-drafts/TEAM-FOLLOWUPS.md):
// SIGNAL-AGAIN-STYLE (UXR-509): the «wieder aktuell» line inside the safety area is neutral, never the green success style.
// UXR-498: a second failed «Erneut laden» in the same minute (same hh:mm text) is a new node, so the live region announces
// it again, on the S-1 banner and on the /team run line. Red on recovery/main 6251f1ae (emerald class; same node).
// Harness copied from uxr-505-recovered-focus.test.ts. Synthetic only; fetch is a stub; no database.
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: () => undefined, refresh: () => undefined }) }));
vi.mock("next/link", () => ({ default: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/features/signals/commands", () => ({ takeSignal: async () => ({ ok: true }) }));

import SignalBanner from "@/components/signals/SignalBanner";
import { SIGNALS_CURRENT_AGAIN_TEXT } from "@/features/signals/banner-state";
import { SIGNAL_POLL_MS, type SignalRow } from "@/features/signals/rules";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Synthetic rows (no real person, no real organisation).
const SIGNAL: SignalRow = {
  signal_id: "00000000-0000-4000-8000-0000000005a1",
  signal_kind: "visit_overdue",
  visit_id: "00000000-0000-4000-8000-0000000005b1",
  visit_date: "2026-10-26",
  time_start: "21:00:00",
  team_name: "Testteam Nord",
  reason: "",
  delivered_at: "2026-10-26T20:05:00Z",
  taken_by_me: false,
  taken_by_name: null,
  taken_at: null,
  organization_id: "00000000-0000-4000-8000-0000000005c1",
} as SignalRow;
const STATE_ROW_ONLY = [{ signal_id: null, organization_id: "00000000-0000-4000-8000-0000000005c1" }] as unknown as SignalRow[];

type Answer = { rows: SignalRow[] } | "fail";
const CURRENT_EMPTY: Answer = { rows: [] };
const CURRENT_LISTED: Answer = { rows: [SIGNAL] };
const PARTIAL: Answer = { rows: STATE_ROW_ONLY };

let host: HTMLDivElement;
let elsewhere: HTMLButtonElement;
let root: Root;
let answer: Answer = CURRENT_EMPTY;

beforeEach(() => {
  answer = CURRENT_EMPTY;
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "setTimeout", "clearTimeout", "Date"] });
  vi.stubGlobal("fetch", vi.fn(async () => answer === "fail"
    ? new Response("", { status: 500 })
    : new Response(JSON.stringify({ rows: answer.rows, readAt: Date.now() }), { status: 200, headers: { "Content-Type": "application/json" } })));
  host = document.createElement("div");
  document.body.appendChild(host);
  elsewhere = document.createElement("button"); // another control of the page, outside the banner
  elsewhere.textContent = "Anderer Knopf";
  document.body.appendChild(elsewhere);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  elsewhere.remove();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const current = { rows: [], unavailable: false, notCurrentOrgs: [], readAt: Date.now() };
const unavailable = { rows: [], unavailable: true, notCurrentOrgs: [] };

const notice = () => host.querySelector<HTMLElement>('[data-testid="safety-signals-unavailable"], [data-testid="safety-signals-not-current"]');
const noticeRetry = () => notice()?.querySelector<HTMLButtonElement>("button") ?? null;
const againLine = () => host.querySelector<HTMLElement>('[data-testid="safety-signals-current-again"]');
const runRetry = () => host.querySelector<HTMLButtonElement>('[data-testid="run-retry"]');

async function settle() {
  await act(async () => { await Promise.resolve(); });
  await act(async () => { await Promise.resolve(); });
}

/** One 30 s tick of the banner's own read, answered with `next`. */
async function bannerTick(next: Answer) {
  answer = next;
  await act(async () => { await vi.advanceTimersByTimeAsync(SIGNAL_POLL_MS); });
  await settle();
}

/** Her «Erneut laden» (keyboard Enter on the focused button is a click), answered with `next`. */
async function pressRetry(next: Answer) {
  answer = next;
  await act(async () => { noticeRetry()!.click(); });
  await settle();
}

async function render(initial: typeof current | typeof unavailable, after?: ReactNode) {
  await act(async () => { root.render(createElement(SignalBanner, { initial, after })); });
}

/** Start: current, then one failed tick → the stale notice with its «Erneut laden» focused. */
async function staleWithFocus(after?: ReactNode, first: Answer = CURRENT_EMPTY) {
  await render(current, after);
  if (first !== CURRENT_EMPTY) await bannerTick(first);
  await bannerTick("fail");
  expect(notice(), "control: the notice stands").not.toBeNull();
  noticeRetry()!.focus();
  expect(document.activeElement, "control: focus on «Erneut laden»").toBe(noticeRetry());
}

import { AGAIN_LINE_CLASS } from "@/features/signals/banner-state";
import { SignalRunLineView } from "@/components/signals/SignalRunLine";

describe("SIGNAL-AGAIN-STYLE (UXR-509): the «wieder aktuell» line is neutral", () => {
  it("the line has the neutral class: no emerald/green colour, a visible focus outline", async () => {
    await staleWithFocus();
    await pressRetry(CURRENT_EMPTY);
    const line = againLine()!;
    expect(line).not.toBeNull();
    expect(line.className).toBe(AGAIN_LINE_CLASS);
    expect(line.className).not.toMatch(/emerald|green/);
    expect(line.className).toMatch(/border-stone-500/);
    expect(line.className).toMatch(/text-secondary/);
    expect(line.className).toMatch(/focus:outline-2/);
    expect(line.getAttribute("role"), "role and focus target unchanged (UXR-505)").toBe("status");
    expect(document.activeElement).toBe(line);
  });
});

describe("UXR-498: a second failed retry in the same minute is announced again", () => {
  it("S-1 banner: the «Erneut laden fehlgeschlagen» line is a new node after the second failure, same text", async () => {
    await staleWithFocus();
    await pressRetry("fail");
    const first = host.querySelector('[data-testid="safety-signals-retry-failed"]');
    expect(first, "control: the failed line stands").not.toBeNull();
    const text = first!.textContent;
    await act(async () => { await vi.advanceTimersByTimeAsync(5_000); }); // same minute (fake Date)
    await pressRetry("fail");
    const second = host.querySelector('[data-testid="safety-signals-retry-failed"]');
    expect(second).not.toBeNull();
    expect(second!.textContent, "control: the hh:mm text is the same").toBe(text);
    expect(second, "a new node, so the alert region announces it again").not.toBe(first);
  });

  it("/team run line: the failed line is a new node per failure, same text", async () => {
    const line = { kind: "unknown" as const, text: "Status unbekannt.", consequence: null };
    const view = (at: number) => createElement(SignalRunLineView, {
      line, onRetry: () => undefined, retrying: false, retryFailed: "Erneut laden um 07:12 fehlgeschlagen.", retryFailedAt: at,
    });
    await act(async () => { root.render(view(1_000)); });
    const first = host.querySelector('[data-testid="signal-run-line-retry-failed"]');
    expect(first).not.toBeNull();
    await act(async () => { root.render(view(6_000)); });
    const second = host.querySelector('[data-testid="signal-run-line-retry-failed"]');
    expect(second!.textContent).toBe(first!.textContent);
    expect(second).not.toBe(first);
  });
});
