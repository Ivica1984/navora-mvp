import { describe, expect, it } from "vitest";
import { MISSED_ENTRY_TEXT, type SinceLastEntry } from "@/features/handover/rules";

import { keptAtStart, seenByVisit, unseenEntries, unseenLine } from "@/features/handover/look-back-unseen";

// LOOK-BACK-UNSEEN (brief docs/agents/briefs/LOOK-BACK-UNSEEN.md; AUT-406, UXR-479, UXR-481; words PROPOSED, `cra`
// confirms, `uxa` decides form; ADR-283). Shown red on recovery/main (probe #2866: 10 failed): no shared rule said which
// entries of the closed section «Seit deinem letzten Einsatz» were not on her screen before the start, and no sentence told
// her. The rule sits beside `look-back-opened.ts`.

async function api() {
  return { unseen: unseenEntries, line: unseenLine };
}

const e = (id: string, author = "member:2"): Pick<SinceLastEntry, "id" | "author"> => ({ id, author });
const none = new Set<string>();

describe("LOOK-BACK-UNSEEN AUT-406 / UXR-479: which entries were not on her screen before the start", () => {
  it("the rule exists beside look-back-opened.ts", async () => {
    const { unseen } = await api();
    expect(typeof unseen).toBe("function");
  });

  it("a note added after the page was loaded is unseen", async () => {
    const { unseen } = await api();
    expect(unseen?.([e("a"), e("b"), e("c")], new Set(["a", "b"]), none, "loaded")).toEqual(["c"]);
  });

  it("list not loaded at the start, loaded after: every entry not hers is unseen", async () => {
    const { unseen } = await api();
    expect(unseen?.([e("a"), e("b", "me"), e("c")], none, none, "not_loaded")).toEqual(["a", "c"]);
  });

  it("everything was on her screen: nothing is unseen", async () => {
    const { unseen } = await api();
    expect(unseen?.([e("a"), e("b")], new Set(["a", "b"]), none, "loaded")).toEqual([]);
  });

  it("only her own entries: nothing is unseen", async () => {
    const { unseen } = await api();
    expect(unseen?.([e("a", "me"), e("b", "me")], none, none, "not_loaded")).toEqual([]);
  });

  it("opened after the start, then a newer entry: only the newer one", async () => {
    const { unseen } = await api();
    expect(unseen?.([e("a"), e("b"), e("c")], new Set(["a"]), new Set(["b"]), "loaded")).toEqual(["c"]);
  });
});

describe("LOOK-BACK-UNSEEN words (PROPOSED by `uxa`)", () => {
  it("one entry", async () => {
    const { line } = await api();
    expect(line?.(1)).toBe("1 Eintrag war vorher nicht zu sehen. Zum Lesen antippen.");
  });

  it("more entries", async () => {
    const { line } = await api();
    expect(line?.(3)).toBe("3 Einträge waren vorher nicht zu sehen. Zum Lesen antippen.");
  });

  it("nothing unseen: no line", async () => {
    const { line } = await api();
    expect(typeof line).toBe("function");
    expect(line?.(0)).toBeNull();
  });

  it("UXR-481: an older entry reads as a hint for her, not as a record", () => {
    expect(MISSED_ENTRY_TEXT).toBe("Von früher, vielleicht neu für dich");
  });
});

describe("LOOK-BACK-UNSEEN: what the database already holds as shown (field_look_back_seen rows)", () => {
  it("groups entry ids per visit; a start row without an entry adds nothing to the set", () => {
    const m = seenByVisit([
      { visit_id: "v1", kind: null, entry_id: null },
      { visit_id: "v1", kind: "observation", entry_id: "a" },
      { visit_id: "v1", kind: "observation", entry_id: "b" },
      { visit_id: "v2", kind: null, entry_id: null },
    ]);
    expect([...(m.get("v1") ?? [])]).toEqual(["a", "b"]);
    expect(m.get("v2")).toBeUndefined();
  });

  it("after a reload (no start on this page) what the database holds counts as seen, the rest not", () => {
    const recorded = seenByVisit([{ visit_id: "v1", kind: "observation", entry_id: "a" }]).get("v1") ?? new Set<string>();
    expect(unseenEntries([e("a"), e("b")], new Set(), recorded, "unknown")).toEqual(["b"]);
  });

  it("the record could not be read: every entry not hers is unseen (never «shown»)", () => {
    expect(unseenEntries([e("a"), e("b", "me"), e("c")], new Set(), new Set(), "unknown")).toEqual(["a", "c"]);
  });

  it("an unknown or a not-loaded start never counts its list as seen", () => {
    expect(unseenEntries([e("a")], new Set(["a"]), new Set(), "unknown")).toEqual(["a"]);
    expect(unseenEntries([e("a")], new Set(["a"]), new Set(), "not_loaded")).toEqual(["a"]);
  });

  it("no line for a negative or broken count", () => {
    expect(unseenLine(-1)).toBeNull();
    expect(unseenLine(Number.NaN)).toBeNull();
    expect(unseenLine(2)).toBe("2 Einträge waren vorher nicht zu sehen. Zum Lesen antippen.");
  });
});

describe("LOOK-BACK-UNSEEN #2871 R1: the card keeps its own start only after an ok answer", () => {
  it("a refused start keeps nothing, so the line does not leave out what the record does not hold", () => {
    expect(keptAtStart({ ok: false }, { state: "loaded", seen: ["a"] })).toBeNull();
    expect(keptAtStart(null, { state: "loaded", seen: ["a"] })).toBeNull();
    // Then only the database row counts: here none yet, so «a» is unseen.
    expect(unseenEntries([e("a")], new Set(), new Set(), "unknown")).toEqual(["a"]);
  });

  it("an ok start keeps what was sent", () => {
    const kept = keptAtStart({ ok: true }, { state: "loaded", seen: ["a"] });
    expect(kept?.state).toBe("loaded");
    expect([...(kept?.seen ?? [])]).toEqual(["a"]);
    expect(keptAtStart({ ok: true }, { state: "not_loaded" })).toEqual({ state: "not_loaded", seen: new Set() });
    expect(keptAtStart({ ok: true }, undefined)).toEqual({ state: "unknown", seen: new Set() });
  });
});
