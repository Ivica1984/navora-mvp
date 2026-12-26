import { describe, expect, it } from "vitest";
import {
  INTERRUPTED_RELOADED_TEXT,
  interruptedText,
  interruptionMessage,
  reportStateKey,
  settleFieldAction,
  type ReportActionKind,
} from "@/features/field/action-failure";

// FIELD-ERR-F1 (STG-SIG-1; PO amendment 2026-11-29 14:39, CGR-297 (1)–(5), AUT-258). Before this package `run()` in
// report-section.tsx awaited the action without try/catch: a thrown action left «Wird gespeichert …» and no message.
const KINDS: ReportActionKind[] = ["create", "edit", "correct", "sign", "withdraw", "return", "countersign"];

describe("settleFieldAction", () => {
  it("a thrown action is «interrupted», never «done» and never a refusal with a guessed reason", async () => {
    await expect(settleFieldAction(() => Promise.reject(new TypeError("Failed to fetch")), "x")).resolves.toEqual({ kind: "interrupted" });
    await expect(settleFieldAction(() => { throw new Error("sync"); }, "x")).resolves.toEqual({ kind: "interrupted" });
  });
  it("a refusal keeps the database's own text, or the fallback when it has none", async () => {
    await expect(settleFieldAction(async () => ({ ok: false, error: "Bericht ist kein Entwurf." }), "fb")).resolves.toEqual({ kind: "refused", error: "Bericht ist kein Entwurf." });
    await expect(settleFieldAction(async () => ({ ok: false }), "fb")).resolves.toEqual({ kind: "refused", error: "fb" });
  });
  it("only an explicit ok: true is «done» (fail closed on a malformed answer)", async () => {
    await expect(settleFieldAction(async () => ({ ok: true }), "fb")).resolves.toEqual({ kind: "done" });
    await expect(settleFieldAction(async () => undefined as unknown as { ok: boolean }, "fb")).resolves.toEqual({ kind: "refused", error: "fb" });
  });
});

describe("interruptedText (CGR-297 (1), (4))", () => {
  it.each(KINDS)("%s: claims no outcome, points to the stored status and to a page reload", (kind) => {
    const text = interruptedText(kind);
    expect(text).toMatch(/^Verbindung unterbrochen\. Ob .+ wurde, ist nicht bestätigt\./);
    expect(text).toContain("Massgeblich ist der Status oben.");
    expect(text).toContain("Seite neu laden");
    expect(text).not.toMatch(/nicht unterschrieben|nicht gespeichert|nicht gegengezeichnet|abgeschlossen/);
  });
  it("names the act of each action", () => {
    expect(interruptedText("sign")).toContain("Ob unterschrieben wurde");
    expect(interruptedText("countersign")).toContain("Ob gegengezeichnet wurde");
    expect(interruptedText("create")).toContain("Ob der Entwurf angelegt wurde");
  });
});

describe("interruptionMessage / reportStateKey", () => {
  const draft = { report_id: "r1", status: "draft", signed_at: null, countersigned_at: null, summary: "alt" };
  it("keeps the «not confirmed» text while the card still shows the state it failed on", () => {
    const key = reportStateKey(draft);
    expect(interruptionMessage("sign", key, reportStateKey({ ...draft }))).toEqual({ text: interruptedText("sign"), reloaded: false });
  });
  it("response lost after the commit: the reloaded state differs, so no stale text (CGR-297 (2))", () => {
    const key = reportStateKey(draft);
    const signed = reportStateKey({ ...draft, status: "final", signed_at: "2026-11-29T14:00:00Z" });
    expect(interruptionMessage("sign", key, signed)).toEqual({ text: INTERRUPTED_RELOADED_TEXT, reloaded: true });
  });
  it("partial case: summary saved, signature not: a changed summary counts as a newer stored state (CGR-297 (3))", () => {
    expect(reportStateKey(draft)).not.toBe(reportStateKey({ ...draft, summary: "neu" }));
  });
  it("R-1: a return while the performer is unavailable keeps id, status and summary but still counts as newer (CGR-297 (2))", () => {
    // LEAVE1-11 (migration 0075): return_report only inserts a visit_report_returns row; field_reports() keeps the same
    // signed row and changes only returned / returned_at.
    const signed = { ...draft, status: "signed", signed_at: "2026-11-29T14:00:00Z", version: 1, returned: false, returned_at: null };
    const key = reportStateKey(signed);
    const returned = reportStateKey({ ...signed, returned: true, returned_at: "2026-11-29T15:00:00Z" });
    expect(interruptionMessage("return", key, returned)).toEqual({ text: INTERRUPTED_RELOADED_TEXT, reloaded: true });
  });
  it("a new version with the same status and summary counts as newer", () => {
    const v1 = { ...draft, version: 1 };
    expect(reportStateKey(v1)).not.toBe(reportStateKey({ ...v1, version: 2 }));
  });
  it("a missing report has its own key", () => {
    expect(reportStateKey(null)).toBe("none");
  });
});
