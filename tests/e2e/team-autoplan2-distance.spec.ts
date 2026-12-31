import { expect, test, type Page } from "@playwright/test";
import { stickingOut } from "./support/text-fit";

// TEAM-AUTOPLAN-2 (FE-175; contract draft docs/engineering/contract-drafts/TEAM-AUTOPLAN-2.md §6 e2e). Synthetic
// local-only accounts from supabase/seed.sql, Testorganisation W (an organisation of its own). Tomorrow both colleagues
// hold one 30-minute visit at 08:00, «Pflegekraft W Nah» at 4051 and «Pflegekraft W Fern» at 4410; the open 10:00 visit
// (Testfall W3, 4052, no primary nurse) is a tie by today's rules, and the nearer previous visit decides. The line says so
// in words, never with a figure. teamw.test overlaps 10:00 and is no candidate. Fixed rules only, no AI.
const PASSWORD = "navora-local-only";
const BY_DISTANCE = "vorheriger Einsatz liegt näher";

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

/** Tomorrow in Europe/Zurich as yyyy-mm-dd. */
function zurichTomorrow(): string {
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Zurich" });
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

test.describe.serial("TEAM-AUTOPLAN-2: the nearer previous visit orders equal colleagues (390 px, Testorganisation W)", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, "teamw.test@navora.test");
  });

  test("the proposal names the nearer colleague and says why in words, without a number", async ({ page }) => {
    const tomorrow = zurichTomorrow();
    await page.goto("/team/tagesplan");
    const state = page.getByTestId("day-plan-switch-state");
    await expect(state).toBeVisible();
    if ((await state.innerText()).includes("ausgeschaltet")) {
      await page.getByTestId("day-plan-switch").click();
      await expect(state).toContainText("Tagesvorschlag eingeschaltet am");
    }
    await page.getByLabel("Tag", { exact: true }).fill(tomorrow);
    await page.getByRole("button", { name: "Tag vorschlagen" }).click();
    await page.waitForURL(new RegExp(`datum=${tomorrow}`));

    const lines = page.getByTestId("day-plan-line");
    await expect(lines).toHaveCount(1);
    const near = page.getByRole("region", { name: "Einsätze Pflegekraft W Nah" });
    await expect(near.getByTestId("day-plan-reason")).toHaveText(`freie Kapazität · ${BY_DISTANCE}`);
    // The farther colleague gets no line, and nobody else's line carries the sentence.
    await expect(page.getByRole("region", { name: "Einsätze Pflegekraft W Fern" }).getByTestId("day-plan-line")).toHaveCount(0);
    await expect(page.getByText(BY_DISTANCE)).toHaveCount(1);

    // Never a figure: no kilometre value anywhere on the page (P-5: synthetic distances are not shown).
    await expect(page.locator("main")).not.toContainText(/\d\s*km\b/i);
    // 390 px: nothing sticks out of the screen.
    expect(await stickingOut(page)).toEqual([]);
  });
});
