// AUT-415 (brief docs/agents/briefs/AUT-415.md, ADR-017, AUT-409): a static check that every JSON route and every
// exported server command checks the session itself. Since SIGNED-OUT-SAID the proxy lets a request through when the
// sign-in service does not answer, so during such an outage only this check (and RLS) stands between a request and the
// data. Test support only: it reads source text, runs nothing and changes no code path.
//
// Rules (a finding names file, export or handler, and the rule):
//   1. an exported HTTP handler of `src/app/**/route.ts` returns `answerJsonQuestion(...)`, or calls
//      `refuseWithoutSession(...)` and returns its refusal (`if (r) return r`), before its first read (`.rpc(`, `.from(`,
//      a call that is handed the server client, or a call to a function of the same file that reads); the guard is a
//      statement of the handler's own body or of a `try` that is one, never inside a branch or a nested function, and no
//      read sits in the `catch`/`finally` of that `try` (R1), nor after it when its `catch` ends normally (R2), nor in
//      the arguments of `answerJsonQuestion(...)` outside its callback, which run before the check (R3); unless the file
//      is on the public list;
//   2. every export of a file with a top-level "use server" reaches `requireUser` (directly, through a function of the
//      same file, or through a function imported from `src/features/**/queries` that calls `requireUser` itself);
//      unless the export is on the exception list; an export that is not a plain function fails closed;
//   3. no function-level "use server" anywhere under `src` (it cannot be checked the same way; fail closed);
//   4. every list entry still exists and still matches its stated guard; an exception that now reaches `requireUser`
//      is stale too, so the lists cannot rot.
// The check works per exported function, not per file: a file-level text search would pass a file in which one
// command reaches `requireUser` and another does not.
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

/** Repository-relative path (forward slashes) → source text. */
export type SourceTree = Map<string, string>;

export type Rule = 1 | 2 | 3 | 4;
export type Finding = { rule: Rule; file: string; name: string; detail: string };

export type PublicRoute = {
  /** Repository-relative path of the `route.ts`. */
  file: string;
  reason: string;
  decidedBy: string;
  /** Text the file must contain (its own guard). */
  mustContain: string[];
  /** Text the file must not contain (for example no data client at all). */
  mustNotContain?: string[];
};

export type CommandException = {
  file: string;
  exportName: string;
  reason: string;
  decidedBy: string;
  /** Text the export's own body (with the functions of its file it calls) must contain. */
  mustContain: string[];
};

export type GuardLists = { publicRoutes: PublicRoute[]; exceptions: CommandException[] };

const SESSION_MODULE = "src/lib/auth/session";
const JSON_QUESTION_MODULE = "src/lib/http/json-question";
const SERVER_CLIENT_FACTORIES = new Set(["createSupabaseServerClient", "createServerClient"]);
const HTTP_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);
/** `.from(` of these is not a database read (`Array.from`, `Buffer.from`, …). */
const NON_CLIENT_RECEIVERS = new Set(["Array", "Buffer", "Object", "String", "Uint8Array", "Int8Array", "Promise", "Set", "Map"]);
const QUERIES_FILE = /^src\/features\/.+\/queries\.tsx?$/;
const ROUTE_FILE = /^src\/app\/(?:.+\/)?route\.tsx?$/;

// ---------------------------------------------------------------------------------------------------------------------
// Loading

/** Every `.ts`/`.tsx` file under `src` of the repository (type declarations excluded). */
export function loadSourceTree(root = ROOT): SourceTree {
  const tree: SourceTree = new Map();
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.tsx?$/.test(name) && !name.endsWith(".d.ts")) {
        tree.set(path.relative(root, full).split(path.sep).join("/"), readFileSync(full, "utf8"));
      }
    }
  };
  walk(path.join(root, "src"));
  return tree;
}

// ---------------------------------------------------------------------------------------------------------------------
// Parsing helpers

type FnNode = ts.FunctionDeclaration | ts.FunctionExpression | ts.ArrowFunction;
type ImportBinding = { module: string | null; imported: string };

type ParsedFile = {
  path: string;
  sf: ts.SourceFile;
  functions: Map<string, FnNode>;
  imports: Map<string, ImportBinding>;
};

function parse(file: string, text: string): ParsedFile {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const functions = new Map<string, FnNode>();
  const imports = new Map<string, ImportBinding>();
  for (const st of sf.statements) {
    if (ts.isFunctionDeclaration(st) && st.name && st.body) functions.set(st.name.text, st);
    if (ts.isVariableStatement(st)) {
      for (const d of st.declarationList.declarations) {
        if (ts.isIdentifier(d.name) && d.initializer && (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer))) {
          functions.set(d.name.text, d.initializer);
        }
      }
    }
    if (ts.isImportDeclaration(st) && ts.isStringLiteral(st.moduleSpecifier) && st.importClause?.namedBindings && ts.isNamedImports(st.importClause.namedBindings)) {
      const target = resolveModule(file, st.moduleSpecifier.text);
      for (const el of st.importClause.namedBindings.elements) {
        imports.set(el.name.text, { module: target, imported: (el.propertyName ?? el.name).text });
      }
    }
  }
  return { path: file, sf, functions, imports };
}

/** Module specifier → repository-relative path without extension (`@/x` → `src/x`), or null for a package. */
function resolveModule(from: string, spec: string): string | null {
  if (spec.startsWith("@/")) return `src/${spec.slice(2)}`;
  if (spec.startsWith(".")) return path.posix.normalize(path.posix.join(path.posix.dirname(from), spec));
  return null;
}

function findFile(tree: SourceTree, base: string): string | null {
  for (const c of [`${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`, base]) {
    if (tree.has(c) && /\.tsx?$/.test(c)) return c;
  }
  return null;
}

function directives(statements: ts.NodeArray<ts.Statement>): string[] {
  const out: string[] = [];
  for (const st of statements) {
    if (ts.isExpressionStatement(st) && ts.isStringLiteral(st.expression)) out.push(st.expression.text);
    else break;
  }
  return out;
}

function forEachDescendant(node: ts.Node, visit: (n: ts.Node) => void) {
  const walk = (n: ts.Node) => {
    visit(n);
    ts.forEachChild(n, walk);
  };
  ts.forEachChild(node, walk);
}

function calleeName(call: ts.CallExpression): string | null {
  return ts.isIdentifier(call.expression) ? call.expression.text : null;
}

function isImportOf(file: ParsedFile, local: string, module: string, imported: string): boolean {
  const b = file.imports.get(local);
  return Boolean(b && b.module === module && b.imported === imported);
}

function rootIdentifier(expr: ts.Expression): string | null {
  let e: ts.Expression = expr;
  for (;;) {
    if (ts.isIdentifier(e)) return e.text;
    if (ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e)) e = e.expression;
    else if (ts.isCallExpression(e)) e = e.expression;
    else if (ts.isParenthesizedExpression(e) || ts.isAwaitExpression(e) || ts.isNonNullExpression(e)) e = e.expression;
    else return null;
  }
}

/** `.rpc(` or `.from(` on anything but a known global. */
function isDirectRead(call: ts.CallExpression): boolean {
  if (!ts.isPropertyAccessExpression(call.expression)) return false;
  const name = call.expression.name.text;
  if (name !== "rpc" && name !== "from") return false;
  const root = rootIdentifier(call.expression.expression);
  return !(root && NON_CLIENT_RECEIVERS.has(root));
}

/** Names of the functions of this file that are called inside `node`. */
function localCallees(file: ParsedFile, node: ts.Node): string[] {
  const out: string[] = [];
  forEachDescendant(node, (n) => {
    if (ts.isCallExpression(n)) {
      const name = calleeName(n);
      if (name && file.functions.has(name)) out.push(name);
    }
  });
  return out;
}

/** The function (and the functions of its file it calls) contains a direct `.rpc(`/`.from(`. */
function readsInFile(file: ParsedFile, fn: ts.Node, seen = new Set<ts.Node>()): boolean {
  if (seen.has(fn)) return false;
  seen.add(fn);
  let found = false;
  forEachDescendant(fn, (n) => {
    if (!found && ts.isCallExpression(n) && isDirectRead(n)) found = true;
  });
  if (found) return true;
  return localCallees(file, fn).some((name) => readsInFile(file, file.functions.get(name)!, seen));
}

/** Text of the function and of every function of its file it calls (for the guard assertions of rule 4). */
function textInFile(file: ParsedFile, fn: ts.Node, seen = new Set<ts.Node>()): string {
  if (seen.has(fn)) return "";
  seen.add(fn);
  return [fn.getText(file.sf), ...localCallees(file, fn).map((name) => textInFile(file, file.functions.get(name)!, seen))].join("\n");
}

// ---------------------------------------------------------------------------------------------------------------------
// Exports

type ExportEntry = { name: string; fn: FnNode | null; shape: string };

function exportsOf(file: ParsedFile): ExportEntry[] {
  const out: ExportEntry[] = [];
  const exported = (st: ts.Statement) => ts.canHaveModifiers(st) && (ts.getModifiers(st) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
  const isDefault = (st: ts.Statement) => ts.canHaveModifiers(st) && (ts.getModifiers(st) ?? []).some((m) => m.kind === ts.SyntaxKind.DefaultKeyword);
  for (const st of file.sf.statements) {
    if (ts.isTypeAliasDeclaration(st) || ts.isInterfaceDeclaration(st)) continue;
    if (ts.isFunctionDeclaration(st) && exported(st)) {
      if (isDefault(st) || !st.name) out.push({ name: "default", fn: null, shape: "default export" });
      else out.push({ name: st.name.text, fn: st.body ? st : null, shape: st.body ? "function" : "overload without body" });
    } else if (ts.isVariableStatement(st) && exported(st)) {
      for (const d of st.declarationList.declarations) {
        const name = ts.isIdentifier(d.name) ? d.name.text : d.name.getText(file.sf);
        const init = d.initializer;
        const fn = init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) ? init : null;
        out.push({ name, fn, shape: fn ? "function" : "value that is not a plain function" });
      }
    } else if (ts.isExportDeclaration(st)) {
      if (st.isTypeOnly) continue;
      if (st.moduleSpecifier || !st.exportClause || !ts.isNamedExports(st.exportClause)) {
        out.push({ name: st.getText(file.sf), fn: null, shape: "re-export from another module" });
        continue;
      }
      for (const el of st.exportClause.elements) {
        if (el.isTypeOnly) continue;
        const local = (el.propertyName ?? el.name).text;
        const fn = file.functions.get(local) ?? null;
        out.push({ name: el.name.text, fn, shape: fn ? "function" : "export list entry that is not a function of this file" });
      }
    } else if (ts.isExportAssignment(st)) {
      out.push({ name: "default", fn: null, shape: "default export" });
    } else if ((ts.isClassDeclaration(st) || ts.isEnumDeclaration(st)) && exported(st)) {
      out.push({ name: st.name?.text ?? "default", fn: null, shape: "class or enum" });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------
// Rule 2: reach of requireUser

function callsRequireUserDirectly(file: ParsedFile, fn: ts.Node): boolean {
  let found = false;
  forEachDescendant(fn, (n) => {
    if (!found && ts.isCallExpression(n)) {
      const name = calleeName(n);
      if (name && isImportOf(file, name, SESSION_MODULE, "requireUser")) found = true;
    }
  });
  return found;
}

function reachesRequireUser(tree: SourceTree, parsed: (p: string) => ParsedFile, file: ParsedFile, fn: ts.Node, seen = new Set<ts.Node>()): boolean {
  if (seen.has(fn)) return false;
  seen.add(fn);
  if (callsRequireUserDirectly(file, fn)) return true;
  const callees = new Set<string>();
  forEachDescendant(fn, (n) => {
    if (ts.isCallExpression(n)) {
      const name = calleeName(n);
      if (name) callees.add(name);
    }
  });
  for (const name of callees) {
    const local = file.functions.get(name);
    if (local && reachesRequireUser(tree, parsed, file, local, seen)) return true;
    const imp = file.imports.get(name);
    if (!local && imp?.module) {
      const target = findFile(tree, imp.module);
      if (target && QUERIES_FILE.test(target)) {
        const q = parsed(target);
        const qfn = exportsOf(q).find((e) => e.name === imp.imported)?.fn;
        // One level only: the queries function calls requireUser itself.
        if (qfn && callsRequireUserDirectly(q, qfn)) return true;
      }
    }
  }
  return false;
}

// ---------------------------------------------------------------------------------------------------------------------
// Rule 1: route handlers

function serverClientNames(file: ParsedFile, fn: ts.Node): Set<string> {
  const names = new Set<string>();
  forEachDescendant(fn, (n) => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) {
      let init: ts.Expression = n.initializer;
      while (ts.isAwaitExpression(init) || ts.isParenthesizedExpression(init)) init = init.expression;
      if (ts.isCallExpression(init)) {
        const name = calleeName(init);
        if (name && SERVER_CLIENT_FACTORIES.has(name) && file.imports.has(name)) names.add(n.name.text);
      }
    }
  });
  return names;
}

function unwrap(e: ts.Expression): ts.Expression {
  let x = e;
  while (ts.isAwaitExpression(x) || ts.isParenthesizedExpression(x)) x = x.expression;
  return x;
}

/** `call`: the `answerJsonQuestion(...)` node, whose arguments run before its check (R3). */
type Guard = { pos: number; inTry: ts.TryStatement | null; call: ts.CallExpression | null };

/**
 * The session check of a handler, or null when it has none. R1 (review on #2877, 13:11): a guard counts only as a
 * statement of the handler's own body, or of a `try` block that is itself such a statement (never inside an `if` branch
 * or a nested function); the position of a refusal is that of its `if (r) return r`, not of the call.
 */
function guardOf(file: ParsedFile, fn: FnNode): Guard | null {
  const isCall = (e: ts.Expression, name: string) =>
    ts.isCallExpression(e) && calleeName(e) !== null && isImportOf(file, calleeName(e)!, JSON_QUESTION_MODULE, name);
  // (a) the arrow function's expression body is `answerJsonQuestion(...)`.
  if (ts.isArrowFunction(fn) && !ts.isBlock(fn.body)) {
    const e = unwrap(fn.body);
    return isCall(e, "answerJsonQuestion") ? { pos: e.getStart(file.sf), inTry: null, call: e as ts.CallExpression } : null;
  }
  if (!fn.body || !ts.isBlock(fn.body)) return null;
  const blocks: Array<[ts.Block, ts.TryStatement | null]> = [[fn.body, null]];
  for (const st of fn.body.statements) if (ts.isTryStatement(st)) blocks.push([st.tryBlock, st]);
  let best: Guard | null = null;
  for (const [block, inTry] of blocks) {
    const sts = block.statements;
    sts.forEach((st, i) => {
      let pos: number | null = null;
      let call: ts.CallExpression | null = null;
      // (a) `return answerJsonQuestion(...)`.
      if (ts.isReturnStatement(st) && st.expression && isCall(unwrap(st.expression), "answerJsonQuestion")) {
        call = unwrap(st.expression) as ts.CallExpression;
        pos = call.getStart(file.sf);
      }
      // (b) `const r = await refuseWithoutSession(...)`, later in the same block `if (r) return r`.
      if (ts.isVariableStatement(st)) {
        for (const d of st.declarationList.declarations) {
          if (!ts.isIdentifier(d.name) || !d.initializer || !isCall(unwrap(d.initializer), "refuseWithoutSession")) continue;
          const local = d.name.text;
          const check = sts.slice(i + 1).find((later) => {
            if (!ts.isIfStatement(later) || !ts.isIdentifier(later.expression) || later.expression.text !== local) return false;
            const then = later.thenStatement;
            const ret = ts.isReturnStatement(then) ? then : ts.isBlock(then) && then.statements.length === 1 && ts.isReturnStatement(then.statements[0]) ? then.statements[0] : undefined;
            return Boolean(ret?.expression && ts.isIdentifier(ret.expression) && ret.expression.text === local);
          });
          if (check) pos = check.getStart(file.sf);
        }
      }
      if (pos !== null && (best === null || pos < best.pos)) best = { pos, inTry, call };
    });
  }
  return best;
}

/** Every read of a handler (node and position). */
function readsOf(file: ParsedFile, fn: FnNode): ts.CallExpression[] {
  const clients = serverClientNames(file, fn);
  const out: ts.CallExpression[] = [];
  forEachDescendant(fn, (n) => {
    if (!ts.isCallExpression(n)) return;
    const name = calleeName(n);
    const refuse = name !== null && isImportOf(file, name, JSON_QUESTION_MODULE, "refuseWithoutSession");
    const handsClient = !refuse && n.arguments.some((a) => ts.isIdentifier(a) && clients.has(a.text));
    const localRead = name !== null && file.functions.has(name) && readsInFile(file, file.functions.get(name)!);
    if (isDirectRead(n) || handsClient || localRead) out.push(n);
  });
  return out;
}

/** The `catch` of a guarded `try` ends the handler: none, or its last statement is a `return` or a `throw` (R2). */
function catchEnds(t: ts.TryStatement): boolean {
  if (!t.catchClause) return true;
  const last = t.catchClause.block.statements.at(-1);
  return Boolean(last && (ts.isReturnStatement(last) || ts.isThrowStatement(last)));
}

const within = (n: ts.Node, outer: ts.Node | undefined) => Boolean(outer && n.pos >= outer.pos && n.end <= outer.end);

/**
 * R3 (review on #2877, 15:12): a read inside the `answerJsonQuestion(...)` call that is not inside its fourth argument,
 * the `read` callback, is evaluated before the call, so before the session check.
 */
function readsInGuardArguments(call: ts.CallExpression, reads: ts.CallExpression[]): boolean {
  // Only the fourth argument, `read`, runs after the check (`answerJsonQuestion(request, schema, failed, read)`).
  const cb = call.arguments[3];
  const callback = cb && (ts.isArrowFunction(cb) || ts.isFunctionExpression(cb)) ? cb : undefined;
  return reads.some((r) => within(r, call) && !within(r, callback));
}

// ---------------------------------------------------------------------------------------------------------------------
// The check

export function checkSessionGuards(tree: SourceTree, lists: GuardLists): Finding[] {
  const findings: Finding[] = [];
  const cache = new Map<string, ParsedFile>();
  const parsed = (p: string) => {
    let f = cache.get(p);
    if (!f) {
      f = parse(p, tree.get(p)!);
      cache.set(p, f);
    }
    return f;
  };
  const publicFiles = new Set(lists.publicRoutes.map((r) => r.file));
  const excepted = new Map(lists.exceptions.map((e) => [`${e.file}#${e.exportName}`, e]));

  for (const p of [...tree.keys()].sort()) {
    const file = parsed(p);

    // Rule 3: function-level "use server".
    forEachDescendant(file.sf, (n) => {
      if ((ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isArrowFunction(n) || ts.isMethodDeclaration(n)) && n.body && ts.isBlock(n.body)) {
        if (directives(n.body.statements).includes("use server")) {
          const { line } = file.sf.getLineAndCharacterOfPosition(n.getStart(file.sf));
          const name = (ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n)) && n.name ? n.name.getText(file.sf) : `function at line ${line + 1}`;
          findings.push({ rule: 3, file: p, name, detail: 'function-level "use server" cannot be checked; move it to a "use server" module' });
        }
      }
    });

    // Rule 2: exports of a "use server" module.
    if (directives(file.sf.statements).includes("use server")) {
      for (const ex of exportsOf(file)) {
        if (excepted.has(`${p}#${ex.name}`)) continue;
        if (!ex.fn) {
          findings.push({ rule: 2, file: p, name: ex.name, detail: `export is a ${ex.shape}; only a plain function can be checked` });
          continue;
        }
        if (!reachesRequireUser(tree, parsed, file, ex.fn)) {
          findings.push({ rule: 2, file: p, name: ex.name, detail: "does not reach requireUser" });
        }
      }
    }

    // Rule 1: route handlers.
    if (ROUTE_FILE.test(p) && !publicFiles.has(p)) {
      for (const ex of exportsOf(file)) {
        if (!HTTP_METHODS.has(ex.name)) continue;
        if (!ex.fn) {
          findings.push({ rule: 1, file: p, name: ex.name, detail: `handler is a ${ex.shape}; only a plain function can be checked` });
          continue;
        }
        const guard = guardOf(file, ex.fn);
        const reads = readsOf(file, ex.fn);
        if (guard === null) {
          findings.push({ rule: 1, file: p, name: ex.name, detail: "no answerJsonQuestion and no refuseWithoutSession whose refusal is returned" });
        } else if (reads.some((r) => r.getStart(file.sf) < guard.pos)) {
          findings.push({ rule: 1, file: p, name: ex.name, detail: "reads before the session check" });
        } else if (guard.call && readsInGuardArguments(guard.call, reads)) {
          findings.push({ rule: 1, file: p, name: ex.name, detail: "reads in the arguments of answerJsonQuestion, before the check" });
        } else if (guard.inTry && reads.some((r) => within(r, guard.inTry!.catchClause) || within(r, guard.inTry!.finallyBlock))) {
          findings.push({ rule: 1, file: p, name: ex.name, detail: "reads in a catch or finally of the guarded try" });
        } else if (guard.inTry && !catchEnds(guard.inTry) && reads.some((r) => r.getStart(file.sf) >= guard.inTry!.end)) {
          // R2: a catch that ends normally lets the handler go on past the try without a checked session.
          findings.push({ rule: 1, file: p, name: ex.name, detail: "reads after a guarded try whose catch does not end the handler" });
        }
      }
    }
  }

  // Rule 4: the lists themselves.
  for (const r of lists.publicRoutes) {
    const text = tree.get(r.file);
    if (text === undefined) {
      findings.push({ rule: 4, file: r.file, name: "public list", detail: "file no longer exists; remove the entry" });
      continue;
    }
    if (!ROUTE_FILE.test(r.file)) findings.push({ rule: 4, file: r.file, name: "public list", detail: "not a route.ts under src/app" });
    for (const s of r.mustContain) if (!text.includes(s)) findings.push({ rule: 4, file: r.file, name: "public list", detail: `stated guard «${s}» not found` });
    for (const s of r.mustNotContain ?? []) if (text.includes(s)) findings.push({ rule: 4, file: r.file, name: "public list", detail: `«${s}» found, but the entry says it has none` });
  }
  for (const e of lists.exceptions) {
    if (!tree.has(e.file)) {
      findings.push({ rule: 4, file: e.file, name: e.exportName, detail: "file no longer exists; remove the entry" });
      continue;
    }
    const file = parsed(e.file);
    if (!directives(file.sf.statements).includes("use server")) {
      findings.push({ rule: 4, file: e.file, name: e.exportName, detail: 'file is no longer a "use server" module; remove the entry' });
      continue;
    }
    const ex = exportsOf(file).find((x) => x.name === e.exportName);
    if (!ex?.fn) {
      findings.push({ rule: 4, file: e.file, name: e.exportName, detail: "export no longer exists as a function; remove the entry" });
      continue;
    }
    if (reachesRequireUser(tree, parsed, file, ex.fn)) {
      findings.push({ rule: 4, file: e.file, name: e.exportName, detail: "now reaches requireUser; remove the entry" });
    }
    if (readsInFile(file, ex.fn)) {
      findings.push({ rule: 4, file: e.file, name: e.exportName, detail: "contains .rpc( or .from( although it is listed as needing no session" });
    }
    const body = textInFile(file, ex.fn);
    for (const s of e.mustContain) if (!body.includes(s)) findings.push({ rule: 4, file: e.file, name: e.exportName, detail: `stated guard «${s}» not found` });
  }

  return findings;
}

export function formatFindings(findings: Finding[]): string {
  return findings.map((f) => `rule ${f.rule}: ${f.file} ${f.name}: ${f.detail}`).join("\n");
}
