// AUT-415 (brief docs/agents/briefs/AUT-415.md, ADR-284): every JSON route and every exported server command checks the
// session itself (ADR-017). Since SIGNED-OUT-SAID the proxy lets a request through when the sign-in service does not
// answer; during such an outage only this check and RLS stand between a request and the data. This test keeps it: a new
// route or command without the check fails here. Each list entry is a statement that a path needs no session; adding
// one is a reviewable diff of this file, never a silent pass (rule 4 fails a stale entry).
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ROOT,
  checkGuardOrder,
  checkSessionGuards,
  formatFindings,
  formatOrderFindings,
  guardOrderInventory,
  loadSourceTree,
  type GuardLists,
  type SourceTree,
} from "./support/session-guard-inventory";

/** Routes that answer without a session, each with its own guard (G1, approved by `po` 2026-12-20 11:39). */
const PUBLIC_ROUTES: GuardLists["publicRoutes"] = [
  {
    file: "src/app/api/version/route.ts",
    reason: "deployed commit and migration level only; no data, no client",
    decidedBy: "ADR-220 (Q1 (a))",
    mustContain: ["runningVersion"],
    mustNotContain: ["createSupabaseServerClient", "createServerClient", ".rpc(", ".from("],
  },
  {
    file: "src/app/api/push/dispatch/route.ts",
    reason: "the scheduler's entry point; no session by design, a bearer secret compared in constant time",
    decidedBy: "ADR-076 (SIG2)",
    mustContain: ["timingSafeEqual", "PUSH_DISPATCH_SECRET"],
  },
  {
    file: "src/app/auth/sign-out/route.ts",
    reason: "«Abmelden» must work whatever the session is; reads no data; same-origin requests only",
    decidedBy: "ADR-275 (SIGN-IN-WAIT-F1)",
    mustContain: ["isSameOriginRequest"],
  },
];

/** Server commands that do not reach requireUser by design (G1). None of them may read with .rpc( or .from(. */
const EXCEPTIONS: GuardLists["exceptions"] = [
  {
    file: "src/features/auth/actions.ts",
    exportName: "signIn",
    reason: "the sign-in itself; there is no session yet",
    decidedBy: "ADR-017 (sign-in)",
    mustContain: ["signInWithPassword"],
  },
  {
    file: "src/features/auth/actions.ts",
    exportName: "loadStartAgain",
    reason: "«Erneut laden» on /start; reads only through resolveStartPath with her own JWT, the database refuses without a session",
    decidedBy: "SIGN-IN-WAIT (ADR-267)",
    mustContain: ["resolveStartPath"],
  },
  {
    file: "src/features/auth/actions.ts",
    exportName: "signOut",
    reason: "ends the session; must work whatever the session is",
    decidedBy: "SIGNED-OUT-SAID (ADR-278)",
    mustContain: ["auth.signOut"],
  },
  {
    file: "src/features/home-plan/commands.ts",
    exportName: "checkGapOrder",
    reason: "«Prüfen» only redirects to the review page with the shown values; reads and writes nothing",
    decidedBy: "UXR-269; AUT-415 G1",
    mustContain: ["safeReturnPath", "redirect("],
  },
];

const LISTS: GuardLists = { publicRoutes: PUBLIC_ROUTES, exceptions: EXCEPTIONS };
const NO_LISTS: GuardLists = { publicRoutes: [], exceptions: [] };

const FIXTURES = path.join(ROOT, "tests/unit/fixtures/aut415");

/** Fixture name → its virtual path (first line `// virtual: <path>`) and text. Never under src/: neither built nor served. */
function fixture(...names: string[]): SourceTree {
  const tree: SourceTree = new Map();
  for (const name of names) {
    const text = readFileSync(path.join(FIXTURES, `${name}.ts.txt`), "utf8");
    const virtual = /^\/\/ virtual: (\S+)/.exec(text)?.[1];
    if (!virtual) throw new Error(`fixture ${name} has no virtual path`);
    tree.set(virtual, text);
  }
  return tree;
}

describe("AUT-415: every route and server command checks the session (real tree)", () => {
  const tree = loadSourceTree();

  it("finds no gap on the real tree with exactly the two approved lists", () => {
    const findings = checkSessionGuards(tree, LISTS);
    expect(formatFindings(findings)).toBe("");
  });

  it("sees the inventory it claims to check (a checker that reads nothing would pass everything)", () => {
    const routes = [...tree.keys()].filter((p) => /^src\/app\/(?:.+\/)?route\.tsx?$/.test(p));
    const useServer = [...tree.entries()].filter(([, t]) => /^\s*(?:\/\/[^\n]*\n\s*)*["']use server["']/.test(t));
    expect(routes.length).toBeGreaterThanOrEqual(10);
    expect(useServer.length).toBeGreaterThanOrEqual(33);
    // Without the lists, exactly the listed paths are named, and nothing else.
    const bare = checkSessionGuards(tree, NO_LISTS);
    const named = new Set(bare.map((f) => `${f.rule}:${f.file}`));
    expect(named).toEqual(
      new Set([
        ...PUBLIC_ROUTES.map((r) => `1:${r.file}`),
        ...new Set(EXCEPTIONS.map((e) => `2:${e.file}`)),
      ]),
    );
    expect(bare.filter((f) => f.rule === 2).map((f) => f.name).sort()).toEqual(EXCEPTIONS.map((e) => e.exportName).sort());
  });

  it("passes readAlertCategories through the one-level queries rule, not through the list", () => {
    expect(EXCEPTIONS.some((e) => e.exportName === "readAlertCategories")).toBe(false);
    expect(tree.get("src/features/door/commands.ts")).toContain("readAlertCategories");
  });

  it("every list entry names its reason and the decision behind it", () => {
    for (const e of [...PUBLIC_ROUTES, ...EXCEPTIONS]) {
      expect(e.reason.length).toBeGreaterThan(10);
      expect(e.decidedBy).toMatch(/ADR-\d+|UXR-\d+|AUT-415/);
    }
  });

  it("no fixture lies under src/", () => {
    for (const name of readdirSync(FIXTURES)) expect(name.endsWith(".ts.txt")).toBe(true);
  });
});

describe("AUT-415: the checker fails what it must (fixtures)", () => {
  it("rule 1: a route POST that reads without a check", () => {
    const f = checkSessionGuards(fixture("route-post-no-check"), NO_LISTS);
    expect(f).toEqual([expect.objectContaining({ rule: 1, file: "src/app/api/fixture/no-check/route.ts", name: "POST" })]);
  });

  it("rule 1: refuseWithoutSession after the first .rpc( (order)", () => {
    const f = checkSessionGuards(fixture("route-refuse-after-rpc"), NO_LISTS);
    expect(f).toEqual([expect.objectContaining({ rule: 1, name: "POST", detail: "reads before the session check" })]);
  });

  it("rule 1: a refusal that is not returned is no check", () => {
    const f = checkSessionGuards(fixture("route-refusal-ignored"), NO_LISTS);
    expect(f).toEqual([expect.objectContaining({ rule: 1, name: "GET" })]);
  });

  // R1 (review of the second eng session on #2877, 13:11): a guard counts only as a statement of the handler's own body
  // (or of a `try` that is one), the refusal only where it is returned, and a read in the `catch` of that `try` is
  // unguarded.
  it("rule 1 (R1): a guard inside one branch does not cover the other path", () => {
    const f = checkSessionGuards(fixture("route-guard-in-branch"), NO_LISTS);
    expect(f).toEqual([expect.objectContaining({ rule: 1, name: "POST" })]);
  });

  it("rule 1 (R1): a read between refuseWithoutSession and its returned refusal", () => {
    const f = checkSessionGuards(fixture("route-read-before-return"), NO_LISTS);
    expect(f).toEqual([expect.objectContaining({ rule: 1, name: "GET", detail: "reads before the session check" })]);
  });

  it("rule 1 (R1): a guard inside a nested function is no guard of the handler", () => {
    const f = checkSessionGuards(fixture("route-guard-in-closure"), NO_LISTS);
    expect(f).toEqual([expect.objectContaining({ rule: 1, name: "POST" })]);
  });

  it("rule 1 (R1): a read in the catch of the guarded try is unguarded", () => {
    const f = checkSessionGuards(fixture("route-read-in-catch"), NO_LISTS);
    expect(f).toEqual([expect.objectContaining({ rule: 1, name: "GET", detail: "reads in a catch or finally of the guarded try" })]);
  });

  // R2 (review on #2877, 14:12): a guard inside a `try` whose `catch` ends normally does not cover reads after the `try`.
  it("rule 1 (R2): a read after a guarded try whose catch swallows the error", () => {
    const f = checkSessionGuards(fixture("route-read-after-swallowed-try"), NO_LISTS);
    expect(f).toEqual([expect.objectContaining({ rule: 1, name: "GET", detail: "reads after a guarded try whose catch does not end the handler" })]);
  });

  it("rule 1 (R2): a read after a guarded try whose catch throws again is guarded", () => {
    expect(formatFindings(checkSessionGuards(fixture("route-read-after-ending-try"), NO_LISTS))).toBe("");
  });

  it("rule 1 (R3): a read in the arguments of answerJsonQuestion runs before the check", () => {
    const f = checkSessionGuards(fixture("route-read-in-question-args"), NO_LISTS);
    expect(f).toEqual([expect.objectContaining({ rule: 1, name: "GET", detail: "reads in the arguments of answerJsonQuestion, before the check" })]);
  });

  it("rule 1 (R3): the same in the expression-bodied arrow form; a read in the callback stays guarded", () => {
    const f = checkSessionGuards(fixture("route-read-in-question-args-arrow"), NO_LISTS);
    expect(f).toEqual([expect.objectContaining({ rule: 1, name: "GET", detail: "reads in the arguments of answerJsonQuestion, before the check" })]);
  });

  it("rule 2: a use-server export that calls a local helper without requireUser", () => {
    const f = checkSessionGuards(fixture("command-helper-without-check"), NO_LISTS);
    expect(f).toEqual([expect.objectContaining({ rule: 2, file: "src/features/fixture/commands.ts", name: "doThing", detail: "does not reach requireUser" })]);
  });

  it("rule 2: a use-server export that is not a function fails closed", () => {
    const f = checkSessionGuards(fixture("command-value-export"), NO_LISTS);
    expect(f).toEqual([expect.objectContaining({ rule: 2, name: "LIMIT" })]);
  });

  it("rule 3: a function-level use server", () => {
    const f = checkSessionGuards(fixture("function-level-use-server"), NO_LISTS);
    expect(f).toEqual([expect.objectContaining({ rule: 3, file: "src/app/fixture/page.tsx", name: "save" })]);
  });

  it("rule 4: a list entry for a file that does not exist", () => {
    const f = checkSessionGuards(new Map(), {
      publicRoutes: [{ file: "src/app/api/gone/route.ts", reason: "x", decidedBy: "x", mustContain: [] }],
      exceptions: [{ file: "src/features/gone/commands.ts", exportName: "gone", reason: "x", decidedBy: "x", mustContain: [] }],
    });
    expect(f).toEqual([
      expect.objectContaining({ rule: 4, file: "src/app/api/gone/route.ts" }),
      expect.objectContaining({ rule: 4, file: "src/features/gone/commands.ts", name: "gone" }),
    ]);
  });

  it("rule 4: an exception that now reaches requireUser, or a missing stated guard, is stale", () => {
    const tree = fixture("command-ok", "command-ok-queries", "route-post-no-check");
    const f = checkSessionGuards(tree, {
      publicRoutes: [{ file: "src/app/api/fixture/no-check/route.ts", reason: "x", decidedBy: "x", mustContain: ["timingSafeEqual"] }],
      exceptions: [{ file: "src/features/fixture-ok/commands.ts", exportName: "direct", reason: "x", decidedBy: "x", mustContain: [] }],
    });
    expect(f).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ rule: 4, name: "public list", detail: "stated guard «timingSafeEqual» not found" }),
        expect.objectContaining({ rule: 4, name: "direct", detail: "now reaches requireUser; remove the entry" }),
        expect.objectContaining({ rule: 4, name: "direct", detail: "contains .rpc( or .from( although it is listed as needing no session" }),
      ]),
    );
    expect(f).toHaveLength(3);
  });

  it("passes the patterns of the real tree: answerJsonQuestion, a returned refusal, a helper, a queries function, types", () => {
    const f = checkSessionGuards(fixture("route-ok", "command-ok", "command-ok-queries"), NO_LISTS);
    expect(formatFindings(f)).toBe("");
  });
});

// GUARD-ORDER (brief docs/agents/briefs/GUARD-ORDER.md, with AUT-421 and PAGE-GUARD; ADR-284 amendment): rules 5 to 7
// keep the order «session check, then data» where rules 1 to 4 keep only that a check exists. Same two lists, no new
// entry.
describe("GUARD-ORDER: the session check comes before the first read (real tree)", () => {
  const tree = loadSourceTree();

  it("finds no read before the session check on the real tree with exactly the two approved lists", () => {
    expect(formatOrderFindings(checkGuardOrder(tree, LISTS))).toBe("");
  });

  it("sees the inventory it claims to check", () => {
    const inv = guardOrderInventory(tree);
    // a915cc94 inventory of the contract draft: 255 exports (incl. route handlers), 209 guarded directly; 22 pages + 1 layout.
    expect(inv.checked).toBeGreaterThanOrEqual(240);
    expect(inv.readers).toBeGreaterThanOrEqual(190);
    expect(inv.guarded).toBeGreaterThanOrEqual(220);
    expect(inv.views).toBeGreaterThanOrEqual(23);
  });

  it("widens rule 5 to *-queries.ts (G3): day-plan-queries.ts and team-queries.ts are in the tree and checked", () => {
    expect(tree.has("src/features/planning/day-plan-queries.ts")).toBe(true);
    expect(tree.has("src/features/orders/team-queries.ts")).toBe(true);
  });

  it("without the exception list, rules 5 and 7 name exactly the two excepted commands that read, and nothing else", () => {
    // signIn and loadStartAgain hand a fresh server client to resolveStartPath without requireUser (by design: there is
    // no session yet, or «Erneut laden» on /start; the database refuses without one). The layout imports their module.
    const bare = checkGuardOrder(tree, NO_LISTS);
    expect(bare.map((f) => `${f.rule}:${f.file}#${f.name}`).sort()).toEqual([
      "5:src/features/auth/actions.ts#loadStartAgain",
      "5:src/features/auth/actions.ts#signIn",
      "7:src/app/(protected)/layout.tsx#src/features/auth/actions.ts#loadStartAgain",
      "7:src/app/(protected)/layout.tsx#src/features/auth/actions.ts#signIn",
    ]);
    expect(EXCEPTIONS.filter((e) => e.file === "src/features/auth/actions.ts").map((e) => e.exportName)).toEqual(
      expect.arrayContaining(["signIn", "loadStartAgain"]),
    );
  });
});

describe("GUARD-ORDER: the checker fails what it must (fixtures)", () => {
  it("rule 5 (a): a command that reads with its own client before requireUser", () => {
    const f = checkGuardOrder(fixture("order-rpc-before-guard"), NO_LISTS);
    expect(f).toEqual([expect.objectContaining({ rule: 5, file: "src/features/fixture-order/commands.ts", name: "saveEarly", detail: expect.stringMatching(/^reads before the session check/) })]);
  });

  it("rule 5 (b): a queries function that awaits a same-file reader before requireUser", () => {
    const f = checkGuardOrder(fixture("order-queries-local-reader"), NO_LISTS);
    expect(f).toEqual([expect.objectContaining({ rule: 5, name: "getRowsLate", detail: expect.stringMatching(/^reads before the session check/) })]);
  });

  it("rule 5 (c): a command that awaits an imported reader (two calls deep) before requireUser", () => {
    const f = checkGuardOrder(fixture("order-imported-reader", "order-imported-reader-lib"), NO_LISTS);
    expect(f).toEqual([expect.objectContaining({ rule: 5, name: "importEarly", detail: expect.stringMatching(/^reads before the session check/) })]);
  });

  it("rule 5 (d): requireUser inside a Promise.all is no check for the read beside it", () => {
    const f = checkGuardOrder(fixture("order-beside-guard", "order-beside-guard-lib"), NO_LISTS);
    expect(f).toEqual([expect.objectContaining({ rule: 5, name: "getBoth", detail: "reads, but has no session check as a statement of its own body" })]);
  });

  it("rule 5 (g): the layout shape requireUser().catch(…) counts only up to its if (!session) return, and a read before that is named", () => {
    const tree: SourceTree = new Map([[
      "src/features/fixture-catch/queries.ts",
      [
        'import { requireUser } from "@/lib/auth/session";',
        'import { createSupabaseServerClient } from "@/lib/supabase/server";',
        "export async function early() {",
        "  const session = await requireUser().catch(() => null);",
        "  const c = await createSupabaseServerClient();",
        '  await c.rpc("fixture_read");',
        "  if (!session) return null;",
        '  return session.supabase.rpc("fixture_mine");',
        "}",
        "export async function late() {",
        "  const session = await requireUser().catch(() => null);",
        "  if (!session) return null;",
        '  return session.supabase.rpc("fixture_mine");',
        "}",
      ].join("\n"),
    ]]);
    const f = checkGuardOrder(tree, NO_LISTS);
    expect(f).toEqual([expect.objectContaining({ rule: 5, name: "early", detail: expect.stringMatching(/^reads before the session check/) })]);
  });

  it("rule 5 (e): a check inside a branch is no check of the function", () => {
    const f = checkGuardOrder(fixture("order-guard-in-branch"), NO_LISTS);
    expect(f).toEqual([expect.objectContaining({ rule: 5, name: "getMaybe", detail: "reads, but has no session check as a statement of its own body" })]);
  });

  it("rule 5 (f): a default import it cannot follow, called before the check, fails closed", () => {
    const f = checkGuardOrder(fixture("order-unfollowable", "order-unfollowable-lib"), NO_LISTS);
    expect(f).toEqual([expect.objectContaining({ rule: 5, name: "opaqueEarly" })]);
  });

  it("rule 5 green: the proposePlan shape, the client-parameter shape and parallel reads after the check", () => {
    expect(formatOrderFindings(checkGuardOrder(fixture("order-ok-commands", "order-ok-queries"), NO_LISTS))).toBe("");
  });

  const PUBLIC_FIXTURE: GuardLists = {
    publicRoutes: [{ file: "src/app/api/fixture/public/route.ts", reason: "fixture", decidedBy: "fixture", mustContain: ["timingSafeEqual"] }],
    exceptions: [],
  };

  it("rule 6 (AUT-421): a public route that awaits its work before its bearer check", () => {
    const f = checkGuardOrder(fixture("public-await-before-guard"), PUBLIC_FIXTURE);
    expect(f).toEqual([expect.objectContaining({ rule: 6, name: "POST", detail: "awaits or reads before its own guard" })]);
  });

  it("rule 6 (AUT-421): a guard whose branch does not end the handler is no guard", () => {
    const f = checkGuardOrder(fixture("public-guard-not-ending"), PUBLIC_FIXTURE);
    expect(f).toEqual([expect.objectContaining({ rule: 6, name: "POST" })]);
  });

  it("rule 6 green: the guard is the first statement and returns", () => {
    expect(formatOrderFindings(checkGuardOrder(fixture("public-ok"), PUBLIC_FIXTURE))).toBe("");
  });

  it("rule 6 checks the three real public routes (a route that drops its guard would be named)", () => {
    const tree = loadSourceTree();
    const text = tree.get("src/app/api/push/dispatch/route.ts")!;
    const broken = new Map(tree);
    broken.set("src/app/api/push/dispatch/route.ts", text.replace("export async function POST(request: Request): Promise<Response> {", "export async function POST(request: Request): Promise<Response> {\n  await Promise.resolve();"));
    expect(text).not.toBe(broken.get("src/app/api/push/dispatch/route.ts"));
    expect(checkGuardOrder(broken, LISTS)).toEqual([expect.objectContaining({ rule: 6, file: "src/app/api/push/dispatch/route.ts", name: "POST" })]);
  });

  it("rules 5 and 7 on the real tree: one read moved before requireUser in a real queries function is named, with the page that calls it", () => {
    const tree = loadSourceTree();
    const p = "src/features/regions/queries.ts";
    const text = tree.get(p)!;
    const anchor = "export async function getUnmappedRegionPanel(): Promise<UnmappedRegionPanel | null> {\n";
    expect(text).toContain(anchor);
    const broken = new Map(tree);
    broken.set(
      p,
      'import { createSupabaseServerClient } from "@/lib/supabase/server";\n' +
        text.replace(anchor, `${anchor}  await getUnmappedRegions(await createSupabaseServerClient(), "x");\n`),
    );
    const f = checkGuardOrder(broken, LISTS);
    expect(f).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ rule: 5, file: p, name: "getUnmappedRegionPanel", detail: expect.stringMatching(/^reads before the session check/) }),
        expect.objectContaining({ rule: 7, file: "src/app/(protected)/operations/page.tsx", name: `${p}#getUnmappedRegionPanel` }),
      ]),
    );
  });

  it("rule 7 (PAGE-GUARD): a protected page that reads with its own client", () => {
    const f = checkGuardOrder(fixture("page-direct-read"), NO_LISTS);
    expect(f).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ rule: 7, file: "src/app/(protected)/fixture/page.tsx", detail: "reads directly (.rpc( or .from()" }),
        expect.objectContaining({ rule: 7, file: "src/app/(protected)/fixture/page.tsx", detail: "creates its own server client (createSupabaseServerClient)" }),
      ]),
    );
  });

  it("rule 7 (PAGE-GUARD): a protected page that renders a server component reading without a check", () => {
    const f = checkGuardOrder(fixture("page-imports-unchecked", "page-imports-unchecked-panel"), NO_LISTS);
    expect(f).toEqual([expect.objectContaining({ rule: 7, name: "src/components/fixture/rows-panel.tsx#RowsPanel", detail: "imports a reader that is not guard-first" })]);
  });

  it("rule 7 green: a page that reads only through a guard-first queries function", () => {
    expect(formatOrderFindings(checkGuardOrder(fixture("page-ok", "order-ok-queries"), NO_LISTS))).toBe("");
  });
});
