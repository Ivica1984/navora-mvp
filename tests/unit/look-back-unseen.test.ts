import { describe, expect, it } from "vitest";
import { MISSED_ENTRY_TEXT, type SinceLastEntry } from "@/features/handover/rules";

// LOOK-BACK-UNSEEN (brief docs/agents/briefs/LOOK-BACK-UNSEEN.md; AUT-406, UXR-479, UXR-481; words PROPOSED, `cra`
// confirms, `uxa` decides form). RED PROBE (do not merge): on recovery/main no shared rule says which entries of the closed
// section «Seit deinem letzten Einsatz» were not on her screen before the start, and no sentence tells her. The module
// name and the two function names are the probe's guess at the build's API (the contract places the rule beside
// `look-back-opened.ts`); the build may choose other names and then rewrites the lookup below. The cases stay.

type LookBack = "loaded" | "not_loaded" | "unknown";
type Unseen = (
  entries: readonly Pick<SinceLastEntry, "id" | "author">[],
  seenAtStart: ReadonlySet<string>,
  openedAfter: ReadonlySet<string>,
  lookBack: LookBack,
) => string[];
type Line = (n: number) => string | null;

async function api(): Promise<{ unseen?: Unseen; line?: Line }> {
  const path = "@/features/handover/look-back-unseen";
  try {
    const m = (await import(/* @vite-ignore */ path)) as Record<string, unknown>;
    return { unseen: m.unseenEntries as Unseen | undefined, line: m.unseenLine as Line | undefined };
  } catch {
    return {};
  }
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
