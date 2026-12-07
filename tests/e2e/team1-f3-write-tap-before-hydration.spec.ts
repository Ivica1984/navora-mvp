import { expect, test, type Page } from "@playwright/test";
import { ORG_A_TEAM_REGION } from "./support/regions";
import { tapWrite } from "./support/write-tap";

// TEAM-1-F3 F3-1 (PO decision #2269 7479443051): regression test for staging-smoke path 23 step 1 (TEAM-1 C8 / TEAM-2
// A7). Taken from probe #2269 (run 47797929495, e2e job 146556302668): on a slow link the nurse follows the /field cue
// (a plain `<a href>`, so a full document load of /team) and taps «Fall übernehmen» as soon as the offer is visible.
// The HTML is still `loading` and React has not hydrated the button: the tap ran no handler, sent no request within
// 60 s and was never replayed; the offer stayed listed.
//
// Product rule (po): a write tap on /team or /field is never lost silently. Fix (A): the write button is disabled
// until hydration, so it is visibly not yet tappable; Playwright's click waits for it to be enabled, like a person who
// sees a dimmed button. Fix (C): the click goes through `tapWrite`, which fails at once when no request leaves.
//
// Red on the base (the button is enabled before hydration), green on the fix head. Synthetic local-only accounts, as
// journey.spec.ts.
const OPS = "ops.test@navora.test";
const NURSE = "pflege.test@navora.test";
const PASSWORD = "navora-local-only";
const TITLE = "F3 Übernahme vor Hydration";

async function signIn(page: Page, email: string, landing: RegExp) {
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL(landing);
}

async function signOut(page: Page) {
  await page.goto("/operations");
  await page.getByRole("button", { name: "Abmelden" }).click();
  await page.waitForURL(/\/login$/);
}

test("TEAM-1-F3: «Fall übernehmen» is not tappable before hydration, and the tap after hydration takes the case", async ({ page }) => {
  test.setTimeout(180_000);
  await signIn(page, OPS, /\/operations$/);
  await page.goto("/intake");
  const form = page.getByRole("form", { name: "Neue Anfrage" });
  await form.getByLabel("Zuweisende Stelle").fill("Testheim F3");
  await form.getByLabel(/^Dringlichkeit/).selectOption("mittel");
  await form.getByLabel("Quelle der Dringlichkeit").selectOption({ label: "vom Zuweiser angegeben" });
  await form.getByLabel("Region").selectOption(ORG_A_TEAM_REGION);
  await form.getByLabel("Titel").fill(TITLE);
  await form.getByLabel("Bedarf (Zusammenfassung)").fill("Synthetischer Bedarf, F3-Regressionstest.");
  await form.getByLabel("Leistungen (mit Komma getrennt)").fill("Grundpflege");
  await form.getByRole("button", { name: "Anfrage speichern" }).click();
  const card = page.getByRole("article", { name: `Anfrage ${TITLE}` });
  await card.getByRole("button", { name: "Prüfen und in Fall überführen" }).click();
  await card.getByLabel("Vorname").fill("Hanna");
  await card.getByLabel("Nachname").fill("Hydrationtest");
  await card.getByLabel("Wohngemeinde").fill("Teststadt");
  await card.getByLabel("Kanton").selectOption("BE");
  await card.getByLabel("Krankenversicherer").fill("Testkasse");
  await card.getByLabel("Versicherungsart").selectOption("KVG");
  await card.getByLabel("Ärztliche Verordnung").selectOption("present");
  await card.getByLabel("Verordnung gültig bis").fill(new Date(Date.now() + 90 * 86_400_000).toISOString().slice(0, 10));
  await card.getByLabel("Gewünschter Beginn").fill(new Date(Date.now() + 86_400_000).toISOString().slice(0, 10));
  await card.getByLabel("Erwartete Stunden pro Woche").fill("6");
  await card.getByRole("checkbox").check();
  await card.getByRole("button", { name: "Fall eröffnen" }).click();
  await expect(card).toHaveCount(0);
  await signOut(page);

  // The nurse on her phone: /field fully loaded, then a weak mobile link (as probe #2269) and she follows the cue.
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, NURSE, /\/field$/);
  const cue = page.getByTestId("todo-links").getByTestId("todo-team-offers");
  await expect(cue).toBeVisible();
  await page.waitForLoadState("networkidle");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 300, downloadThroughput: 40 * 1024, uploadThroughput: 20 * 1024 });

  try {
    await cue.click();
    await expect(page).toHaveURL(/\/team#anfragen$/, { timeout: 60_000 });
    const offer = page.getByRole("article", { name: `Anfrage Teamsuche: ${TITLE}` });
    await expect(offer).toBeVisible({ timeout: 60_000 });
    const take = offer.getByRole("button", { name: "Fall übernehmen" });

    // The moment the offer is visible: React does not own the button yet (the window of path 23 step 1).
    const atSight = await take.evaluate((el) => ({
      readyState: document.readyState,
      hydrated: Object.keys(el).some((k) => k.startsWith("__reactProps") || k.startsWith("__reactFiber")),
      disabled: (el as HTMLButtonElement).disabled,
    }));
    console.log(`[team1-f3] button when the offer is first visible: ${JSON.stringify(atSight)}`);
    expect(atSight.hydrated, "precondition: the offer is visible before React hydrated the button (else this test proves nothing)").toBe(false);
    // F3-2 (A): before hydration the write button is visibly not tappable (red on the base: enabled, the tap is lost).
    expect(atSight.disabled, "«Fall übernehmen» is disabled until hydration, so a tap cannot be lost silently").toBe(true);

    // After hydration it becomes tappable with the same label (F3-4: no change after hydration).
    await expect(take).toBeEnabled({ timeout: 120_000 });
    await expect(take).toHaveText("Fall übernehmen");
    // F3-3: the tap sends its request within the bound, or the test fails here with «write tap lost».
    await tapWrite(page, take, "take case");
    await expect(offer, "the case is taken: the offer leaves the list").toHaveCount(0, { timeout: 20_000 });
  } finally {
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  }
});

// Cleanup on a red run (the base): take the case on a normal link, so later specs see the same data as on the green path.
test.afterEach(async ({ page }, info) => {
  if (info.status === info.expectedStatus) return;
  await page.goto("/team");
  const again = page.getByRole("article", { name: `Anfrage Teamsuche: ${TITLE}` });
  if ((await again.count()) > 0) {
    await again.getByRole("button", { name: "Fall übernehmen" }).click();
    await expect(again).toHaveCount(0);
  }
});
