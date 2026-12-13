import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildLog,
  capLines,
  findErrorContexts,
  redactErrorContext,
  REDACTED,
  secretValuesFromEnv,
} from "../../scripts/e2e-error-context.mjs";

// E2E-ERRCTX (approved by `po` 2026-12-13 06:39; `eng` proposal on #2531). Criteria: on a failed e2e test the `e2e`
// job log carries that test's page snapshot (`error-context.md`); no job, test or step removed; no secret, token or
// cookie printed; synthetic data only. The fixture below is the shape Playwright 1.64.1 writes (produced in this
// session from a static page with a password field; values synthetic).

const SEED_PASSWORD = ["navora", "local", "only"].join("-");
const JWT = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4eXoiLCJyb2xlIjoiYW5vbiJ9.abcdefghijklmnop";

const FIXTURE = `# Test info

- Name: access.spec.ts >> coach signs in
- Location: tests/e2e/access.spec.ts:20:5

# Error details

\`\`\`
Error: expect(locator).toBeVisible() failed

Locator: getByText('Willkommen')
Expected: visible
Timeout: 5000ms
\`\`\`

\`\`\`yaml
- main:
  - heading "Anmelden" [level=1]
  - textbox "E-Mail": coach.test@navora.test
  - textbox "Passwort" [active] [ref=e7]: ${SEED_PASSWORD}
  - textbox "PIN": 123456
  - textbox "Bemerkung": Testfall 08 braucht Hilfe
  - button "Einloggen"
  - paragraph: Token ${JWT}
  - paragraph: "Cookie: sb-127-auth-token=base64-abcdefghijklmnopqrstuvwxyz"
  - paragraph: "Authorization: Bearer abcdefghijklmnop.qrstuv"
  - link "weiter" [ref=e9]:
    - /url: /login?next=%2Fteam&token=abcdef123456
\`\`\`

# Test source

\`\`\`ts
  10 | const PASSWORD = "${SEED_PASSWORD}";
  15 |   await page.getByLabel("Passwort").fill("${SEED_PASSWORD}");
> 16 |   await expect(page.getByText("Willkommen")).toBeVisible();
\`\`\`
`;

describe("E2E-ERRCTX redaction (no secret, token or cookie printed)", () => {
  const out = redactErrorContext(FIXTURE, ["local-anon-key-0123456789"]);

  it("removes the value of a password or PIN textbox and keeps ordinary textboxes", () => {
    expect(out).toContain(`- textbox "Passwort" [active] [ref=e7]: ${REDACTED}`);
    expect(out).toContain(`- textbox "PIN": ${REDACTED}`);
    expect(out).toContain('- textbox "E-Mail": coach.test@navora.test');
    expect(out).toContain('- textbox "Bemerkung": Testfall 08 braucht Hilfe');
  });

  it("removes JWTs, auth cookies, bearer tokens and token query values", () => {
    expect(out).not.toContain(JWT);
    expect(out).not.toContain("base64-abcdefghijklmnopqrstuvwxyz");
    expect(out).not.toContain("abcdefghijklmnop.qrstuv");
    expect(out).not.toContain("abcdef123456");
    expect(out).toContain("/login?next=%2Fteam&token=");
  });

  it("removes password literals in the test source excerpt", () => {
    expect(out).not.toContain(SEED_PASSWORD);
    expect(out).toContain(`const PASSWORD = "${REDACTED}"`);
    expect(out).toContain(`getByLabel("Passwort").fill("${REDACTED}")`);
  });

  it("keeps the diagnostic content: test name, error, locator and the rest of the snapshot", () => {
    expect(out).toContain("- Name: access.spec.ts >> coach signs in");
    expect(out).toContain("Error: expect(locator).toBeVisible() failed");
    expect(out).toContain("Locator: getByText('Willkommen')");
    expect(out).toContain('- heading "Anmelden" [level=1]');
    expect(out).toContain('- button "Einloggen"');
  });

  it("removes literal values of secret-named environment variables, never short or unrelated ones", () => {
    const secrets = secretValuesFromEnv({
      SUPABASE_ANON_KEY: "local-anon-key-0123456789",
      ACTIONS_RUNTIME_TOKEN: "runtime-token-abcdefgh",
      SHORT_KEY: "abc",
      HOME: "/home/runner",
      PATH: "/usr/bin:/bin",
    });
    expect(secrets).toEqual(["local-anon-key-0123456789", "runtime-token-abcdefgh"]);
    const t = redactErrorContext("anon local-anon-key-0123456789 and runtime-token-abcdefgh in /home/runner", secrets);
    expect(t).toBe(`anon ${REDACTED} and ${REDACTED} in /home/runner`);
  });
});

describe("E2E-ERRCTX log output", () => {
  const read = () => FIXTURE;

  it("prints every file between stop-commands markers, so page text cannot act as a workflow command", () => {
    const evil = "- paragraph: '::add-mask::x' and\n::error title=x::injected";
    const { text, printed, total } = buildLog(["/r/a/error-context.md", "/r/b/error-context.md"], {
      root: "/r",
      read: (p: string) => (p.includes("/b/") ? evil : FIXTURE),
      token: "tok123",
    });
    expect([printed, total]).toEqual([2, 2]);
    const lines = text.split("\n");
    const start = lines.indexOf("::stop-commands::tok123");
    const end = lines.indexOf("::tok123::");
    expect(start).toBeGreaterThan(-1);
    expect(end).toBe(lines.length - 1);
    expect(lines.indexOf("::error title=x::injected")).toBeGreaterThan(start);
    expect(lines.indexOf("::error title=x::injected")).toBeLessThan(end);
    expect(text).toContain("===== error-context: a/error-context.md =====");
    expect(text).toContain("===== end: b/error-context.md =====");
    expect(text).not.toContain(SEED_PASSWORD);
  });

  it("names the cut when more files or lines than the limits exist", () => {
    const files = Array.from({ length: 5 }, (_, i) => `/r/t${i}/error-context.md`);
    const { text, printed, total } = buildLog(files, { root: "/r", read, token: "t", maxFiles: 2 });
    expect([printed, total]).toEqual([2, 5]);
    expect(text).toContain("3 more file(s) not printed");
    expect(capLines("a\nb\nc\nd", 2)).toBe("a\nb\n… 2 more lines cut (E2E-ERRCTX limit 2; full file in the playwright-report artifact)");
    expect(capLines("a\nb", 2)).toBe("a\nb");
  });

  it("says so when Playwright wrote no snapshot, without markers", () => {
    const { text, printed } = buildLog([], { root: "test-results", read, token: "t" });
    expect(printed).toBe(0);
    expect(text).toMatch(/no error-context\.md below test-results/);
    expect(text).not.toContain("::stop-commands::");
  });

  it("finds error-context.md files recursively and the CLI exits 0 (diagnostic only)", () => {
    const dir = mkdtempSync(join(tmpdir(), "errctx-"));
    mkdirSync(join(dir, "b-test"), { recursive: true });
    mkdirSync(join(dir, "a-test", "nested"), { recursive: true });
    writeFileSync(join(dir, "b-test", "error-context.md"), FIXTURE);
    writeFileSync(join(dir, "a-test", "nested", "error-context.md"), FIXTURE);
    writeFileSync(join(dir, "a-test", "trace.zip"), "x");
    expect(findErrorContexts(dir).map((p) => p.slice(dir.length + 1))).toEqual([
      join("a-test", "nested", "error-context.md"),
      join("b-test", "error-context.md"),
    ]);
    const stdout = execFileSync("node", ["scripts/e2e-error-context.mjs", dir], {
      encoding: "utf8",
      env: { PATH: process.env.PATH ?? "", NODE_ENV: "test", SUPABASE_ANON_KEY: "local-anon-key-0123456789" },
    });
    expect(stdout).toContain("2 failed-test page snapshot(s)");
    expect(stdout).not.toContain(SEED_PASSWORD);
    expect(execFileSync("node", ["scripts/e2e-error-context.mjs", join(dir, "missing")], { encoding: "utf8" })).toMatch(
      /no error-context\.md/,
    );
  });
});

describe("E2E-ERRCTX wiring in ci.yml and ci-repeat.yml", () => {
  for (const wf of [".github/workflows/ci.yml", ".github/workflows/ci-repeat.yml"]) {
    it(`${wf}: the e2e job prints the snapshots after Playwright, only on failure, before the artifact upload`, () => {
      const y = readFileSync(wf, "utf8");
      const play = y.indexOf("scripts/ci-step.sh e2e npx playwright test");
      const step = y.indexOf("node scripts/e2e-error-context.mjs test-results");
      const upload = y.indexOf("name: Upload Playwright report", play);
      expect(play).toBeGreaterThan(-1);
      expect(step).toBeGreaterThan(play);
      expect(step).toBeLessThan(upload);
      const block = y.slice(y.lastIndexOf("- name:", step), step);
      expect(block).toMatch(/if: failure\(\) && steps\.scope\.outputs\.full == 'true'/);
      // the Playwright step keeps the verdict: the new step must not swallow it
      expect(block).not.toMatch(/continue-on-error/);
    });
  }
});
