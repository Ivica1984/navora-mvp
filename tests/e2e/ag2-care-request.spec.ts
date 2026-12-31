import { expect, test, type Page } from "@playwright/test";

// AG-2 S3 (contract docs/engineering/contract-drafts/AG-2.md; FE-175 (b), AG-Q1, AG-Q5) at 390 px. Synthetic local-only
// accounts (supabase/seed.sql, AG-1 S5). The first three cases are read-only; the last one sends one request (see its
// comment). The write and every refusal are proven in pgTAP 265, the conversion with a stated care need in pgTAP 267.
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

// AG-2 S4 and D-AG2-1 (a) (FE-175 (c), built as proposed): the one writing case of this file. A household client sends a
// request; she reads it in her own list; Operations of Testorganisation S reads it on /intake with its source in words
// and, because it names no services, the form asks for the care need (the conversion with a stated need is proven in
// pgTAP 267, so this case does not convert). It leaves one open intake row in organisation S per run, found only by its
// own source line; no other spec counts the open requests of organisation S (checked 2026-12-31: intake.spec.ts uses
// organisation A, durchgang-ambulant and team2-absence-release find their own requests by name).
test("a household client sends a care request; Operations reads its source and is asked for the care need", async ({ page }) => {
  await signIn(page, "privatbs.test@navora.test");
  const section = page.getByTestId("care-request");
  const before = await page.getByTestId("care-request-row").count();
  await page.getByTestId("care-request-for-self").check();
  await page.getByTestId("care-request-postcode").selectOption("4051");
  const start = new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10);
  await page.getByTestId("care-request-start").fill(start);
  await page.getByTestId("care-request-urgency").selectOption("mittel");
  await page.getByTestId("care-request-send").click();
  await expect(section.getByTestId("care-request-sent")).toHaveText("Anfrage gesendet.");
  await expect(page.getByTestId("care-request-row")).toHaveCount(before + 1);

  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill("opsbs.test@navora.test");
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
  await page.goto("/intake");
  const card = page.getByRole("article", { name: "Anfrage Pflege zu Hause angefragt (Privatperson, selbst)" })
    .filter({ hasText: "Haushalt Muster (synthetisch) · Privatperson, selbst" }).last();
  await expect(card).toBeVisible();
  await expect(card).not.toContainText("Leistungen:");
  await card.getByRole("button", { name: "Prüfen und in Fall überführen" }).click();
  await expect(card.getByTestId("care-need-missing")).toHaveText("Noch kein Pflegebedarf erfasst. Ohne Bedarf startet keine Teamsuche.");
  await expect(card.getByLabel("Pflegebedarf (Leistungen)")).toBeVisible();
  await card.getByRole("button", { name: "Abbrechen" }).click();
});
