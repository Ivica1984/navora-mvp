import { expect, test, type Page, type Route } from "@playwright/test";

// UXR-505 (brief docs/agents/briefs/UXR-505.md, approved by po 2026-12-21 16:39, K1 to K4). Keyboard, 390 px: the S-1
// line «nicht aktualisiert» stands with its «Erneut laden»; she presses Enter on it and the read succeeds. Before the fix
// the line went together with the focused button and the focus fell to <body> (red on recovery/main a915cc94, unit
// tests/unit/uxr-505-recovered-focus.test.ts on 5778cd51). After the fix the focus lands on the status line
// «Sicherheitssignale wieder aktuell.» (words PROPOSED, cra confirms) in the place of the notice, and Tab goes on to the
// next control of the page, after which the line goes. The run line of /team keeping its own focus when the banner's line
// goes is proved by signal-retry-focus.spec.ts (unchanged, same job).
// Staging cannot make a signal read fail (no fault switch, SIGNAL-READ-LIMIT C2); this is the evidence.
// Each banner read is awaited (waitForResponse), so the case does not depend on server latency.
// Fixture: local Supabase only, synthetic seed account; no row is written.
const NURSE = "pflege.test@navora.test"; // org A, nurse, Testteam Nord (supabase/seed.sql)
const PASSWORD = "navora-local-only";
const SIGNALS_PATH = "/api/signals/mine";
const TICK = 30_000; // SIGNAL_POLL_MS, unchanged
const CURRENT_AGAIN = "Sicherheitssignale wieder aktuell."; // PROPOSED (K4)

type Mode = "fail" | "pass";

async function line(page: Page, path: string) {
  let mode: Mode = "pass";
  await page.route((url) => url.pathname === path, async (route: Route) => {
    if (mode === "pass") return route.continue().catch(() => undefined);
    return route.fulfill({ status: 500, body: "" }).catch(() => undefined);
  });
  return { set: (m: Mode) => { mode = m; } };
}

async function signIn(page: Page, landing: RegExp) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install();
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(NURSE);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL(landing);
}

async function hydrated(page: Page) {
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="safety-signals"], [data-testid="safety-signals-empty"]');
    return el !== null && Object.keys(el).some((k) => k.startsWith("__reactFiber"));
  });
  await page.waitForTimeout(300);
}

const answered = (page: Page) => page.waitForResponse((r) => new URL(r.url()).pathname === SIGNALS_PATH, { timeout: 10_000 });

/** The banner's own read fails at one tick → «nicht aktualisiert» with «Erneut laden», which gets the focus. */
async function staleWithFocus(page: Page) {
  const signals = await line(page, SIGNALS_PATH);
  signals.set("fail");
  const r = answered(page);
  await page.clock.fastForward(TICK);
  await r;
  const notice = page.getByTestId("safety-signals-unavailable");
  await expect(notice).toBeVisible({ timeout: 5_000 });
  await expect(notice).toHaveAttribute("data-status", "stale");
  const retry = notice.getByRole("button", { name: "Erneut laden" });
  await retry.focus();
  await expect(retry).toBeFocused();
  return { signals, notice };
}

/** What the S-1 area shows while the read is current: the hidden empty marker, the open and the taken signals. The rows
 *  depend on what earlier specs of the same serial run did with this seed account (a taken «Klientin öffnet nicht», for
 *  example), so the case compares the area with its own state before the notice instead of assuming «no signals». */
async function s1Area(page: Page) {
  return {
    section: await page.getByTestId("safety-signals").count(),
    empty: await page.getByTestId("safety-signals-empty").count(),
    open: await page.getByTestId("safety-signal").count(),
    taken: await page.getByTestId("safety-signal-taken").count(),
  };
}

const bodyHasFocus = (page: Page) => page.evaluate(() => document.activeElement === document.body || document.activeElement === null);

test.describe("UXR-505: after a successful «Erneut laden» the focus lands on a named place, not on the page (390 px, keyboard)", () => {
  test("/field: Enter on «Erneut laden» → the line goes, focus on «Sicherheitssignale wieder aktuell.», Tab goes on", async ({ page }) => {
    test.setTimeout(120_000);
    await signIn(page, /\/field$/);
    await expect(page.getByRole("navigation", { name: "Tag wechseln" })).toBeVisible();
    await hydrated(page);
    const before = await s1Area(page);
    const { signals, notice } = await staleWithFocus(page);

    signals.set("pass");
    const r = answered(page);
    await page.keyboard.press("Enter");
    await r;
    await expect(notice, "control: the S-1 line went").toHaveCount(0, { timeout: 5_000 });
    const again = page.getByTestId("safety-signals-current-again");
    await expect(again).toBeVisible();
    await expect(again).toHaveText(CURRENT_AGAIN);
    await expect(again).toHaveAttribute("role", "status");
    await expect(again, "focus on the status line").toBeFocused();
    expect(await bodyHasFocus(page), "focus is not on <body>").toBe(false);

    await page.keyboard.press("Tab");
    expect(await bodyHasFocus(page), "Tab reaches a control of the page").toBe(false);
    await expect(again, "the line goes once her focus leaves it").toHaveCount(0);
    await expect.poll(() => s1Area(page), { message: "S-1 area as before the notice (section, empty marker, open and taken rows)", timeout: 5_000 }).toEqual(before);
  });

  test("/team: same, with the run line in the section; the line stands in the notice's place", async ({ page }) => {
    test.setTimeout(120_000);
    await signIn(page, /\/field$/);
    await page.goto("/team");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await hydrated(page);
    const { signals, notice } = await staleWithFocus(page);

    signals.set("pass");
    const r = answered(page);
    await page.keyboard.press("Enter");
    await r;
    await expect(notice).toHaveCount(0, { timeout: 5_000 });
    const again = page.getByTestId("safety-signals-current-again");
    await expect(again).toBeFocused();
    const first = page.getByTestId("safety-signals").locator(":scope > *").first();
    await expect(first, "first child of the section, where the notice stood").toHaveAttribute("data-testid", "safety-signals-current-again");
    expect(await bodyHasFocus(page)).toBe(false);
  });
});
