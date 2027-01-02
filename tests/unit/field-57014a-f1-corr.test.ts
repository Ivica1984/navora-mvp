// F1-CORR (PO decision 2026-12-09 15:39, brief docs/agents/briefs/FIELD-57014.md): the card guard of FIELD-57014a-F1 on
// a row of the /field time line after an ok time correction. The rule without React; the browser case is the e2e
// `field-57014a-f1-corr-row-guard.spec.ts`. Fixed, checkable rule; no AI.
import { describe, expect, it } from "vitest";
import { fieldStateKey } from "@/features/field/action-failure";
import {
  committedAdvance,
  committedAt,
  committedShown,
  committedText,
  correctionGuardKey,
  correctionShowsTarget,
} from "@/features/field/committed-guard";

type Ev = { at: string; corrected: boolean; recorded_at: string; reason: string | null };
const OLD: Ev = { at: "2026-12-09T08:00:00+00:00", corrected: false, recorded_at: "2026-12-09T08:00:00+00:00", reason: null };
const NEW: Ev = { ...OLD, at: "2026-12-09T07:50:00+00:00", corrected: true, reason: "Synthetische Begründung" };
const keyOf = (e: Ev) => fieldStateKey(e.at, e.corrected, e.recorded_at, e.reason);
// The client sends the corrected instant as `toISOString()`; the database answers with an offset. Same instant.
const TARGET = { at: "2026-12-09T07:50:00.000Z", reason: "Synthetische Begründung " };

describe("F1-CORR: the row guard shows only while the row holds the stored key of the tap", () => {
  const c = committedAt("correct_time", keyOf(OLD), true);

  it("old row after an ok correction → shown (waiting), with one own reload", () => {
    expect(committedShown(c, correctionGuardKey(keyOf(OLD), OLD, TARGET))).toBe(c);
    const step = committedAdvance(c);
    expect(step.refresh).toBe(true);
    expect(committedAdvance(step.next)).toEqual({ next: { ...c, phase: "stale" }, refresh: false });
  });

  it("the row shows the stored correction → nothing (the stored state counts)", () => {
    expect(committedShown(c, correctionGuardKey(keyOf(NEW), NEW, TARGET))).toBeNull();
  });

  it("another correction reached the row first (another device) → nothing, never a false stale line", () => {
    const other = { ...NEW, at: "2026-12-09T07:40:00+00:00", reason: "Andere Begründung" };
    expect(committedShown(c, correctionGuardKey(keyOf(other), other, TARGET))).toBeNull();
  });

  it("repeat of the correction the row already shows (key at the tap = key now) → nothing", () => {
    const again = committedAt("correct_time", keyOf(NEW), true);
    expect(committedShown(again, correctionGuardKey(keyOf(NEW), NEW, TARGET))).toBeNull();
  });

  it("target matching: same instant in another notation, marked corrected, same reason (trimmed)", () => {
    expect(correctionShowsTarget(NEW, TARGET)).toBe(true);
    expect(correctionShowsTarget({ ...NEW, corrected: false }, TARGET)).toBe(false);
    expect(correctionShowsTarget({ ...NEW, reason: "anders" }, TARGET)).toBe(false);
    expect(correctionShowsTarget({ ...NEW, at: "2026-12-09T07:51:00+00:00" }, TARGET)).toBe(false);
    expect(correctionShowsTarget(NEW, null)).toBe(false);
    expect(correctionShowsTarget({ ...NEW, at: "kaputt" }, TARGET)).toBe(false);
  });

  it("texts: state only that the correction is stored; stale names the way out; never the word «korrigiert»", () => {
    expect(committedText(c)).toBe("Korrektur gespeichert. Die Anzeige wird aktualisiert …");
    expect(committedText({ ...c, phase: "reloaded" })).toBe(committedText(c));
    expect(committedText({ ...c, phase: "stale" })).toBe(
      "Korrektur gespeichert. Die Anzeige oben ist noch nicht aktuell. Bitte Seite neu laden.",
    );
    // e2e and smoke assert the stored correction by «korrigiert» on the row; the guard line must never satisfy that.
    for (const phase of ["waiting", "reloaded", "stale"] as const) expect(committedText({ ...c, phase })).not.toMatch(/korrigiert/);
  });
});
