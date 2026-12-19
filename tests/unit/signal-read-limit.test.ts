import { describe, expect, it } from "vitest";
import { oneRead } from "@/features/signals/signal-reads";

// SIGNAL-READ-LIMIT (brief docs/agents/briefs/SIGNAL-READ-LIMIT.md), red reproduction probe on recovery/main: a read
// that never gets an answer is never dropped by the 30 s tick, so no later read starts. The brief names one rule in
// `oneRead`, used by both reads at their existing tick (for example `tick()`): an open read is dropped (its
// AbortController aborted), reported as failed, and asked anew; with nothing open it asks once. Expected red until the
// package is built (the method does not exist on the base).

type Tick = { tick: () => Promise<"asked" | "dropped-and-asked"> };

function hanging() {
  const signals: AbortSignal[] = [];
  const ask = (signal: AbortSignal) => {
    signals.push(signal);
    return new Promise<string>(() => undefined); // never answers
  };
  return { ask, signals };
}

describe("SIGNAL-READ-LIMIT: the tick drops a read that has no answer and asks anew", () => {
  it("a tick while a read is open aborts it and starts a new read", async () => {
    const { ask, signals } = hanging();
    const r = oneRead(ask, () => undefined) as ReturnType<typeof oneRead<string>> & Partial<Tick>;
    void r.read();
    expect(signals).toHaveLength(1);
    expect(typeof r.tick, "oneRead offers one tick rule (brief, technical design)").toBe("function");
    void r.tick?.();
    expect(signals[0].aborted, "the hanging read is dropped").toBe(true);
    expect(signals, "and a new read is asked at once").toHaveLength(2);
  });

  it("a tick with nothing open asks once", async () => {
    const { ask, signals } = hanging();
    const r = oneRead(ask, () => undefined) as ReturnType<typeof oneRead<string>> & Partial<Tick>;
    expect(typeof r.tick).toBe("function");
    void r.tick?.();
    expect(signals).toHaveLength(1);
  });
});
