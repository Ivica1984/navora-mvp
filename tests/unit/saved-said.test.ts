import { describe, expect, it } from "vitest";
import * as rules from "@/features/visits/overlap-rules";

// SAVED-SAID (brief docs/agents/briefs/SAVED-SAID.md, UXR-475; words PROPOSED, `cra` confirms, `uxa` decides form).
// RED PROBE (do not merge): on recovery/main there is no rule that says, after «Einsatz speichern» or «Verschieben»,
// that her visit is saved with day and time. Only the overlap sentence exists (`overlapNote`), so after a save with an
// overlap the page reads like a refusal. The names below are the probe's guess at the build's API; the build may choose
// another name in the same file or a sibling, and then rewrites this test (the cases stay).

type Saved = (act: "plan" | "move", day: string, start: string, end: string, today: string) => string | null;
const saved = (rules as unknown as { savedSentence?: Saved }).savedSentence;

const TODAY = "2026-12-20";

describe("SAVED-SAID UXR-475: the saved sentence names day and time", () => {
  it("exists in the shared overlap rules", () => {
    expect(typeof saved).toBe("function");
  });

  it("after a save: «Einsatz gespeichert: <Tag> hh:mm–hh:mm.» for today, tomorrow and a later date", () => {
    expect(saved?.("plan", TODAY, "08:00", "08:45", TODAY)).toBe("Einsatz gespeichert: heute 08:00–08:45.");
    expect(saved?.("plan", "2026-12-21", "08:00", "08:45", TODAY)).toMatch(/^Einsatz gespeichert: .*21\..*08:00–08:45\.$/);
    expect(saved?.("plan", "2027-01-08", "06:10", "06:35", TODAY)).toMatch(/^Einsatz gespeichert: .*8\..*06:10–06:35\.$/);
  });

  it("after a move: «Einsatz verschoben auf <Tag> hh:mm–hh:mm.»", () => {
    expect(saved?.("move", "2026-12-21", "09:00", "09:30", TODAY)).toMatch(/^Einsatz verschoben auf .*21\..*09:00–09:30\.$/);
  });

  it("stands before the overlap sentence, with and without an overlap (same act, same answer; E2)", () => {
    const overlap = rules.overlapNote("2026-12-21", { overlap: true, timeStart: "08:15", timeEnd: "08:40" }, TODAY);
    expect(overlap).not.toBeNull();
    const withOverlap = [saved?.("plan", "2026-12-21", "08:00", "08:45", TODAY), overlap].filter(Boolean);
    expect(withOverlap).toHaveLength(2);
    expect(saved?.("plan", "2026-12-21", "08:00", "08:45", TODAY)).not.toBeNull();
  });
});
