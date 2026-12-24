// READ-COST-2 (brief docs/agents/briefs/READ-COST-2.md, ADR-290): the limiter itself. Fixed, checkable rule; no AI.
import { afterEach, describe, expect, it, vi } from "vitest";
import { boundedAll, boundedNamed, PAGE_READS_AT_ONCE } from "@/lib/bounded-all";

afterEach(() => {
  vi.useRealTimers();
});

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

// A task that records when it starts and how many run at once.
function counter() {
  const log: string[] = [];
  let now = 0;
  let max = 0;
  const task = <V>(name: string, value: V, ms = 1) => async () => {
    log.push(name);
    now += 1;
    max = Math.max(max, now);
    await sleep(ms);
    now -= 1;
    return value;
  };
  return { log, task, max: () => max };
}

describe("boundedAll", () => {
  it("keeps the order of the results, whatever order they answer in", async () => {
    const c = counter();
    const out = await boundedAll([c.task("a", 1, 5), c.task("b", "two", 1), c.task("c", [3], 3)], 2);
    expect(out).toEqual([1, "two", [3]]);
  });

  it.each([1, 2, 4])("never more than K = %i in flight", async (k) => {
    const c = counter();
    await boundedAll(Array.from({ length: 11 }, (_, i) => c.task(`t${i}`, i, 1 + (i % 3))), k);
    expect(c.max()).toBe(k);
    expect(c.log).toHaveLength(11);
  });

  it("K = 1 runs one after the other, in the given order", async () => {
    const c = counter();
    await boundedAll([c.task("a", 1), c.task("b", 2), c.task("c", 3)], 1);
    expect(c.log).toEqual(["a", "b", "c"]);
    expect(c.max()).toBe(1);
  });

  it("K larger than the number of tasks starts them all at once", async () => {
    const c = counter();
    expect(await boundedAll([c.task("a", 1), c.task("b", 2)], 10)).toEqual([1, 2]);
    expect(c.max()).toBe(2);
  });

  it("no task: an empty result", async () => {
    expect(await boundedAll([], 4)).toEqual([]);
  });

  it("the first tasks (the safety-first group) start before any other task", async () => {
    const c = counter();
    await boundedAll(["s1", "s2", "s3", "s4", "s5", "x1", "x2", "x3"].map((n) => c.task(n, n)), 4);
    expect(c.log.slice(0, 4)).toEqual(["s1", "s2", "s3", "s4"]);
    expect(c.log.indexOf("s5")).toBeLessThan(c.log.indexOf("x1"));
  });

  it("an «unavailable» answer of one read leaves every other result as it is", async () => {
    const c = counter();
    const out = await boundedAll([c.task("a", { rows: [1], unavailable: false }), c.task("b", { rows: [], unavailable: true }), c.task("c", 3)], 2);
    expect(out).toEqual([{ rows: [1], unavailable: false }, { rows: [], unavailable: true }, 3]);
  });

  it("a rejection: every other task still runs to its end, then the first rejection is passed on as Promise.all did", async () => {
    const c = counter();
    const first = new Error("first");
    const late = vi.fn(async () => "late");
    const run = boundedAll([
      c.task("a", 1, 3),
      async () => { await sleep(1); throw first; },
      async () => { await sleep(4); throw new Error("second"); },
      late,
    ], 2);
    await expect(run).rejects.toBe(first);
    expect(late).toHaveBeenCalledTimes(1); // P2: no read is dropped because another one failed
    expect(c.log).toEqual(["a"]);
  });

  it("a task that throws before its first await counts as a rejection, not as a crash of the limiter", async () => {
    const boom = new Error("sync");
    const other = vi.fn(async () => 1);
    await expect(boundedAll([() => { throw boom; }, other], 1)).rejects.toBe(boom);
    expect(other).toHaveBeenCalledTimes(1);
  });

  it.each([0, -1, 1.5, Number.NaN])("refuses a limit of %s", async (k) => {
    await expect(boundedAll([async () => 1], k)).rejects.toThrow(RangeError);
  });

  // P2: a read's own time limit starts when the read starts, not when it is queued. A read that waits behind a slow
  // first wave and then answers within its own limit is kept; it never turns «unavailable» because it waited.
  it("P2: a queued read is not «unavailable» only because it waited for a slot", async () => {
    vi.useFakeTimers();
    const LIMIT_MS = 100; // the read's own limit, as each read sets it when it is called
    const read = (answerMs: number) => () =>
      new Promise<{ unavailable: boolean }>((done) => {
        const limit = setTimeout(() => done({ unavailable: true }), LIMIT_MS);
        setTimeout(() => { clearTimeout(limit); done({ unavailable: false }); }, answerMs);
      });
    // A slow first wave: K reads of 90 ms each, then a read that answers in 50 ms. It waits 90 ms for a slot and ends
    // 140 ms after the page started: longer than its limit counted from the queue, inside its limit counted from its start.
    const run = boundedAll([...Array.from({ length: PAGE_READS_AT_ONCE }, () => read(90)), read(50)]);
    await vi.advanceTimersByTimeAsync(200);
    const out = await run;
    expect(out.map((r) => r.unavailable)).toEqual(Array.from({ length: PAGE_READS_AT_ONCE + 1 }, () => false));
  });
});

// READ-COST-2-F1b (scope 1): named reads, so a reorder of the start order can never swap two results silently.
describe("READ-COST-2-F1b: boundedNamed", () => {
  it("starts the reads in the written order, keeps the bound, and returns each result under its own name", async () => {
    const c = counter();
    const out = await boundedNamed({
      alerts: c.task("alerts", "A", 3),
      signals: c.task("signals", "S", 1),
      cases: c.task("cases", ["c"], 2),
      offers: c.task("offers", null, 1),
      prices: c.task("prices", 7, 1),
    }, 2);
    expect(c.log).toEqual(["alerts", "signals", "cases", "offers", "prices"]);
    expect(c.max()).toBe(2);
    expect(out).toEqual({ alerts: "A", signals: "S", cases: ["c"], offers: null, prices: 7 });
  });

  it("the same reads in another order give the same result per name", async () => {
    const c = counter();
    const out = await boundedNamed({ prices: c.task("prices", 7), alerts: c.task("alerts", "A") }, 1);
    expect(c.log).toEqual(["prices", "alerts"]);
    expect(out.alerts).toBe("A");
    expect(out.prices).toBe(7);
  });

  it("refuses a whole-number name (JavaScript would start it first)", async () => {
    await expect(boundedNamed({ a: async () => 1, 2: async () => 2 })).rejects.toThrow(RangeError);
  });

  it("rejects with the first rejection only after every read settled, like boundedAll", async () => {
    const c = counter();
    const p = boundedNamed({
      bad: async () => { throw new Error("first"); },
      good: c.task("good", 1, 2),
    }, 1);
    await expect(p).rejects.toThrow("first");
    expect(c.log).toEqual(["good"]);
  });
});
