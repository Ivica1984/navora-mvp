// FIELD-57014a-F1 card guard (brief docs/agents/briefs/FIELD-57014.md, PO notes 2026-12-09 04:39 and 05:39). The rule
// without React; the browser case is the e2e `field-57014a-f1-card-guard.spec.ts`. Fixed, checkable rule; no AI.
import { describe, expect, it, vi } from "vitest";
import type { FieldStepHooks } from "@/features/field/action-failure";
import {
  COMMITTED_RELOAD_AFTER_MS,
  COMMITTED_STALE_AFTER_MS,
  committedAdvance,
  committedAt,
  committedDelay,
  committedShown,
  committedText,
  type FieldCommitted,
} from "@/features/field/committed-guard";
import type { FieldAction } from "@/features/field/rules";
import { runVisitAction, type VisitActionDeps } from "@/features/field/visit-action";

const ACTIONS: FieldAction[] = ["depart", "start", "pause", "resume", "complete"];

describe("committed guard: shows only while the card holds the stored state of the tap", () => {
  const c = committedAt("complete", "key-at-tap", true);
  it("same key → shown; another key → nothing (the stored state counts)", () => {
    expect(committedShown(c, "key-at-tap")).toBe(c);
    expect(committedShown(c, "newer-key")).toBeNull();
    expect(committedShown(null, "key-at-tap")).toBeNull();
  });

  it("waiting with reload → one refresh after the reload bound, then stale after the stale bound, then final", () => {
    expect(committedDelay(c)).toBe(COMMITTED_RELOAD_AFTER_MS);
    const first = committedAdvance(c);
    expect(first).toEqual({ next: { ...c, phase: "reloaded" }, refresh: true });
    expect(committedDelay(first.next)).toBe(COMMITTED_STALE_AFTER_MS);
    const second = committedAdvance(first.next);
    expect(second).toEqual({ next: { ...c, phase: "stale" }, refresh: false });
    expect(committedDelay(second.next)).toBeNull();
  });

  it("exactly one refresh over any number of advances", () => {
    let cur: FieldCommitted = c;
    let refreshes = 0;
    for (let i = 0; i < 5; i += 1) {
      const step = committedAdvance(cur);
      if (step.refresh) refreshes += 1;
      cur = step.next;
    }
    expect(refreshes).toBe(1);
    expect(cur.phase).toBe("stale");
  });

  it("without reload (the caller reloads or navigates) → no refresh, stale after the stale bound", () => {
    const n = committedAt("complete", "k", false);
    expect(committedDelay(n)).toBe(COMMITTED_STALE_AFTER_MS);
    expect(committedAdvance(n)).toEqual({ next: { ...n, phase: "stale" }, refresh: false });
  });

  it("bounds stay inside the 20 s step budget of the smoke", () => {
    expect(COMMITTED_RELOAD_AFTER_MS + COMMITTED_STALE_AFTER_MS).toBeLessThanOrEqual(20_000);
  });

  it.each(ACTIONS)("%s: the text states only the stored step; the stale text names the way out", (action) => {
    const w = committedAt(action, "k", true);
    expect(committedText(w)).toMatch(/^[A-ZÄÖÜ][a-zäöü]+ gespeichert\. Die Anzeige wird aktualisiert …$/);
    expect(committedText({ ...w, phase: "reloaded" })).toBe(committedText(w));
    expect(committedText({ ...w, phase: "stale" })).toMatch(/gespeichert\. Die Anzeige oben ist noch nicht aktuell\. Bitte Seite neu laden\.$/);
    // The e2e marker set of the probe (#2357) recognises the line.
    expect(committedText(w)).toMatch(/gespeichert\./i);
  });
});

describe("runVisitAction sets the guard only after an ok answer", () => {
  function deps(over: Partial<VisitActionDeps> = {}) {
    const hooks: FieldStepHooks = { setPending: vi.fn(), setError: vi.fn(), setInterrupted: vi.fn(), refresh: vi.fn() };
    const setCommitted = vi.fn();
    const push = vi.fn();
    let n = 0;
    const d: VisitActionDeps = {
      command: vi.fn(async () => ({ ok: true })),
      visitId: "v1", stateKey: "visit-key", afterCompleteHref: null,
      hooks, push, mintKey: () => `key-${++n}`, setCommitted, ...over,
    };
    return { d, hooks, push, setCommitted };
  }

  it.each(ACTIONS)("%s ok → cleared at the tap, then the guard with the key at the tap and one own reload", async (action) => {
    const { d, setCommitted, hooks } = deps();
    await runVisitAction(action, d);
    expect(setCommitted.mock.calls).toEqual([[null], [committedAt(action, "visit-key", true)]]);
    expect(hooks.refresh).not.toHaveBeenCalled();
  });

  it.each(ACTIONS)("%s refused or thrown → no guard (the existing failure texts and reloads stay)", async (action) => {
    const refused = deps({ command: vi.fn(async () => ({ ok: false, error: "Status passt nicht." })) });
    await runVisitAction(action, refused.d);
    expect(refused.setCommitted.mock.calls).toEqual([[null]]);
    const thrown = deps({ command: vi.fn(() => Promise.reject(new TypeError("Failed to fetch"))) });
    await runVisitAction(action, thrown.d);
    expect(thrown.setCommitted.mock.calls).toEqual([[null]]);
  });

  it("complete ok with a navigation to the own day (BK-e1c) → guard without own reload", async () => {
    const { d, setCommitted, push } = deps({ afterCompleteHref: "/field?datum=2026-12-08" });
    await runVisitAction("complete", d);
    expect(push).toHaveBeenCalledWith("/field?datum=2026-12-08");
    expect(setCommitted).toHaveBeenLastCalledWith(committedAt("complete", "visit-key", false));
  });

  // FIELD-DRAFT-MISSING: replaces «draft thrown or refused → guard without own reload (the caller reloads once already)».
  // The caller no longer reloads, because the one answer carries the page; so the guard keeps its one bounded reload.
  it("complete ok without a draft → no reload of the caller, the guard keeps its one own reload; no navigation", async () => {
    const command = vi.fn(async () => ({ ok: true, draft: { ok: false, error: "nein" } }));
    const { d, setCommitted, hooks, push } = deps({ command, afterCompleteHref: "/field?datum=2026-12-08" });
    await runVisitAction("complete", d);
    expect(setCommitted).toHaveBeenLastCalledWith(committedAt("complete", "visit-key", true));
    expect(hooks.refresh).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });
});
