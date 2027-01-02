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

// =====================================================================================================================
// GUARD-ORDER (brief docs/agents/briefs/GUARD-ORDER.md, with AUT-421 and PAGE-GUARD, ADR-284 amendment): rules 1 to 4
// above check that a guard exists (and its order for non-public routes); these three rules check the order everywhere
// else. In the App Router the protected layout and a page render in parallel, so the layout's requireUser does not
// stop a page's own read; and since SIGNED-OUT-SAID the proxy lets a request through while the sign-in service does not
// answer. A read before the session check would then run with an unverified cookie (RLS stays the last line).
//
//   5. (GUARD-ORDER) every export of a "use server" module (not on the exception list) and every export of
//      `src/features/**/*queries.ts` that reads has a session check as a statement of its own body (or of a top-level
//      `try`), and no read before it, nor beside it in the same `Promise.all`/argument list. The check is a call to
//      `requireUser`, or to a function (same file or imported) that is itself guard-first. A read is `.rpc(`/`.from(`,
//      a call handed a server client from a factory, or a call to a function (same file or imported, followed to any
//      depth) that reads and is not guard-first. A read on a parameter of the function (the caller hands the client in)
//      is the caller's read, not this function's. An imported binding the rule cannot follow (re-export, namespace,
//      default) that is called before the check fails closed.
//   6. (AUT-421) every handler of a public route that awaits anything has its own guard as the first statement that
//      can end the handler: an `if` whose condition uses the entry's stated guard (directly or through a function of
//      the same file) and whose branch returns or throws; nothing is awaited or read before it.
//   7. (PAGE-GUARD) every `page.tsx` under `src/app/(protected)`: no `.rpc(`/`.from(` and no server-client factory of
//      its own (a `layout.tsx` may read after its own check); each function export of a page or layout is checked like
//      rule 5; and every exported reader of every non-client src module it imports (its server components and queries)
//      is guard-first (entries of the exception list excepted). Imports are followed one module deep
//      (named limit; the functions they call are followed to any depth).
// =====================================================================================================================

export type OrderRule = 5 | 6 | 7;
export type OrderFinding = { rule: OrderRule; file: string; name: string; detail: string };

const ANY_QUERIES_FILE = /^src\/features\/.+queries\.tsx?$/;
const PROTECTED_VIEW = /^src\/app\/\(protected\)\/(?:.+\/)?(?:page|layout)\.tsx?$/;

type Fn = FnNode;
type Resolved = { file: ParsedFile; fn: Fn } | "unfollowable" | "package" | null;

/** `cache(async function …)` and similar one-argument wrappers around a function. */
function unwrapFnValue(e: ts.Expression | undefined): Fn | null {
  let x = e;
  while (x && (ts.isParenthesizedExpression(x) || ts.isAsExpression(x) || ts.isSatisfiesExpression(x))) x = x.expression;
  if (!x) return null;
  if (ts.isArrowFunction(x) || ts.isFunctionExpression(x)) return x;
  if (ts.isCallExpression(x) && x.arguments.length === 1) return unwrapFnValue(x.arguments[0]);
  return null;
}

type OrderCtx = {
  tree: SourceTree;
  parsed: (p: string) => ParsedFile;
  /** All top-level functions of a file, including wrapped ones (`const f = cache(async () => …)`). */
  fnsOf: (f: ParsedFile) => Map<string, Fn>;
  /** Default imports and namespace imports of a file: local name → module (they cannot be followed). */
  opaqueImports: (f: ParsedFile) => Map<string, string | null>;
  readsMemo: Map<Fn, boolean>;
  guardMemo: Map<Fn, GuardInfo>;
};

type GuardInfo = { guard: ts.CallExpression | null; readsBefore: ts.Node[]; readsAny: boolean };

function makeOrderCtx(tree: SourceTree): OrderCtx {
  const cache = new Map<string, ParsedFile>();
  const parsed = (p: string) => {
    let f = cache.get(p);
    if (!f) {
      f = parse(p, tree.get(p)!);
      cache.set(p, f);
    }
    return f;
  };
  const fnCache = new Map<ParsedFile, Map<string, Fn>>();
  const fnsOf = (f: ParsedFile) => {
    let m = fnCache.get(f);
    if (!m) {
      m = new Map(f.functions);
      for (const st of f.sf.statements) {
        if (!ts.isVariableStatement(st)) continue;
        for (const d of st.declarationList.declarations) {
          if (ts.isIdentifier(d.name) && !m.has(d.name.text)) {
            const fn = unwrapFnValue(d.initializer);
            if (fn) m.set(d.name.text, fn);
          }
        }
      }
      fnCache.set(f, m);
    }
    return m;
  };
  const opaqueCache = new Map<ParsedFile, Map<string, string | null>>();
  const opaqueImports = (f: ParsedFile) => {
    let m = opaqueCache.get(f);
    if (!m) {
      m = new Map();
      for (const st of f.sf.statements) {
        if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier) || !st.importClause || st.importClause.isTypeOnly) continue;
        const target = resolveModule(f.path, st.moduleSpecifier.text);
        if (st.importClause.name) m.set(st.importClause.name.text, target);
        const nb = st.importClause.namedBindings;
        if (nb && ts.isNamespaceImport(nb)) m.set(nb.name.text, target);
      }
      opaqueCache.set(f, m);
    }
    return m;
  };
  return { tree, parsed, fnsOf, opaqueImports, readsMemo: new Map(), guardMemo: new Map() };
}

/** The function a called identifier names: same file, a named import from src (to any module), or not followable. */
function resolveCallee(ctx: OrderCtx, file: ParsedFile, name: string): Resolved {
  const local = ctx.fnsOf(file).get(name);
  if (local) return { file, fn: local };
  const imp = file.imports.get(name);
  if (imp) {
    if (!imp.module) return "package";
    const target = findFile(ctx.tree, imp.module);
    if (!target) return imp.module.startsWith("src/") ? "unfollowable" : "package";
    const tf = ctx.parsed(target);
    const fn = exportedFn(ctx, tf, imp.imported);
    return fn ? { file: tf, fn } : "unfollowable";
  }
  if (ctx.opaqueImports(file).has(name)) {
    const m = ctx.opaqueImports(file).get(name);
    return m && findFile(ctx.tree, m) ? "unfollowable" : "package";
  }
  return null; // a global, a parameter or a local variable
}

/** The function an export name stands for (plain, wrapped, or from an export list of the same file). */
function exportedFn(ctx: OrderCtx, f: ParsedFile, name: string): Fn | null {
  for (const st of f.sf.statements) {
    const exported = ts.canHaveModifiers(st) && (ts.getModifiers(st) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    if (ts.isFunctionDeclaration(st) && exported && st.name?.text === name && st.body) return st;
    if (ts.isVariableStatement(st) && exported) {
      for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name) && d.name.text === name) return unwrapFnValue(d.initializer);
    }
    if (ts.isExportDeclaration(st) && !st.moduleSpecifier && st.exportClause && ts.isNamedExports(st.exportClause)) {
      for (const el of st.exportClause.elements) if (el.name.text === name) return ctx.fnsOf(f).get((el.propertyName ?? el.name).text) ?? null;
    }
  }
  return null;
}

function paramNames(fn: Fn): Set<string> {
  const out = new Set<string>();
  const add = (b: ts.BindingName) => {
    if (ts.isIdentifier(b)) out.add(b.text);
    else for (const el of b.elements) if (!ts.isOmittedExpression(el)) add(el.name);
  };
  for (const p of fn.parameters) add(p.name);
  return out;
}

function isRequireUserCall(file: ParsedFile, call: ts.CallExpression): boolean {
  const name = calleeName(call);
  return name !== null && isImportOf(file, name, SESSION_MODULE, "requireUser");
}

/**
 * The reads of `fn` in source order. `own` excludes reads on its parameters (the caller's read). A call to a function
 * that is guard-first is not a read (it checks the session itself). Unfollowable src imports count as reads.
 */
function readNodes(ctx: OrderCtx, file: ParsedFile, fn: Fn): ts.CallExpression[] {
  const params = paramNames(fn);
  const clients = serverClientNames(file, fn);
  const out: ts.CallExpression[] = [];
  forEachDescendant(fn, (n) => {
    if (!ts.isCallExpression(n)) return;
    if (isDirectRead(n)) {
      const root = rootIdentifier((n.expression as ts.PropertyAccessExpression).expression);
      if (!(root && params.has(root))) out.push(n);
      return;
    }
    if (isRequireUserCall(file, n)) return;
    const name = calleeName(n);
    if (n.arguments.some((a) => (ts.isIdentifier(a) && clients.has(a.text)) || isFactoryCall(file, a))) {
      out.push(n);
      return;
    }
    if (!name) return;
    const r = resolveCallee(ctx, file, name);
    if (r === "unfollowable") out.push(n);
    else if (r && typeof r === "object" && r.fn !== fn && exposes(ctx, r.file, r.fn)) out.push(n);
  });
  return out;
}

/**
 * The function reads something that its own session check does not cover: with a guard, a read before it; without
 * one, any read (reads on its own parameters are the caller's). A call to it is then a read of the caller.
 */
function exposes(ctx: OrderCtx, file: ParsedFile, fn: Fn): boolean {
  const g = guardInfo(ctx, file, fn);
  return g.guard ? g.readsBefore.length > 0 : g.readsAny;
}

/** `createSupabaseServerClient()` (or awaited) handed straight in as an argument. */
function isFactoryCall(file: ParsedFile, a: ts.Expression): boolean {
  const e = unwrap(a);
  if (!ts.isCallExpression(e)) return false;
  const name = calleeName(e);
  return name !== null && SERVER_CLIENT_FACTORIES.has(name) && file.imports.has(name);
}

/** Ancestors between a call and its statement that keep the call unconditional and in the function's own flow. */
function isPlainPath(call: ts.Node, stmt: ts.Node): boolean {
  for (let n = call.parent; n && n !== stmt; n = n.parent) {
    if (
      ts.isAwaitExpression(n) || ts.isParenthesizedExpression(n) || ts.isVariableDeclaration(n) || ts.isVariableDeclarationList(n) ||
      ts.isPropertyAccessExpression(n) || ts.isNonNullExpression(n) || ts.isAsExpression(n)
    ) continue;
    return false;
  }
  return true;
}

/**
 * The protected layout's shape: `const s = await requireUser().catch(handler)`, then, as a later statement of the same
 * body, `if (!s) { …; return … }`. The check then ends at that `if`; a read before it is a read before the check.
 * Returns the `if` statement, or null when the call is not in this shape.
 */
function catchGuardEnd(call: ts.CallExpression, stmt: ts.Statement, statements: ts.Statement[]): ts.Statement | null {
  const pae = call.parent;
  if (!pae || !ts.isPropertyAccessExpression(pae) || pae.expression !== call || pae.name.text !== "catch") return null;
  const outer = pae.parent;
  if (!outer || !ts.isCallExpression(outer) || outer.expression !== pae || !isPlainPath(outer, stmt)) return null;
  if (!ts.isVariableStatement(stmt)) return null;
  const decl = stmt.declarationList.declarations.find((d) => d.initializer && within(outer, d.initializer));
  if (!decl || !ts.isIdentifier(decl.name)) return null;
  const local = decl.name.text;
  const later = statements.slice(statements.indexOf(stmt) + 1);
  for (const st of later) {
    if (!ts.isIfStatement(st)) continue;
    const c = st.expression;
    if (!ts.isPrefixUnaryExpression(c) || c.operator !== ts.SyntaxKind.ExclamationToken || !ts.isIdentifier(c.operand) || c.operand.text !== local) continue;
    const then = st.thenStatement;
    const last = ts.isBlock(then) ? then.statements.at(-1) : then;
    if (last && (ts.isReturnStatement(last) || ts.isThrowStatement(last))) return st;
  }
  return null;
}

function isGuardCall(ctx: OrderCtx, file: ParsedFile, call: ts.CallExpression, self: Fn): boolean {
  if (isRequireUserCall(file, call)) return true;
  const name = calleeName(call);
  if (!name) return false;
  const r = resolveCallee(ctx, file, name);
  if (!r || typeof r !== "object" || r.fn === self) return false;
  const g = guardInfo(ctx, r.file, r.fn);
  return Boolean(g.guard) && g.readsBefore.length === 0;
}

/** The first session check of `fn` as a statement of its own body (or of a top-level try), and the reads before it. */
function guardInfo(ctx: OrderCtx, file: ParsedFile, fn: Fn): GuardInfo {
  const memo = ctx.guardMemo.get(fn);
  if (memo) return memo;
  const pending: GuardInfo = { guard: null, readsBefore: [], readsAny: false };
  ctx.guardMemo.set(fn, pending); // cycle: no guard while visiting
  let guard: ts.CallExpression | null = null;
  let stmt: ts.Statement | null = null;
  const statements: ts.Statement[] = [];
  if (fn.body && ts.isBlock(fn.body)) {
    for (const st of fn.body.statements) {
      statements.push(st);
      if (ts.isTryStatement(st)) statements.push(...st.tryBlock.statements);
    }
  }
  const candidates: Array<[ts.CallExpression, ts.Node]> = [];
  const exprBody = fn.body && !ts.isBlock(fn.body) ? fn.body : null;
  if (exprBody) {
    forEachDescendant(exprBody, (n) => { if (ts.isCallExpression(n)) candidates.push([n, exprBody]); });
    if (ts.isCallExpression(exprBody)) candidates.push([exprBody, exprBody]);
  }
  for (const st of statements) forEachDescendant(st, (n) => { if (ts.isCallExpression(n)) candidates.push([n, st]); });
  candidates.sort((a, b) => a[0].getStart(file.sf) - b[0].getStart(file.sf));
  let ends: ts.Node | null = null;
  for (const [call, st] of candidates) {
    const plain = st === fn.body ? (call === fn.body || isPlainPath(call, fn.body)) : isPlainPath(call, st);
    const caught = !plain && st !== fn.body ? catchGuardEnd(call, st as ts.Statement, statements) : null;
    if ((plain || caught) && isGuardCall(ctx, file, call, fn)) {
      guard = call;
      stmt = st as ts.Statement;
      ends = caught;
      break;
    }
  }
  const reads = readNodes(ctx, file, fn).filter((r) => r !== guard);
  let before: ts.Node[] = [];
  if (guard && stmt) {
    const gStart = (ends ?? guard).getStart(file.sf);
    // Beside the guard: a read in the same argument list as the guard runs while the check is pending (in the
    // `.catch(handler)` shape, a read in the handler). A guard inside `Promise.all([...])` is not a plain statement and
    // so is no guard at all (rule 5 then names the function as reading without a check).
    let list: ts.Node | null = null;
    for (let n: ts.Node | undefined = guard.parent; n && n !== stmt; n = n.parent) {
      if (ts.isArrayLiteralExpression(n) || ts.isCallExpression(n)) { list = n; break; }
    }
    before = reads.filter((r) => r.getStart(file.sf) < gStart || (list !== null && within(r, list) && !within(r, guard!)));
  }
  const info: GuardInfo = { guard, readsBefore: before, readsAny: reads.length > 0 };
  ctx.guardMemo.set(fn, info);
  return info;
}

function lineOf(file: ParsedFile, n: ts.Node): number {
  return file.sf.getLineAndCharacterOfPosition(n.getStart(file.sf)).line + 1;
}

function orderFindingsFor(ctx: OrderCtx, rule: 5 | 7, file: ParsedFile, name: string, fn: Fn, out: OrderFinding[]) {
  const g = guardInfo(ctx, file, fn);
  if (!g.readsAny) return;
  if (!g.guard) {
    out.push({ rule, file: file.path, name, detail: "reads, but has no session check as a statement of its own body" });
  } else if (g.readsBefore.length > 0) {
    out.push({ rule, file: file.path, name, detail: `reads before the session check (line ${g.readsBefore.map((r) => lineOf(file, r)).join(", ")})` });
  }
}

function functionExports(ctx: OrderCtx, f: ParsedFile): Array<{ name: string; fn: Fn }> {
  const out: Array<{ name: string; fn: Fn }> = [];
  for (const st of f.sf.statements) {
    const mods = ts.canHaveModifiers(st) ? ts.getModifiers(st) ?? [] : [];
    const exported = mods.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    const isDefault = mods.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword);
    if (ts.isFunctionDeclaration(st) && exported && st.body) out.push({ name: isDefault ? "default" : st.name?.text ?? "default", fn: st });
    else if (ts.isVariableStatement(st) && exported) {
      for (const d of st.declarationList.declarations) {
        const fn = unwrapFnValue(d.initializer);
        if (fn && ts.isIdentifier(d.name)) out.push({ name: d.name.text, fn });
      }
    } else if (ts.isExportDeclaration(st) && !st.moduleSpecifier && st.exportClause && ts.isNamedExports(st.exportClause) && !st.isTypeOnly) {
      for (const el of st.exportClause.elements) {
        const fn = ctx.fnsOf(f).get((el.propertyName ?? el.name).text);
        if (fn) out.push({ name: el.name.text, fn });
      }
    } else if (ts.isExportAssignment(st)) {
      const e = st.expression;
      const fn = ts.isIdentifier(e) ? ctx.fnsOf(f).get(e.text) ?? null : unwrapFnValue(e);
      if (fn) out.push({ name: "default", fn });
    }
  }
  return out;
}

export function checkGuardOrder(tree: SourceTree, lists: GuardLists): OrderFinding[] {
  const ctx = makeOrderCtx(tree);
  const out: OrderFinding[] = [];
  const excepted = new Set(lists.exceptions.map((e) => `${e.file}#${e.exportName}`));
  const publicRoutes = new Map(lists.publicRoutes.map((r) => [r.file, r]));

  for (const p of [...tree.keys()].sort()) {
    const file = ctx.parsed(p);

    // Rule 5.
    const useServer = directives(file.sf.statements).includes("use server");
    if (useServer || ANY_QUERIES_FILE.test(p)) {
      for (const ex of functionExports(ctx, file)) {
        if (useServer && excepted.has(`${p}#${ex.name}`)) continue;
        orderFindingsFor(ctx, 5, file, ex.name, ex.fn, out);
      }
    }

    // Rule 6.
    const pub = publicRoutes.get(p);
    if (pub) {
      for (const ex of functionExports(ctx, file)) {
        if (!HTTP_METHODS.has(ex.name)) continue;
        const finding = publicGuardFinding(ctx, file, ex.fn, pub);
        if (finding) out.push({ rule: 6, file: p, name: ex.name, detail: finding });
      }
    }

    // Rule 7.
    if (PROTECTED_VIEW.test(p)) {
      const isLayout = /\/layout\.tsx?$/.test(p); // the layout is checked like a command (its own order below)
      if (!isLayout) forEachDescendant(file.sf, (n) => {
        if (!ts.isCallExpression(n)) return;
        const name = calleeName(n);
        if (isDirectRead(n)) out.push({ rule: 7, file: p, name: `line ${lineOf(file, n)}`, detail: "reads directly (.rpc( or .from()" });
        else if (name && SERVER_CLIENT_FACTORIES.has(name) && (file.imports.has(name) || ctx.opaqueImports(file).has(name))) {
          out.push({ rule: 7, file: p, name: `line ${lineOf(file, n)}`, detail: `creates its own server client (${name})` });
        }
      });
      for (const ex of functionExports(ctx, file)) orderFindingsFor(ctx, 7, file, ex.name, ex.fn, out);
      const modules = new Set<string>();
      for (const b of file.imports.values()) if (b.module) modules.add(b.module);
      for (const m of ctx.opaqueImports(file).values()) if (m) modules.add(m);
      for (const m of [...modules].sort()) {
        const target = findFile(tree, m);
        if (!target) continue;
        const mf = ctx.parsed(target);
        if (directives(mf.sf.statements).includes("use client")) continue; // runs in the browser, has no server client
        const useServerModule = directives(mf.sf.statements).includes("use server");
        for (const ex of functionExports(ctx, mf)) {
          if (useServerModule && excepted.has(`${target}#${ex.name}`)) continue; // reviewed entry of the exception list
          // A reader on its parameters only is the caller's read; a guard-first reader is clean.
          if (exposes(ctx, mf, ex.fn)) {
            out.push({ rule: 7, file: p, name: `${target}#${ex.name}`, detail: "imports a reader that is not guard-first" });
          }
        }
      }
    }
  }
  return out;
}

/** Rule 6 for one handler of a public route: null when clean. */
function publicGuardFinding(ctx: OrderCtx, file: ParsedFile, fn: Fn, entry: PublicRoute): string | null {
  let awaits = false;
  forEachDescendant(fn, (n) => { if (ts.isAwaitExpression(n)) awaits = true; });
  const reads = readNodes(ctx, file, fn);
  if (!awaits && reads.length === 0) return null; // answers synchronously from the build; nothing to order
  if (!fn.body || !ts.isBlock(fn.body)) return "handler without a statement body cannot place its guard";
  const usesGuard = (e: ts.Node): boolean => {
    const text = e.getText(file.sf);
    if (entry.mustContain.some((s) => text.includes(s))) return true;
    let via = false;
    forEachDescendant(e, (n) => {
      if (via || !ts.isCallExpression(n)) return;
      const name = calleeName(n);
      const local = name ? ctx.fnsOf(file).get(name) : undefined;
      if (local && entry.mustContain.some((s) => local.getText(file.sf).includes(s))) via = true;
    });
    return via;
  };
  const ends = (s: ts.Statement): boolean => {
    if (ts.isReturnStatement(s) || ts.isThrowStatement(s)) return true;
    if (ts.isBlock(s)) { const last = s.statements.at(-1); return Boolean(last && (ts.isReturnStatement(last) || ts.isThrowStatement(last))); }
    return false;
  };
  for (const st of fn.body.statements) {
    if (ts.isIfStatement(st) && usesGuard(st.expression) && ends(st.thenStatement)) {
      let awaitInCond = false;
      forEachDescendant(st.expression, (n) => { if (ts.isAwaitExpression(n)) awaitInCond = true; });
      return awaitInCond ? "awaits inside its guard condition" : null;
    }
    let early = false;
    forEachDescendant(st, (n) => { if (ts.isAwaitExpression(n)) early = true; });
    if (early || reads.some((r) => within(r, st))) return "awaits or reads before its own guard";
  }
  return "no guard statement that ends the handler";
}

export function formatOrderFindings(findings: OrderFinding[]): string {
  return findings.map((f) => `rule ${f.rule}: ${f.file} ${f.name}: ${f.detail}`).join("\n");
}

/** What rules 5 and 7 looked at (so a checker that reads nothing cannot pass silently). */
export function guardOrderInventory(tree: SourceTree): { checked: number; readers: number; guarded: number; views: number } {
  const ctx = makeOrderCtx(tree);
  let checked = 0, readers = 0, guarded = 0, views = 0;
  for (const p of tree.keys()) {
    const file = ctx.parsed(p);
    if (PROTECTED_VIEW.test(p)) views++;
    if (!directives(file.sf.statements).includes("use server") && !ANY_QUERIES_FILE.test(p)) continue;
    for (const ex of functionExports(ctx, file)) {
      checked++;
      const g = guardInfo(ctx, file, ex.fn);
      if (g.readsAny) readers++;
      if (g.guard) guarded++;
    }
  }
  return { checked, readers, guarded, views };
}
