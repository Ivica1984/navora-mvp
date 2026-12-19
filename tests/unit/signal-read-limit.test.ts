import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { NO_ANSWER, oneRead, readCounts, retryFailedCounts, type ReadAnswer } from "@/features/signals/signal-reads";
import { clockTime, signalsRetryFailedText } from "@/features/signals/banner-state";
import { runStateRetryFailedText, teamRunLine, RUN_STATE_UNKNOWN } from "@/features/signals/run-health";

// SIGNAL-READ-LIMIT (brief docs/agents/briefs/SIGNAL-READ-LIMIT.md, ADR-280). One rule in `oneRead`, used by both reads
// at their existing 30 s tick: a read still open at the tick had no answer within one interval; it is dropped (aborted),
// reported as failed, and asked anew. «Erneut laden» (`read()`) drops an open read and asks at once. The first two cases
// were red on recovery/main `11166e2f` (probe #2845: `tick` did not exist).

type Pending<A> = { signal: AbortSignal; answer: (v: A) => void };

function setup<A>(noAnswer?: A) {
  const asked: Pending<A>[] = [];
  const got: { answer: A; askedAt: number }[] = [];
  const read = oneRead<A>(
    (signal) => new Promise<A>((answer) => { asked.push({ signal, answer }); }), // answers only when the test says so
    (answer, askedAt) => { got.push({ answer, askedAt }); },
    noAnswer,
  );
  return { asked, got, read };
}

describe("SIGNAL-READ-LIMIT: the tick drops a read that has no answer and asks anew", () => {
  it("a tick while a read is open aborts it, reports it as failed with the time it was asked, and asks at once", async () => {
    const { asked, got, read } = setup<ReadAnswer<string>>(NO_ANSWER);
    const first = read.read();
    expect(asked).toHaveLength(1);
    void read.tick();
    expect(asked[0].signal.aborted, "the hanging read is dropped").toBe(true);
    expect(asked, "and a new read is asked at once").toHaveLength(2);
    expect(got).toHaveLength(1);
    expect(got[0].answer).toBe(NO_ANSWER);
    expect(await first, "the dropped read ends as «no answer», also though its request never answers").toBe(NO_ANSWER);
    expect(read.isOpen()).toBe(true);
  });

  it("the late answer of a dropped read changes nothing; the new read is heard", async () => {
    const { asked, got, read } = setup<ReadAnswer<string>>(NO_ANSWER);
    void read.read();
    const second = read.tick();
    asked[0].answer({ ok: true, rows: ["late"], readAt: 1 });
    asked[1].answer({ ok: true, rows: ["new"], readAt: 2 });
    expect(await second).toEqual({ ok: true, rows: ["new"], readAt: 2 });
    expect(got.map((g) => g.answer)).toEqual([NO_ANSWER, { ok: true, rows: ["new"], readAt: 2 }]);
    expect(read.isOpen()).toBe(false);
  });

  it("a tick with nothing open asks once and reports nothing", () => {
    const { asked, got, read } = setup<ReadAnswer<string>>(NO_ANSWER);
    void read.tick();
    expect(asked).toHaveLength(1);
    expect(got).toEqual([]);
  });

  it("every tick while the server never answers: one open read at a time, one failure per interval, always a new ask", () => {
    const { asked, got, read } = setup<ReadAnswer<string>>(NO_ANSWER);
    for (let i = 0; i < 4; i += 1) void read.tick();
    expect(asked).toHaveLength(4);
    expect(asked.map((a) => a.signal.aborted)).toEqual([true, true, true, false]);
    expect(got).toHaveLength(3);
  });

  it("without a «no answer» value the tick still drops and asks, and reports nothing", () => {
    const { asked, got, read } = setup<string>();
    void read.read();
    void read.tick();
    expect([asked[0].signal.aborted, asked.length, got.length]).toEqual([true, 2, 0]);
  });

  it("a dropped read counts as a failed read in the order of answers (`readCounts`), never as signed out", () => {
    const shown = { readAt: 100, loadedAt: 50 };
    for (const askedAt of [40, 60]) expect(readCounts(shown, askedAt, NO_ANSWER)).toBe(readCounts(shown, askedAt, { ok: false }));
    expect(NO_ANSWER).toEqual({ ok: false });
    expect("signedOut" in NO_ANSWER).toBe(false);
    expect(Object.isFrozen(NO_ANSWER)).toBe(true);
  });
});

describe("SIGNAL-READ-LIMIT: «Erneut laden» always asks", () => {
  it("read() while a read is open drops it and asks at once; it never returns without asking", async () => {
    const { asked, got, read } = setup<ReadAnswer<string>>(NO_ANSWER);
    const first = read.read();
    const retry = read.read();
    expect([asked.length, asked[0].signal.aborted]).toEqual([2, true]);
    expect(await first, "a read replaced by another ends as null, not as a failure").toBeNull();
    asked[1].answer({ ok: false });
    expect(await retry).toEqual({ ok: false });
    expect(got.map((g) => g.answer)).toEqual([{ ok: false }]);
  });

  it("a read the page dropped (unmount) ends as null at once, also though its request never answers", async () => {
    const { got, read } = setup<ReadAnswer<string>>(NO_ANSWER);
    const only = read.read();
    read.drop();
    expect(await only).toBeNull();
    expect([read.isOpen(), got.length]).toEqual([false, 0]);
  });
});

describe("SIGNAL-READ-LIMIT: a failed retry shows its line only when its failure counts (review finding 1, #2850)", () => {
  // On screen: a page load the server began at 100; it arrived when this page's own clock said 50.
  const shown = { readAt: 100, loadedAt: 50 };
  it("a retry asked after the page on screen that failed shows the line", () => {
    for (const answer of [{ ok: false as const }, NO_ANSWER]) expect(retryFailedCounts(shown, 60, answer)).toBe(true);
  });
  it("a newer page load arrived while the retry ran: no line, it would later name an old attempt", () => {
    expect(retryFailedCounts(shown, 40, { ok: false })).toBe(false);
  });
  it("no line for a good answer, for signed out (that page says it), or for a retry another read replaced", () => {
    expect(retryFailedCounts(shown, 60, { ok: true, rows: [], readAt: 200 })).toBe(false);
    expect(retryFailedCounts(shown, 60, { ok: false, signedOut: true })).toBe(false);
    expect(retryFailedCounts(shown, 60, null)).toBe(false);
  });
});

describe("SIGNAL-READ-LIMIT: the run line and the retry line (CGR-403, UXR-490)", () => {
  it("a failed or dropped read of the run state is «Status unbekannt», never an empty line", () => {
    expect(teamRunLine(null)).toEqual({ kind: "unknown", text: RUN_STATE_UNKNOWN, consequence: null });
    expect(teamRunLine([]), "an empty line stands only for a read that answered").toBeNull();
  });

  it("the retry line names the time of the attempt in Zurich time (words PROPOSED, uxa chooses)", () => {
    const at = Date.UTC(2026, 11, 19, 13, 5); // 14:05 in Zurich (CET)
    expect(clockTime(at)).toBe("14:05");
    expect(signalsRetryFailedText(at)).toBe("Um 14:05 erneut versucht: Die Signale sind weiterhin nicht aktuell.");
    expect(runStateRetryFailedText("14:05")).toBe("Um 14:05 erneut versucht: Der Zustand ist weiterhin unbekannt.");
  });
});

describe("SIGNAL-READ-LIMIT: both places use the one rule (no second timer, no early return)", () => {
  const src = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
  const places = ["src/components/signals/SignalBanner.tsx", "src/components/signals/SignalRunLine.tsx"];

  it.each(places)("%s ticks with `tick()` and passes NO_ANSWER; «Erneut laden» never returns because a read is open", (p) => {
    const code = src(p);
    expect(code).toMatch(/setInterval\(\(\) => \{ void \w+\.tick\(\); \}, SIGNAL_POLL_MS\)/);
    expect(code).toContain("NO_ANSWER));");
    expect(code).not.toMatch(/isOpen\(\)/);
    expect(code).not.toMatch(/setTimeout/);
    expect(code, "the retry line goes through the one rule").toMatch(/retryFailedCounts\(h\.shown, askedAt, answer\)/);
  });

  it.each(places)("%s keeps «Erneut laden» focusable while it reads (aria-disabled, not disabled)", (p) => {
    const code = src(p);
    expect(code).toMatch(/aria-disabled=\{retrying \|\| undefined\} aria-busy=\{retrying \|\| undefined\}/);
    expect(code).not.toMatch(/disabled=\{retrying\}/);
  });
});
