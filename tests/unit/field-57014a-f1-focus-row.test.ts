import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

import { WriteCommittedLine, type WriteGuard } from "@/lib/ui/write-guard";

/**
 * F1-FOCUS-ROW (placed by `po` after F1-FOCUS #2374, with UXR-427 and UXR-428). RED PROBE on the F1-FOCUS head
 * `e8579ed7`: every case below is expected to fail there. Screen states only; no rule, no AI; synthetic nothing.
 */

const idle: WriteGuard = { tap: () => null, track: (call) => call(), read: (start) => start(), committed: () => {}, shown: null, blocked: false, lineId: "line", describedBy: undefined };

describe("UXR-427: the shared F1-GUARD line keeps an empty status region mounted before the act", () => {
  it("renders an empty role=status region while nothing is committed", () => {
    const html = renderToStaticMarkup(createElement(WriteCommittedLine, { guard: idle }));
    expect(html).toContain('role="status"');
    expect(html).toContain('data-testid="write-committed-region"');
    expect(html).not.toContain('data-testid="write-committed"');
  });
});

function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return tsxFiles(path);
    return path.endsWith(".tsx") ? [path] : [];
  });
}

/** The JSX opening tag that contains `index` (from its `<Name` to the `>` that closes it, braces balanced). */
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

describe("UXR-428: a control held back by the guard points at the saved line", () => {
  const sites = tsxFiles(join(process.cwd(), "src")).flatMap((file) => {
    const source = readFileSync(file, "utf8");
    return [...source.matchAll(/disabled=\{[^}]*\bguard\.blocked\b[^}]*\}/g)].map((m) => ({
      where: `${file.slice(process.cwd().length + 1)}:${source.slice(0, m.index).split("\n").length}`,
      tag: openingTagAt(source, m.index ?? 0),
    }));
  });

  it("finds the held-back controls (guards the scan itself)", () => {
    expect(sites.length).toBeGreaterThan(20);
  });

  it("every element disabled by guard.blocked carries aria-describedby", () => {
    const missing = sites.filter((s) => !s.tag.includes("aria-describedby")).map((s) => s.where);
    expect(missing).toEqual([]);
  });
});

describe("UXR-424: a time-line row's name belongs to an element that can carry it", () => {
  it("the TimelineEntry row with aria-label has role=group", () => {
    const source = readFileSync(join(process.cwd(), "src/app/(protected)/field/field-client.tsx"), "utf8");
    const at = source.indexOf("aria-label={`${label} ${zurichTime(event.at)}`}");
    expect(at).toBeGreaterThan(-1);
    expect(openingTagAt(source, at)).toContain('role="group"');
  });
});
