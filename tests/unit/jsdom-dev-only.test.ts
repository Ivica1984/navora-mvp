// SIGNAL-RETRY-FOCUS H2 (ADR-286): jsdom is a test environment only. It is pinned to one exact version in
// devDependencies, never a runtime dependency, never imported from src/, and only files that say
// `// @vitest-environment jsdom` in their first line run with it (every other unit file runs in node).
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..", "..");
const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) files(p, out);
    else if (/\.(ts|tsx|js|mjs)$/.test(name)) out.push(p);
  }
  return out;
}

describe("jsdom stays a pinned test-only dependency (ADR-286)", () => {
  it("pinned to one exact version in devDependencies, absent from dependencies", () => {
    expect(pkg.dependencies?.jsdom).toBeUndefined();
    expect(pkg.devDependencies?.jsdom).toMatch(/^\d+\.\d+\.\d+$/);
    const lock = JSON.parse(readFileSync(join(ROOT, "package-lock.json"), "utf8")) as {
      packages: Record<string, { version?: string; dev?: boolean }>;
    };
    expect(lock.packages["node_modules/jsdom"]?.version).toBe(pkg.devDependencies?.jsdom);
    expect(lock.packages["node_modules/jsdom"]?.dev).toBe(true);
  });

  it("no file under src/ imports jsdom", () => {
    const hits = files(join(ROOT, "src")).filter((f) => /from\s+["']jsdom["']|require\(\s*["']jsdom["']\s*\)/.test(readFileSync(f, "utf8")));
    expect(hits).toEqual([]);
  });

  it("only unit files that name it in their first line run in jsdom", () => {
    const named = files(join(ROOT, "tests", "unit")).filter((f) => /^\s*(\/\/|\*|\/\*\*?)\s*@vitest-environment\s+jsdom\b/m.test(readFileSync(f, "utf8")));
    for (const f of named) expect(readFileSync(f, "utf8").split("\n")[0], f).toBe("// @vitest-environment jsdom");
    expect(named.map((f) => f.slice(ROOT.length + 1))).toEqual([
      "tests/unit/signal-retry-focus.test.ts",
      // TEAM-FOLLOWUPS (founder order #3011): component tests of the follow-ups, each named in its first line (ADR-286).
      "tests/unit/team-followups-followup-form.test.ts",
      "tests/unit/team-followups-form-keep.test.ts",
      "tests/unit/team-followups-kept-alert.test.ts",
      "tests/unit/team-followups-kept-row-gone.test.ts",
      "tests/unit/team-followups-look-back-mark.test.ts",
      "tests/unit/team-followups-saved-said-f1.test.ts",
      "tests/unit/team-followups-signal.test.ts",
      "tests/unit/team-followups-signed-out-words.test.ts",
      "tests/unit/uxr-505-recovered-focus.test.ts", // UXR-505 (per file, as ADR-286)
    ]);
  });
});
