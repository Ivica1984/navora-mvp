import { defineConfig, devices } from "@playwright/test";
import { smokeGlobalTimeout } from "./tests/staging-smoke/go-on";
import { stagingTarget } from "./tests/staging-smoke/target";

// ADR-205: the founder's click paths against the real staging app (navora-staging), started by hand
// (.github/workflows/staging-smoke.yml). No web server, no local Supabase, no seed: it only uses the browser, with the
// demo accounts' passwords from repository secrets. No trace, no video and no HTML report, because a trace would record
// the typed password. ORDER-F1 (c) (STG-SMOKE-1-F1): a failed test keeps one screenshot, and the workflow uploads only
// those PNG files on red (7 days). A browser draws a password field masked, so a screenshot cannot show it; the
// error-context.md Playwright writes (an ARIA snapshot that may hold typed field values) is never uploaded.
export default defineConfig({
  testDir: "./tests/staging-smoke",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  // SMK-WINDOW: the JSON report stays on the runner (never uploaded or printed); the workflow reads only the path labels
  // of the --last-failed set from it (scripts/staging-smoke-verdict.mjs names), so the summary names the rerun paths.
  reporter: process.env.CI
    ? [["github"], ["list"], ["json", { outputFile: "test-results/staging-smoke-report/report.json" }]]
    : "list",
  outputDir: "test-results/staging-smoke",
  timeout: 180_000,
  // SMK-GO-ON: the ledger of which path passed, failed or did not run, fresh per invocation (tests/staging-smoke/go-on.ts),
  // and the end of the click paths at the job's own limit (SMOKE_PATHS_DEADLINE_MS from the workflow; none locally).
  globalSetup: "./tests/staging-smoke/go-on-setup.ts",
  globalTimeout: smokeGlobalTimeout(process.env, Date.now()),
  expect: { timeout: 20_000 },
  use: {
    baseURL: stagingTarget(process.env),
    trace: "off",
    video: "off",
    screenshot: "only-on-failure", // ORDER-F1 (c): uploaded as PNG only, never a trace or error-context.md
    navigationTimeout: 90_000, // a Render instance that slept wakes in up to about a minute
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
