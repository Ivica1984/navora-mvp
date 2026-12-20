import { expect, test, type Page, type Route } from "@playwright/test";
import { RUN_STATE_RETRY_NAME } from "@/features/signals/run-health";

// PROBE (do not merge): red e2e for SIGNAL-RETRY-FOCUS (contract draft docs/engineering/contract-drafts/
// SIGNAL-RETRY-FOCUS.md on #2884). Keyboard, deterministic, no race: on /team the run-state line says «Status
// unbekannt»; «Erneut laden» has the focus; then only the banner's own signals read fails at one tick, so the banner
// changes from (A) current and empty to (B) «nicht aktualisiert». Expected: the button keeps the focus and Enter asks
// the run state once. On the base SignalBanner re-mounts its `after` slot on that change, focus falls to <body>, and
// Enter asks nothing (the failure snapshot of signal-read-limit.spec.ts:128 on `8fabcb77`). Then the banner recovers
// at the next tick: focus must still be on the button.
// Each banner read is awaited before the next step (waitForResponse / the visible notice), so the case does not
// depend on server latency. Fixture: local Supabase only, synthetic seed account; no row is written.
const NURSE = "pflege.test@navora.test"; // org A, nurse, Testteam Nord (supabase/seed.sql)
const PASSWORD = "navora-local-only";
const SIGNALS_PATH = "/api/signals/mine";
const RUN_STATE_PATH = "/api/signals/run-state";
const TICK = 30_000; // SIGNAL_POLL_MS, unchanged

type Mode = "hold" | "fail" | "pass";

async function line(page: Page, path: string) {
  let mode: Mode = "pass";
  let asked = 0;
  await page.route((url) => url.pathname === path, async (route: Route) => {
    asked += 1;
    if (mode === "pass") return route.continue().catch(() => undefined);
    if (mode === "fail") return route.fulfill({ status: 500, body: "" }).catch(() => undefined);
    await new Promise(() => undefined); // never answers
  });
  return { set: (m: Mode) => { mode = m; }, asked: () => asked };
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

/** One 30 s tick; resolves once the banner's own signals read of that tick has been answered. */
async function tickAndSettle(page: Page) {
  const answered = page.waitForResponse((r) => new URL(r.url()).pathname === SIGNALS_PATH, { timeout: 10_000 });
  await page.clock.fastForward(TICK);
  await answered;
}

test.describe("PROBE SIGNAL-RETRY-FOCUS: «Erneut laden» keeps the focus when the banner above changes (390 px, keyboard)", () => {
  test("/team: banner current+empty → «nicht aktualisiert» → current again; focus stays on «Erneut laden» and Enter asks once", async ({ page }) => {
    test.setTimeout(120_000);
    await signIn(page, /\/field$/);
    await page.goto("/team");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await hydrated(page);
    const runState = await line(page, RUN_STATE_PATH);
    const signals = await line(page, SIGNALS_PATH);
    const unknown = page.locator('[data-testid="signal-run-line"][data-state="unknown"]');
    const notice = page.getByTestId("safety-signals-unavailable");

    runState.set("hold");
    await tickAndSettle(page);
    await tickAndSettle(page); // run-state read dropped (unknown); banner read answered (current)
    await expect(unknown).toBeVisible({ timeout: 5_000 });
    await expect(page.getByTestId("safety-signals-empty"), "control: banner current and empty (shape A)").toHaveCount(1);
    await expect(notice).toHaveCount(0);

    const retry = unknown.getByRole("button", { name: RUN_STATE_RETRY_NAME });
    await retry.focus();
    await expect(retry).toBeFocused();

    runState.set("fail");
    signals.set("fail");
    await tickAndSettle(page); // only the banner's own read fails → shape B
    await expect(notice, "control: the banner changed").toBeVisible({ timeout: 5_000 });
    await expect(retry, "focus stays on «Erneut laden» through the banner change").toBeFocused();

    const asked = runState.asked();
    await page.keyboard.press("Enter");
    await expect.poll(runState.asked, { message: "Enter asks the run state once" }).toBe(asked + 1);
    await expect(page.getByTestId("signal-run-line-retry-failed")).toBeVisible({ timeout: 5_000 });

    signals.set("pass");
    await tickAndSettle(page); // banner current again → shape A
    await expect(notice, "control: the banner recovered").toHaveCount(0, { timeout: 5_000 });
    await expect(retry, "focus still on «Erneut laden» after the banner recovered").toBeFocused();
  });
});
