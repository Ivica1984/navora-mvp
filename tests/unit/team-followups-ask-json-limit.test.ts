// TEAM-FOLLOWUPS (founder order #3011): ASK-JSON-LIMIT (C4 of SIGNAL-READ-LIMIT). Every JSON question of a page gives up
// after ASK_JSON_LIMIT_MS and answers null (no answer), also when its caller never aborts. Before: a question without an
// answer waited without limit unless its caller had its own rule. Red on recovery/main 6251f1ae (no limit; the promise
// stays open). Synthetic only; fetch is a stub that never answers until aborted.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ASK_JSON_LIMIT_MS, SIGNED_OUT, askJson } from "@/lib/http/ask-json";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

/** A fetch that answers only by rejecting when its signal aborts (a stalled server). */
function stalled() {
  const seen: AbortSignal[] = [];
  vi.stubGlobal("fetch", vi.fn((_p: string, init: RequestInit) => new Promise((_ok, fail) => {
    seen.push(init.signal!);
    init.signal!.addEventListener("abort", () => fail(new DOMException("aborted", "AbortError")));
  })));
  return seen;
}

describe("ASK-JSON-LIMIT", () => {
  it("the limit is one signal interval (30 s)", () => expect(ASK_JSON_LIMIT_MS).toBe(30_000));

  it("a question without an answer is given up at the limit and answers null, though its caller never aborts", async () => {
    const seen = stalled();
    let settled: unknown = "open";
    void askJson("/api/visits/move-leaves", { visitId: "v1" }, new AbortController().signal).then((a) => { settled = a; });
    await vi.advanceTimersByTimeAsync(ASK_JSON_LIMIT_MS - 1);
    expect(settled, "still open just before the limit").toBe("open");
    await vi.advanceTimersByTimeAsync(1);
    expect(settled).toBeNull();
    expect(seen[0]!.aborted, "the request itself is aborted, not only ignored").toBe(true);
  });

  it("the caller's own abort still ends it at once (SIGNAL-READ-LIMIT's tick unchanged)", async () => {
    stalled();
    const caller = new AbortController();
    let settled: unknown = "open";
    void askJson("/api/signals/mine", {}, caller.signal).then((a) => { settled = a; });
    caller.abort();
    await vi.advanceTimersByTimeAsync(0);
    expect(settled).toBeNull();
  });

  it("answers within the limit are unchanged: rows, and a 401 as SIGNED_OUT", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ rows: [], readAt: 1 }), { status: 200 })));
    expect(await askJson("/api/signals/mine", {}, new AbortController().signal)).toEqual({ rows: [], readAt: 1 });
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 401 })));
    expect(await askJson("/api/signals/mine", {}, new AbortController().signal)).toBe(SIGNED_OUT);
  });

  it("no timer is left after an answer", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 200 })));
    await askJson("/api/signals/mine", {}, new AbortController().signal);
    expect(vi.getTimerCount()).toBe(0);
  });
});
