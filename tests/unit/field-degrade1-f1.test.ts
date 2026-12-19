import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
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
