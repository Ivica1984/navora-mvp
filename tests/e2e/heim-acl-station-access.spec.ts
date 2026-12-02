import { expect, test, type Locator, type Page } from "@playwright/test";
import { zurichDay } from "./support/durchgang-time";
import { addDays, weekStart } from "@/features/home-plan/rules";

// HEIM-ACL e2e (founder decision 2026-12-02, #1994 7350679433): «die Stationsleitung soll nur ihre eigene Station sehen
// dürfen, mit Passwort einloggen, und genau das gleiche gilt für die Mitarbeitenden und die Heimleitung.»
// Synthetic local-only accounts from supabase/seed.sql:
//   kundebs.test          lead of «Testheim Rhein (synthetisch)»: gives and withdraws the two station accesses;
//   stationsleitung.test  gets «Stationsleitung · Rhein 2»: sees only Rhein 2, assigns there;
//   mitarbeit.test        gets «Mitarbeitende · Rhein 2»: sees only Rhein 2, changes nothing.
// The home's example has Rhein 1 (Eva Fiktiv, Felix Demo, Hugo Platz) and Rhein 2 (Anna Muster, Ben Beispiel, …).
// Only what a person sees is asserted; the database refusals are pgTAP 203. At 390 × 844 and at 1440 px.
const PASSWORD = "navora-local-only";
const LEAD = "kundebs.test@navora.test";
const STATION_LEAD = "stationsleitung.test@navora.test";
const STAFF = "mitarbeit.test@navora.test";

async function signIn(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

async function noSidewaysScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

function cell(page: Page, date: string, station: string, shift: string): Locator {
  return page.locator(`[data-testid="heim-day"][data-date="${date}"] [data-testid="heim-cell"][data-station="${station}"][data-shift="${shift}"]`);
}

async function ensureExample(page: Page) {
  await page.goto("/heim");
  await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
  if (await page.getByTestId("heim-empty").isVisible()) {
    await page.getByTestId("heim-load-example").click();
    await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
  }
}

async function grant(page: Page, email: string, role: string) {
  await page.goto("/heim?ansicht=einstellungen");
  const form = page.getByTestId("heim-access-form");
  await form.getByTestId("heim-access-email").fill(email);
  await form.getByTestId("heim-access-role").selectOption({ label: role });
  await form.getByTestId("heim-access-station").selectOption({ label: "Rhein 2" });
  await form.getByTestId("heim-access-grant").click();
  await expect(page.getByTestId("heim-message")).toHaveText("Zugang gespeichert. Die Person sieht ab dem nächsten Laden nur ihre Station.");
  await expect(page.getByTestId("heim-access-member").filter({ hasText: email })).toContainText(`${role} · Station Rhein 2`);
}

async function revoke(page: Page, email: string) {
  await page.goto("/heim?ansicht=einstellungen");
  await page.getByTestId("heim-access-member").filter({ hasText: email }).getByTestId("heim-access-revoke").click();
  await expect(page.getByTestId("heim-message")).toHaveText("Zugang entzogen. Die Person sieht ab sofort nichts mehr von diesem Heim.");
  await expect(page.getByTestId("heim-access-member").filter({ hasText: email })).toHaveCount(0);
}

async function onlyRhein2(page: Page) {
  await expect(page.locator('[data-testid="heim-cell"]').first()).toBeVisible();
  await expect(page.locator('[data-testid="heim-cell"]:not([data-station="Rhein 2"])')).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Rhein 1" })).toHaveCount(0);
}

test.describe.configure({ mode: "serial" });

for (const width of [390, 1440]) {
  test(`HEIM-ACL at ${width} px: the lead gives station accesses; each station role sees only Rhein 2; withdrawal ends it`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height: 900 });
    // Five and six weeks ahead: no example rows, no collision with the other home-plan tests or the other viewport.
    const monday = weekStart(addDays(zurichDay(), width === 390 ? 35 : 42));
    const wed = addDays(monday, 2);

    // 1. The home lead sees every station and gives the two accesses.
    await signIn(page, LEAD);
    await ensureExample(page);
    await expect(page.getByTestId("heim-scope")).toHaveText("Heimleitung · alle Stationen");
    await grant(page, STATION_LEAD, "Stationsleitung");
    await grant(page, STAFF, "Mitarbeitende");
    await noSidewaysScroll(page);

    // 2. The station lead signs in with her own password, lands on her plan and sees only Rhein 2.
    await signIn(page, STATION_LEAD);
    await expect(page).toHaveURL(/\/heim/);
    await expect(page.getByTestId("heim-scope")).toHaveText("Stationsleitung · Station Rhein 2");
    await expect(page.getByRole("link", { name: "Einstellungen" })).toHaveCount(0);
    await page.goto(`/heim?ansicht=woche&datum=${wed}`);
    await onlyRhein2(page);
    const c = cell(page, wed, "Rhein 2", "F");
    // Her list offers people of Rhein 2 only (Eva Fiktiv is Rhein 1).
    await expect(c.getByTestId("heim-assign-select").locator("option", { hasText: "Eva Fiktiv" })).toHaveCount(0);
    await c.getByTestId("heim-assign-select").selectOption({ label: "Anna Muster (HF)" });
    await c.getByTestId("heim-assign").click();
    await expect(page.getByTestId("heim-message")).toHaveText("Eingeteilt.");
    // Other home-plan tests may hold rows in the same cell; only her row is counted.
    await expect(cell(page, wed, "Rhein 2", "F").getByTestId("heim-assigned").filter({ hasText: "Anna Muster" })).toHaveCount(1);
    await noSidewaysScroll(page);
    // Her staff list is Rhein 2 only; a person of Rhein 1 is not there.
    await page.goto(`/heim?ansicht=personal&datum=${wed}`);
    await expect(page.getByTestId("heim-staff-link").filter({ hasText: "Anna Muster" })).toHaveCount(1);
    await expect(page.getByTestId("heim-staff-link").filter({ hasText: "Eva Fiktiv" })).toHaveCount(0);
    await expect(page.getByTestId("heim-add-staff")).toHaveCount(0);
    // Asking for the settings by address shows the week, not the settings.
    await page.goto("/heim?ansicht=einstellungen");
    await expect(page.getByTestId("heim-access")).toHaveCount(0);

    // 3. The staff member signs in, sees only Rhein 2 and has no form to change anything.
    await signIn(page, STAFF);
    await expect(page).toHaveURL(/\/heim/);
    await expect(page.getByTestId("heim-scope")).toHaveText("Mitarbeitende · Station Rhein 2");
    await page.goto(`/heim?ansicht=woche&datum=${wed}`);
    await onlyRhein2(page);
    await expect(cell(page, wed, "Rhein 2", "F").getByTestId("heim-assigned").filter({ hasText: "Anna Muster" })).toHaveCount(1);
    await expect(page.getByTestId("heim-assign")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /entfernen/ })).toHaveCount(0);
    await page.goto(`/heim?ansicht=personal&datum=${wed}`);
    await page.getByTestId("heim-staff-link").filter({ hasText: "Anna Muster" }).click();
    await expect(page.getByTestId("heim-person")).toContainText("Anna Muster");
    await expect(page.getByTestId("heim-absence-form")).toHaveCount(0);
    await expect(page.locator("#heim-staff-planning")).toHaveCount(0);
    await noSidewaysScroll(page);

    // 4. The station lead takes her shift back out (clean week), then the lead withdraws both accesses.
    await signIn(page, STATION_LEAD);
    await page.goto(`/heim?ansicht=woche&datum=${wed}`);
    await cell(page, wed, "Rhein 2", "F").getByRole("button", { name: "Anna Muster entfernen" }).click();
    await expect(page.getByTestId("heim-message")).toHaveText("Aus dem Dienst entfernt.");
    await signIn(page, LEAD);
    await revoke(page, STAFF);
    await revoke(page, STATION_LEAD);

    // 5. After the withdrawal the staff member sees nothing of the home.
    await signIn(page, STAFF);
    await page.goto("/heim");
    await expect(page.getByTestId("heim-no-institution")).toBeVisible();
    await expect(page.locator('[data-testid="heim-cell"]')).toHaveCount(0);
  });
}
