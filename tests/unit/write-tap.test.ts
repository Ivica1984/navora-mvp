import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LostWriteTapError, NO_ARGUMENT_ACTION_BODY, isServerActionPost, isWriteActionPost, tapWrite, type RequestLike } from "../e2e/support/write-tap";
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
const req = (method: string, headers: Record<string, string> = {}, body: string | null = null): RequestLike => ({
  method: () => method, url: () => "http://app.test/team", headers: () => headers, postData: () => body,
});
const action = req("POST", { "next-action": "abc123" }, '[{"caseId":"c1","idempotencyKey":"k1"}]');
// pollSignals() / pollSignalRunState(): server actions without arguments, every 30 s on /team and /field.
const poll = req("POST", { "next-action": "poll99" }, "[]");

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

  it("F3-R1: a 30-second poll (server action without arguments) never stands in for a lost write tap", async () => {
    const page = fakePage();
    const got = tapWrite(page, { click: async () => { setTimeout(() => page.emit(poll), 10); } }, "take case", { withinMs: 80 });
    await expect(got).rejects.toBeInstanceOf(LostWriteTapError);
  });

  it("F3-R1: a poll leaving during the click is skipped; the write after it is returned", async () => {
    const page = fakePage();
    const got = tapWrite(page, { click: async () => { page.emit(poll); setTimeout(() => page.emit(action), 20); } }, "take case", { withinMs: 500 });
    await expect(got).resolves.toBe(action);
  });

  it("recognises a server action POST by its next-action header only", () => {
    expect(isServerActionPost(action)).toBe(true);
    expect(isServerActionPost(req("POST"))).toBe(false);
    expect(isServerActionPost(req("GET", { "next-action": "abc" }))).toBe(false);
  });

  it("a write is a server action POST with arguments; a poll without arguments is not", () => {
    expect(isWriteActionPost(action)).toBe(true);
    expect(isWriteActionPost(poll)).toBe(false);
    expect(isWriteActionPost(req("POST", { "next-action": "abc" }, "multipart body"))).toBe(true);
  });

  it("pins the installed Next.js encoding: a server action without arguments sends the body «[]», with an object not", async () => {
    // Both bundlers' client encoders as shipped with the installed Next.js (production build uses one of them).
    for (const mod of ["next/dist/compiled/react-server-dom-webpack/client.edge", "next/dist/compiled/react-server-dom-turbopack/client.edge"]) {
      const { encodeReply } = (await import(mod)) as { encodeReply: (v: unknown[]) => Promise<unknown> };
      expect(await encodeReply([]), mod).toBe(NO_ARGUMENT_ACTION_BODY);
      expect(await encodeReply([{ caseId: "c1", idempotencyKey: "k1" }]), mod).not.toBe(NO_ARGUMENT_ACTION_BODY);
    }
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
