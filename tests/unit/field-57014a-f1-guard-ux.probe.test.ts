import { describe, expect, it } from "vitest";
import * as rule from "@/features/field/write-guard";
import type { WriteCommitted } from "@/features/field/write-guard";

// PROBE (do not merge): FIELD-57014a-F1-GUARD-UX, contract `eng` on #2395 (7587148035), approved by `po` 2026-12-10
// 14:39 (7587938606). Red on the F1-FOCUS-ROW head `f741162b`: the rule has one committed slot per write site and one
// wording for every act. These cases name the behaviour the package adds (UXR-426 hold per object, UXR-429 act name);
// the function names are the PROPOSED API of `src/features/field/write-guard.ts` and may change in the package.
// The module is read through a typed view so that `npm run typecheck` stays green while the functions do not exist yet;
// every case fails at run time with «… is not a function» until the package builds them.
// Wording is `uxa`'s; the cases check only the template (act name first, the two current sentences after it).

type Keyed = Record<string, WriteCommitted>;
type Proposed = {
  /** After an ok answer for object `key` (undefined = the whole site, today's single slot). */
  writeCommitKey: (state: Keyed, key: string | undefined, tap: number | null) => Keyed;
  /** What object `key` shows now: its own slot or the site slot, only while the marker is the one at the tap. */
  writeShownFor: (state: Keyed, key: string | undefined, marker: number | undefined) => WriteCommitted | null;
  /** Whether the controls of object `key` are held back (AUT-363 per object). */
  writeBlockedFor: (state: Keyed, key: string | undefined, marker: number | undefined) => boolean;
  /** UXR-429: the line with the act name, or today's text without one. */
  writeTextFor: (committed: WriteCommitted, act?: string) => string;
};
const p = rule as unknown as Proposed;

describe("F1-GUARD-UX probe: hold per object (UXR-426)", () => {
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

describe("F1-GUARD-UX probe: act name in the line (UXR-429)", () => {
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
