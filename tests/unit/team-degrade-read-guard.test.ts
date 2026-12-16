import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

// Probe for TEAM-DEGRADE 1 (AUT-399; placed by `po` on #2623, 2026-12-16 20:45): a read function never answers with its normal
// empty value after an error. Two shapes are found in the syntax tree, not by text:
//   empty:    the error branch returns [], {}, 0, false or "";
//   continue: the error branch neither returns nor throws, so the code goes on with whatever is missing.
// `return null` is listed apart (second case): null is right only where the page names the failure, and that cannot be
// read from the syntax. The contract decides how each is recorded.
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /queries\.ts$/.test(p) ? [p] : [];
  });
}

type Finding = { where: string; kind: "empty" | "null" | "continue" };

function findings(path: string, text = readFileSync(path, "utf8")): Finding[] {
  const src = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
  const out: Finding[] = [];
  const isEmpty = (e: ts.Expression): boolean =>
    (ts.isArrayLiteralExpression(e) && e.elements.length === 0) ||
    (ts.isObjectLiteralExpression(e) && e.properties.every((p) => ts.isPropertyAssignment(p) && isEmpty(p.initializer))) ||
    e.kind === ts.SyntaxKind.FalseKeyword ||
    (ts.isNumericLiteral(e) && e.text === "0") ||
    (ts.isStringLiteral(e) && e.text === "") ||
    (ts.isNewExpression(e) && !e.arguments?.length);
  const inspect = (fn: string, branch: ts.Node) => {
    let left = false;
    const walk = (n: ts.Node) => {
      if (ts.isFunctionLike(n)) return;
      if (ts.isThrowStatement(n)) left = true;
      if (ts.isReturnStatement(n)) {
        left = true;
        if (!n.expression || isEmpty(n.expression)) out.push({ where: `${path}#${fn}`, kind: "empty" });
        else if (n.expression.kind === ts.SyntaxKind.NullKeyword) out.push({ where: `${path}#${fn}`, kind: "null" });
      }
      ts.forEachChild(n, walk);
    };
    walk(branch);
    if (!left) out.push({ where: `${path}#${fn}`, kind: "continue" });
  };
  const visit = (n: ts.Node, fn: string) => {
    const name = ts.isFunctionDeclaration(n) && n.name ? n.name.text : fn;
    // Only a positive test of an error: `if (error)`, `if (r.error)`, `if (a.error || b.error)`; not `if (!error)`.
    if (ts.isIfStatement(n) && /(^|[.\s(|])error\b(?!\.)/.test(n.expression.getText()) && !/!\s*[\w.]*error\b/.test(n.expression.getText())) inspect(name, n.thenStatement);
    if (ts.isCatchClause(n)) inspect(name, n.block);
    ts.forEachChild(n, (c) => visit(c, name));
  };
  visit(src, "module");
  return out;
}

const all = files("src").flatMap((f) => findings(f));
const of = (kind: Finding["kind"]) => [...new Set(all.filter((f) => f.kind === kind).map((f) => f.where))].sort();

describe("TEAM-DEGRADE 1, guard over the read functions (AUT-399)", () => {
  it("control: finds both shapes, and leaves a thrown error alone", () => {
    const probe = (body: string) => findings("x-queries.ts", `export async function f() { ${body} }`).map((f) => f.kind);
    expect(probe("if (r.error) { log(); return []; } return r.data;")).toEqual(["empty"]);
    expect(probe("if (error) { return { lines: [], members: [] }; } return data;")).toEqual(["empty"]);
    expect(probe("if (error) log(); return data ?? [];")).toEqual(["continue"]);
    expect(probe("try { await g(); } catch (e) { log(e); }")).toEqual(["continue"]);
    expect(probe("if (r.error) return null; return r.data;")).toEqual(["null"]);
    expect(probe("if (r.error) throw new Error('x'); if (!r.error) return []; return r.data;")).toEqual([]);
  });

  it("no read function returns its normal empty value after an error", () => {
    console.log(`[team-degrade] null after an error: ${of("null").length}\n${of("null").join("\n")}`);
    expect(of("empty")).toEqual([]);
  });

  it("no read function goes on after an error as if the read had been empty", () => {
    expect(of("continue")).toEqual([]);
  });
});
