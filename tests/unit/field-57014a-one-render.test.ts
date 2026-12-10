// FIELD-57014a R1 (brief docs/agents/briefs/FIELD-57014.md, PO decision 2026-12-08 20:39): after a write on /team or
// /field the page renders once. A server action that calls `revalidatePath` brings the fresh page in its own response
// (Next.js 16), so a write control relies on that render and never adds a client `router.refresh()` after success.
// The client reloads only after a write that threw or was refused without a render, or when the person taps a reload.
//
// Static guard over the source files; the runtime count is the e2e `field-57014a-one-render.spec.ts`.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import type { FieldStepHooks } from "@/features/field/action-failure";
import type { FieldAction } from "@/features/field/rules";
import { runVisitAction, type VisitActionDeps } from "@/features/field/visit-action";
import { actionUses, pageFiles, refreshCalls, routes } from "./support/write-refresh-inventory";

const SCOPE = ["team", "field"] as const;

// Server functions that write nothing (reads, polls, probes): no page render needed. Each with its reason.
const READ_ONLY: Record<string, string> = {
  getMoveLeavesFact: "reads the release fact for the «Heute machen» form",
  getClientOverlapFact: "reads an overlap note for the form being typed",
  getMemberOverlapFact: "reads an overlap note for the form being typed",
  pollSignals: "reads new signals for the banner",
  pollSignalRunState: "reads the evaluator state line",
  proposeReportDraft: "BK-e2a: proposes lines; writes nothing to the report (the panel shows the answer)",
};

// Writes whose answer the component itself shows; the page's stored state does not change until a later F6 command.
const LOCAL_ANSWER: Record<string, string> = {
  recordReportInput: "AI1: records the carer's input for the draft panel; the panel shows the answer",
  decideReportDraftLine: "AI1: records the decision on one proposed line; the panel shows it",
};

const scopeFiles = [...new Set(SCOPE.flatMap((r) => pageFiles(r)))];
const allRoutes = routes();
const closures = new Map(allRoutes.map((r) => [r, new Set(pageFiles(r).map(rel))]));
/** Repository-relative path → every page whose render reaches that file. */
const pagesOf = new Map(scopeFiles.map(rel).map((f) => [f, allRoutes.filter((r) => closures.get(r)!.has(f))]));

function rel(abs: string): string {
  return abs.slice(abs.indexOf("src/"));
}

describe("FIELD-57014a: one render per write on /team and /field", () => {
  it("finds the write controls of both pages (inventory is not empty)", () => {
    const uses = SCOPE.flatMap((r) => actionUses(r));
    expect(uses.length).toBeGreaterThan(40);
    expect(uses.some((u) => u.action === "closeCase")).toBe(true);
    expect(uses.some((u) => u.action === "startVisit")).toBe(true);
  });

  it("every write used on /team or /field revalidates every page that shows it (the action's own render)", () => {
    const missing: string[] = [];
    for (const route of SCOPE) {
      for (const use of actionUses(route)) {
        if (READ_ONLY[use.action] || LOCAL_ANSWER[use.action]) continue;
        const shownOn = pagesOf.get(use.file) ?? [route];
        for (const page of shownOn) {
          if (!use.revalidates.includes(`/${page}`)) missing.push(`${use.file}: ${use.action} (${use.module}) does not revalidate /${page}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it("no client refresh after a write answered ok: a reload is a failure hook or marked", () => {
    const unmarked = SCOPE.flatMap((r) => refreshCalls(r))
      .filter((c) => !c.inStepHook && c.marker === null)
      .map((c) => `${c.file}:${c.line} ${c.text}`);
    expect([...new Set(unmarked)]).toEqual([]);
  });

  it("FIELD-57014a-F1 and F1-CORR: exactly two bounded reloads on the pages, the /field card guard and row guard", () => {
    const bounded = SCOPE.flatMap((r) => refreshCalls(r)).filter((c) => c.marker === "bounded-reload");
    const sites = [...new Map(bounded.map((c) => [`${c.file}:${c.line}`, c])).values()];
    expect(sites).toHaveLength(2);
    // Both are the reload argument of the guard hook (one bounded reload per committed write), never a free call.
    const lines = readFileSync(join(process.cwd(), "src/app/(protected)/field/field-client.tsx"), "utf8").split("\n");
    for (const site of sites) {
      expect(site.file).toBe("src/app/(protected)/field/field-client.tsx");
      expect(lines[site.line - 1]).toMatch(/useCommittedGuard\(.*\(\) => router\.refresh\(\)\);$/);
    }
  });

  it("allowlists name only functions that exist on the pages", () => {
    const names = new Set(SCOPE.flatMap((r) => actionUses(r)).map((u) => u.action));
    for (const name of [...Object.keys(READ_ONLY), ...Object.keys(LOCAL_ANSWER)]) expect(names.has(name)).toBe(true);
  });
});

describe("FIELD-57014a: the /field status buttons rely on the action's render (runVisitAction)", () => {
  function deps(over: Partial<VisitActionDeps> = {}) {
    const hooks: FieldStepHooks = { setPending: vi.fn(), setError: vi.fn(), setInterrupted: vi.fn(), refresh: vi.fn() };
    const push = vi.fn();
    let n = 0;
    const d: VisitActionDeps = {
      command: vi.fn(async () => ({ ok: true })),
      createDraft: vi.fn(async () => ({ ok: true })),
      visitId: "v1", stateKey: "visit-key", reportKey: "none", afterCompleteHref: null,
      hooks, push, mintKey: () => `key-${++n}`, setCommitted: vi.fn(), ...over,
    };
    return { d, hooks, push };
  }
  const ACTIONS: FieldAction[] = ["depart", "start", "pause", "resume", "complete"];

  it.each(ACTIONS)("%s answered ok → no client reload (the command revalidated /field)", async (action) => {
    const { d, hooks, push } = deps();
    await runVisitAction(action, d);
    expect(hooks.refresh).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it("the commands behind the buttons and the draft revalidate /field", () => {
    const uses = actionUses("field").filter((u) => ["departVisit", "startVisit", "pauseVisit", "resumeVisit", "completeVisit", "createReportDraft"].includes(u.action));
    expect(uses.length).toBeGreaterThanOrEqual(6);
    for (const use of uses) expect(use.revalidates).toContain("/field");
  });
});
