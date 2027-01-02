// FIELD-NO-NET (brief docs/agents/briefs/FIELD-NO-NET.md): the rule without React. The behaviour in the real app is
// tests/e2e/field-no-net.spec.ts.
import { readFileSync } from "node:fs";
import ts from "typescript";
import { describe, expect, it, vi } from "vitest";
import {
  FIELD_STEP_KINDS, refreshAfterFailure, reportInterruptionView, runFieldStep, stepInterruptedText, stepInterruptionView, type FieldStepHooks,
} from "@/features/field/action-failure";
import { REACH_CHECKING_TEXT, createReach, pageOldText, reachWords, unreachableText, yuneloraAnswers, type ReachIntent } from "@/features/field/reach";
import { createUnsentText, unsentFieldText, type UnsentAt } from "@/features/field/unsent-text";
import { pageFiles } from "./support/write-refresh-inventory";

const answer = (body: unknown, init?: ResponseInit) => async () => new Response(typeof body === "string" ? body : JSON.stringify(body), init);
const VERSION = { commit: null, migration: null, started_at: "2026-12-16T19:00:00.000Z" };

describe("does Yunelora answer?", () => {
  it("yes, when its own version answer arrives; the question carries no cookie and is never cached", async () => {
    const ask = vi.fn(answer(VERSION));
    expect(await yuneloraAnswers(1000, ask as unknown as typeof fetch)).toBe(true);
    const [url, init] = ask.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/version");
    expect(init).toMatchObject({ credentials: "omit", cache: "no-store", redirect: "error" });
  });

  it.each([
    ["the request fails", async () => { throw new TypeError("Failed to fetch"); }],
    ["the host answers with an error page", answer("<html>502</html>", { status: 502 })],
    ["a public Wi-Fi answers with its sign-in page", answer("<html>Wi-Fi</html>", { status: 200 })],
    ["another JSON answers", answer({ hello: 1 })],
    ["an empty JSON answers", answer("null")],
  ])("no, when %s", async (_name, ask) => {
    expect(await yuneloraAnswers(1000, ask as unknown as typeof fetch)).toBe(false);
  });

  it("no, when nothing arrives within the limit; the question is given up", async () => {
    let given = false;
    const never = ((_url: string, init: RequestInit) => new Promise((_ok, fail) => {
      init.signal?.addEventListener("abort", () => { given = true; fail(new DOMException("aborted", "AbortError")); });
    })) as unknown as typeof fetch;
    expect(await yuneloraAnswers(20, never)).toBe(false);
    expect(given).toBe(true);
  });
});

const setup = () => {
  const open: ((reached: boolean) => void)[] = [];
  const reach = createReach(() => new Promise<boolean>((done) => open.push(done)), () => 1000);
  const intent = (over: Pick<Partial<ReachIntent>, "by" | "kind"> = {}) => ({ by: "page" as const, kind: "reload" as const, ...over, start: vi.fn(), leave: vi.fn() });
  const reply = async (reached: boolean) => {
    open.shift()?.(reached);
    await Promise.resolve();
    await Promise.resolve();
  };
  return { reach, intent, reply, asked: () => open.length };
};

describe("the page stays while there is no answer", () => {
  it("an answer starts the read once", async () => {
    const { reach, intent, reply } = setup();
    const read = intent();
    reach.run(read);
    expect(read.start, "nothing starts before the answer").not.toHaveBeenCalled();
    await reply(true);
    expect(read.start).toHaveBeenCalledTimes(1);
    expect(reach.view().phase).toBe("idle");
  });

  it("no answer: nothing starts, the page says so, and nothing is asked again by itself", async () => {
    vi.useFakeTimers();
    try {
      const { reach, intent, reply, asked } = setup();
      const read = intent();
      reach.run(read);
      await reply(false);
      vi.advanceTimersByTime(600_000);
      expect(read.start).not.toHaveBeenCalled();
      expect(read.leave).not.toHaveBeenCalled();
      expect(reach.view()).toEqual({ phase: "unreachable", by: "page", kind: "reload", old: { at: 1000, again: false } });
      expect(asked()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("«Erneut versuchen» asks again and then does the same thing", async () => {
    const { reach, intent, reply } = setup();
    const go = intent({ by: "her", kind: "go" });
    reach.run(go);
    await reply(false);
    reach.retry();
    await reply(false);
    expect(go.start).not.toHaveBeenCalled();
    reach.retry();
    await reply(true);
    expect(go.start).toHaveBeenCalledTimes(1);
  });

  it("she can always leave, or stay; neither works before the page has said that there is no answer", async () => {
    const { reach, intent, reply } = setup();
    const read = intent();
    reach.run(read);
    reach.leave();
    reach.stay();
    expect(reach.view().phase).toBe("checking");
    await reply(false);
    reach.leave();
    expect(read.leave).toHaveBeenCalledTimes(1);
    const other = intent();
    reach.run(other);
    await reply(false);
    reach.stay();
    expect(reach.view().phase).toBe("idle");
    expect(other.leave).not.toHaveBeenCalled();
  });

  it("one question at a time: her tap takes the place of what waits, a read of the page does not", async () => {
    const { reach, intent, reply, asked } = setup();
    const first = intent();
    const tap = intent({ by: "her", kind: "go" });
    const later = intent();
    reach.run(first);
    reach.run(tap);
    reach.run(later);
    expect(asked()).toBe(1);
    await reply(true);
    expect([first, tap, later].map((i) => i.start.mock.calls.length)).toEqual([0, 1, 0]);
  });

  it("a newer render takes the line away but never a question on its way; leaving /field ends both", async () => {
    const { reach, intent, reply } = setup();
    reach.rendered(1);
    const tap = intent({ by: "her", kind: "go" });
    reach.run(tap);
    reach.rendered(2);
    await reply(true);
    expect(tap.start).toHaveBeenCalledTimes(1);
    reach.run(intent());
    await reply(false);
    reach.rendered(3);
    expect(reach.view()).toMatchObject({ phase: "idle", old: null });
    const gone = intent();
    reach.run(gone);
    reach.clear();
    await reply(true);
    expect(gone.start).not.toHaveBeenCalled();
  });

  it("CGR-376: the page stays marked as old until a newer render, whatever she taps", async () => {
    const { reach, intent, reply } = setup();
    reach.rendered(1);
    reach.run(intent());
    await reply(false);
    expect(reach.view().old).toEqual({ at: 1000, again: false });
    reach.stay();
    expect(reach.view()).toMatchObject({ phase: "idle", old: { again: false } });
    reach.rendered(1);
    expect(reach.view().old, "the same render is no newer one").not.toBeNull();
    reach.run(intent({ by: "her" }));
    await reply(false);
    expect(reach.view().old).toEqual({ at: 1000, again: true });
    reach.retry();
    await reply(true);
    expect(reach.view().old, "an answer alone is not yet a new page").not.toBeNull();
    reach.rendered(2);
    expect(reach.view().old).toBeNull();
  });
});

describe("CGR-375: what the card says after a step without an answer", () => {
  const step = { kind: "observe" as const, key: "before" };
  const gone = unreachableText({ at: 0, again: false }, () => "14:32");

  it("as usual: the text of every other step, with the reload", () => {
    expect(stepInterruptionView(step, "before", "now", gone)).toEqual({ text: stepInterruptedText("observe"), reloaded: false, reload: true });
  });

  it("no read since: the list is old, reload first; it never points to that list as what counts", () => {
    const shown = stepInterruptionView(step, "before", "old", gone);
    expect(shown.text).toBe("Yunelora ist gerade nicht erreichbar. Ob die Beobachtung gespeichert wurde, ist nicht bestätigt. Die Liste der Beobachtungen zeigt noch den Stand von vorher. Bitte zuerst neu laden, dann erst nochmals versuchen.");
    expect(shown.reload).toBe(true);
    expect(shown.text).not.toContain("Massgeblich");
  });

  it.each([["unchanged", "before"], ["changed", "after"]])("after the reload (%s): it says so, asks her to check, and does not send her round in circles", (_name, key) => {
    const shown = stepInterruptionView(step, key, "read", gone);
    expect(shown.text).toMatch(/^Die Seite ist neu geladen/);
    expect(shown.text).toContain("Bitte zuerst prüfen");
    expect(shown.reload).toBe(false);
  });

  it("no text of any step or report action says «nicht gespeichert»", () => {
    for (const phase of ["old", "read"] as const) {
      for (const key of ["before", "after"]) {
        const texts = [
          ...FIELD_STEP_KINDS.map((kind) => stepInterruptionView({ kind, key: "before" }, key, phase, gone).text),
          ...(["create", "edit", "correct", "sign", "withdraw", "return", "countersign"] as const).map((kind) => reportInterruptionView(kind, "before", key, phase, gone).text),
        ];
        for (const text of texts) expect(text).not.toMatch(/nicht (gespeichert|unterschrieben|beendet|begonnen)/);
      }
    }
  });

  it("the text in its field is marked as possibly stored, also when it never left the page", async () => {
    const store = createUnsentText(() => {});
    const at = { person: "her", day: "2026-12-16", visit: "v1", place: "observation" };
    const form = {};
    store.adopt(at, form);
    store.keep(at, form, { field: "Neue Beobachtung", when: "", values: { content: "A" }, opened: "{}" });
    expect(store.unsure(at)).toBe(false);
    await expect(store.send(at, async () => { throw new Error("cut"); })).rejects.toThrow();
    expect(store.unsure(at)).toBe(true);
    await store.send(at, async () => ({ ok: true }));
    expect(store.unsure(at)).toBe(false);
  });
});

describe("a failed step reads the page only through the question", () => {
  const hooks = (over: Partial<FieldStepHooks> = {}): FieldStepHooks => ({ setPending: vi.fn(), setError: vi.fn(), setInterrupted: vi.fn(), refresh: vi.fn(), ...over });

  it.each(["guard", "site"] as const)("the reload after a lost answer waits (%s); the command itself is sent at once", async (where) => {
    const waiting: (() => void)[] = [];
    const read = (start: () => void) => void waiting.push(start);
    const command = vi.fn(async () => { throw new Error("cut"); });
    const h = where === "site" ? hooks({ read }) : hooks({ guard: { tap: () => 1, committed: vi.fn(), read } });
    await runFieldStep("observe", "k", command, h);
    expect(command).toHaveBeenCalledTimes(1);
    expect(h.setInterrupted).toHaveBeenLastCalledWith({ kind: "observe", key: "k" });
    expect(h.refresh).not.toHaveBeenCalled();
    waiting[0]();
    expect(h.refresh).toHaveBeenCalledTimes(1);
  });

  it("a page without the question reads at once, as before", () => {
    const h = hooks();
    refreshAfterFailure(h);
    expect(h.refresh).toHaveBeenCalledTimes(1);
  });
});

describe("«Seite neu laden» on a card keeps her text", () => {
  const at = (visit = "v1", person = "her"): UnsentAt => ({ person, day: "2026-12-16", visit, place: "observation" });
  const typed = (text: string) => ({ field: "Neue Beobachtung", when: "08:20 – 08:28", values: { content: text }, opened: "{}" });

  it("the form that opens anew gets it back, with what is known about it", async () => {
    const later: (() => void)[] = [];
    const store = createUnsentText((run) => later.push(run));
    const old = {};
    store.settle("her", "2026-12-16");
    store.adopt(at(), old);
    store.keep(at(), old, typed("A"));
    await expect(store.send(at(), async () => { throw new Error("cut"); })).rejects.toThrow();
    store.holdAll();
    expect(store.held(at())?.values, "read by the new form while it renders").toEqual({ content: "A" });
    expect(store.held(at("v2")), "never at another visit").toBeNull();
    expect(store.held(at("v1", "him")), "never for another person").toBeNull();
    const fresh = {};
    store.release(at(), old);
    store.adopt(at(), fresh);
    store.settle("her", "2026-12-16");
    later.forEach((run) => run());
    expect(store.restored(at())).toBe("unsure");
    expect(store.any()).toBe(true);
    expect(store.lost()).toEqual([]);
  });

  it("a text whose form does not open again is named, not dropped in silence", () => {
    const store = createUnsentText(() => {});
    const old = {};
    store.adopt(at(), old);
    store.keep(at(), old, typed("A"));
    expect(store.open().map(unsentFieldText)).toEqual(["Neue Beobachtung (08:20 – 08:28)"]);
    store.holdAll();
    store.release(at(), old);
    store.settle("her", "2026-12-16");
    expect(store.lost()).toHaveLength(1);
    expect(store.any()).toBe(false);
  });
});

describe("the words claim only what the app knows", () => {
  const all = [
    REACH_CHECKING_TEXT, pageOldText("14:32"), unreachableText(null, () => ""), unreachableText({ at: 0, again: true }, () => "14:32"),
    ...[{ kind: "reload" as const }, { kind: "go" as const }, { kind: "go" as const, label: "Team" }].flatMap((view) => Object.values(reachWords(view))),
  ];

  it("nothing about her reception, and nothing about whether a step was saved", () => {
    for (const text of all) expect(text).not.toMatch(/empfang|offline|internet|handy|netz|gespeichert|gesendet/i);
  });

  it("a second failed try names the time", () => {
    expect(all).toContain("Yunelora ist weiterhin nicht erreichbar (14:32).");
  });

  it("the safety alert value says «nicht bestätigt», like every other step", () => {
    expect(FIELD_STEP_KINDS).toContain("safety_alert");
    expect(stepInterruptedText("safety_alert")).toContain("nicht bestätigt");
    expect(stepInterruptedText("safety_alert")).not.toMatch(/nicht gespeichert/);
  });

  it("it touches no browser storage and no log", () => {
    for (const file of ["src/features/field/reach.ts", "src/components/layout/reach-notice.tsx", "src/lib/ui/page-read.tsx"]) {
      const code = readFileSync(file, "utf8").replace(/^\s*(\/\/|\*|\/\*).*$/gm, "");
      expect(code, file).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie|history\.|console\.|logEvent/);
    }
  });
});

// Every place of /field that reads the page again or moves on, so that a new one cannot be added without the question.
const FILES = [...new Set([
  ...pageFiles("field").map((file) => file.slice(file.indexOf("src/"))),
  "src/app/(protected)/field/error.tsx",
  "src/components/layout/stale-view-line.tsx",
  "src/components/layout/reach-notice.tsx",
  "src/lib/ui/page-read.tsx",
  "src/lib/ui/write-guard.tsx",
])];

type Place = { file: string; text: string; through: string | null };

function places(file: string, code = readFileSync(file, "utf8")): Place[] {
  const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: Place[] = [];
  const leaves = (call: ts.CallExpression) => {
    const text = call.expression.getText().replace(/\s/g, "");
    return /^(router|routerRef\.current)\.(refresh|push|replace|back)$|^window\.location\.(reload|assign|replace)$|^retryRef\.current$/.test(text);
  };
  const through = (call: ts.Node): string | null => {
    for (let node = call; node.parent; node = node.parent) {
      const up = node.parent;
      if (ts.isPropertyAssignment(up) && up.name.getText() === "refresh") return "step hook";
      if (ts.isCallExpression(up) && up.arguments.includes(node as ts.Expression)) {
        const name = up.expression.getText();
        if (/(^|\.)(read|go|run)$/.test(name)) return name;
        if (name === "useCommittedGuard") return name;
      }
      // The branch for a page that does not ask (/team, /intake): `page ? … : <here>`, `if (page) … else <here>`.
      if (ts.isConditionalExpression(up) && up.whenFalse === node && /^(page|route)$/.test(up.condition.getText())) return "no question on this page";
      if (ts.isIfStatement(up) && up.elseStatement === node && up.expression.getText() === "page") return "no question on this page";
      // `const reload = () => …`, handed to `page.read` or `page.request` where the page asks.
      if (ts.isVariableDeclaration(up) && up.name.getText() === "reload"
        && /if \(page\) page\.(read\(reload\)|request\(\{[^}]*\breload \}\));/.test(source.text)) return "page.read/request";
    }
    return null;
  };
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && leaves(node)) found.push({ file, text: node.getText(), through: through(node) });
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

describe("catalogue: /field never leaves the page without asking", () => {
  const all = FILES.flatMap((file) => places(file));

  it("every read and every move goes through the one question", () => {
    expect(all.filter((p) => p.through === null)).toEqual([]);
    expect(all.length, "the search still finds them").toBeGreaterThan(20);
  });

  it("a check of the check: the same calls without the question are found", () => {
    const loose = `function A() {
      const go = () => router.push("/team");
      return <button onClick={() => window.location.reload()} onFocus={() => void track(async () => router.refresh())} />;
    }`;
    expect(places("loose.tsx", loose).map((p) => p.through)).toEqual([null, null, null]);
  });

  it("the buttons of the cards use the shared reload", () => {
    for (const file of ["src/app/(protected)/field/interrupted-alert.tsx", "src/app/(protected)/field/committed-line.tsx", "src/app/(protected)/field/report-section.tsx", "src/lib/ui/write-guard.tsx"]) {
      expect(readFileSync(file, "utf8"), file).toContain("useReloadPage()");
    }
  });

  it("the links are held on /field only", () => {
    const shell = readFileSync("src/components/layout/AppShell.tsx", "utf8");
    expect(shell).toContain('const onField = pathname === "/field";');
    expect(shell).toContain("useHeldLinks(onField)");
    expect(shell).toContain("{onField && <ReachNotice />}");
  });

  it("the calls of the report draft and the safety alert value cannot leave a button locked", () => {
    const panel = readFileSync("src/app/(protected)/field/report-assist-panel.tsx", "utf8");
    for (const command of ["proposeReportDraft", "recordReportInput", "decideReportDraftLine"]) expect(panel).toContain(`catchInterruption(() => ${command}(`);
    expect(readFileSync("src/components/door/SafetyAlertForm.tsx", "utf8")).toContain("settleFieldAction(() => guard.track(");
  });
});
