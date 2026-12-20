import { describe, expect, it } from "vitest";
import { clientOverlapLine, overlapNote, savedSentence } from "@/features/visits/overlap-rules";
import { SIDE_LIST_NAME, sideListLines } from "@/features/team/side-lists";

// SAVED-SAID (brief docs/agents/briefs/SAVED-SAID.md, UXR-475, CGR-396; ADR-282; words PROPOSED, `cra` confirms, `uxa`
// decides form). Red first on recovery/main (probe #2860: 4 failed): no rule said, after «Einsatz speichern» or
// «Verschieben», that her visit is saved with day and time; only the overlap sentence existed, so after a save with an
// overlap the page read like a refusal.

const TODAY = "2026-12-20";

describe("SAVED-SAID UXR-475: the saved sentence names day and time", () => {
  it("after a save: «Einsatz gespeichert: <Tag> hh:mm–hh:mm.» for today, tomorrow and a later date", () => {
    expect(savedSentence("plan", TODAY, "08:00", "08:45", TODAY)).toBe("Einsatz gespeichert: heute 08:00–08:45.");
    expect(savedSentence("plan", "2026-12-21", "08:00", "08:45", TODAY)).toBe("Einsatz gespeichert: am Montag, 21.12.2026 08:00–08:45.");
    expect(savedSentence("plan", "2027-01-08", "06:10", "06:35", TODAY)).toBe("Einsatz gespeichert: am Freitag, 08.01.2027 06:10–06:35.");
  });

  it("after a move: «Einsatz verschoben auf <Tag> hh:mm–hh:mm.» (no «auf am»)", () => {
    expect(savedSentence("move", "2026-12-21", "09:00", "09:30", TODAY)).toBe("Einsatz verschoben auf Montag, 21.12.2026 09:00–09:30.");
    expect(savedSentence("move", TODAY, "09:00", "09:30", TODAY)).toBe("Einsatz verschoben auf heute 09:00–09:30.");
  });

  it("takes hh:mm from a value with seconds", () => {
    expect(savedSentence("plan", TODAY, "08:00:00", "08:45:00", TODAY)).toBe("Einsatz gespeichert: heute 08:00–08:45.");
  });

  it("still says it is saved when day or time is not well formed (never silent after an ok answer)", () => {
    expect(savedSentence("plan", "", "08:00", "08:45", TODAY)).toBe("Einsatz gespeichert.");
    expect(savedSentence("move", TODAY, "8 Uhr", "08:45", TODAY)).toBe("Einsatz verschoben.");
  });

  it("stands with and without an overlap (same act, same answer; PO E2); the overlap sentence is unchanged", () => {
    const overlap = overlapNote("2026-12-21", { overlap: true, timeStart: "08:15", timeEnd: "08:40" }, TODAY);
    expect(overlap).toBe("Bei dieser Person ist am Montag, 21.12.2026 von 08:15 bis 08:40 bereits ein Einsatz geplant.");
    expect(overlapNote("2026-12-21", { overlap: false, timeStart: null, timeEnd: null }, TODAY)).toBeNull();
    expect(savedSentence("plan", "2026-12-21", "08:00", "08:45", TODAY)).not.toBe("");
  });
});

describe("SAVED-SAID CGR-396: the line at a planned visit that overlaps another visit of the same client", () => {
  it("names the times of a visit she may read", () => {
    expect(clientOverlapLine({ timeStart: "08:15", timeEnd: "08:40" })).toBe("Überschneidet sich mit einem anderen Einsatz bei dieser Person (08:15–08:40).");
  });

  it("without times when the other visit is not hers to read; never a team, member or «keine»", () => {
    for (const fact of [{ timeStart: null, timeEnd: null }, { timeStart: "08:15", timeEnd: null }, { timeStart: "x", timeEnd: "08:40" }]) {
      const line = clientOverlapLine(fact);
      expect(line).toBe("Überschneidet sich mit einem anderen Einsatz bei dieser Person.");
      expect(line).not.toMatch(/Team|kein/i);
    }
  });

  it("an unread overlap list is named in the one TEAM-DEGRADE notice, never read as «no overlap»", () => {
    expect(SIDE_LIST_NAME.clientOverlaps).toBe("Überschneidungen bei derselben Person");
    expect(sideListLines(["clientOverlaps"])[0].text).toBe("Nicht geladen: Überschneidungen bei derselben Person");
    expect(sideListLines(["lookback", "clientOverlaps"])[0].text).toBe("Nicht geladen: Rückblick nach einem Stopp · Überschneidungen bei derselben Person");
  });
});
