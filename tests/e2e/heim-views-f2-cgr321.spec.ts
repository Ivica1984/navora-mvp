import { expect, test, type Page } from "@playwright/test";
import { zurichDay } from "./support/durchgang-time";
import { addDays, weekStart } from "@/features/home-plan/rules";
import { openShift, openStationPeriod, openStationWeek, shiftCell, weekCell } from "./support/heim-views";

// PROBE (HEIM-VIEWS-F2, CGR-321 (a), `cra` gate line on #2120 20fd03df): RED REPRODUCTION, DO NOT MERGE.
// Since HEIM-VIEWS the per-person rule line «Regel: …» is only in the opened shift, the station month («!») and P1.
// The week box and the day card show no sign when an assigned person has a rule warning, so a planner reading the
// week cannot see a confirmed (or, later, an unconfirmed) breach without opening every shift.
// Expected after the fix (contract to be agreed by `po`; words by `uxa`): the week box and the day card carry a mark
// as a sign and in words, test ids `heim-week-cell-warning` / `heim-day-shift-warning`, without opening the shift,
// at 390 and 1440 px. The «not confirmed» variant (CGR-321 (a) second half) needs a seed path that creates a breach
// after the assignment; not covered by this probe (OPEN in the contract).
// A week eleven weeks ahead (no example rows; no other e2e uses +77); everything is removed again.
const PASSWORD = "navora-local-only";
const HOME = "kundebs.test@navora.test";

async function signIn(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

test("HEIM-VIEWS-F2 probe (CGR-321 a): a confirmed rule warning is visible in the week box and the day card without opening the shift", async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const wed = addDays(weekStart(addDays(zurichDay(), 77)), 2);

  await signIn(page, HOME);
  await page.goto("/heim");
  await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
  if (await page.getByTestId("heim-empty").isVisible()) {
    await page.getByTestId("heim-load-example").click();
    await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
  }

  // Setup exactly as HD-3a: «Felix Demo» (shift model early_only) on a late shift, warning confirmed by hand.
  await openShift(page, wed, "Rhein 1", "S");
  const late = () => shiftCell(page, wed, "Rhein 1", "S");
  await late().getByTestId("heim-assign-select").selectOption({ label: "Felix Demo (FaGe)" });
  await late().getByTestId("heim-assign").click();
  await page.getByTestId("heim-rule-confirm").click();
  await expect(page.getByTestId("heim-message")).toHaveText("Eingeteilt, mit bestätigter Regelwarnung. Die Warnung bleibt auf dem Dienst sichtbar.");

  try {
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      // Week, shift not opened.
      await page.goto(`/heim?ansicht=woche&datum=${wed}`);
      await openStationWeek(page, wed, "Rhein 1");
      await expect(page.getByTestId("heim-shift-panel")).toHaveCount(0);
      const box = weekCell(page, wed, "Rhein 1", "S");
      await expect(box).toContainText("Felix Demo");
      await expect(box.getByTestId("heim-week-cell-warning"), `week box at ${width} px`).toBeVisible();
      await expect(box.getByTestId("heim-week-cell-warning")).toContainText("Regel");
      // Day card, shift not opened.
      await openStationPeriod(page, wed, "Rhein 1", "tag");
      const card = page.locator('[data-testid="heim-day-shift"][data-shift="S"]');
      await expect(card).toContainText("Felix Demo");
      await expect(card.getByTestId("heim-day-shift-warning"), `day card at ${width} px`).toBeVisible();
      await expect(card.getByTestId("heim-day-shift-warning")).toContainText("Regel");
    }
  } finally {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openShift(page, wed, "Rhein 1", "S");
    await late().getByTestId("heim-assigned").filter({ hasText: "Felix Demo" }).getByRole("button", { name: "Felix Demo entfernen" }).click();
    await expect(page.getByTestId("heim-message")).toHaveText("Aus dem Dienst entfernt.");
  }
});
