import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  FIELD_STEP_KINDS,
  STEP_REFUSED_FALLBACK,
  correctionIntent,
  fieldStateKey,
  heldAfterOutcome,
  keyForIntent,
  runFieldStep,
  stepInterruptedText,
  stepInterruptionMessage,
  stepReloadedText,
  type FieldActionResult,
  type FieldStepKind,
  type StepInterruption,
} from "@/features/field/action-failure";
import { DRAFT_REFUSED_PREFIX, runVisitAction, type VisitActionDeps } from "@/features/field/visit-action";
import type { FieldAction } from "@/features/field/rules";

// FIELD-ERR-F2 (brief docs/agents/briefs/FIELD-ERR-F2.md with the PO amendment 2026-11-30 09:39). Before this package
// every /field step outside the report card awaited its server action without try/catch: a throw left «Wird gespeichert
// …» (or a disabled button) and no message. Fixed, checkable rule; no AI.

function recorder() {
  const log: string[] = [];
  let interrupted: StepInterruption | null = null;
  let error: string | null = null;
  const hooks = {
    setPending: vi.fn((on: boolean) => log.push(on ? "pending:on" : "pending:off")),
    setError: vi.fn((text: string | null) => { error = text; }),
    setInterrupted: vi.fn((i: StepInterruption | null) => { interrupted = i; }),
    refresh: vi.fn(() => log.push("refresh")),
  };
  return { hooks, log, state: () => ({ interrupted, error }) };
}

const throwing = () => Promise.reject(new TypeError("Failed to fetch"));

describe("runFieldStep: the one way a /field step runs", () => {
  it.each(FIELD_STEP_KINDS)("%s: a throw frees the button, sets the message with the key at the failure, reloads", async (kind) => {
    const r = recorder();
    const outcome = await runFieldStep(kind, "key-at-tap", throwing, r.hooks);
    expect(outcome).toEqual({ kind: "interrupted" });
    expect(r.log).toEqual(["pending:on", "pending:off", "refresh"]);
    expect(r.state().interrupted).toEqual({ kind, key: "key-at-tap" });
    expect(r.state().error).toBeNull();
  });

  it.each(FIELD_STEP_KINDS)("%s: a refusal shows its own text as before (no interruption)", async (kind) => {
    const r = recorder();
    const outcome = await runFieldStep(kind, "k", async () => ({ ok: false, error: "Status passt nicht." }), r.hooks);
    expect(outcome).toMatchObject({ kind: "refused", error: "Status passt nicht." });
    expect(r.state()).toEqual({ interrupted: null, error: "Status passt nicht." });
    expect(r.log).toEqual(["pending:on", "pending:off"]);
  });

  it("a refusal reloads only where the caller did before (refreshOnRefusal); the fallback text when none is given", async () => {
    const r = recorder();
    await runFieldStep("accept_cover", "k", async () => ({ ok: false }), r.hooks, { refreshOnRefusal: true });
    expect(r.state().error).toBe(STEP_REFUSED_FALLBACK);
    expect(r.log).toEqual(["pending:on", "pending:off", "refresh"]);
  });

  it("done: the waiting state is reset, the caller decides refresh or navigation (the runner does not reload)", async () => {
    const r = recorder();
    const outcome = await runFieldStep("start", "k", async () => ({ ok: true }), r.hooks);
    expect(outcome).toEqual({ kind: "done", result: { ok: true } });
    expect(r.log).toEqual(["pending:on", "pending:off"]);
    expect(r.state()).toEqual({ interrupted: null, error: null });
  });

  it("a new tap clears the old message first; a malformed answer is never «done» (fail closed)", async () => {
    const r = recorder();
    await runFieldStep("start", "k", throwing, r.hooks);
    const outcome = await runFieldStep("start", "k", async () => undefined as unknown as FieldActionResult, r.hooks);
    expect(outcome.kind).toBe("refused");
    expect(r.hooks.setInterrupted).toHaveBeenNthCalledWith(3, null);
    expect(r.state().interrupted).toBeNull();
  });
});

describe("stepInterruptedText: claims no outcome (CGR-297 (1), (2))", () => {
  it.each(FIELD_STEP_KINDS)("%s", (kind) => {
    const text = stepInterruptedText(kind);
    expect(text).toMatch(/^Verbindung unterbrochen\. Ob .+ wurde, ist nicht bestätigt\. Massgeblich ist .+\./);
    expect(text).toContain("bitte Seite neu laden");
    expect(text).not.toMatch(/nicht (begonnen|beendet|gespeichert|korrigiert|abgesagt|übernommen|verschoben|gesetzt|fortgesetzt|gemeldet|zurückgegeben)\b/);
    expect(stepReloadedText(kind)).toMatch(/^Die Verbindung war unterbrochen\. .+ ist neu geladen\.$/);
  });
  it("names the act of the time-relevant steps", () => {
    expect(stepInterruptedText("start")).toContain("Ob der Einsatz begonnen wurde");
    expect(stepInterruptedText("complete")).toContain("Ob der Einsatz beendet wurde");
    expect(stepInterruptedText("correct_time")).toContain("Ob die Zeit korrigiert wurde");
    expect(stepReloadedText("start")).toBe("Die Verbindung war unterbrochen. Der Status oben ist neu geladen.");
  });
});

describe("stepInterruptionMessage: the reloaded state replaces the «nicht bestätigt» text", () => {
  const i: StepInterruption = { kind: "start", key: fieldStateKey("on_the_way", []) };
  it("same stored state → «nicht bestätigt», with the reload button", () => {
    expect(stepInterruptionMessage(i, fieldStateKey("on_the_way", []))).toEqual({ text: stepInterruptedText("start"), reloaded: false });
  });
  it("a different stored state → the neutral text", () => {
    expect(stepInterruptionMessage(i, fieldStateKey("started", [{ type: "started" }]))).toEqual({ text: stepReloadedText("start"), reloaded: true });
  });
  // FIELD-DRAFT-MISSING: replaces «own texts of the draft case». There is one request, so a lost answer after «Beenden» says
  // what every other step says: nothing is claimed, and the reloaded card (status and report) counts.
  it("a lost answer after «Beenden» uses the texts of every step", () => {
    const d: StepInterruption = { kind: "complete", key: fieldStateKey("started") };
    expect(stepInterruptionMessage(d, fieldStateKey("started")).text).toContain("Ob der Einsatz beendet wurde, ist nicht bestätigt.");
    expect(stepInterruptionMessage(d, fieldStateKey("completed")).text).toBe("Die Verbindung war unterbrochen. Der Status oben ist neu geladen.");
  });
  it("fieldStateKey: undefined and null are the same stored fact; order counts", () => {
    expect(fieldStateKey(undefined, 1)).toBe(fieldStateKey(null, 1));
    expect(fieldStateKey(1, 2)).not.toBe(fieldStateKey(2, 1));
  });
});

describe("runVisitAction: status buttons and the report draft after «Beenden» (amendment 09:39, decision 2)", () => {
  function deps(over: Partial<VisitActionDeps> & { command: VisitActionDeps["command"] }) {
    const r = recorder();
    const push = vi.fn();
    let n = 0;
    const d: VisitActionDeps = {
      visitId: "v1", stateKey: "visit-key", afterCompleteHref: null,
      hooks: r.hooks, push, mintKey: () => `key-${++n}`, setCommitted: vi.fn(), ...over,
    };
    return { d, r, push };
  }
  const ACTIONS: FieldAction[] = ["depart", "start", "pause", "resume", "complete"];

  it.each(ACTIONS)("%s throws → message without outcome, button free, reload, sent once, no navigation", async (action) => {
    const command = vi.fn(throwing);
    const { d, r, push } = deps({ command, afterCompleteHref: "/field?datum=2026-11-29" });
    await runVisitAction(action, d);
    expect(r.state().interrupted).toEqual({ kind: action, key: "visit-key" });
    expect(r.hooks.refresh).toHaveBeenCalledTimes(1);
    expect(r.log).toContain("pending:off");
    expect(command).toHaveBeenCalledTimes(1);
    expect(push).not.toHaveBeenCalled();
  });

  it.each(ACTIONS)("%s refused → its text, reload (as before)", async (action) => {
    const command = vi.fn(async () => ({ ok: false, error: "Status passt nicht." }));
    const { d, r } = deps({ command });
    await runVisitAction(action, d);
    expect(r.state()).toEqual({ interrupted: null, error: "Status passt nicht." });
    expect(r.hooks.refresh).toHaveBeenCalledTimes(1);
    expect(command).toHaveBeenCalledTimes(1);
  });

  it("each tap draws a new key (T10); the command gets the visit", async () => {
    const command = vi.fn(async () => ({ ok: true }));
    const { d } = deps({ command });
    await runVisitAction("start", d);
    expect(command).toHaveBeenCalledWith({ visitId: "v1", idempotencyKey: "key-1" });
  });

  // FIELD-DRAFT-MISSING: the draft is made on the server, in the request of the completion. These three cases replace the
  // ones that described a second call from the browser (draft throws, button waits for both calls, draft refused).
  it("complete: the answer is lost → nothing is claimed, the stored state is read again, no navigation, nothing is sent twice", async () => {
    const command = vi.fn(throwing);
    const { d, r, push } = deps({ command, afterCompleteHref: "/field?datum=2026-11-29" });
    await runVisitAction("complete", d);
    expect(r.state().interrupted).toEqual({ kind: "complete", key: "visit-key" });
    expect(r.state().error).toBeNull();
    expect(push).not.toHaveBeenCalled();
    expect(r.hooks.refresh).toHaveBeenCalledTimes(1);
    expect(r.log.indexOf("pending:off")).toBeGreaterThan(-1);
    expect(command).toHaveBeenCalledTimes(1);
  });

  it("the button stays waiting until the one answer for both steps is there (no second «Beenden» in between)", async () => {
    const order: string[] = [];
    const r = recorder();
    const { d } = deps({
      command: vi.fn(async () => {
        order.push("complete");
        await Promise.resolve();
        order.push(r.log.includes("pending:off") ? "draft-after-free" : "draft-while-waiting");
        return { ok: true, draft: { ok: true } };
      }),
    });
    d.hooks = r.hooks;
    await runVisitAction("complete", d);
    expect(order).toEqual(["complete", "draft-while-waiting"]);
    expect(r.log).toEqual(["pending:on", "pending:off"]);
  });

  it("complete ok, draft refused → the existing text, no navigation", async () => {
    const { d, r, push } = deps({
      command: vi.fn(async () => ({ ok: true, draft: { ok: false, error: "Kein Beginn erfasst." } })),
      afterCompleteHref: "/field?datum=2026-11-29",
    });
    await runVisitAction("complete", d);
    expect(r.state().error).toBe(`${DRAFT_REFUSED_PREFIX}Kein Beginn erfasst.`);
    expect(r.state().interrupted).toBeNull();
    expect(push).not.toHaveBeenCalled();
    // The answer already carries the page with the missing report named; a reload would read it a second time.
    expect(r.hooks.refresh).not.toHaveBeenCalled();
  });

  // FIELD-57014a R1 (PO decision 2026-12-08 20:39): «else reload» became «else nothing»: the command behind
  // «Einsatz abschliessen» revalidates /field, so the answer already carries the re-rendered page (a reload was a second render).
  it("complete and draft ok → navigation to the carried visit's own day (BK-e1c), else no client reload (FIELD-57014a)", async () => {
    const a = deps({ command: vi.fn(async () => ({ ok: true, draft: { ok: true } })), afterCompleteHref: "/field?datum=2026-11-29" });
    await runVisitAction("complete", a.d);
    expect(a.push).toHaveBeenCalledWith("/field?datum=2026-11-29");
    expect(a.r.hooks.refresh).not.toHaveBeenCalled();
    const b = deps({ command: vi.fn(async () => ({ ok: true, draft: { ok: true } })) });
    await runVisitAction("complete", b.d);
    expect(b.push).not.toHaveBeenCalled();
    expect(b.r.hooks.refresh).not.toHaveBeenCalled();
  });
});

describe("correction key per intent (amendment 09:39, decision 1, option a)", () => {
  const mint = (() => { let n = 0; return () => `k${++n}`; })();
  const intent = correctionIntent(42, "2026-11-30T08:40:00.000Z", "Beginn zu spät getippt");

  it("stays the same after a throw, so the retry is answered `duplicate`", () => {
    const held = keyForIntent(null, intent, mint);
    const kept = heldAfterOutcome(held, { kind: "interrupted" });
    expect(kept).toBe(held);
    expect(keyForIntent(kept, intent, mint).key).toBe(held.key);
  });
  it("changes after ok and after a refusal", () => {
    const held = keyForIntent(null, intent, mint);
    expect(heldAfterOutcome(held, { kind: "done" })).toBeNull();
    expect(heldAfterOutcome(held, { kind: "refused" })).toBeNull();
    expect(keyForIntent(null, intent, mint).key).not.toBe(held.key);
  });
  it("a changed time or a changed reason is a new intent (new key); surrounding blanks are not", () => {
    const held = keyForIntent(null, intent, mint);
    expect(keyForIntent(held, correctionIntent(42, "2026-11-30T08:45:00.000Z", "Beginn zu spät getippt"), mint).key).not.toBe(held.key);
    expect(keyForIntent(held, correctionIntent(42, "2026-11-30T08:40:00.000Z", "anderer Grund"), mint).key).not.toBe(held.key);
    expect(keyForIntent(held, correctionIntent(43, "2026-11-30T08:40:00.000Z", "Beginn zu spät getippt"), mint).key).not.toBe(held.key);
    expect(keyForIntent(held, correctionIntent(42, "2026-11-30T08:40:00.000Z", "  Beginn zu spät getippt "), mint).key).toBe(held.key);
  });
});

// Catalogue: every caller named in the brief (and `take()`, decision 3) runs through the shared helper; no server
// action of these files is awaited bare any more (the fault this package removes).
const DIR = "src/app/(protected)/field";
const CALLERS: { file: string; commands: string[]; kinds: FieldStepKind[] }[] = [
  { file: "field-client.tsx", commands: ["COMMANDS[action]", "completeVisitWithReport", "recordObservation", "correctVisitTime", "moveVisitToToday"], kinds: ["observe", "correct_time", "move_today"] },
  { file: "visit-lifecycle.tsx", commands: ["cancelVisit", "endVisitNotCompleted", "recordNoShow", "recordNoShowOutcome"], kinds: ["cancel", "end_not_completed", "no_show", "no_show_outcome"] },
  { file: "quality-section.tsx", commands: ["recordQualityEvent", "setQualityEventStatus", "setQualityHold"], kinds: ["quality_event", "quality_status", "quality_hold"] },
  { file: "cover-section.tsx", commands: ["acceptCover", "withdrawCover"], kinds: ["accept_cover", "withdraw_cover"] },
  { file: "absence-section.tsx", commands: ["takeOpenVisit"], kinds: ["take"] },
];

describe("catalogue: the /field callers of FIELD-ERR-F2", () => {
  it.each(CALLERS)("$file awaits none of its commands bare and names each step kind", ({ file, commands, kinds }) => {
    const source = readFileSync(`${DIR}/${file}`, "utf8");
    for (const command of commands) {
      const bare = new RegExp(`await\\s+${command.replace(/[[\]]/g, "\\$&")}\\(`);
      expect(source, `${file}: await ${command}(`).not.toMatch(bare);
    }
    for (const kind of kinds) expect(source, `${file}: ${kind}`).toContain(`"${kind}"`);
    expect(source).toMatch(/runFieldStep|catchInterruption/);
    expect(source).toContain("<InterruptedAlert");
  });
  it("the status buttons go through runVisitAction", () => {
    const source = readFileSync(`${DIR}/field-client.tsx`, "utf8");
    expect(source).toContain("await runVisitAction(action,");
  });
});
