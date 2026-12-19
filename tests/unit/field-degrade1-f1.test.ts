import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as W from "@/features/field/not-loaded";
import { RETURNED_HEADING } from "@/features/field/todo";
import { keptRows, typedRows } from "@/lib/ui/kept-rows";

// FIELD-DEGRADE-1-F1 (brief docs/agents/briefs/FIELD-DEGRADE-1-F1.md, ADR-279): «keep only the rows she typed in» is one
// shared rule. Synthetic rows. The behaviour in the real app: tests/e2e/field-degrade-1-f1.spec.ts.
type Row = { id: string };
const A = { id: "a" };
const B = { id: "b" };

describe("keptRows and typedRows", () => {
  const typing = (...rows: Row[]) => new Map(rows.map((r) => [r.id, r] as const));
  it("a read list is shown as read, also when empty and also while she types", () => {
    expect(keptRows([A, B], typing(A))).toEqual([A, B]);
    expect(keptRows([], typing(A, B))).toEqual([]);
  });

  it("a failed read keeps only the rows she typed in", () => {
    expect(keptRows(null, typing(B))).toEqual([B]);
  });

  it("a failed read with nothing typed keeps nothing (no empty kept form)", () => {
    expect(keptRows(null, typing())).toEqual([]);
  });

  it("typing in a row that is not on screen keeps nothing (no row is invented)", () => {
    const none = typing();
    expect(typedRows(none, "x", true, undefined)).toBe(none);
  });

  it("a row is kept once and goes after a send or «Abbrechen»", () => {
    const one = typedRows(typing(), "a", true, A);
    expect(keptRows(null, one)).toEqual([A]);
    expect(typedRows(one, "a", true, { id: "a" })).toBe(one);
    expect(keptRows(null, typedRows(one, "a", false, undefined))).toEqual([]);
  });
});

describe("one shared helper (no third copy of the pattern)", () => {
  const read = (path: string) => readFileSync(path, "utf8");
  it("covers, follow-ups and alert notes use useKeptRows", () => {
    expect(read("src/app/(protected)/field/cover-section.tsx")).toContain("useKeptRows(");
    const client = read("src/app/(protected)/field/field-client.tsx");
    expect(client.match(/useKeptRows\(/g)?.length).toBe(2);
  });
  it("cover-section no longer keeps its own typing set", () => {
    const cover = read("src/app/(protected)/field/cover-section.tsx");
    expect(cover).not.toContain("useLastLoaded");
    expect(cover).not.toMatch(/useState<ReadonlySet<string>>/);
  });
});

// FIELD-DEGRADE-1-F1 part 2: CGR-402 and UXR-483 (words of the box; PROPOSED until `cra` and `uxa` answer in the gate window).
describe("the box of /field: CGR-402 and UXR-483", () => {
  const text = (missing: Parameters<typeof W.fieldNoticeLines>[0]) =>
    W.fieldNoticeLines(missing).flatMap((l) => [l.text, l.hint ?? ""]).join("\n");

  it("CGR-402: when the covers are missing the box says that a visit she took over may be missing", () => {
    expect(text(["cover"])).toContain(W.COVER_MISSING_HINT);
    expect(W.COVER_MISSING_HINT).toBe("Auch ein Einsatz, den du übernommen hast, kann fehlen.");
    expect(text(["cover", "absences"])).toContain(`${W.FIELD_LISTS_HINT} ${W.COVER_MISSING_HINT}`);
  });

  it("CGR-402: the sentence is not there when only other lists fail", () => {
    const others = (Object.keys(W.FIELD_LIST_NAME) as (keyof typeof W.FIELD_LIST_NAME)[]).filter((k) => k !== "cover");
    const all = [...others, "visitAlerts", "safetyAlerts", "sinceLast", "colleagues", "qualityTypes"] as const;
    expect(text(all)).not.toContain(W.COVER_MISSING_HINT);
    expect(text(all)).toContain(W.FIELD_LISTS_HINT);
  });

  it("UXR-483: «Das steht auch beim Einsatz.» is dropped (default of B3), and the returned list says what was returned", () => {
    const every = [...(Object.keys(W.FIELD_LIST_NAME) as (keyof typeof W.FIELD_LIST_NAME)[]), "visitAlerts", "safetyAlerts", "sinceLast", "colleagues", "qualityTypes"] as const;
    expect(text(every)).not.toContain("Das steht auch beim Einsatz.");
    expect(text(["returned"])).toContain("Nicht geladen: Zurückgegebene Berichte");
    expect(W.fieldNoticeLines(["safetyAlerts"])).toEqual([{ text: W.SAFETY_ALERTS_BOX }]);
  });

  it("UXR-483: the heading of the returned list itself stays «Zurückgegeben»", () => {
    expect(RETURNED_HEADING).toBe("Zurückgegeben");
  });
});
