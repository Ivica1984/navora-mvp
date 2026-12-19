import { expect, test, type Page, type Route } from "@playwright/test";

// SIGNAL-READ-LIMIT (brief docs/agents/briefs/SIGNAL-READ-LIMIT.md), red reproduction probe on recovery/main, /field at
// 390 px. A signal read that gets no answer (a dead connection the browser has not given up yet) stays «open»: every
// later 30 s tick only marks the banner as not current and asks nothing, and «Erneut laden» returns without asking.
// The dead connection is a Playwright route that never answers the requests it holds; after «release» new requests go
// through, the held ones still never answer. Expected red on the base:
//   1. after release, the banner does not become current without a page reload;
//   2. with a read held, «Erneut laden» sends no request.
// Fixture: local Supabase only, synthetic seed account; no row is written.
const NURSE = "pflege.test@navora.test"; // org A, nurse, Testteam Nord (supabase/seed.sql)
const PASSWORD = "navora-local-only";
const SIGNALS_PATH = "/api/signals/mine";
const alertLine = (page: Page) => page.getByTestId("safety-signals-unavailable");

/** Holds every signal read without an answer until `release()`; later reads go through. Counts the reads asked. */
async function deadConnection(page: Page) {
  let holding = true;
  let asked = 0;
  await page.route((url) => url.pathname === SIGNALS_PATH, async (route: Route) => {
    asked += 1;
    if (!holding) return route.continue();
    await new Promise(() => undefined); // never answers
  });
  return { release: () => { holding = false; }, asked: () => asked };
}

async function signIn(page: Page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(NURSE);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL(/\/field$/);
  await expect(page.getByRole("navigation", { name: "Tag wechseln" })).toBeVisible();
}

test.describe("SIGNAL-READ-LIMIT probe: a signal read without an answer is given up at the next tick (390 px)", () => {
  test("held, then the server answers again: the banner is current again within the next 30 s, without a reload", async ({ page }) => {
    test.setTimeout(240_000);
    await signIn(page);
    const dead = await deadConnection(page);
    // First tick (30 s) asks and is held; the next one marks the banner as not current (S-1, unchanged).
    await expect(alertLine(page)).toBeVisible({ timeout: 75_000 });
    await expect(alertLine(page)).toHaveAttribute("data-status", "stale");
    dead.release();
    // The brief: as soon as the server answers again, the next tick brings the current state without a page reload.
    await expect(alertLine(page), "current again without a reload").toHaveCount(0, { timeout: 75_000 });
  });

  test("with a read held, «Erneut laden» asks at once", async ({ page }) => {
    test.setTimeout(180_000);
    await signIn(page);
    const dead = await deadConnection(page);
    await expect(alertLine(page)).toBeVisible({ timeout: 75_000 });
    const before = dead.asked();
    await alertLine(page).getByRole("button", { name: "Erneut laden" }).click();
    await expect.poll(dead.asked, { timeout: 3_000, message: "«Erneut laden» sends a new read at once" }).toBeGreaterThan(before);
    dead.release();
  });
});
