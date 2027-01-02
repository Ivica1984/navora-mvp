import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createReadRetryFetch, QUICK_LOSS_MS, REPEAT_PAUSE_MS, REPEAT_WINDOW_MS } from "@/lib/supabase/read-retry";

// READ-RETRY: how long a page can wait because of repeats. The clock is simulated; no network.
const URL_OF = (fn: string) => `http://db.test/rest/v1/rpc/${fn}`;
const READ = URL_OF("team_cases");
const post: RequestInit = { method: "POST", body: "{}" };
const lost = () => new TypeError("fetch failed");
const after = <T,>(ms: number, act: () => T) =>
  new Promise<T>((done, fail) => setTimeout(() => { try { done(act()); } catch (e) { fail(e); } }, ms));
const loseAfter = (ms: number) => () => after(ms, (): Response => { throw lost(); });
/** No answer until the caller gives up. */
const hang = (_: unknown, init?: RequestInit) =>
  new Promise<Response>((_done, fail) => init?.signal?.addEventListener("abort", () => fail(new DOMException("aborted", "AbortError"))));

let codes: string[];
beforeEach(() => {
  vi.useFakeTimers();
  codes = [];
  vi.spyOn(console, "warn").mockImplementation((l: string) => void codes.push(JSON.parse(l).code));
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** Runs a call to its end on the simulated clock: how long it took and how it ended. */
async function run(call: Promise<Response>) {
  const start = Date.now();
  let end: { ms: number; status?: number; error?: Error } | undefined;
  call.then(
    (r) => (end = { ms: Date.now() - start, status: r.status }),
    (e) => (end = { ms: Date.now() - start, error: e })
  );
  for (let i = 0; i < 100_000 && !end; i += 50) await vi.advanceTimersByTimeAsync(50);
  return end!;
}

describe("READ-RETRY: waiting time", () => {
  it("a connection lost after a long wait is not repeated", async () => {
    const send = vi.fn(loseAfter(QUICK_LOSS_MS + 100));
    const end = await run(createReadRetryFetch(send)(READ, post));
    expect(end.error?.message).toBe("fetch failed");
    expect(send).toHaveBeenCalledTimes(1);
    expect(codes).toEqual(["NOT_REPEATED"]);
  });

  it("a repeat without an answer ends with the window, with the first error", async () => {
    const send = vi.fn<typeof fetch>().mockImplementationOnce(loseAfter(100)).mockImplementation(hang);
    const end = await run(createReadRetryFetch(send)(READ, post));
    expect(end.error?.message).toBe("fetch failed");
    expect(end.ms).toBeGreaterThanOrEqual(REPEAT_WINDOW_MS);
    expect(end.ms).toBeLessThanOrEqual(100 + REPEAT_WINDOW_MS + 100);
    expect(send).toHaveBeenCalledTimes(2);
    expect(codes).toEqual(["REPEAT_LOST"]);
  });

  it("all reads of a page share one window: after it, a lost read is not repeated", async () => {
    const send = vi.fn<typeof fetch>().mockImplementationOnce(loseAfter(0)).mockImplementationOnce(hang).mockImplementation(loseAfter(0));
    const pageFetch = createReadRetryFetch(send);
    await run(pageFetch(READ, post));
    const next = await run(pageFetch(URL_OF("team_offers"), post));
    expect(next.error).toBeDefined();
    expect(next.ms).toBeLessThan(REPEAT_PAUSE_MS);
    expect(send).toHaveBeenCalledTimes(3);
    expect(codes).toEqual(["REPEAT_LOST", "NOT_REPEATED"]);
  });

  it("several reads lost at the same moment are each repeated once", async () => {
    const tries = new Map<string, number>();
    const send = vi.fn<typeof fetch>(async (input) => {
      const n = (tries.get(String(input)) ?? 0) + 1;
      tries.set(String(input), n);
      if (n === 1) throw lost();
      return new Response("[]");
    });
    const pageFetch = createReadRetryFetch(send);
    const fns = ["team_cases", "team_offers", "team_case_assessments", "team_push_status"];
    const all = await run(Promise.all(fns.map((f) => pageFetch(URL_OF(f), post))).then((r) => r[3]));
    expect(all.status).toBe(200);
    expect([...tries.values()]).toEqual([2, 2, 2, 2]);
    expect(codes).toEqual(["REPEAT_OK", "REPEAT_OK", "REPEAT_OK", "REPEAT_OK"]);
  });

  it("the limit does not cut the body of an answer that has arrived", async () => {
    let signal: AbortSignal | null | undefined;
    const send = vi.fn<typeof fetch>().mockRejectedValueOnce(lost()).mockImplementation(async (_, init) => {
      signal = init?.signal;
      return new Response("[]");
    });
    await run(createReadRetryFetch(send)(READ, post));
    await vi.advanceTimersByTimeAsync(2 * REPEAT_WINDOW_MS);
    expect(signal?.aborted).toBe(false);
  });

  it("a call the caller gave up is neither repeated nor logged as lost", async () => {
    const stop = new AbortController();
    const send = vi.fn<typeof fetch>(hang);
    const call = run(createReadRetryFetch(send)(READ, { ...post, signal: stop.signal }));
    stop.abort();
    expect((await call).error?.name).toBe("AbortError");
    expect(send).toHaveBeenCalledTimes(1);
    expect(codes).toEqual([]);
  });

  it.each([
    ["a table read (the library repeats GET itself)", "http://db.test/rest/v1/visits?select=id", { method: "GET" }],
    ["a table write", "http://db.test/rest/v1/visits", post],
    ["a sign-in call", "http://db.test/auth/v1/token?grant_type=password", post],
    ["a listed name outside the function path", "http://db.test/auth/v1/team_cases", post],
  ])("passes %s through untouched", async (_name, url, init) => {
    const send = vi.fn<typeof fetch>().mockRejectedValue(lost());
    const end = await run(createReadRetryFetch(send)(url, init));
    expect(end.error).toBeDefined();
    expect(send.mock.calls).toEqual([[url, init]]);
    expect(codes).toEqual([]);
  });
});
