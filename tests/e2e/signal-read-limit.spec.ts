import { expect, test, type Page, type Route } from "@playwright/test";
import { RUN_STATE_RETRY_NAME } from "@/features/signals/run-health";

// SIGNAL-READ-LIMIT (brief docs/agents/briefs/SIGNAL-READ-LIMIT.md, ADR-280; CGR-403, UXR-490). A signal read that gets
// no answer (a dead connection the browser has not given up yet, a stalled server) is dropped at the next 30 s tick,
// counted as failed and asked anew. So: at most 60 s until the page says it is not current; current again within the
// next interval once the server answers, without a reload; «Erneut laden» always asks at once, stays focusable, starts no
// second read on a second tap, and when it fails again says so with the time.
// The dead connection is a Playwright route that never answers the requests it holds (red on recovery/main `11166e2f`,
// probe #2845: the banner stayed «nicht aktualisiert» and «Erneut laden» asked nothing). The page clock is installed
// before sign-in and flows naturally; the 30 s interval is reached with `fastForward` (one jump per tick), as in
// field-57014a-f1-focus.spec.ts. Staging cannot hold a read open (no fault switch, brief C2); these cases are the evidence.
// Fixture: local Supabase only, synthetic seed account; no row is written.
const NURSE = "pflege.test@navora.test"; // org A, nurse, Testteam Nord (supabase/seed.sql)
const PASSWORD = "navora-local-only";
const SIGNALS_PATH = "/api/signals/mine";
const RUN_STATE_PATH = "/api/signals/run-state";
const TICK = 30_000; // SIGNAL_POLL_MS, unchanged
// Words PROPOSED (uxa chooses, cra confirms); the tests read the shape, not the final words.
const RETRY_FAILED = /^Um \d{2}:\d{2} erneut versucht: /;

type Mode = "hold" | "fail" | "pass";

/** Every request to `path` is held without an answer, answered 500, or passed on, as the test says. Counts the asks. */
async function line(page: Page, path: string) {
  let mode: Mode = "pass";
  let asked = 0;
  await page.route((url) => url.pathname === path, async (route: Route) => {
    asked += 1;
    if (mode === "pass") return route.continue().catch(() => undefined); // the page may have dropped it meanwhile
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

/** The banner is hydrated (its 30 s interval exists only after that): React has attached to its element. */
async function hydrated(page: Page) {
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="safety-signals"], [data-testid="safety-signals-empty"]');
    return el !== null && Object.keys(el).some((k) => k.startsWith("__reactFiber"));
  });
  await page.waitForTimeout(300); // its effects run right after the commit that attached it
}

async function tick(page: Page) {
  await page.clock.fastForward(TICK);
}

const banner = (page: Page) => page.getByTestId("safety-signals-unavailable");

test.describe("SIGNAL-READ-LIMIT: a signal read without an answer is given up at the next tick (390 px)", () => {
  test("/field: held → «nicht aktualisiert» within two ticks; the server answers again → current at the next tick, no reload", async ({ page }) => {
    test.setTimeout(120_000);
    await signIn(page, /\/field$/);
    await expect(page.getByRole("navigation", { name: "Tag wechseln" })).toBeVisible();
    await hydrated(page);
    const dead = await line(page, SIGNALS_PATH);
    await expect(banner(page), "control: current after the page load").toHaveCount(0);
    dead.set("hold");
    await tick(page); // asks; held
    await expect.poll(dead.asked).toBe(1);
    await expect(banner(page), "one interval without an answer is not yet a failure").toHaveCount(0);
    await tick(page); // drops the held read (failed, S-1) and asks anew
    await expect(banner(page)).toBeVisible({ timeout: 5_000 });
    await expect(banner(page)).toHaveAttribute("data-status", "stale");
    await expect(banner(page)).toContainText("Sicherheitssignale konnten nicht aktualisiert werden.");
    await expect(page.getByTestId("safety-signals-empty"), "never «no signal»").toHaveCount(0);
    await expect.poll(dead.asked, "the tick asked anew").toBe(2);

    dead.set("pass");
    await tick(page); // drops the second held read and asks; this one is answered
    await expect(banner(page), "current again without a reload").toHaveCount(0, { timeout: 10_000 });
  });

  test("/field, keyboard: «Erneut laden» asks at once while a read hangs, once per tap, keeps the focus, and says when it failed again", async ({ page }) => {
    test.setTimeout(120_000);
    await signIn(page, /\/field$/);
    await expect(page.getByRole("navigation", { name: "Tag wechseln" })).toBeVisible();
    await hydrated(page);
    const dead = await line(page, SIGNALS_PATH);
    dead.set("hold");
    await tick(page);
    await tick(page);
    await expect(banner(page)).toBeVisible({ timeout: 5_000 });
    const retry = banner(page).getByRole("button", { name: "Erneut laden" });

    // A read is open (the tick's). The tap drops it and asks at once; a second tap while it reads asks nothing more.
    const before = dead.asked();
    await retry.focus();
    await page.keyboard.press("Enter");
    await expect.poll(dead.asked, { timeout: 3_000, message: "«Erneut laden» sends a new read at once" }).toBe(before + 1);
    await expect(retry).toHaveAttribute("aria-busy", "true");
    await expect(retry).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(1_000);
    expect(dead.asked(), "a second tap while it reads starts no second read").toBe(before + 1);
    await expect(retry, "focusable while it reads").toBeFocused();

    // The server now refuses at once; the next tap fails again and says so with the time; the focus stays.
    dead.set("fail");
    await tick(page); // drops the held retry read: it ended without an answer
    const failed = page.getByTestId("safety-signals-retry-failed");
    await expect(failed).toHaveText(RETRY_FAILED, { timeout: 5_000 });
    await expect(failed).toContainText("Die Signale sind weiterhin nicht aktuell.");
    await expect(retry).not.toHaveAttribute("aria-busy", "true", { timeout: 5_000 });
    await page.keyboard.press("Enter");
    await expect(failed).toHaveText(RETRY_FAILED, { timeout: 5_000 });
    await expect(retry, "focus on the button after a failed retry").toBeFocused();
    await expect(banner(page), "the S-1 line and its words stay").toContainText("Sicherheitssignale konnten nicht aktualisiert werden.");

    dead.set("pass");
    await page.keyboard.press("Enter");
    await expect(banner(page), "a good read clears the line and the banner").toHaveCount(0, { timeout: 10_000 });
    await expect(failed).toHaveCount(0);
  });

  test("/team: the run-state read held → «Status unbekannt» within two ticks, retry line, back to its state at the next good tick", async ({ page }) => {
    test.setTimeout(120_000);
    await signIn(page, /\/field$/);
    await page.goto("/team");
    const runLine = page.getByTestId("signal-run-line");
    const unknown = page.locator('[data-testid="signal-run-line"][data-state="unknown"]');
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await hydrated(page);
    await expect(unknown, "control: the state was read with the page").toHaveCount(0);
    // No line when all is well: read the state only if a line is there (`getAttribute` would wait for one).
    const before = (await runLine.count()) === 0 ? null : await runLine.getAttribute("data-state");
    const dead = await line(page, RUN_STATE_PATH);
    dead.set("hold");
    // SIGNAL-RETRY-FOCUS (scope 3): the banner's own read of tick 1 is answered before tick 2, so tick 2 cannot drop it
    // and flip the banner while the focus is moved below (the race of the one red on `8fabcb77`).
    const bannerAnswered = page.waitForResponse((r) => new URL(r.url()).pathname === SIGNALS_PATH, { timeout: 10_000 });
    await tick(page);
    await expect.poll(dead.asked).toBe(1);
    await bannerAnswered;
    await expect(unknown, "one interval without an answer is not yet unknown").toHaveCount(0);
    await tick(page);
    await expect(unknown, "CGR-403: an empty line never stands for a read that hangs").toBeVisible({ timeout: 5_000 });

    const retry = unknown.getByRole("button", { name: RUN_STATE_RETRY_NAME });
    dead.set("fail");
    await retry.focus();
    await page.keyboard.press("Enter");
    const failed = page.getByTestId("signal-run-line-retry-failed");
    await expect(failed).toHaveText(RETRY_FAILED, { timeout: 5_000 });
    await expect(failed).toContainText("Der Zustand ist weiterhin unbekannt.");
    await expect(retry, "focus on the button after a failed retry").toBeFocused();

    dead.set("pass");
    await tick(page);
    await expect(unknown, "back to its state without a reload").toHaveCount(0, { timeout: 10_000 });
    await expect(failed).toHaveCount(0);
    if (before === null) await expect(runLine).toHaveCount(0);
    else await expect(runLine).toHaveAttribute("data-state", before);
  });
});
