// FIELD-57014a (brief docs/agents/briefs/FIELD-57014.md, R1): static inventory of the write controls on /team and
// /field and of how each one brings the stored state to the screen. Test support only; reads source files, runs nothing.
//
// Next.js 16 renders the current page inside a server action's response whenever the action calls `revalidatePath`, and
// the client router applies that render. A following `router.refresh()` renders the page a second time (double RPC
// burst on a Free-tier database, `57014`). The rule this inventory checks: a write answered ok is shown by its own
// action render, and the client reloads only after a write that failed or whose answer was lost.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const SRC = path.join(ROOT, "src");

export type ActionUse = {
  /** The client file (repository-relative) that imports and calls the action. */
  file: string;
  action: string;
  /** The "use server" module (repository-relative). */
  module: string;
  /** Paths the action revalidates on some branch (string literals only). */
  revalidates: string[];
};

export type RefreshCall = {
  file: string;
  line: number;
  text: string;
  /** The call is the `refresh` hook of a step runner (`refresh: () => router.refresh()`), which runs it only after a
   * throw or a refusal (`runFieldStep`, unit-tested in field-err-f2). */
  inStepHook: boolean;
  /** `reload-after-failure`, `user-reload` or `bounded-reload` (FIELD-57014a-F1 card guard) from a `// FIELD-57014a <marker>` comment on the line or the line before. */
  marker: string | null;
};

function read(file: string): ts.SourceFile {
  return ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
}

function rel(file: string): string {
  return path.relative(ROOT, file).split(path.sep).join("/");
}

/** Resolve an import specifier from `from` to a source file, or null for packages. */
function resolveImport(from: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith("@/")) base = path.join(SRC, spec.slice(2));
  else if (spec.startsWith(".")) base = path.resolve(path.dirname(from), spec);
  else return null;
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts"), path.join(base, "index.tsx")]) {
    if (existsSync(candidate) && /\.(ts|tsx)$/.test(candidate)) return candidate;
  }
  return null;
}

function isUseServer(sf: ts.SourceFile): boolean {
  const first = sf.statements[0];
  return Boolean(first && ts.isExpressionStatement(first) && ts.isStringLiteral(first.expression) && first.expression.text === "use server");
}

function isUseClient(sf: ts.SourceFile): boolean {
  const first = sf.statements[0];
  return Boolean(first && ts.isExpressionStatement(first) && ts.isStringLiteral(first.expression) && first.expression.text === "use client");
}

/**
 * The files rendered by one page (its `page.tsx` and every source file it reaches through imports), staying inside
 * `src/app` and `src/components` and not entering a sub-route folder of another page.
 */
export function pageFiles(route: string): string[] {
  const start = path.join(SRC, "app", "(protected)", ...route.split("/"), "page.tsx");
  const seen = new Set<string>();
  const queue = [start];
  while (queue.length) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    const sf = read(file);
    if (isUseServer(sf)) continue;
    for (const st of sf.statements) {
      if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier)) continue;
      if (st.importClause?.isTypeOnly) continue;
      const target = resolveImport(file, st.moduleSpecifier.text);
      if (!target) continue;
      const inApp = target.startsWith(path.join(SRC, "app") + path.sep);
      const inComponents = target.startsWith(path.join(SRC, "components") + path.sep);
      if (!inApp && !inComponents) continue;
      // A sub-route folder (e.g. team/tagesplan) is its own page; a file there is only followed when imported.
      queue.push(target);
    }
  }
  return [...seen].sort();
}

/** Revalidated path literals per exported function of a "use server" module, following same-file helper calls. */
export function revalidationsOf(moduleFile: string): Map<string, string[]> {
  const sf = read(moduleFile);
  const bodies = new Map<string, ts.Node>();
  const exported = new Set<string>();
  const constants = new Map<string, string>();
  for (const st of sf.statements) {
    if (ts.isVariableStatement(st)) {
      for (const d of st.declarationList.declarations) {
        if (ts.isIdentifier(d.name) && d.initializer && (ts.isStringLiteral(d.initializer) || ts.isNoSubstitutionTemplateLiteral(d.initializer))) {
          constants.set(d.name.text, d.initializer.text);
        }
      }
    }
    if (ts.isFunctionDeclaration(st) && st.name && st.body) {
      bodies.set(st.name.text, st.body);
      if (st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) exported.add(st.name.text);
    }
    if (ts.isVariableStatement(st)) {
      const isExport = st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
      for (const d of st.declarationList.declarations) {
        if (ts.isIdentifier(d.name) && d.initializer && (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer))) {
          bodies.set(d.name.text, d.initializer.body);
          if (isExport) exported.add(d.name.text);
        }
      }
    }
  }
  const direct = new Map<string, { paths: Set<string>; calls: Set<string> }>();
  for (const [name, body] of bodies) {
    const paths = new Set<string>();
    const calls = new Set<string>();
    const visit = (n: ts.Node) => {
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) {
        if (n.expression.text === "revalidatePath") {
          const arg = n.arguments[0];
          if (arg && (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg))) paths.add(arg.text);
          else if (arg && ts.isIdentifier(arg) && constants.has(arg.text)) paths.add(constants.get(arg.text)!);
          else if (arg) paths.add(`<dynamic:${arg.getText()}>`);
        } else if (bodies.has(n.expression.text)) calls.add(n.expression.text);
      }
      // A helper passed by name (e.g. `.then(revalidateTeam)`) counts as a call.
      if (ts.isIdentifier(n) && bodies.has(n.text) && n.text !== name) calls.add(n.text);
      ts.forEachChild(n, visit);
    };
    visit(body);
    direct.set(name, { paths, calls });
  }
  const result = new Map<string, string[]>();
  for (const name of exported) {
    const all = new Set<string>();
    const stack = [name];
    const done = new Set<string>();
    while (stack.length) {
      const cur = stack.pop()!;
      if (done.has(cur)) continue;
      done.add(cur);
      const d = direct.get(cur);
      if (!d) continue;
      d.paths.forEach((p) => all.add(p));
      d.calls.forEach((c) => stack.push(c));
    }
    result.set(name, [...all].sort());
  }
  return result;
}

/** Every server action a client file of the page imports, with what it revalidates. */
export function actionUses(route: string): ActionUse[] {
  const uses: ActionUse[] = [];
  const cache = new Map<string, Map<string, string[]>>();
  for (const file of pageFiles(route)) {
    const sf = read(file);
    if (!isUseClient(sf)) continue;
    for (const st of sf.statements) {
      if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier)) continue;
      if (st.importClause?.isTypeOnly) continue;
      const target = resolveImport(file, st.moduleSpecifier.text);
      if (!target || !isUseServer(read(target))) continue;
      if (!cache.has(target)) cache.set(target, revalidationsOf(target));
      const named = st.importClause?.namedBindings;
      if (!named || !ts.isNamedImports(named)) continue;
      for (const el of named.elements) {
        if (el.isTypeOnly) continue;
        const name = (el.propertyName ?? el.name).text;
        uses.push({ file: rel(file), action: name, module: rel(target), revalidates: cache.get(target)!.get(name) ?? [] });
      }
    }
  }
  return uses;
}

/** Every `router.refresh()` (or `<x>.refresh()` on a router) call in the client files of the page. */
export function refreshCalls(route: string): RefreshCall[] {
  const calls: RefreshCall[] = [];
  for (const file of pageFiles(route)) {
    const sf = read(file);
    const visit = (n: ts.Node) => {
      if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === "refresh"
        && ts.isIdentifier(n.expression.expression) && /router/i.test(n.expression.expression.text)) {
        const line = sf.getLineAndCharacterOfPosition(n.getStart()).line + 1;
        const fn = n.parent;
        const inStepHook = ts.isArrowFunction(fn) && fn.body === n && ts.isPropertyAssignment(fn.parent)
          && ts.isIdentifier(fn.parent.name) && fn.parent.name.text === "refresh";
        const lines = sf.text.split("\n");
        const near = `${lines[line - 2] ?? ""}\n${lines[line - 1] ?? ""}`;
        const m = /FIELD-57014a (reload-after-failure|user-reload|bounded-reload)/.exec(near);
        calls.push({ file: rel(file), line, text: n.getText(), inStepHook, marker: m ? m[1] : null });
      }
      ts.forEachChild(n, visit);
    };
    visit(sf);
  }
  return calls;
}

/** Every page under `src/app/(protected)` as its route ("team", "team/tagesplan", "visits/[visitId]"). */
export function routes(): string[] {
  const base = path.join(SRC, "app", "(protected)");
  const out: string[] = [];
  const walk = (dir: string, prefix: string[]) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const next = [...prefix, entry.name];
      if (existsSync(path.join(dir, entry.name, "page.tsx"))) out.push(next.join("/"));
      walk(path.join(dir, entry.name), next);
    }
  };
  walk(base, []);
  return out.sort();
}
