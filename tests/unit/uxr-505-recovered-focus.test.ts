// @vitest-environment jsdom
// UXR-505 (brief docs/agents/briefs/UXR-505.md, approved by po 2026-12-21 16:39 with K1 to K4). When the S-1 notice line
// («nicht geladen», «nicht aktualisiert» or «nicht vollständig geprüft», each with «Erneut laden») goes away while her
// focus is inside it, the focus must not fall to <body>: it goes to a short status line in the place of the notice
// («Sicherheitssignale wieder aktuell.», words PROPOSED, cra confirms), shown until the focus leaves it or a notice comes
// back. Both ways the line goes are covered: her own «Erneut laden» succeeds (a), and the banner's own 30 s read recovers
// while her focus is on the button she has not pressed (b). Nothing moves when her focus was elsewhere (c); a failed
// retry (d), a change between notice kinds (e) and the `after` slot of /team (f) keep their elements as before.
// Red on recovery/main a915cc94 for (a), (b) and the status line cases; (c) to (f) green before and after.
// The DOM comes from jsdom for this file only (ADR-286). Synthetic only; no network (fetch is a stub), no database.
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

describe("UXR-505: the notice line goes while her focus is in it → focus on the status line, not <body>", () => {
  it("(a) her «Erneut laden» succeeds: the notice goes, focus lands on «Sicherheitssignale wieder aktuell.»", async () => {
    await staleWithFocus();
    await pressRetry(CURRENT_EMPTY);
    expect(notice(), "control: the notice went").toBeNull();
    expect(document.activeElement, "not <body>").not.toBe(document.body);
    expect(againLine(), "the status line stands in the place of the notice").not.toBeNull();
    expect(document.activeElement).toBe(againLine());
    expect(againLine()!.getAttribute("role")).toBe("status");
    expect(againLine()!.getAttribute("tabindex")).toBe("-1");
    expect(againLine()!.textContent).toBe(SIGNALS_CURRENT_AGAIN_TEXT);
  });

  it("(b) the 30 s read recovers while her focus is on «Erneut laden» (not pressed): same target", async () => {
    await staleWithFocus();
    await bannerTick(CURRENT_EMPTY);
    expect(notice(), "control: the notice went").toBeNull();
    expect(document.activeElement, "not <body>").not.toBe(document.body);
    expect(document.activeElement).toBe(againLine());
  });

  it("(a) with signals listed: the line stands first in the section, above the cards, and says nothing about «no signals»", async () => {
    await staleWithFocus(undefined, CURRENT_LISTED);
    await pressRetry(CURRENT_LISTED);
    expect(document.activeElement).toBe(againLine());
    const kids = Array.from(host.querySelector('[data-testid="safety-signals"]')!.children);
    expect(kids.map((k) => k.getAttribute("data-testid") ?? k.tagName.toLowerCase())).toEqual(["safety-signals-current-again", "ol"]);
    expect(SIGNALS_CURRENT_AGAIN_TEXT).not.toMatch(/keine/i);
  });

  it("(a) from «nicht geladen» (no read yet) and from «nicht vollständig geprüft»: same target", async () => {
    await render(unavailable);
    expect(notice()!.getAttribute("data-status")).toBe("unavailable");
    noticeRetry()!.focus();
    await pressRetry(CURRENT_EMPTY);
    expect(document.activeElement).toBe(againLine());

    act(() => root.unmount());
    root = createRoot(host);
    await render(current);
    await bannerTick(PARTIAL);
    expect(notice()!.getAttribute("data-status")).toBe("partial");
    noticeRetry()!.focus();
    await bannerTick(CURRENT_EMPTY);
    expect(document.activeElement).toBe(againLine());
  });

  it("the status line goes when her focus leaves it; /field without signals then shows what it showed (marker, no section)", async () => {
    await staleWithFocus();
    await bannerTick(CURRENT_EMPTY);
    expect(document.activeElement).toBe(againLine());
    expect(host.querySelectorAll('[data-testid="safety-signals-empty"]'), "the empty marker stays as today").toHaveLength(1);
    await act(async () => { elsewhere.focus(); });
    expect(againLine()).toBeNull();
    expect(host.querySelector('[data-testid="safety-signals"]'), "section absent again").toBeNull();
    expect(document.activeElement).toBe(elsewhere);
  });

  it("the status line stays through a further current read while it has the focus, and gives way to a new notice", async () => {
    await staleWithFocus();
    await bannerTick(CURRENT_EMPTY);
    const line = againLine()!;
    await bannerTick(CURRENT_EMPTY); // nothing changed: the line and her focus stay
    expect(againLine()).toBe(line);
    expect(document.activeElement).toBe(line);
    await bannerTick("fail"); // the notice comes back in the same place
    expect(againLine()).toBeNull();
    expect(notice()).not.toBeNull();
  });
});

describe("UXR-505 regression: nothing is taken from her where the focus was not in the line, and old behaviour stays", () => {
  it("(c) focus moved elsewhere before the answer: focus stays there, no status line", async () => {
    await staleWithFocus();
    elsewhere.focus();
    await bannerTick(CURRENT_EMPTY);
    expect(notice()).toBeNull();
    expect(document.activeElement).toBe(elsewhere);
    expect(againLine()).toBeNull();
  });

  it("(c') no focus anywhere in the banner: the notice goes as before, no status line, /field shows only the marker", async () => {
    await render(current);
    await bannerTick("fail");
    await bannerTick(CURRENT_EMPTY);
    expect(againLine()).toBeNull();
    expect(host.querySelector('[data-testid="safety-signals"]')).toBeNull();
  });

  it("(d) a failed retry keeps the line, the same button element and the focus", async () => {
    await staleWithFocus();
    const before = noticeRetry()!;
    await pressRetry("fail");
    expect(noticeRetry()).toBe(before);
    expect(document.activeElement).toBe(before);
    expect(againLine()).toBeNull();
  });

  it("(e) «nicht geladen» → «nicht vollständig geprüft» → «nicht aktualisiert»: the same button element keeps the focus", async () => {
    await render(unavailable);
    const before = noticeRetry()!;
    before.focus();
    await bannerTick(PARTIAL);
    expect(notice()!.getAttribute("data-status")).toBe("partial");
    expect(noticeRetry()).toBe(before);
    await bannerTick("fail");
    expect(notice()!.getAttribute("data-status")).toBe("stale");
    expect(noticeRetry()).toBe(before);
    expect(document.activeElement).toBe(before);
    expect(againLine()).toBeNull();
  });

  it("(f) /team: the `after` slot keeps its element through (a), and keeps her focus when the focus was on it", async () => {
    const after = createElement("button", { type: "button", "data-testid": "run-retry" }, "Erneut laden");
    await staleWithFocus(after);
    const slot = runRetry()!;
    await pressRetry(CURRENT_EMPTY);
    expect(document.activeElement).toBe(againLine());
    expect(runRetry(), "the slot is not re-mounted").toBe(slot);
    const kids = Array.from(host.querySelector('[data-testid="safety-signals"]')!.children);
    expect(kids.map((k) => k.getAttribute("data-testid") ?? k.tagName.toLowerCase())).toEqual(["safety-signals-current-again", "run-retry"]);

    // The focus on the run line's own «Erneut laden» while the banner's notice goes: it stays there (SIGNAL-RETRY-FOCUS).
    slot.focus();
    await bannerTick("fail");
    expect(runRetry()).toBe(slot);
    await bannerTick(CURRENT_EMPTY);
    expect(runRetry()).toBe(slot);
    expect(document.activeElement).toBe(slot);
    expect(againLine()).toBeNull();
  });
});
