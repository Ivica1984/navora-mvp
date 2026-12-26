import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { PRODUCT_NAME } from "@/lib/brand";

// RN-1b (founder FE-155, FE-159; contract approved by po 2026-12-09 15:39 on issue #2364): no text a person can read
// in the app names the old product name. The guard reads every string literal, template part and JSX text of
// `src/**/*.{ts,tsx}` and `public/sw.js` with the TypeScript parser, so code comments are not text and are not read
// (they are listed for RN-3). It matches the word «NAVORA» or «Navora» as a whole word only, so technical identifiers
// that stay under FE-155 (4) never match: `NAVORA_MIGRATION`, `NAVORA_CI_FAKE_CALLS` (underscore is part of the word),
// `navora-staging`, `navora-signal`, `…@navora.test`, the setting keys `navora.*` and the lock keys (lower case).
// One kept place is allowed by its exact text: the export header line (founder answer 2 (b): content of the month
// export unchanged; on the RN-3 residual list).
const ROOTS = ["src"];
const EXTRA_FILES = ["public/sw.js"];
const SKIP = [/database\.types\.ts$/, /\.test\.ts$/];
const OLD_NAME = /\b(NAVORA|Navora)\b/;
const ALLOWED: ReadonlyArray<{ file: string; text: RegExp; why: string }> = [
  {
    file: "src/features/work/rules.ts",
    text: /^# NAVORA Arbeitszeit $/,
    why: "export header line, founder answer 2 (b): file content unchanged (RN-3 residual list)",
  },
];

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(tsx|ts)$/.test(name) && !SKIP.some((s) => s.test(path)) ? [path] : [];
  });
}

/** Every piece of text in the file a person could read: string literals, template parts and JSX text. */
function texts(path: string): { line: number; text: string }[] {
  const source = readFileSync(path, "utf8");
  const kind = path.endsWith(".tsx") ? ts.ScriptKind.TSX : path.endsWith(".js") ? ts.ScriptKind.JS : ts.ScriptKind.TS;
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, kind);
  const out: { line: number; text: string }[] = [];
  const visit = (node: ts.Node) => {
    if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node) ||
      ts.isJsxText(node)
    ) {
      out.push({ line: file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1, text: node.text });
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return out;
}

function oldNameHits(): string[] {
  const all = [...ROOTS.flatMap(files), ...EXTRA_FILES];
  return all.flatMap((path) =>
    texts(path)
      .filter((t) => OLD_NAME.test(t.text))
      .filter((t) => !ALLOWED.some((a) => a.file === path && a.text.test(t.text)))
      .map((t) => `${path}:${t.line}: ${t.text.trim().slice(0, 100)}`),
  );
}

describe("RN-1b: the visible product name is Yunelora", () => {
  it("names the product Yunelora in the one central constant", () => {
    expect(PRODUCT_NAME).toBe("Yunelora");
  });

  it("has no string literal, template part or JSX text with the old product name (comments excluded)", () => {
    expect(oldNameHits()).toEqual([]);
  });

  it("still finds the kept export header line, so the allow-list cannot go stale silently", () => {
    const header = texts("src/features/work/rules.ts").filter((t) => ALLOWED[0].text.test(t.text));
    expect(header).toHaveLength(1);
  });

  it("does not read comments as text (a comment naming the old name is not a hit)", () => {
    const withComment = texts("src/features/work/rules.ts").some((t) => t.text.includes("rename NAVORA → Yunelora"));
    expect(withComment).toBe(false);
  });
});
