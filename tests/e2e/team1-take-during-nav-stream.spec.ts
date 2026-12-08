import { expect, test, type Page } from "@playwright/test";
import { ORG_A_TEAM_REGION } from "./support/regions";

// PROBE (do not merge): TEAM-1 C8 / TEAM-2 A7, staging-smoke path 23 step 1 (run 47747434466; #2237 comments
// 7472056668, 7475422765). Probe #2268 showed that a tap before hydration on a *hard load* of /team is carried out.
// The staging run reached the offer differently: a client-side navigation from the /field cue (a `<Link>`), and the
// navigation's server render was still streaming when the tap came. Supabase edge logs of `navora-staging`
// (2026-12-07 04:43 UTC, read-only): the /team render started 04:43:24.9 and its last reads (`order_take_candidates`,
// `member_profiles`) arrived 04:43:27.4; after that no request of that browser reached the database for 18 s, no
// `decide_matching_request` and no signal poll (the 30 s poll had not started). So no other server action was in
// flight (the «action queue» explanation is ruled out for that run).
//
// This spec makes the window deterministic in CI: the network is throttled (Chrome DevTools Protocol) so the /team
// RSC stream of the client navigation arrives slowly; the nurse taps «Fall übernehmen» as soon as the offer is
// visible, as the smoke harness does. Product rule under test: a tap on a write button is never lost silently.
// Measured, not assumed: whether a POST leaves within 3 s (the smoke harness grace) and whether the offer leaves the
// list within 20 s (the smoke step's budget). Synthetic local-only accounts, as journey.spec.ts.
//
// Run 2 (instrumentation): the /field cue is a plain `<a href>` (field-client.tsx, `teamOffersHref()`), not a `<Link>`.
// So the step is a full document load of /team, not a client navigation; under throttling the HTML document (with the
// inline RSC payload) is still arriving when the offer is visible. This run records, without changing the verdicts:
// the document state at the tap (readyState, bytes so far, whether the response has ended), whether React owns the
// button at the tap, whether the button switched to «Wird gespeichert …» (the click handler ran), and whether a POST
// leaves late, after the document finished (up to 60 s), to tell «carried out late» from «lost».
const OPS = "ops.test@navora.test";
const NURSE = "pflege.test@navora.test";
const PASSWORD = "navora-local-only";
const TITLE = "Stream Probe Übernahme";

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

test("C8 probe: «Fall übernehmen» tapped while the /team navigation still streams is not lost", async ({ page }) => {
  test.setTimeout(180_000);
  await signIn(page, OPS, /\/operations$/);
  await page.goto("/intake");
  const form = page.getByRole("form", { name: "Neue Anfrage" });
  await form.getByLabel("Zuweisende Stelle").fill("Testheim Probe");
  await form.getByLabel(/^Dringlichkeit/).selectOption("mittel");
  await form.getByLabel("Quelle der Dringlichkeit").selectOption({ label: "vom Zuweiser angegeben" });
  await form.getByLabel("Region").selectOption(ORG_A_TEAM_REGION);
  await form.getByLabel("Titel").fill(TITLE);
  await form.getByLabel("Bedarf (Zusammenfassung)").fill("Synthetischer Bedarf, Stream-Probe.");
  await form.getByLabel("Leistungen (mit Komma getrennt)").fill("Grundpflege");
  await form.getByRole("button", { name: "Anfrage speichern" }).click();
  const card = page.getByRole("article", { name: `Anfrage ${TITLE}` });
  await card.getByRole("button", { name: "Prüfen und in Fall überführen" }).click();
  await card.getByLabel("Vorname").fill("Stella");
  await card.getByLabel("Nachname").fill("Streamtest");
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

  // The nurse on her phone: /field fully loaded (hydrated), then the slow network starts and she follows the cue.
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, NURSE, /\/field$/);
  const cue = page.getByTestId("todo-links").getByTestId("todo-team-offers");
  await expect(cue).toBeVisible();
  await page.waitForLoadState("networkidle");

  const posts: { at: number; url: string; action: boolean; id?: string }[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST") posts.push({ at: Date.now(), url: r.url(), action: Boolean(r.headers()["next-action"]), id: r.headers()["next-action"]?.slice(0, 8) });
  });
  const cdp = await page.context().newCDPSession(page);
  // Roughly a weak mobile link: 300 ms latency, 40 KB/s down, 20 KB/s up.
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 300,
    downloadThroughput: 40 * 1024,
    uploadThroughput: 20 * 1024,
  });

  const navStarted = Date.now();
  await cue.click();
  await expect(page).toHaveURL(/\/team#anfragen$/, { timeout: 60_000 });
  const offer = page.getByRole("article", { name: `Anfrage Teamsuche: ${TITLE}` });
  await expect(offer).toBeVisible({ timeout: 60_000 });
  const take = offer.getByRole("button", { name: "Fall übernehmen" });
  const tapAt = Date.now();
  // Is the navigation still streaming at the tap? (a <template> or hidden Suspense placeholder still in the DOM)
  const streaming = await page.evaluate(() => document.querySelectorAll('template[id^="B:"], div[hidden][id^="S:"]').length);
  const docAtTap = await take.evaluate((el) => {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const hasReact = (n: object) => Object.keys(n).some((k) => k.startsWith("__reactProps") || k.startsWith("__reactFiber"));
    return {
      url: location.pathname,
      navType: nav?.type ?? null,
      readyState: document.readyState,
      responseEnded: nav ? nav.responseEnd > 0 : null,
      sinceNavStartMs: Math.round(performance.now()),
      htmlBytesSoFar: document.documentElement.outerHTML.length,
      buttonHydrated: hasReact(el),
    };
  });
  await take.click();
  console.log(`[c8-probe] offer visible ${tapAt - navStarted} ms after the cue tap; open stream boundaries at the tap: ${streaming}`);
  console.log(`[c8-probe] document at the tap: ${JSON.stringify(docAtTap)}`);
  await page.waitForTimeout(150);
  console.log(`[c8-probe] button label 150 ms after the tap: ${JSON.stringify(await take.textContent().catch(() => "(gone)"))}`);

  await page.waitForTimeout(3_000);
  const early = posts.filter((p) => p.at >= tapAt && p.at - tapAt <= 3_000);
  console.log(`[c8-probe] POSTs within 3 s of the tap: ${JSON.stringify(early.map((p) => ({ ms: p.at - tapAt, action: p.action })))}`);
  expect.soft(early.length, "a POST leaves within 3 s of the tap (staging-smoke grace)").toBeGreaterThan(0);

  // The smoke step's budget: the offer leaves the list within 20 s of the tap.
  await expect.soft(offer, "the tap on «Fall übernehmen» was lost silently").toHaveCount(0, { timeout: 17_000 });
  const all = posts.filter((p) => p.at >= tapAt);
  console.log(`[c8-probe] POSTs after the tap: ${JSON.stringify(all.map((p) => ({ ms: p.at - tapAt, action: p.action })))}`);
  const docAfter = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    return {
      readyState: document.readyState,
      responseEndMs: nav ? Math.round(nav.responseEnd) : null,
      domContentLoadedMs: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
      loadMs: nav ? Math.round(nav.loadEventEnd) : null,
      transferBytes: nav?.transferSize ?? null,
      decodedBytes: nav?.decodedBodySize ?? null,
    };
  });
  console.log(`[c8-probe] document timing (ms since its navigation start): ${JSON.stringify(docAfter)}`);
  // Late watch (instrumentation only, no verdict): does a POST leave once the document has finished?
  if ((await offer.count()) > 0) {
    await expect(offer).toHaveCount(0, { timeout: 40_000 }).catch(() => undefined);
    const late = posts.filter((p) => p.at >= tapAt);
    console.log(`[c8-probe] POSTs up to 60 s after the tap: ${JSON.stringify(late.map((p) => ({ ms: p.at - tapAt, id: p.id ?? null })))}; offer still listed: ${await offer.count()}; label: ${JSON.stringify(await take.textContent().catch(() => "(gone)"))}`);
  }

  // Cleanup so later specs see the same data as on the green path: normal network, take the case for real.
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  if ((await offer.count()) > 0) {
    await page.reload();
    const again = page.getByRole("article", { name: `Anfrage Teamsuche: ${TITLE}` });
    if ((await again.count()) > 0) {
      await again.getByRole("button", { name: "Fall übernehmen" }).click();
      await expect(again).toHaveCount(0);
    }
  }
});
