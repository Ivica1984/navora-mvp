import { expect, test, type Page } from "@playwright/test";

// AG-1 S1, S2, S4 (contract docs/engineering/contract-drafts/AG-1.md; FE-175 (b); T-1, T-3, T-5, T-7) at 390 px.
// Synthetic local-only accounts (supabase/seed.sql, AG-1 S5): privatbs.test (household), spitalbs.test (hospital
// ward), heimkundebs.test (home client, not a home lead), zweikontenbs.test (two client accounts). Read-only: no spec
// here sends an order, so nothing is added to the database and the spec is safe under `ci-repeat`. heim60.test (home
// lead, no client membership) is read only for the T-2 negative.
const PASSWORD = "navora-local-only";
const HAUSHALT_ZWEI = "00000000-0000-4000-a000-00000000a124";
const HEIM_ZWEI = "00000000-0000-4000-a000-00000000a125";
const HAUSHALT_MUSTER = "00000000-0000-4000-a000-00000000a121"; // privatbs.test's account, not zweikontenbs.test's

async function signIn(page: Page, email: string) {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL(/\/order$/);
}

test("a household client sees the household form without home words", async ({ page }) => {
  await signIn(page, "privatbs.test@navora.test");
  await expect(page.getByTestId("order-account")).toHaveAttribute("data-kind", "household");
  await expect(page.getByTestId("order-account")).toContainText("Haushalt Muster (synthetisch) · Privathaushalt");
  await expect(page.getByRole("form", { name: "Auftrag" })).toBeVisible();
  await expect(page.getByTestId("order-closed")).toHaveCount(0);
  await expect(page.getByTestId("order-account-switch")).toHaveCount(0);
  const main = page.getByRole("main");
  await expect(main).not.toContainText("Dienstplan");
  await expect(main).not.toContainText("Station");
});

test("a hospital ward client sees that ordering is closed and why, and no form", async ({ page }) => {
  await signIn(page, "spitalbs.test@navora.test");
  await expect(page.getByTestId("order-account")).toHaveAttribute("data-kind", "hospital_ward");
  const closed = page.getByTestId("order-closed");
  await expect(closed).toHaveAttribute("data-reason", "hospital_ward");
  await expect(closed).toContainText("Für eine Spitalstation ist das Bestellen noch gesperrt.");
  await expect(page.getByRole("form", { name: "Auftrag" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Weiter zur Zusammenfassung" })).toHaveCount(0);
});

test("a person with two client accounts chooses visibly before any form", async ({ page }) => {
  await signIn(page, "zweikontenbs.test@navora.test");
  const choice = page.getByTestId("order-account-choice");
  await expect(choice.getByRole("heading", { name: "Für welchen Auftraggeber bestellen Sie?" })).toBeVisible();
  await expect(choice.getByTestId("order-account-option")).toHaveCount(2);
  await expect(page.getByRole("form", { name: "Auftrag" })).toHaveCount(0);
  await expect(page.getByTestId("client-orders")).toHaveCount(0);
  await expect(page.getByTestId("client-invoices")).toHaveCount(0);

  await choice.getByRole("link", { name: /Testheim Zwei/ }).click();
  await page.waitForURL(new RegExp(`/order\\?konto=${HEIM_ZWEI}$`));
  await expect(page.getByTestId("order-account")).toHaveAttribute("data-kind", "home");
  await expect(page.getByRole("form", { name: "Auftrag" })).toBeVisible();

  await page.getByTestId("order-account-switch").click();
  await page.waitForURL(/\/order$/);
  await page.getByTestId("order-account-choice").getByRole("link", { name: /Haushalt Zwei/ }).click();
  await page.waitForURL(new RegExp(`/order\\?konto=${HAUSHALT_ZWEI}$`));
  await expect(page.getByTestId("order-account")).toHaveAttribute("data-kind", "household");
});

test("negative: another client's account id shows «nicht zugeordnet» and none of its data", async ({ page }) => {
  await signIn(page, "zweikontenbs.test@navora.test");
  await page.goto(`/order?konto=${HAUSHALT_MUSTER}`);
  await expect(page.getByTestId("order-account-foreign")).toHaveText("Dieses Auftraggeber-Konto ist Ihrem Zugang nicht zugeordnet.");
  const main = page.getByRole("main");
  await expect(main).not.toContainText("Haushalt Muster");
  await expect(page.getByRole("form", { name: "Auftrag" })).toHaveCount(0);
  await expect(page.getByTestId("client-orders")).toHaveCount(0);
});

test("negative (T-2, T-5): a home client who is not a home lead reads no /heim data", async ({ page }) => {
  await signIn(page, "heimkundebs.test@navora.test");
  await expect(page.getByTestId("order-account")).toHaveAttribute("data-kind", "home");
  await page.goto("/heim");
  await expect(page.getByTestId("heim-no-institution")).toBeVisible();
  await expect(page.getByRole("main")).not.toContainText("Testheim Rhein");
});

test("negative (T-2): a home lead without a client membership reads no client account, order or invoice", async ({ page }) => {
  // heim60.test (seed, HD-3a): lead of «Testheim Sechzig (synthetisch)», no client membership (pgTAP 264). Read-only.
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill("heim60.test@navora.test");
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
  await page.goto("/order");
  await expect(page.getByTestId("order-no-account")).toHaveText("Ihr Zugang ist keinem Auftraggeber-Konto zugeordnet.");
  await expect(page.getByRole("form", { name: "Auftrag" })).toHaveCount(0);
  await expect(page.getByTestId("client-orders")).toHaveCount(0);
  await expect(page.getByTestId("client-invoices")).toHaveCount(0);
  await page.goto(`/order?konto=${HAUSHALT_MUSTER}`);
  await expect(page.getByRole("main")).not.toContainText("Haushalt Muster");
  await expect(page.getByRole("form", { name: "Auftrag" })).toHaveCount(0);
});
