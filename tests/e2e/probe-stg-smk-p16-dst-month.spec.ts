import { expect, test, type Page } from "@playwright/test";

// PROBE (do not merge), STG-SMK-P16: staging-smoke 46687215147 attempt 1 (job 142790255378) on 7e67835f stayed on
// `/heim?ansicht=monat&datum=2030-10-01` after «Plan vorschlagen» (no `bereich=monat`, no message); the green run 394
// used July 2030. Hypothesis H1: the month proposal fails closed (`redirect(back)`) in a month with a daylight-saving
// change. This probe proposes exactly the staging month (October 2030, DST ends 27.10.) and March 2031 (DST starts
// 30.03.), and July 2030 as the control, for the synthetic example home. Green on all three rejects H1. Fixed rules plus
// mathematical optimization; no AI. Synthetic local-only data. Nothing is taken over (the proposals stay unapplied).
const PASSWORD = "navora-local-only";
const HOME = "kundebs.test@navora.test";

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(HOME);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
  await page.goto("/heim");
  await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
  if (await page.getByTestId("heim-empty").isVisible()) {
    await page.getByTestId("heim-load-example").click();
    await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
  }
}

test.describe.configure({ mode: "serial" });
for (const month of ["2030-07-01", "2030-10-01", "2031-03-01"]) {
  test(`probe STG-SMK-P16: «Plan vorschlagen» for the month ${month} stores a month proposal (390 px)`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 390, height: 900 });
    await signIn(page);
    await page.goto(`/heim?ansicht=monat&datum=${month}`);
    const started = Date.now();
    await page.getByTestId("heim-draft-start").click();
    await expect(page).toHaveURL(/bereich=monat/, { timeout: 60_000 });
    await expect(page).toHaveURL(/vorschlag=[0-9a-f-]{36}/);
    console.log(`probe STG-SMK-P16 ${month}: proposal view after ${Date.now() - started} ms`);
    await expect(page.getByTestId("heim-draft").getByTestId("heim-draft-summary")).toHaveText(/^\d+ Dienste? vorgeschlagen · /);
  });
}
