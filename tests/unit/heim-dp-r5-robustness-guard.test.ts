// HEIM-DP-R R5 HD-3b-0-P-G (brief docs/agents/briefs/HEIM-DP-R.md R5; founder FE-143 (1), ADR-241: the robustness
// against absences is a documented measurement and never steers the plan). Guard: no file under `src/` except
// `src/features/home-plan/robustness.ts` itself reaches the robustness module, however the import is spelled
// (`aia` AUT-295: the likeliest leak is a relative `./robustness` from inside `home-plan`, which the earlier guard over
// `src/app` and the string «home-plan/robustness» did not catch). The guard resolves every module specifier of every
// static import or export, dynamic `import()` and `require()` to a file and compares files, and it also refuses the
// public symbol `absenceRobustness` outside the module. A detector test with fixed probe lines proves it turns red.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, normalize, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const MODULE = normalize("src/features/home-plan/robustness.ts");
const SYMBOLS = ["absenceRobustness"];

/** Every module specifier a file names: static import/export … from, side-effect import, dynamic import(), require(). */
export function specifiers(text: string): string[] {
  const out: string[] = [];
  const patterns = [
    /\b(?:import|export)\s[^'"`;]*?\sfrom\s*["'`]([^"'`]+)["'`]/g,
    /\bimport\s*["'`]([^"'`]+)["'`]/g,
    /\bimport\s*\(\s*["'`]([^"'`]+)["'`]\s*\)/g,
    /\brequire\s*\(\s*["'`]([^"'`]+)["'`]\s*\)/g,
  ];
  for (const re of patterns) for (const m of text.matchAll(re)) out.push(m[1]);
  return out;
}

/** The repository file a specifier of `fromFile` resolves to (relative or `@/` = `src/`), or null for a package. */
export function resolveSpecifier(fromFile: string, spec: string, exists: (p: string) => boolean): string | null {
  let base: string;
  if (spec.startsWith("@/")) base = join("src", spec.slice(2));
  else if (spec.startsWith("./") || spec.startsWith("../")) base = join(dirname(fromFile), spec);
  else return null;
  base = normalize(base);
  for (const c of [base, `${base}.ts`, `${base}.tsx`, `${base}.js`, `${base}.mjs`, join(base, "index.ts"), join(base, "index.tsx")]) {
    if (exists(c)) return c;
  }
  // Unresolvable but naming the module (e.g. a file not written yet): count it, fail closed.
  return /(^|\/)robustness(\.[a-z]+)?$/.test(spec) ? normalize(`${base}.ts`) : null;
}

/** The findings for a set of files: each file (not the module itself) that reaches the module or names its symbol. */
export function robustnessLeaks(files: ReadonlyArray<{ path: string; text: string }>, exists: (p: string) => boolean): string[] {
  const leaks: string[] = [];
  for (const f of files) {
    const path = normalize(f.path);
    if (path === MODULE) continue;
    for (const s of specifiers(f.text)) {
      if (resolveSpecifier(path, s, exists) === MODULE) leaks.push(`${path}: imports «${s}»`);
    }
    for (const sym of SYMBOLS) if (new RegExp(`\\b${sym}\\b`).test(f.text)) leaks.push(`${path}: names «${sym}»`);
  }
  return leaks;
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const exists = (p: string) => existsSync(join(ROOT, p));

describe("R5: nothing under src/ steers the plan with the robustness measurement", () => {
  it("no file under src/ except robustness.ts reaches the module or names absenceRobustness", () => {
    const files = walk(join(ROOT, "src"))
      .filter((p) => /\.(ts|tsx|js|mjs|cjs)$/.test(p) && !/\.test\.(ts|tsx)$/.test(p))
      .map((p) => ({ path: relative(ROOT, p).split(sep).join("/"), text: readFileSync(p, "utf8") }));
    expect(files.length).toBeGreaterThan(100);
    expect(files.some((f) => normalize(f.path) === MODULE), "the module exists where the guard looks").toBe(true);
    expect(robustnessLeaks(files, exists)).toEqual([]);
  });
});

describe("R5 detector: each spelling of the leak turns the guard red (AUT-295 probe lines)", () => {
  const propose = "src/features/home-plan/propose.ts";
  const cases: Array<[string, string, string]> = [
    ["relative from home-plan (AUT-295)", propose, 'import { absenceRobustness } from "./robustness";'],
    ["relative with extension", propose, 'import { EXAMPLE_LABEL } from "./robustness.ts";'],
    ["alias", "src/app/(protected)/heim/page.tsx", 'import { EXAMPLE_LABEL } from "@/features/home-plan/robustness";'],
    ["relative from another feature", "src/features/planning/day-plan.ts", 'import * as r from "../home-plan/robustness";'],
    ["re-export (a barrel)", "src/features/home-plan/index.ts", 'export * from "./robustness";'],
    ["dynamic import", "src/features/home-plan/optimize.ts", 'const m = await import("./robustness");'],
    ["require", "src/features/home-plan/score.ts", 'const m = require("./robustness");'],
    ["the symbol through another module", "src/features/home-plan/replace.ts", "const x = absenceRobustness;"],
  ];
  for (const [name, path, line] of cases) {
    it(name, () => {
      expect(robustnessLeaks([{ path, text: line }], exists).length, line).toBeGreaterThan(0);
    });
  }
  it("negatives: the module itself, other modules and look-alike names are not leaks", () => {
    expect(robustnessLeaks([{ path: MODULE, text: "export function absenceRobustness() {}" }], exists)).toEqual([]);
    expect(robustnessLeaks([{ path: propose, text: 'import { scoreDraft } from "./score";' }], exists)).toEqual([]);
    expect(robustnessLeaks([{ path: propose, text: 'import x from "robustness-lib";' }], exists)).toEqual([]);
    expect(robustnessLeaks([{ path: propose, text: "const absenceRobustnessLike = 1; // absenceRobustnessX" }], exists)).toEqual([]);
  });
});
