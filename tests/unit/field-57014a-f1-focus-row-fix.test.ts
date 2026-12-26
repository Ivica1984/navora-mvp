import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

import { WriteCommittedLine, joinDescribedBy, type WriteGuard } from "@/lib/ui/write-guard";
import { FOCUS_TARGET_CLASS, focusInView } from "@/lib/ui/focus-target";

/**
 * F1-FOCUS-ROW (contract `eng` on #2432, approved by `po` 2026-12-10 12:39). Cases added with the fix, next to the red
 * probe cases in `field-57014a-f1-focus-row.test.ts` (unchanged). Fixed screen states; no rule, no AI, no data.
 */

const shownGuard = (phase: "waiting" | "stale"): WriteGuard => ({
  tap: () => null,
  track: (call) => call(), read: (start) => start(),
  committed: () => {},
  shown: { marker: 1, phase },
  blocked: true,
  lineId: "guard-line-1",
  describedBy: "guard-line-1",
});

function openingTagAt(source: string, index: number): string {
  let start = index;
  while (start > 0 && !(source[start] === "<" && /[A-Za-z]/.test(source[start + 1] ?? ""))) start -= 1;
  let depth = 0;
  for (let i = start; i < source.length; i += 1) {
    const c = source[i];
    if (c === "{") depth += 1;
    else if (c === "}") depth -= 1;
    else if (c === ">" && depth === 0) return source.slice(start, i + 1);
  }
  return source.slice(start);
}

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("UXR-427: the shared line inside its region", () => {
  it("shown: one status region (not sr-only), the visible line inside it carries the line id and no role of its own", () => {
    const html = renderToStaticMarkup(createElement(WriteCommittedLine, { guard: shownGuard("waiting"), className: "mt-1" }));
    expect(html.match(/role="status"/g)?.length).toBe(1);
    expect(html).toMatch(/^<div role="status" data-testid="write-committed-region">/);
    expect(html).toContain('id="guard-line-1" data-testid="write-committed" data-phase="waiting"');
    expect(html).toContain("mt-1");
  });

  it("empty: the region is out of the flow (sr-only), so an empty region adds no gap before the act", () => {
    const idle: WriteGuard = { ...shownGuard("waiting"), shown: null, blocked: false, describedBy: undefined };
    const html = renderToStaticMarkup(createElement(WriteCommittedLine, { guard: idle }));
    expect(html).toBe('<div role="status" data-testid="write-committed-region" class="sr-only"></div>');
  });

  it("quiet: the region stays mounted and empty while the line shows elsewhere (no second element with the line id)", () => {
    const html = renderToStaticMarkup(createElement(WriteCommittedLine, { guard: shownGuard("stale"), quiet: true }));
    expect(html).toBe('<div role="status" data-testid="write-committed-region" class="sr-only"></div>');
  });

  it("the absence trigger's line is never mounted only conditionally (no `!open &&` before it)", () => {
    const source = read("src/app/(protected)/field/absence-section.tsx");
    expect(source).not.toMatch(/\{\s*!open\s*&&\s*<WriteCommittedLine/);
    expect(source).toContain('<WriteCommittedLine guard={guard} className="mt-1" quiet={open} />');
  });
});

describe("UXR-428: aria-describedby values", () => {
  it("joins the ids that are set and drops the empty ones", () => {
    expect(joinDescribedBy("a", undefined, false, null, "", "b")).toBe("a b");
    expect(joinDescribedBy(undefined, false)).toBeUndefined();
    expect(joinDescribedBy("guard-line-1")).toBe("guard-line-1");
  });

  it("quality-section: every control held back by the prop-passed `blocked` carries aria-describedby", () => {
    const source = read("src/app/(protected)/field/quality-section.tsx");
    const sites = [...source.matchAll(/disabled=\{[^}]*\bblocked\b[^}]*\}/g)].map((m) => ({
      line: source.slice(0, m.index).split("\n").length,
      tag: openingTagAt(source, m.index ?? 0),
    }));
    expect(sites.length).toBeGreaterThanOrEqual(5);
    expect(sites.filter((s) => !s.tag.includes("aria-describedby")).map((s) => s.line)).toEqual([]);
  });

  it("an existing describedby id is kept next to the guard's (report sign, plan save, move/remove)", () => {
    expect(read("src/app/(protected)/field/report-section.tsx")).toContain(
      "aria-describedby={joinDescribedBy(draftWait && `report-sign-wait-${report.report_id}`, guard.describedBy)}",
    );
    const team = read("src/app/(protected)/team/team-client.tsx");
    expect(team).toContain("memberOverlap.note && `member-overlap-plan-${caseId}`, guard.describedBy)");
    expect(team).toContain('mode === "move" && memberOverlap.note && `member-overlap-move-${visit.visit_id}`,');
  });
});

describe("UXR-431: one focus look on the /field focus targets", () => {
  it("is the /team take-sentence look", () => {
    expect(FOCUS_TARGET_CLASS).toBe("outline-none focus-visible:ring-2 focus-visible:ring-emerald-900");
  });

  for (const file of ["src/app/(protected)/field/field-client.tsx", "src/app/(protected)/field/committed-line.tsx"]) {
    it(`every tabIndex={-1} in ${file.split("/").pop()} carries FOCUS_TARGET_CLASS`, () => {
      const source = read(file);
      const tags = [...source.matchAll(/tabIndex=\{-1\}/g)].map((m) => openingTagAt(source, m.index ?? 0));
      if (file.endsWith("field-client.tsx")) expect(tags.length).toBe(4); // card h2, row label, two move-day-changed notes
      expect(tags.filter((t) => !t.includes("FOCUS_TARGET_CLASS"))).toEqual([]);
    });
  }
});

describe("UXR-430: focus moves without a jump; scrolls only when the target is outside the viewport", () => {
  afterEach(() => vi.unstubAllGlobals());

  function target(rect: { top: number; bottom: number; left?: number; right?: number }) {
    return {
      focus: vi.fn(),
      scrollIntoView: vi.fn(),
      getBoundingClientRect: () => ({ left: 0, right: 100, ...rect }),
    };
  }

  function stubViewport() {
    vi.stubGlobal("window", { innerHeight: 844, innerWidth: 390 });
    vi.stubGlobal("document", { documentElement: { clientHeight: 844, clientWidth: 390 } });
  }

  it("in view: focus with preventScroll, no scroll", () => {
    stubViewport();
    const t = target({ top: 100, bottom: 130 });
    focusInView(t as unknown as HTMLElement);
    expect(t.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(t.scrollIntoView).not.toHaveBeenCalled();
  });

  it("above the viewport: scrolled into view with block nearest", () => {
    stubViewport();
    const t = target({ top: -40, bottom: -10 });
    focusInView(t as unknown as HTMLElement);
    expect(t.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(t.scrollIntoView).toHaveBeenCalledWith({ block: "nearest" });
  });

  it("below the viewport: scrolled into view with block nearest", () => {
    stubViewport();
    const t = target({ top: 830, bottom: 860 });
    focusInView(t as unknown as HTMLElement);
    expect(t.scrollIntoView).toHaveBeenCalledWith({ block: "nearest" });
  });

  it("no target: nothing happens", () => {
    expect(() => focusInView(null)).not.toThrow();
  });
});

describe("UXR-423: the row's pending submit keeps focus", () => {
  it("«Korrektur speichern» uses aria-disabled (not disabled) while pending, and save refuses a second send", () => {
    const source = read("src/app/(protected)/field/field-client.tsx");
    const at = source.indexOf('{pending ? "Wird gespeichert …" : "Korrektur speichern"}');
    expect(at).toBeGreaterThan(-1);
    const tag = openingTagAt(source, source.lastIndexOf("<button", at) + 1);
    expect(tag).toContain("aria-disabled={pending || undefined}");
    expect(tag).not.toMatch(/\sdisabled=/);
    expect(source).toContain("if (!event.id || pending) return;");
  });
});
