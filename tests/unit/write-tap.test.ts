import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LostWriteTapError, isServerActionPost, tapWrite, type RequestLike } from "../e2e/support/write-tap";
import { useHydrated } from "@/lib/ui/use-hydrated";

// TEAM-1-F3: F3-3 (harness fails at once on a lost write tap) and F3-2 (A) (server HTML renders the button disabled).

type Listener = (r: RequestLike) => void;
function fakePage() {
  const listeners = new Set<Listener>();
  return {
    on: (_e: "request", l: Listener) => listeners.add(l),
    off: (_e: "request", l: Listener) => listeners.delete(l),
    emit: (r: RequestLike) => listeners.forEach((l) => l(r)),
    count: () => listeners.size,
  };
}
const req = (method: string, headers: Record<string, string> = {}): RequestLike => ({ method: () => method, url: () => "http://app.test/team", headers: () => headers });
const action = req("POST", { "next-action": "abc123" });

describe("tapWrite (F3-3)", () => {
  it("returns the server action POST that leaves after the click", async () => {
    const page = fakePage();
    const got = tapWrite(page, { click: async () => { setTimeout(() => page.emit(action), 20); } }, "take case", { withinMs: 500 });
    await expect(got).resolves.toBe(action);
    expect(page.count()).toBe(0);
  });

  it("counts a request that leaves while the click is still being dispatched", async () => {
    const page = fakePage();
    await expect(tapWrite(page, { click: async () => page.emit(action) }, "take case", { withinMs: 50 })).resolves.toBe(action);
  });

  it("fails at once with its own message when the click sends no request", async () => {
    const page = fakePage();
    const started = Date.now();
    const got = tapWrite(page, { click: async () => { page.emit(req("GET")); page.emit(req("POST")); } }, "take case", { withinMs: 80 });
    await expect(got).rejects.toBeInstanceOf(LostWriteTapError);
    await expect(got).rejects.toThrow("write tap lost: «take case» sent no request within 80 ms after the click (TEAM-1-F3, F3-3)");
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(page.count()).toBe(0);
  });

  it("starts the bound only when the click has returned (a button disabled until hydration may delay the click)", async () => {
    const page = fakePage();
    const slowClick = { click: () => new Promise<void>((r) => setTimeout(() => { r(); setTimeout(() => page.emit(action), 30); }, 120)) };
    await expect(tapWrite(page, slowClick, "take case", { withinMs: 100 })).resolves.toBe(action);
  });

  it("accepts a custom write predicate (staging-smoke: any POST to the app origin)", async () => {
    const page = fakePage();
    const nativePost = req("POST");
    const got = tapWrite(page, { click: async () => page.emit(nativePost) }, "x", { withinMs: 50, isWrite: (r) => r.method() === "POST" });
    await expect(got).resolves.toBe(nativePost);
  });

  it("recognises a server action POST by its next-action header only", () => {
    expect(isServerActionPost(action)).toBe(true);
    expect(isServerActionPost(req("POST"))).toBe(false);
    expect(isServerActionPost(req("GET", { "next-action": "abc" }))).toBe(false);
  });
});

describe("useHydrated (F3-2 (A))", () => {
  it("is false in the server render, so a write button is disabled in the HTML before hydration", () => {
    function Probe() {
      const hydrated = useHydrated();
      return createElement("button", { type: "button", disabled: !hydrated }, "Fall übernehmen");
    }
    const html = renderToString(createElement(Probe));
    expect(html).toContain("disabled");
    expect(html).toContain("Fall übernehmen");
  });
});
