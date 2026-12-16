// GUARD-NO-PILEUP (brief docs/agents/briefs/GUARD-NO-PILEUP.md): the page's one automatic reload. The rule without React;
// the behaviour in the real app is the e2e `guard-no-pileup.spec.ts`.
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { refreshAfterFailure, runFieldStep, type FieldStepHooks, type TrackRead } from "@/features/field/action-failure";
import { decideReload, type ReloadRequest } from "@/features/field/page-read";
import { createSavedStepReload } from "@/features/field/saved-step-reload";
import { runVisitAction } from "@/features/field/visit-action";

const request = (over: Partial<ReloadRequest> = {}): ReloadRequest => ({ since: 0, wanted: () => true, reload: () => {}, ...over });

describe("decideReload: when the page may reload by itself", () => {
  it("a read is running: nothing starts and the request keeps waiting", () => {
    const r = request();
    expect(decideReload([r], 0, true)).toEqual({ reload: null, waiting: [r] });
  });

  it("no read is running and the old state still shows: exactly this reload starts", () => {
    const r = request();
    expect(decideReload([r], 0, false)).toEqual({ reload: r.reload, waiting: [] });
  });

  it("the running read ended with the new state: the request is dropped", () => {
    expect(decideReload([request({ wanted: () => false })], 0, false)).toEqual({ reload: null, waiting: [] });
  });

  it("AUT-394: two places waiting at the same time share one reload", () => {
    const a = request();
    const b = request();
    expect(decideReload([a, b], 0, false)).toEqual({ reload: a.reload, waiting: [] });
  });

  it("the first place no longer wants it: the second one gets it", () => {
    const b = request();
    expect(decideReload([request({ wanted: () => false }), b], 0, false).reload).toBe(b.reload);
  });

  it("AUT-394: a reload that started after the place's answer already served it", () => {
    expect(decideReload([request({ since: 0 })], 1, false)).toEqual({ reload: null, waiting: [] });
  });

  it("a reload that started before the place's answer does not count for it", () => {
    const r = request({ since: 1 });
    expect(decideReload([r], 1, false).reload).toBe(r.reload);
  });

  it("nothing waits: nothing starts", () => {
    expect(decideReload([], 3, false)).toEqual({ reload: null, waiting: [] });
  });
});

describe("the commands of /field report their read", () => {
  const hooks = (over: Partial<FieldStepHooks> = {}): FieldStepHooks => ({
    setPending: vi.fn(), setError: vi.fn(), setInterrupted: vi.fn(), refresh: vi.fn(), ...over,
  });
  const tracker = () => {
    const calls: string[] = [];
    const track: TrackRead = (call) => (calls.push("read"), call());
    return { calls, track };
  };

  it("runFieldStep starts the command once, through the guard's or the site's `track`", async () => {
    for (const where of ["guard", "site"] as const) {
      const { calls, track } = tracker();
      const command = vi.fn(async () => ({ ok: true }));
      const h = where === "site" ? hooks({ track }) : hooks({ guard: { tap: () => 1, committed: vi.fn(), track } });
      expect((await runFieldStep("observe", "k", command, h)).kind).toBe("done");
      expect(calls).toEqual(["read"]);
      expect(command).toHaveBeenCalledTimes(1);
    }
  });

  it("a throw stays an interruption; its reload is started once and reported too", async () => {
    const { calls, track } = tracker();
    const h = hooks({ track });
    expect((await runFieldStep("start", "k", async () => { throw new Error("cut"); }, h)).kind).toBe("interrupted");
    expect(h.refresh).toHaveBeenCalledTimes(1);
    expect(calls).toEqual(["read", "read"]);
  });

  it("without `track` (a page that does not know its reads) the reload runs as before", () => {
    const h = hooks();
    refreshAfterFailure(h);
    expect(h.refresh).toHaveBeenCalledTimes(1);
  });

  // FIELD-DRAFT-MISSING: replaces «reports both of its commands, each sent once». One request, so one page read.
  it("«Einsatz abschliessen» reports its one command, sent once, with the report draft in the same answer", async () => {
    const { calls, track } = tracker();
    const command = vi.fn(async () => ({ ok: true, draft: { ok: true } }));
    await runVisitAction("complete", {
      command, visitId: "v", stateKey: "s", afterCompleteHref: null,
      hooks: hooks({ track }), push: vi.fn(), mintKey: () => "k", setCommitted: vi.fn(),
    });
    expect(calls).toEqual(["read"]);
    expect(command).toHaveBeenCalledTimes(1);
  });

  it("/field has the one shared place; /team, /operations and /intake do not (unchanged there)", () => {
    const source = (path: string) => readFileSync(path, "utf8");
    expect(source("src/app/(protected)/field/field-client.tsx")).toContain("<PageReadProvider marker={renderedAt}>");
    for (const other of ["team/team-client.tsx", "operations/exception-center.tsx", "intake/intake-client.tsx"]) {
      expect(source(`src/app/(protected)/${other}`)).not.toContain("PageReadProvider");
    }
  });

  it("report and absence report their read (they do not use runFieldStep)", () => {
    expect(readFileSync("src/app/(protected)/field/report-section.tsx", "utf8")).toContain("settleFieldAction(() => guard.track(call)");
    expect(readFileSync("src/app/(protected)/field/absence-section.tsx", "utf8")).toContain("await guard.track(fn)");
  });
});

describe("option A: the error page reloads once, only after a saved step", () => {
  const on = (marker: number) => {
    const s = createSavedStepReload();
    s.rendered(marker);
    return s;
  };

  it("a saved step whose read failed: exactly once, also if the reload fails as well", () => {
    const s = on(1);
    s.saved(s.current());
    expect(s.claim()).toBe(true);
    expect(s.claim()).toBe(false);
  });

  it("no saved step, or the page was never shown: never", () => {
    expect(on(1).claim()).toBe(false);
    expect(createSavedStepReload().claim()).toBe(false);
  });

  it("the saved step already reached the screen: a later failed opening is not its failure", () => {
    const s = on(1);
    s.saved(s.current());
    s.rendered(2);
    expect(s.claim()).toBe(false);
  });

  it("the read landed before the answer was handled: nothing is remembered", () => {
    const s = on(1);
    const tappedOn = s.current();
    s.rendered(2);
    s.saved(tappedOn);
    expect(s.claim()).toBe(false);
  });

  it("a guard already used the page's one reload: the error page does not add a second", () => {
    const s = on(1);
    s.saved(s.current());
    s.used();
    expect(s.claim()).toBe(false);
  });

  it("a second answer on the same render (the report draft) gives no second reload", () => {
    const s = on(1);
    s.saved(s.current());
    expect(s.claim()).toBe(true);
    s.saved(s.current());
    expect(s.claim()).toBe(false);
  });

  it("the answer arrives after the error page is shown: the page is told, until it is gone", () => {
    const s = on(1);
    const attempt = vi.fn();
    const stop = s.subscribe(attempt);
    s.saved(s.current());
    expect(attempt).toHaveBeenCalledTimes(1);
    stop();
    s.saved(s.current());
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it("a new render brings a new chance for the next saved step", () => {
    const s = on(1);
    s.saved(s.current());
    s.claim();
    s.rendered(2);
    s.saved(s.current());
    expect(s.claim()).toBe(true);
  });
});
