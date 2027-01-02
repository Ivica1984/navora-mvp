// AUT-458 (`aia` pre-gate read on #3012, review 237; `eng` review finding 1): `askJson` runs in the browser. Without
// `AbortSignal.any` (before Safari/iOS 17.4, Firefox 124, Chrome 116) it must still answer normally, still give up at
// ASK_JSON_LIMIT_MS and still end at once on the caller's abort. Red on a44cbc23: the call threw a TypeError inside the
// `try` and every question answered null. Synthetic only; fetch is a stub.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ASK_JSON_LIMIT_MS, SIGNED_OUT, askJson } from "@/lib/http/ask-json";

const original = Object.getOwnPropertyDescriptor(AbortSignal, "any");

beforeEach(() => {
  vi.useFakeTimers();
  // An older carer phone: no AbortSignal.any.
  delete (AbortSignal as unknown as { any?: unknown }).any;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  if (original) Object.defineProperty(AbortSignal, "any", original);
});

function stalled() {
  const seen: AbortSignal[] = [];
  vi.stubGlobal("fetch", vi.fn((_p: string, init: RequestInit) => new Promise((_ok, fail) => {
    seen.push(init.signal!);
    // As a real fetch: a signal aborted before the call rejects at once.
    if (init.signal!.aborted) return fail(new DOMException("aborted", "AbortError"));
    init.signal!.addEventListener("abort", () => fail(new DOMException("aborted", "AbortError")));
  })));
  return seen;
}

describe("AUT-458: askJson without AbortSignal.any", () => {
  it("the stub really removed AbortSignal.any", () => {
    expect((AbortSignal as unknown as { any?: unknown }).any).toBeUndefined();
  });

  it("a plain answer is returned, not null", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ rows: [], readAt: 1 }), { status: 200 })));
    expect(await askJson("/api/signals/mine", {}, new AbortController().signal)).toEqual({ rows: [], readAt: 1 });
  });

  it("a 401 is still SIGNED_OUT", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 401 })));
    expect(await askJson("/api/signals/mine", {}, new AbortController().signal)).toBe(SIGNED_OUT);
  });

  it("the limit still gives the question up and aborts the request", async () => {
    const seen = stalled();
    let settled: unknown = "open";
    void askJson("/api/visits/move-leaves", { visitId: "v1" }, new AbortController().signal).then((a) => { settled = a; });
    await vi.advanceTimersByTimeAsync(ASK_JSON_LIMIT_MS - 1);
    expect(settled).toBe("open");
    await vi.advanceTimersByTimeAsync(1);
    expect(settled).toBeNull();
    expect(seen[0]!.aborted).toBe(true);
  });

  it("the caller's abort still ends it at once, also when it was aborted before the call", async () => {
    const seen = stalled();
    const caller = new AbortController();
    let settled: unknown = "open";
    void askJson("/api/signals/mine", {}, caller.signal).then((a) => { settled = a; });
    caller.abort();
    await vi.advanceTimersByTimeAsync(0);
    expect(settled).toBeNull();
    expect(seen[0]!.aborted).toBe(true);

    const early = new AbortController();
    early.abort();
    let settled2: unknown = "open";
    void askJson("/api/signals/mine", {}, early.signal).then((a) => { settled2 = a; });
    await vi.advanceTimersByTimeAsync(0);
    expect(settled2).toBeNull();
  });

  it("no timer and no abort listener is left after an answer", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 200 })));
    const caller = new AbortController();
    const remove = vi.spyOn(caller.signal, "removeEventListener");
    await askJson("/api/signals/mine", {}, caller.signal);
    expect(vi.getTimerCount()).toBe(0);
    expect(remove).toHaveBeenCalledWith("abort", expect.any(Function));
  });
});
