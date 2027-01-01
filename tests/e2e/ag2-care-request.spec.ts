import { expect, test, type Page } from "@playwright/test";

// AG-2 S3 (contract docs/engineering/contract-drafts/AG-2.md; FE-175 (b), AG-Q1, AG-Q5) at 390 px. Synthetic local-only
// accounts (supabase/seed.sql, AG-1 S5). Read-only: no spec here sends a request, so nothing is added to the database and
// the spec is safe under `ci-repeat`; the write and every refusal are proven in pgTAP 265.
const PASSWORD = "navora-local-only";

async function signIn(page: Page, email: string) {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL(/\/order$/);
}

test("a household client can ask for care at home for herself; the request for another person is locked", async ({ page }) => {
  await signIn(page, "privatbs.test@navora.test");
  const section = page.getByTestId("care-request");
  await expect(section).toHaveAttribute("data-kind", "self");
  await expect(section.getByRole("heading", { name: "Pflege zu Hause anfragen" })).toBeVisible();
  await expect(section).toContainText("Pflegefachperson");
  await expect(page.getByTestId("care-request-locked")).toContainText("Für eine andere Person anfragen");
  const send = page.getByTestId("care-request-send");
  await expect(send).toBeDisabled();
  // Without the for-self confirmation the request cannot be sent, even with every other field filled in.
  await page.getByTestId("care-request-postcode").selectOption("4051");
  await page.getByTestId("care-request-start").fill("2099-01-04");
  await page.getByTestId("care-request-urgency").selectOption("mittel");
  await expect(send).toBeDisabled();
  await page.getByTestId("care-request-for-self").check();
  await expect(send).toBeEnabled();
  // The section has no free-text field.
  await expect(section.locator("textarea")).toHaveCount(0);
  await expect(section.locator('input[type="text"]')).toHaveCount(0);
});

test("a hospital ward client can report a discharge home; acute and transitional care is locked", async ({ page }) => {
  await signIn(page, "spitalbs.test@navora.test");
  const section = page.getByTestId("care-request");
  await expect(section).toHaveAttribute("data-kind", "hospital_discharge");
  await expect(section.getByRole("heading", { name: "Austritt nach Hause melden" })).toBeVisible();
  await expect(page.getByTestId("care-request-locked")).toContainText("Akut- und Übergangspflege");
  await expect(page.getByTestId("care-request-for-self")).toHaveCount(0);
  // The shift order stays closed (AG-1, T-7).
  await expect(page.getByTestId("order-closed")).toHaveAttribute("data-reason", "hospital_ward");
});

test("a home client gets no care request path", async ({ page }) => {
  await signIn(page, "heimkundebs.test@navora.test");
  await expect(page.getByTestId("order-account")).toHaveAttribute("data-kind", "home");
  await expect(page.getByTestId("care-request")).toHaveCount(0);
});
