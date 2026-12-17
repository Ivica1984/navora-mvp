// FIELD-TEXT-KEEP (brief docs/agents/briefs/FIELD-TEXT-KEEP.md): the rule for unsent text without React. The behaviour in
// the real app is tests/e2e/field-text-keep.spec.ts.
import { readFileSync, readdirSync } from "node:fs";
import ts from "typescript";
import { describe, expect, it, vi } from "vitest";
import { createSavedStepReload } from "@/features/field/saved-step-reload";
import { createUnsentText, unsentBackText, unsentLostText, unsentWaitingText, type UnsentAt } from "@/features/field/unsent-text";

const HER = "person-a";
const at = (over: Partial<UnsentAt> = {}): UnsentAt => ({ person: HER, day: "2026-12-16", visit: "v1", place: "observation", ...over });
const input = (content: string) => ({ field: "Neue Beobachtung", when: "08:20 – 08:28", values: { content, handover: true }, opened: "{}" });

/** A store whose microtasks run when the test says so, like the end of React's clean-up and mount pass. */
function setup() {
  const queue: (() => void)[] = [];
  const store = createUnsentText((run) => queue.push(run));
  const flush = () => queue.splice(0).forEach((run) => run());
  const type = (text: string, where = at(), owner = {}) => {
    store.adopt(where, owner);
    store.keep(where, owner, input(text));
    return owner;
  };
  /** The error page replaces the page: clean-up of the form, then `hold`, then the microtasks. */
  const fail = (forms: [UnsentAt, object][]) => {
    for (const [where, owner] of forms) store.release(where, owner);
    store.hold();
    flush();
  };
  return { store, flush, type, fail };
}

describe("text survives the error page, at its own form only", () => {
  it("comes back to the same form of the same visit for the same person, with every field of the form", () => {
    const { store, type, fail } = setup();
    fail([[at(), type("A")]]);
    expect(store.anyHeld()).toBe(true);
    expect(store.held(at())?.values).toEqual({ content: "A", handover: true });
    store.adopt(at(), {});
    store.settle(HER, "2026-12-16");
    expect(store.restored(at())).toBe("typed");
    expect(store.held(at()), "taken once").toBeNull();
    expect(store.lost()).toEqual([]);
  });

  it("never at another visit, another form or for another person", () => {
    const { store, type, fail } = setup();
    fail([[at(), type("A")]]);
    expect(store.held(at({ visit: "v2" }))).toBeNull();
    expect(store.held(at({ place: "cancel" }))).toBeNull();
    expect(store.held(at({ person: "person-b" }))).toBeNull();
  });

  it("another person's page deletes it without naming it", () => {
    const { store, type, fail } = setup();
    fail([[at(), type("A")]]);
    store.settle("person-b", "2026-12-16");
    expect(store.lost()).toEqual([]);
    expect(store.held(at())).toBeNull();
  });

  it("sign-out deletes text and notices", () => {
    const { store, type, fail } = setup();
    fail([[at(), type("A")], [at({ visit: "v2" }), type("B", at({ visit: "v2" }))]]);
    store.settle(HER, "2026-12-16");
    expect(store.lost()).toHaveLength(2);
    store.clear();
    expect(store.lost()).toEqual([]);
    expect(store.anyHeld()).toBe(false);
  });

  it("survives a second failure after it came back", () => {
    const { store, type, fail } = setup();
    fail([[at(), type("A")]]);
    const again = {};
    store.adopt(at(), again);
    fail([[at(), again]]);
    expect(store.held(at())?.values).toMatchObject({ content: "A" });
  });
});

describe("text goes when she is done with it", () => {
  it("a form closed or left without an error page is forgotten, also if an error page follows later", () => {
    const { store, flush, type } = setup();
    const owner = type("A");
    store.release(at(), owner);
    flush();
    store.hold();
    expect(store.anyHeld()).toBe(false);
  });

  it("a form emptied again is forgotten", () => {
    const { store, type, fail } = setup();
    const owner = type("A");
    store.keep(at(), owner, null);
    fail([[at(), owner]]);
    expect(store.anyHeld()).toBe(false);
  });

  it("a new form in the same place does not inherit the text of the closed one", () => {
    const { store, flush, type } = setup();
    const owner = type("A");
    const next = {};
    store.release(at(), owner);
    store.adopt(at(), next);
    flush();
    store.release(at(), next);
    store.hold();
    expect(store.anyHeld()).toBe(false);
  });

  it("React's double mount in development keeps the text", () => {
    const { store, flush, type } = setup();
    const owner = type("A");
    store.release(at(), owner);
    store.adopt(at(), owner);
    flush();
    store.release(at(), owner);
    store.hold();
    expect(store.held(at())?.values).toMatchObject({ content: "A" });
  });
});

describe("sent text does not come back, and an unknown result is never called unsaved", () => {
  it("answered ok before or after the error page: gone", async () => {
    for (const late of [false, true]) {
      const { store, type, fail } = setup();
      const owner = type("A");
      let answer: (r: { ok: boolean }) => void = () => {};
      const sent = store.send(at(), () => new Promise<{ ok: boolean }>((r) => { answer = r; }));
      if (late) fail([[at(), owner]]);
      answer({ ok: true });
      expect(await sent).toEqual({ ok: true });
      if (!late) fail([[at(), owner]]);
      expect(store.anyHeld()).toBe(false);
    }
  });

  it("refused: it is still unsent and comes back as such", async () => {
    const { store, type, fail } = setup();
    const owner = type("A");
    await store.send(at(), async () => ({ ok: false }));
    fail([[at(), owner]]);
    store.adopt(at(), {});
    expect(store.restored(at())).toBe("typed");
  });

  it("no answer: it comes back with «nicht bestätigt», and the error still reaches the caller", async () => {
    const { store, type, fail } = setup();
    const owner = type("A");
    await expect(store.send(at(), () => Promise.reject(new Error("cut")))).rejects.toThrow("cut");
    fail([[at(), owner]]);
    store.adopt(at(), {});
    expect(store.restored(at())).toBe("unsure");
  });

  it("back on the screen while its answer is on the way: not confirmed, then the form is emptied", async () => {
    const { store, type, fail } = setup();
    const owner = type("A");
    let answer: (r: { ok: boolean }) => void = () => {};
    const sent = store.send(at(), () => new Promise<{ ok: boolean }>((r) => { answer = r; }));
    fail([[at(), owner]]);
    const emptied = vi.fn();
    store.adopt(at(), {}, emptied);
    expect(store.restored(at())).toBe("unsure");
    answer({ ok: true });
    await sent;
    expect(emptied).toHaveBeenCalledTimes(1);
    expect(store.restored(at())).toBeNull();
  });

  it("the repeat key of a correction comes back with its text after a lost answer, also when she edits in between", async () => {
    const { store, type, fail } = setup();
    const owner = type("A");
    store.keepResend(at(), { intent: "i", key: "k1" });
    await expect(store.send(at(), () => Promise.reject(new Error("cut")))).rejects.toThrow("cut");
    store.keep(at(), owner, input("B"));
    fail([[at(), owner]]);
    expect(store.held(at())?.resend).toEqual({ intent: "i", key: "k1" });
    store.keepResend(at(), null);
    expect(store.held(at())?.resend).toBeUndefined();
  });

  it("text typed after the tap is not deleted by the answer to the earlier text", async () => {
    const { store, type, fail } = setup();
    const owner = type("A");
    let answer: (r: { ok: boolean }) => void = () => {};
    const sent = store.send(at(), () => new Promise<{ ok: boolean }>((r) => { answer = r; }));
    store.keep(at(), owner, input("A and more"));
    answer({ ok: true });
    await sent;
    fail([[at(), owner]]);
    expect(store.held(at())?.values).toMatchObject({ content: "A and more" });
  });

  it("keeping, holding and restoring never call the command", () => {
    const { store, type, fail } = setup();
    const command = vi.fn();
    fail([[at(), type("A")]]);
    store.adopt(at(), {}, command);
    store.settle(HER, "2026-12-16");
    expect(command).not.toHaveBeenCalled();
  });
});

describe("text whose form is gone is never lost silently and never shown elsewhere", () => {
  it("names the field and the visit's time, not the text", () => {
    const { store, type, fail } = setup();
    fail([[at(), type("Geheimer Text")]]);
    store.settle(HER, "2026-12-16");
    expect(store.lost()).toEqual([{ field: "Neue Beobachtung", when: "08:20 – 08:28", state: "typed" }]);
    expect(store.held(at())).toBeNull();
    const line = unsentLostText(store.lost()[0]);
    expect(line).toBe("Dein Text konnte nicht zurückgeholt werden: Neue Beobachtung (08:20 – 08:28). Er wurde nicht gespeichert.");
    store.dismissLost();
    expect(store.lost()).toEqual([]);
  });

  it("another day's page keeps it for its own day", () => {
    const { store, type, fail } = setup();
    fail([[at(), type("A")]]);
    store.settle(HER, "2026-12-17");
    expect(store.lost()).toEqual([]);
    expect(store.held(at())?.values).toMatchObject({ content: "A" });
  });

  it("after midnight the new day's page names it and its day, until she has been there", () => {
    const { store, type, fail } = setup();
    fail([[at(), type("A")]]);
    store.settle(HER, "2026-12-17");
    expect(store.waiting()).toEqual([{ field: "Neue Beobachtung", when: "08:20 – 08:28", state: "typed", day: "2026-12-16" }]);
    expect(store.waiting(), "a stable snapshot for React").toBe(store.waiting());
    expect(unsentWaitingText(store.waiting()[0], "Mi 16.12.")).toContain("Neue Beobachtung (08:20 – 08:28)");
    store.settle(HER, "2026-12-16");
    expect(store.waiting()).toEqual([]);
    expect(store.lost()).toHaveLength(1);
  });

  it("the words never say «nicht gespeichert» when the result is not known", () => {
    expect(unsentBackText("unsure")).not.toMatch(/nicht gespeichert/);
    expect(unsentLostText({ field: "x", when: "", state: "unsure" })).not.toMatch(/nicht gespeichert/);
    expect(unsentBackText("typed")).toMatch(/noch nicht gespeichert/);
  });
});

describe("UXR-441: the error page's words follow the saved step of this page", () => {
  it("saved until a newer render is on the screen, also after the one reload was used", () => {
    const s = createSavedStepReload();
    expect(s.isSaved()).toBe(false);
    s.rendered(1);
    expect(s.isSaved()).toBe(false);
    s.saved(s.current());
    s.claim();
    expect(s.isSaved()).toBe(true);
    s.rendered(2);
    expect(s.isSaved()).toBe(false);
  });

  it("the error page does not read the 2-minute mark shared with /team", () => {
    expect(readFileSync("src/app/(protected)/field/error.tsx", "utf8")).not.toMatch(/committed-write|useRecentCommittedWrite/);
  });
});

// Every free-text field of /field, so a new one cannot be added without this rule.
const FILES = [
  ...readdirSync("src/app/(protected)/field").filter((f) => f.endsWith(".tsx")).map((f) => `src/app/(protected)/field/${f}`),
  "src/components/door/SafetyAlertForm.tsx",
  "src/components/lifecycle/InterruptionFollowupForm.tsx",
];

describe("catalogue: every free-text field of /field is kept", () => {
  it.each(FILES)("%s", (file) => {
    const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const loose: string[] = [];
    const visit = (node: ts.Node, kept: boolean) => {
      let inside = kept;
      if (ts.isJsxElement(node) && node.openingElement.tagName.getText() === "UnsentForm") inside = true;
      if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
        const tag = node.tagName.getText();
        const text = node.getText();
        const typed = tag === "textarea" || (tag === "input" && !/\btype=/.test(text));
        // `SummaryField` is the one shared text field; it is checked where it is used.
        const shared = (tag === "textarea" && /name="summary"/.test(text)) || /data-testid="report-assist-notes"/.test(text);
        if ((typed && !shared && !inside) || (tag === "SummaryField" && !inside)) loose.push(text.slice(0, 80));
      }
      ts.forEachChild(node, (child) => visit(child, inside));
    };
    visit(source, false);
    expect(loose).toEqual([]);
  });

  it("the notes of the report draft are kept as state", () => {
    expect(readFileSync("src/app/(protected)/field/report-assist-panel.tsx", "utf8")).toContain("useUnsentState(place");
  });

  it("nothing of it touches browser storage, an address or a log", () => {
    for (const file of ["src/features/field/unsent-text.ts", "src/lib/ui/unsent-text.tsx"]) {
      const code = readFileSync(file, "utf8").replace(/^\s*(\/\/|\*|\/\*).*$/gm, "");
      expect(code).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie|history\.|location|console\.|logEvent|fetch\(/);
    }
  });
});
