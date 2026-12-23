// READ-COST-2-F1a (brief docs/agents/briefs/READ-COST-2-F1.md, scope 4 of the draft, Q1 and Q3): every labelled
// `boundedAll` call of a page open logs exactly one platform-level line `page.reads_settled` with how long its reads
// waited for a slot and how long they took. Counts and milliseconds only; no person, team, visit or row field.
// It is a server-side lower bound of the time until she sees anything, never «what she sees» (Q1). Fixed rule; no AI.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { boundedAll, PAGE_READS_AT_ONCE } from "@/lib/bounded-all";
import { formatLogLine, sanitizeFields } from "@/lib/log";

// Q3: the exact field list of the line. Any new field fails this test.
const READS_SETTLED_FIELDS = [
  "ts", "level", "event", "page", "group", "reads", "limit", "total_ms", "longest_wait_ms", "slowest_ms", "unavailable",
].sort();

let lines: string[] = [];

beforeEach(() => {
  lines = [];
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date", "performance"] });
  vi.spyOn(console, "info").mockImplementation((line: string) => { lines.push(line); });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const after = <V>(ms: number, value: V) => () => new Promise<V>((done) => setTimeout(() => done(value), ms));
const settled = () => lines.map((l) => JSON.parse(l)).filter((l) => l.event === "page.reads_settled");

async function run<T>(p: Promise<T>, ms = 1000): Promise<T> {
  await vi.advanceTimersByTimeAsync(ms);
  return p;
}

describe("page.reads_settled (READ-COST-2-F1a)", () => {
  it("logs exactly one line per labelled call, with the exact field list (Q3)", async () => {
    await run(boundedAll([after(5, 1), after(7, 2)], 4, { page: "field", group: "1" }));
    const out = settled();
    expect(out).toHaveLength(1);
    expect(Object.keys(out[0]).sort()).toEqual(READS_SETTLED_FIELDS);
    expect(out[0]).toMatchObject({ level: "info", page: "field", group: "1", reads: 2, limit: 4, unavailable: 0 });
  });

  it("an unlabelled call logs nothing", async () => {
    await run(boundedAll([after(5, 1), after(7, 2)], 4));
    expect(lines).toHaveLength(0);
  });

  it("longest_wait_ms is 0 when there are no more reads than the limit", async () => {
    await run(boundedAll([after(30, 1), after(10, 2), after(20, 3)], 4, { page: "team", group: "1" }));
    const [line] = settled();
    expect(line.longest_wait_ms).toBe(0);
    expect(line.slowest_ms).toBe(30);
    expect(line.total_ms).toBe(30);
  });

  it("longest_wait_ms is the longest time a read waited for a slot", async () => {
    // limit 1: b waits 40 ms behind a, c waits 40 + 10 ms behind both.
    await run(boundedAll([after(40, "a"), after(10, "b"), after(5, "c")], 1, { page: "team", group: "2" }));
    const [line] = settled();
    expect(line.longest_wait_ms).toBe(50);
    expect(line.slowest_ms).toBe(40);
    expect(line.total_ms).toBe(55);
    expect(line.reads).toBe(3);
    expect(line.limit).toBe(1);
  });

  it("with the page limit, the fifth read waits for the first slot that frees", async () => {
    const tasks = [after(20, 1), after(30, 2), after(40, 3), after(50, 4), after(10, 5)];
    expect(tasks.length).toBe(PAGE_READS_AT_ONCE + 1);
    await run(boundedAll(tasks, PAGE_READS_AT_ONCE, { page: "field", group: "1" }));
    const [line] = settled();
    expect(line.longest_wait_ms).toBe(20);
    expect(line.total_ms).toBe(50);
  });

  it("unavailable counts fallbacks (null, { unavailable: true }) and rejections", async () => {
    const boom = new Error("read failed");
    const p = boundedAll([
      after(1, { rows: [], unavailable: true }),
      after(1, null),
      after(1, { rows: [1], unavailable: false }),
      after(1, []),
      () => new Promise((_, no) => setTimeout(() => no(boom), 2)),
    ], 4, { page: "team", group: "2" });
    const caught = p.catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(100);
    expect(await caught).toBe(boom);
    const [line] = settled();
    expect(line.reads).toBe(5);
    expect(line.unavailable).toBe(3);
  });

  it("the results are the same with and without a label", async () => {
    const tasks = [after(3, "x"), after(1, { rows: [], unavailable: true }), after(2, null)] as const;
    const labelled = await run(boundedAll(tasks, 2, { page: "field", group: "carried" }));
    const plain = await run(boundedAll(tasks, 2));
    expect(labelled).toEqual(plain);
  });

  it("a failing logger never changes the result", async () => {
    vi.spyOn(console, "info").mockImplementation(() => { throw new Error("log host down"); });
    await expect(run(boundedAll([after(1, 7)], 4, { page: "field", group: "1" }))).resolves.toEqual([7]);
  });
});

describe("log allow-list for page.reads_settled (Q3, SR-25)", () => {
  it("page and group take only their fixed values; anything else is dropped", () => {
    expect(sanitizeFields({ page: "field", group: "carried" })).toEqual({ page: "field", group: "carried" });
    expect(sanitizeFields({ page: "team", group: "invoice" })).toEqual({ page: "team", group: "invoice" });
    expect(sanitizeFields({ page: "6f1c2a9e-0000-4000-8000-000000000001", group: "Anna Muster" })).toEqual({});
    expect(sanitizeFields({ page: "operations", group: "3" })).toEqual({});
  });

  it("the timing fields are numbers only", () => {
    expect(sanitizeFields({ reads: 3, limit: 4, total_ms: 12, longest_wait_ms: 0, slowest_ms: 9, unavailable: 1 }))
      .toEqual({ reads: 3, limit: 4, total_ms: 12, longest_wait_ms: 0, slowest_ms: 9, unavailable: 1 });
    expect(sanitizeFields({ reads: "3", total_ms: Number.NaN, unavailable: "Muster" })).toEqual({});
  });

  it("no person, team or visit field gets through, even if passed", () => {
    const line = JSON.parse(formatLogLine("info", "page.reads_settled", {
      page: "team", group: "1", reads: 1, userId: "u-1", teamId: "t-1", visitId: "v-1", team_id: "t-1",
    } as Record<string, unknown>));
    expect(Object.keys(line).sort()).toEqual(["event", "group", "level", "page", "reads", "ts"]);
  });
});
