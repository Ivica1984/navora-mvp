import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { heldAfterOutcome, runFieldStep } from "@/features/field/action-failure";
import {
  COMMITTED_RELOAD_AFTER_MS,
  COMMITTED_STALE_AFTER_MS,
  WRITE_SAVED_TEXT,
  WRITE_STALE_TEXT,
  writeAdvance,
  writeBlocked,
  writeCommittedAt,
  writeDelay,
  writeShown,
  writeTap,
  writeText,
} from "@/features/field/write-guard";

// F1-GUARD (PO decision 2026-12-09 19:39, brief docs/agents/briefs/FIELD-57014.md): the committed-write guard keyed on
// the page's render marker. Fixed, checkable rule; no AI.
describe("F1-GUARD: committed-write guard rule", () => {
  it("takes no marker where the page passes none, so the guard stays inert", () => {
    expect(writeTap(undefined)).toBeNull();
    expect(writeTap(Number.NaN)).toBeNull();
    expect(writeCommittedAt(null)).toBeNull();
    expect(writeTap(1_000)).toBe(1_000);
  });

  it("shows only while the page still carries the marker of the tap", () => {
    const committed = writeCommittedAt(1_000);
    expect(writeShown(committed, 1_000)).toBe(committed);
    // The carried render (or any later render) landed: a new marker, nothing shown.
    expect(writeShown(committed, 1_001)).toBeNull();
    // A render that landed before the answer: the marker at the tap is already old.
    expect(writeShown(writeCommittedAt(999), 1_000)).toBeNull();
    expect(writeShown(committed, undefined)).toBeNull();
    expect(writeShown(null, 1_000)).toBeNull();
  });

  it("asks exactly one reload, then the stale line with no further timer", () => {
    const waiting = writeCommittedAt(1_000)!;
    expect(waiting.phase).toBe("waiting");
    expect(writeDelay(waiting)).toBe(COMMITTED_RELOAD_AFTER_MS);
    const first = writeAdvance(waiting);
    expect(first.refresh).toBe(true);
    expect(first.next.phase).toBe("reloaded");
    expect(writeDelay(first.next)).toBe(COMMITTED_STALE_AFTER_MS);
    const second = writeAdvance(first.next);
    expect(second.refresh).toBe(false);
    expect(second.next.phase).toBe("stale");
    expect(writeDelay(second.next)).toBeNull();
    // The bounds stay inside the 20 s smoke budget of one step.
    expect(COMMITTED_RELOAD_AFTER_MS + COMMITTED_STALE_AFTER_MS).toBeLessThan(20_000);
  });

  it("states only what the answer confirmed: it is stored", () => {
    const waiting = writeCommittedAt(1_000)!;
    expect(writeText(waiting)).toBe(WRITE_SAVED_TEXT);
    expect(writeText({ ...waiting, phase: "reloaded" })).toBe(WRITE_SAVED_TEXT);
    expect(writeText({ ...waiting, phase: "stale" })).toBe(WRITE_STALE_TEXT);
    for (const text of [WRITE_SAVED_TEXT, WRITE_STALE_TEXT]) {
      expect(text.startsWith("Gespeichert.")).toBe(true);
      expect(text).not.toMatch(/nicht gespeichert|fehlgeschlagen|erneut/i);
    }
  });
});

// The sites wired so far; the package's final list follows in the ready report. Each takes the marker before the call
// and reports the ok answer (itself, or through `runFieldStep`'s `guard` hook), and renders the line.
const OWN_RUN = [
  "src/app/(protected)/field/report-section.tsx",
  "src/app/(protected)/team/case-lifecycle.tsx",
  "src/app/(protected)/field/absence-section.tsx",
  "src/components/door/SafetyAlertForm.tsx",
  "src/components/lifecycle/InterruptionFollowupForm.tsx",
  "src/app/(protected)/team/assessment-section.tsx",
  "src/app/(protected)/team/auto-plan.tsx",
  "src/app/(protected)/team/plan-review-button.tsx",
  "src/app/(protected)/team/invoice-drafts-section.tsx",
];
// Sites that use the guard of the section around them (the form closes, or the card may leave the list).
const PARENT_GUARD = ["src/app/(protected)/team/assessment-void-form.tsx", "src/app/(protected)/team/shift-offers-section.tsx"];
const STEP_HOOK = [
  "src/app/(protected)/field/absence-section.tsx",
  "src/app/(protected)/field/cover-section.tsx",
  "src/app/(protected)/field/quality-section.tsx",
  "src/app/(protected)/field/visit-lifecycle.tsx",
  "src/app/(protected)/field/field-client.tsx",
];

// Not wired, because the place already states the ok answer (and existing tests address its one status line): the
// billing preview («… neue Abrechnungsfakten erfasst.») and the team price form («Preis gespeichert. …»).
const ANSWER_LINE = ["src/components/billing/billing-preview.tsx", "src/app/(protected)/team/invoice-drafts-section.tsx"];

describe("F1-GUARD: wiring", () => {
  it("the billing preview and the team price form keep their own answer line", () => {
    expect(readFileSync(ANSWER_LINE[0], "utf8")).toContain("neue Abrechnungsfakten erfasst.");
    expect(readFileSync(ANSWER_LINE[1], "utf8")).toContain("Preis gespeichert. Er gilt für Schichten");
  });

  it.each([...new Set([...OWN_RUN, ...STEP_HOOK])])("%s has a guard and renders its line", (file) => {
    const source = readFileSync(file, "utf8");
    // F1-GUARD-UX: a section-wide list passes `{ holdsSection: true }`.
    expect(source).toMatch(/useWriteGuard\((\{ holdsSection: true \})?\)/);
    expect(source).toContain("<WriteCommittedLine guard={guard}");
  });

  it.each(OWN_RUN)("%s takes the marker at the tap and reports the ok answer", (file) => {
    const source = readFileSync(file, "utf8");
    expect(source).toMatch(/const tap = guard\.tap\(\);/);
    // F1-GUARD-UX (UXR-429): the act of the sent step may follow the tap.
    expect(source).toMatch(/guard\.committed\(tap(\)|, )/);
  });

  it.each(PARENT_GUARD)("%s reports the ok answer to the guard it is given", (file) => {
    const source = readFileSync(file, "utf8");
    expect(source).toMatch(/guard: WriteGuard|guard\?: WriteGuard/);
    expect(source).toMatch(/const tap = guard(\.tap\(\)| \? guard\.tap\(\) : null);/);
    // F1-GUARD-UX (UXR-429): a site with several steps passes the act of the sent step as a second argument.
    expect(source).toMatch(/guard\??\.committed\(tap(\)|, )/);
  });

  it.each(STEP_HOOK)("%s passes the guard to runFieldStep", (file) => {
    expect(readFileSync(file, "utf8")).toMatch(/refresh: \(\) => router\.refresh\(\),\s*guard\b/);
  });

  it("/team case card: review and GP tasks, continuity, care plan (add, retire), plan form and planned visit", () => {
    const source = readFileSync("src/app/(protected)/team/team-client.tsx", "utf8");
    for (const name of ["ReviewTask", "GpInformedTask", "Continuity", "CarePlan", "PlanForm", "PlannedVisit"]) {
      const start = source.indexOf(`\nfunction ${name}(`);
      expect(start, name).toBeGreaterThan(0);
      const next = source.indexOf("\nfunction ", start + 10);
      const body = source.slice(start, next === -1 ? undefined : next);
      expect(body, name).toMatch(/const guard = useWriteGuard\((\{ holdsSection: true \})?\);/);
      expect(body, name).toContain("const tap = guard.tap();");
      expect(body, name).toMatch(/guard\.committed\(tap(\)|, )/); // F1-GUARD-UX: the act may follow the tap
      expect(body, name).toContain("<WriteCommittedLine guard={guard} />");
    }
    // CarePlan: both of its writes report.
    const care = source.slice(source.indexOf("\nfunction CarePlan("), source.indexOf("\nfunction ", source.indexOf("\nfunction CarePlan(") + 10));
    expect(care.match(/guard\.committed\(tap(\)|, )/g)).toHaveLength(2);
  });

  it("/field and /team pass the render marker to their write sites", () => {
    expect(readFileSync("src/app/(protected)/field/field-client.tsx", "utf8")).toContain("<RenderMarkerProvider marker={renderedAt}>");
    expect(readFileSync("src/app/(protected)/team/team-client.tsx", "utf8")).toContain("<RenderMarkerProvider marker={renderedAt}>");
    expect(readFileSync("src/app/(protected)/team/page.tsx", "utf8")).toContain("renderedAt={renderedAt}");
  });
});

describe("F1-GUARD: runFieldStep reports only an ok answer to the guard", () => {
  const hooks = () => {
    const calls: string[] = [];
    return {
      calls,
      hooks: {
        setPending: () => {},
        setError: () => {},
        setInterrupted: () => {},
        refresh: () => calls.push("refresh"),
        guard: { tap: () => (calls.push("tap"), 7), committed: (at: number | null) => calls.push(`committed:${at}`) },
      },
    };
  };

  it("ok: tap before the call, committed with that marker, no reload", async () => {
    const h = hooks();
    const outcome = await runFieldStep("observe", "k", async () => (h.calls.push("call"), { ok: true }), h.hooks);
    expect(outcome.kind).toBe("done");
    expect(h.calls).toEqual(["tap", "call", "committed:7"]);
  });

  it("refused or interrupted: never committed", async () => {
    const refused = hooks();
    await runFieldStep("observe", "k", async () => ({ ok: false, error: "nein" }), refused.hooks, { refreshOnRefusal: true });
    expect(refused.calls).toEqual(["tap", "refresh"]);
    const thrown = hooks();
    await runFieldStep("observe", "k", async () => { throw new Error("lost"); }, thrown.hooks);
    expect(thrown.calls).toEqual(["tap", "refresh"]);
  });
});

// AUT-363 (PO amendment 2026-12-09 20:39, `aia` review 160): while a stored act is not yet shown, its control is not
// offered again. The rule is `writeBlocked` in the one hook; `runFieldStep` refuses to send; each site disables its write
// controls with `guard.blocked` and returns before any pending state when it is set.
describe("F1-GUARD AUT-363: no repeat control while a stored act is not yet shown", () => {
  it("blocks in every phase the line shows, and only then", () => {
    const waiting = writeCommittedAt(1_000)!;
    const reloaded = writeAdvance(waiting).next;
    const stale = writeAdvance(reloaded).next;
    for (const phase of [waiting, reloaded, stale]) expect(writeBlocked(writeShown(phase, 1_000)), phase.phase).toBe(true);
    // The carried render or a reload landed (new marker), or nothing was committed: free again.
    expect(writeBlocked(writeShown(waiting, 1_001))).toBe(false);
    expect(writeBlocked(null)).toBe(false);
  });

  it("runFieldStep sends nothing and touches no state while the guard blocks", async () => {
    const calls: string[] = [];
    const outcome = await runFieldStep("observe", "k", async () => (calls.push("call"), { ok: true }), {
      setPending: () => calls.push("pending"),
      setError: () => calls.push("error"),
      setInterrupted: () => calls.push("interrupted"),
      refresh: () => calls.push("refresh"),
      guard: { tap: () => (calls.push("tap"), 7), committed: () => calls.push("committed"), blocked: true },
    });
    expect(outcome.kind).toBe("blocked");
    expect(calls).toEqual([]);
  });

  it("a blocked step keeps a held idempotency key (nothing was sent)", () => {
    const held = { intent: "i", key: "k" };
    expect(heldAfterOutcome(held, { kind: "blocked" })).toBe(held);
    expect(heldAfterOutcome(held, { kind: "done" })).toBeNull();
  });

  const OWN_HANDLER = [...OWN_RUN, ...PARENT_GUARD, "src/app/(protected)/team/team-client.tsx"];
  it.each(OWN_HANDLER)("%s returns before its pending state whenever it would take a tap", (file) => {
    const source = readFileSync(file, "utf8");
    const taps = (source.match(/const tap = guard(\.tap\(\)| \? guard\.tap\(\) : null);/g) ?? []).length;
    const stops = (source.match(/if \(guard\??\.blocked\) return\b/g) ?? []).length;
    expect(taps).toBeGreaterThan(0);
    expect(stops).toBeGreaterThanOrEqual(taps);
    // The stop comes before the pending state of the handler, never after it (a stuck «Wird gespeichert …»).
    expect(source).not.toMatch(/set(Pending|Busy)\([^)]*\);\s*(setError\(null\);\s*)?if \(guard\??\.blocked\) return/);
  });

  it.each([...new Set([...OWN_RUN, ...STEP_HOOK, ...PARENT_GUARD, "src/app/(protected)/team/team-client.tsx"])].filter(
    (f) => !f.endsWith("assessment-void-form.tsx"),
  ))("%s disables a write control with guard.blocked", (file) => {
    expect(readFileSync(file, "utf8")).toMatch(/disabled=\{[^}]*guard\.blocked/);
  });

  it("/team case card: every guarded component stops and disables", () => {
    const source = readFileSync("src/app/(protected)/team/team-client.tsx", "utf8");
    for (const name of ["ReviewTask", "GpInformedTask", "Continuity", "CarePlan", "PlanForm", "PlannedVisit"]) {
      const start = source.indexOf(`\nfunction ${name}(`);
      const next = source.indexOf("\nfunction ", start + 10);
      const body = source.slice(start, next === -1 ? undefined : next);
      expect(body, name).toMatch(/if \(guard\.blocked\) return;/);
      expect(body, name).toMatch(/disabled=\{[^}]*guard\.blocked/);
    }
  });

  it("the stale line's reload button is never held back", () => {
    const source = readFileSync("src/lib/ui/write-guard.tsx", "utf8");
    const reload = source.slice(source.indexOf('data-testid="write-committed-reload"') - 200, source.indexOf('data-testid="write-committed-reload"') + 200);
    expect(reload).not.toContain("disabled");
  });
});
