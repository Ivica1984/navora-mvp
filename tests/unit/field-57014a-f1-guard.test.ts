import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  COMMITTED_RELOAD_AFTER_MS,
  COMMITTED_STALE_AFTER_MS,
  WRITE_SAVED_TEXT,
  WRITE_STALE_TEXT,
  writeAdvance,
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
// and reports the ok answer, and renders the line.
const WIRED = ["src/app/(protected)/field/report-section.tsx", "src/app/(protected)/team/case-lifecycle.tsx"];

describe("F1-GUARD: wiring", () => {
  it.each(WIRED)("%s takes the marker at the tap, reports the ok answer and renders the line", (file) => {
    const source = readFileSync(file, "utf8");
    expect(source).toContain("useWriteGuard()");
    expect(source).toMatch(/guard\.tap\(\)/);
    expect(source).toMatch(/guard\.committed\(tap\)/);
    expect(source).toContain("<WriteCommittedLine guard={guard}");
  });

  it("/field and /team pass the render marker to their write sites", () => {
    expect(readFileSync("src/app/(protected)/field/field-client.tsx", "utf8")).toContain("<RenderMarkerProvider marker={renderedAt}>");
    expect(readFileSync("src/app/(protected)/team/team-client.tsx", "utf8")).toContain("<RenderMarkerProvider marker={renderedAt}>");
    expect(readFileSync("src/app/(protected)/team/page.tsx", "utf8")).toContain("renderedAt={renderedAt}");
  });
});
