import { expect, test } from "@playwright/test";

// E2E-ERRCTX probe (DO NOT MERGE, PR "probe(E2E-ERRCTX)"): this test fails on purpose, so that the `e2e` job runs
// the step «Page snapshots of failed tests (E2E-ERRCTX)». Expected in the job log: this test's error-context.md with
// the /login page snapshot, and the typed seed password replaced by «[redacted]» (textbox and source excerpt).
// Read-only: it types into the form and never submits it. Synthetic seed account only.
const PASSWORD = "navora-local-only";

test("E2E-ERRCTX probe: a failed test's page snapshot reaches the job log, password redacted", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill("coach.test@navora.test");
  await page.getByLabel("Passwort").fill(PASSWORD);
  await expect(page.getByText("E2E-ERRCTX probe: this text does not exist")).toBeVisible({ timeout: 2000 });
});
