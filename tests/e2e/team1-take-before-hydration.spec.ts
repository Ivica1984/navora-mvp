import { expect, test, type Page } from "@playwright/test";
import { ORG_A_TEAM_REGION } from "./support/regions";

// PROBE (do not merge): TEAM-1 C8 / TEAM-2 A7, staging-smoke path 23 step 1 (run 47747434466, #2237 comment
// 7472056668). «Fall übernehmen» is `type="button"` + `onClick` (team-client.tsx), so a tap that lands after the
// server HTML is painted but before React has hydrated the button sends no request, shows nothing and is lost.
// This spec makes that window deterministic: the JS chunks of /team are held back for a few seconds, the nurse
// taps as soon as the offer is visible, then the chunks load. Expected (product rule): a tap on a write button is
// never lost silently: either it cannot be tapped before it works, or the tap is carried out.
// Synthetic local-only accounts, as journey.spec.ts.
const OPS = "ops.test@navora.test";
const NURSE = "pflege.test@navora.test";
const PASSWORD = "navora-local-only";
const TITLE = "Hydration Probe Übernahme";
const HOLD_MS = 3_000;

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

test("C8 probe: «Fall übernehmen» tapped before hydration is not lost", async ({ page }) => {
  // Operations opens a case in Testteam Nord's region (same steps as journey.spec.ts, own title).
  await signIn(page, OPS, /\/operations$/);
  await page.goto("/intake");
  const form = page.getByRole("form", { name: "Neue Anfrage" });
  await form.getByLabel("Zuweisende Stelle").fill("Testheim Probe");
  await form.getByLabel(/^Dringlichkeit/).selectOption("mittel");
  await form.getByLabel("Quelle der Dringlichkeit").selectOption({ label: "vom Zuweiser angegeben" });
  await form.getByLabel("Region").selectOption(ORG_A_TEAM_REGION);
  await form.getByLabel("Titel").fill(TITLE);
  await form.getByLabel("Bedarf (Zusammenfassung)").fill("Synthetischer Bedarf, Hydration-Probe.");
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

  // The nurse opens /team on a slow phone: server HTML first, the JS chunks HOLD_MS later.
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, NURSE, /\/field$/);
  let release!: () => void;
  const released = new Promise<void>((r) => (release = r));
  await page.route(/\/_next\/static\/chunks\//, async (route) => {
    await released;
    await route.continue();
  });
  await page.goto("/team#anfragen", { waitUntil: "commit" });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const offer = page.getByRole("article", { name: `Anfrage Teamsuche: ${TITLE}` });
    await expect(offer).toBeVisible();
    const take = offer.getByRole("button", { name: "Fall übernehmen" });
    // Precondition of the probe: no JS chunk has loaded yet, so React has no root listener at all (a tap inside a
    // still-dehydrated Suspense boundary *with* JS loaded is replayed by React; run 1 of this probe hit that case
    // because the hold timer started at `commit`). The hold starts only now that the offer is painted.
    // The App Router hydrates on `document`, so the container key is looked for there as well as on every element.
    const reactLoaded = await page.evaluate(() =>
      [document as object, ...Array.from(document.querySelectorAll("*"))].some((el) =>
        Object.keys(el).some((k) => k.startsWith("__reactContainer$")),
      ),
    );
    expect(reactLoaded, "probe precondition: no React root before the tap").toBe(false);
    const hydratedBefore = await take.evaluate((el) => Object.keys(el).some((k) => k.startsWith("__reactProps$")));
    expect(hydratedBefore, "probe precondition: the tap lands before hydration").toBe(false);
    timer = setTimeout(release, HOLD_MS);

    await take.click();
    await page.waitForLoadState("load");

    // The rule: the tap is carried out (the offer leaves the list) or it was impossible until the button worked.
    await expect.soft(offer, "the tap on «Fall übernehmen» was lost silently").toHaveCount(0, { timeout: 15_000 });

    // Cleanup so later specs see the same data as on the green path: once hydrated, take the case for real.
    if ((await offer.count()) > 0) {
      await take.click();
      await expect(offer).toHaveCount(0);
    }
  } finally {
    if (timer) clearTimeout(timer);
    release();
    await page.unroute(/\/_next\/static\/chunks\//);
  }
});
