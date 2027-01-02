import { describe, expect, it } from "vitest";
import * as rule from "@/features/field/write-guard";
import type { WriteCommitted } from "@/features/field/write-guard";

// FIELD-57014a-F1-GUARD-UX (contract `eng` on #2395 7587148035, approved by `po` 2026-12-10 14:39 with the 15:15 HOW 2
// correction): hold per object (UXR-426) and act name in the line (UXR-429). Fixed, checkable screen rule; no AI.
// The first two describe blocks are the red probe of #2444 (`ci` on `f741162b`), assertions unchanged; only the typed
// view is gone now that the functions exist. Act names in these cases are test placeholders; the sites' names are `uxa`'s.

const p = rule;

describe("F1-GUARD-UX: hold per object (UXR-426)", () => {
  it("holds back only the object that was written, while the render marker is unchanged", () => {
    const s = p.writeCommitKey({}, "visit-A", 1_000);
    expect(p.writeBlockedFor(s, "visit-A", 1_000)).toBe(true);
    expect(p.writeBlockedFor(s, "visit-B", 1_000)).toBe(false);
    expect(p.writeShownFor(s, "visit-B", 1_000)).toBeNull();
  });

  it("any new render clears every object at once (no new staleness rule)", () => {
    let s = p.writeCommitKey({}, "visit-A", 1_000);
    s = p.writeCommitKey(s, "visit-B", 1_000);
    expect(p.writeBlockedFor(s, "visit-A", 1_001)).toBe(false);
    expect(p.writeBlockedFor(s, "visit-B", 1_001)).toBe(false);
  });

  it("without a key it behaves as today: the whole site is held back", () => {
    const s = p.writeCommitKey({}, undefined, 1_000);
    expect(p.writeBlockedFor(s, "visit-A", 1_000)).toBe(true);
    expect(p.writeBlockedFor(s, undefined, 1_000)).toBe(true);
    expect(p.writeBlockedFor(s, undefined, 1_001)).toBe(false);
  });

  it("stays inert where the page passes no marker", () => {
    const s = p.writeCommitKey({}, "visit-A", null);
    expect(p.writeBlockedFor(s, "visit-A", 1_000)).toBe(false);
  });
});

describe("F1-GUARD-UX: act name in the line (UXR-429)", () => {
  const waiting: WriteCommitted = { marker: 1_000, phase: "waiting" };
  const stale: WriteCommitted = { marker: 1_000, phase: "stale" };

  it("without an act name keeps today's texts", () => {
    expect(p.writeTextFor(waiting)).toBe(rule.WRITE_SAVED_TEXT);
    expect(p.writeTextFor(stale)).toBe(rule.WRITE_STALE_TEXT);
  });

  it("with an act name puts it first and keeps the rest of the line", () => {
    const act = "Gegenzeichnung"; // placeholder for the test only; act names come from the button labels (`uxa`, `cra`)
    expect(p.writeTextFor(waiting, act)).toMatch(/^Gegenzeichnung gespeichert\. Die Anzeige wird aktualisiert/);
    expect(p.writeTextFor(stale, act)).toMatch(/^Gegenzeichnung gespeichert\. Die Anzeige ist noch nicht aktuell\. Bitte Seite neu laden\.$/);
  });
});

describe("F1-GUARD-UX: slots, bounded reload and hold sentence", () => {
  it("a commit drops slots of an older marker (a render already landed for them)", () => {
    const old = p.writeCommitKey({}, "visit-A", 1_000);
    const s = p.writeCommitKey(old, "visit-B", 1_001);
    expect(p.writeShownSlots(s, 1_001).map(([slot]) => slot)).toEqual([p.writeSlot("visit-B")]);
    expect(p.writeBlockedFor(s, "visit-A", 1_001)).toBe(false);
  });

  it("a site slot holds back every object; an object slot never holds back the site slot", () => {
    const objectOnly = p.writeCommitKey({}, "offer-1", 1_000);
    expect(p.writeBlockedFor(objectOnly, undefined, 1_000)).toBe(false);
    const both = p.writeCommitKey(objectOnly, undefined, 1_000);
    expect(p.writeShownFor(both, "offer-1", 1_000)).toBe(both[p.writeSlot(undefined)]);
  });

  it("each slot advances on its own; the reload is asked once per marker for the whole site", () => {
    let s = p.writeCommitKey({}, "offer-1", 1_000);
    s = p.writeCommitKey(s, "offer-2", 1_000);
    const a = p.writeAdvanceSlot(s, p.writeSlot("offer-1"), null);
    expect(a.refresh).toBe(true);
    expect(a.next[p.writeSlot("offer-1")]?.phase).toBe("reloaded");
    expect(a.next[p.writeSlot("offer-2")]?.phase).toBe("waiting");
    const b = p.writeAdvanceSlot(a.next, p.writeSlot("offer-2"), 1_000);
    expect(b.refresh).toBe(false); // the site already asked its one reload under marker 1000
    expect(b.next[p.writeSlot("offer-2")]?.phase).toBe("reloaded");
    const c = p.writeAdvanceSlot(b.next, p.writeSlot("offer-1"), 1_000);
    expect(c.refresh).toBe(false);
    expect(c.next[p.writeSlot("offer-1")]?.phase).toBe("stale");
    // Final: stale has no further phase and no reload.
    expect(p.writeAdvanceSlot(c.next, p.writeSlot("offer-1"), 1_000)).toEqual({ next: c.next, refresh: false });
    // A later render with a new marker may ask its own reload again (unchanged from F1-GUARD).
    const later = p.writeCommitKey(c.next, "offer-1", 2_000);
    expect(p.writeAdvanceSlot(later, p.writeSlot("offer-1"), 1_000).refresh).toBe(true);
  });

  it("an unknown slot changes nothing", () => {
    const s = p.writeCommitKey({}, "offer-1", 1_000);
    expect(p.writeAdvanceSlot(s, p.writeSlot("offer-9"), null)).toEqual({ next: s, refresh: false });
  });

  it("a section-wide site appends the hold sentence inside the same line, after the act and the phase text", () => {
    const waiting: WriteCommitted = { marker: 1_000, phase: "waiting" };
    const stale: WriteCommitted = { marker: 1_000, phase: "stale" };
    expect(p.writeTextFor(waiting, undefined, true)).toBe(`${p.WRITE_SAVED_TEXT} ${p.WRITE_SECTION_HOLD_TEXT}`);
    expect(p.writeTextFor(stale, "Gegenzeichnung", true)).toBe(
      `Gegenzeichnung gespeichert. Die Anzeige ist noch nicht aktuell. Bitte Seite neu laden. ${p.WRITE_SECTION_HOLD_TEXT}`,
    );
    expect(p.writeTextFor(waiting, "   ")).toBe(p.WRITE_SAVED_TEXT); // a blank act name is no act name
  });
});
