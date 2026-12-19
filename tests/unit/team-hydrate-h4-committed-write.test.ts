import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COMMITTED_WRITE_WINDOW_MS, committedWithin, markCommittedWrite, resetCommittedWriteForTest } from "@/lib/ui/committed-write";
import { NOT_READY_DELAY_SECONDS } from "@/lib/ui/hydration-gate-text";
import { LOAD_FAILED_LINE, STALE_AFTER_WRITE_SECONDS, STALE_VIEW_SAVED } from "@/lib/ui/stale-view-text";

// TEAM-HYDRATE H4 (brief `docs/agents/briefs/TEAM-HYDRATE.md`): the error boundary says «gespeichert» only for a write
// of this tab that committed shortly before; otherwise it claims nothing about saving.
describe("committed write window (TEAM-HYDRATE H4)", () => {
  it("is true only inside the window after a committed write", () => {
    const at = 1_000_000;
    expect(committedWithin(null, at)).toBe(false);
    expect(committedWithin(at, at)).toBe(true);
    expect(committedWithin(at, at + COMMITTED_WRITE_WINDOW_MS)).toBe(true);
    expect(committedWithin(at, at + COMMITTED_WRITE_WINDOW_MS + 1)).toBe(false);
    // A mark from the future (clock change) never claims a save.
    expect(committedWithin(at, at - 1)).toBe(false);
  });

  it("markCommittedWrite can be called outside React and reset for tests", () => {
    resetCommittedWriteForTest();
    expect(() => markCommittedWrite(5)).not.toThrow();
    resetCommittedWriteForTest();
  });

  it("the stale line after a write uses the same 8 s as the not-ready line (H1)", () => {
    expect(STALE_AFTER_WRITE_SECONDS).toBe(NOT_READY_DELAY_SECONDS);
  });

  it("the load-failed wording never claims a save", () => {
    expect(LOAD_FAILED_LINE).not.toMatch(/gespeichert/i);
    expect(STALE_VIEW_SAVED).toMatch(/gespeichert/);
  });

  it("/team and /field each have an error boundary that renders the shared stale-view line", () => {
    for (const route of ["team", "field"]) {
      const src = readFileSync(`src/app/(protected)/${route}/error.tsx`, "utf8");
      expect(src.startsWith('"use client"')).toBe(true);
      expect(src).toContain("<StaleViewLine />");
    }
  });
});
