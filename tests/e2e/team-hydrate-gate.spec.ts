import { expect, test, type Browser, type Page } from "@playwright/test";

// TEAM-HYDRATE H1–H3 (brief `docs/agents/briefs/TEAM-HYDRATE.md`, `po` 2026-12-07 17:39; product rule: a write tap on
// the team routes is never lost silently). Red first on recovery/main 9dbf9d4d in probe #2297 (`ci` 47954830661, e2e
// job 147102007974: «5 failed»); these are the same reproductions, now asserting the fixed state.
//
// Method (as the probe): sign in with JavaScript on, copy the session into a context with `javaScriptEnabled: false`
// and read the server HTML, which is exactly what a nurse sees before React hydrates. Deterministic: no network
// throttling. H1's «never hydrates» case runs with JavaScript on and the app's scripts blocked. Read only: nothing is
// written, so the order against the other specs does not matter. Synthetic local-only accounts from supabase/seed.sql.
const PASSWORD = "navora-local-only";
const NURSE = "pflege.test@navora.test";

async function signedInContextState(browser: Browser, email: string) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
  const state = await ctx.storageState();
  await ctx.close();
  return state;
}

async function serverHtmlPage(browser: Browser, email: string): Promise<Page> {
  const storageState = await signedInContextState(browser, email);
  const noJs = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false, storageState });
  return noJs.newPage();
}

type ControlFact = { tag: string; label: string; type: string; disabled: boolean };
type FormFact = { label: string; method: string; action: string | null };

/** Every form control in the page content (not the shell menu or tab bar); `:disabled` includes a disabled fieldset. */
async function contentControls(page: Page): Promise<ControlFact[]> {
  return page.locator('[data-testid="shell-content"]').locator("button, input, select, textarea").evaluateAll((els) =>
    els.map((el) => ({
      tag: el.tagName.toLowerCase(),
      label: (el.getAttribute("aria-label") ?? el.textContent ?? el.getAttribute("name") ?? "").replace(/\s+/g, " ").trim(),
      type: (el as HTMLInputElement).type ?? "",
      disabled: el.matches(":disabled"),
    })),
  );
}

async function contentForms(page: Page): Promise<FormFact[]> {
  return page.locator('[data-testid="shell-content"] form').evaluateAll((els) =>
    els.map((el) => ({
      label: el.getAttribute("aria-label") ?? "",
      method: (el as HTMLFormElement).method,
      action: el.getAttribute("action"),
    })),
  );
}

const ROUTES: { route: string; email: string; mustHave?: string }[] = [
  { route: "/team", email: NURSE },
  { route: "/field", email: NURSE, mustHave: "Beobachtung speichern" },
  { route: "/team/einsatzgebiet", email: "teamc.test@navora.test", mustHave: "Einsatzgebiet speichern" },
  { route: "/team/tagesplan", email: "teamh.test@navora.test" },
  { route: "/team/vorschlaege", email: "teame.test@navora.test", mustHave: "Bestätigen" },
];

test.describe("TEAM-HYDRATE: server HTML before hydration (JavaScript off)", () => {
  for (const { route, email, mustHave } of ROUTES) {
    test(`H2 / H3 ${route}: no form control is tappable and no form can submit its fields into the URL`, async ({ browser }) => {
      const page = await serverHtmlPage(browser, email);
      await page.goto(route);
      const controls = await contentControls(page);
      const forms = await contentForms(page);
      // The H3 list for the PR: every control and form of the route as the server HTML has it.
      console.log(`[team-hydrate] ${route} controls: ${JSON.stringify(controls)}`);
      console.log(`[team-hydrate] ${route} forms: ${JSON.stringify(forms)}`);
      expect(controls.length, "precondition: the page renders form controls").toBeGreaterThan(0);
      if (mustHave) {
        expect(controls.some((c) => c.label.startsWith(mustHave)), `precondition: «${mustHave}» is in the server HTML`).toBe(true);
      }
      expect(controls.filter((c) => !c.disabled), "CGR-342 / TEAM-1-F4: every control is disabled until hydration").toEqual([]);
      // A native submit can never use GET: either a client-function form (React's `javascript:` action, inert) or POST.
      const getForms = forms.filter((f) => f.method !== "post" && !(f.action ?? "").startsWith("javascript:"));
      expect(getForms, "H3 privacy (#2297): no form would put its fields into the URL").toEqual([]);
      await page.context().close();
    });
  }

  test("H3 /field: the observation cannot be typed or sent before hydration, and its form posts (never a GET with the text)", async ({ browser }) => {
    const page = await serverHtmlPage(browser, NURSE);
    await page.goto("/field");
    const save = page.getByRole("button", { name: "Beobachtung speichern" }).first();
    await expect(save, "precondition: an observation form is in the server HTML").toHaveCount(1);
    const form = save.locator("xpath=ancestor::form[1]");
    await expect(save).toBeDisabled();
    await expect(form.locator('textarea[name="content"]')).toBeDisabled();
    expect(await form.evaluate((f) => (f as HTMLFormElement).method)).toBe("post");
    await page.context().close();
  });

  test("H1 /team and /field: the «nicht bereit» line with a reload link is shown at once when JavaScript is off", async ({ browser }) => {
    const page = await serverHtmlPage(browser, NURSE);
    for (const route of ["/field", "/team"]) {
      await page.goto(route);
      const line = page.getByTestId("not-ready-noscript");
      await expect(line, `UXR-407 / CGR-343: ${route} says it is not ready`).toBeVisible();
      await expect(line).toContainText("Die Seite ist noch nicht bereit.");
      await expect(line.getByRole("link", { name: "Bitte neu laden" })).toHaveAttribute("href", route);
      // Never twice: the delayed copy is hidden while the noscript one shows.
      await expect(page.getByTestId("not-ready")).toBeHidden();
      // «Fall übernehmen», where an offer is listed, is not tappable either (all controls: see the H2 / H3 test).
      const take = page.getByRole("button", { name: "Fall übernehmen" });
      for (const b of await take.all()) await expect(b).toBeDisabled();
    }
    await page.context().close();
  });
});

test("H1 /team: when the scripts never arrive, the line appears after 8 s and the reload link reloads the page", async ({ browser }) => {
  test.setTimeout(90_000);
  const storageState = await signedInContextState(browser, NURSE);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, storageState });
  const page = await ctx.newPage();
  // Hydration never completes: every script chunk of the app is refused (JavaScript itself stays on).
  await page.route(/\/_next\/static\/.*\.js(\?.*)?$/, (route) => route.abort());
  const started = Date.now();
  await page.goto("/team", { waitUntil: "domcontentloaded" });
  const line = page.getByTestId("not-ready");
  await expect(line, "the line is in the DOM from the first byte").toHaveCount(1);
  await expect(line, "not visible before 8 s (no flash on a normal load)").toBeHidden();
  await expect(line).toBeVisible({ timeout: 20_000 });
  const shownAfter = (Date.now() - started) / 1000;
  console.log(`[team-hydrate] /team «nicht bereit» visible after ${shownAfter.toFixed(1)} s`);
  expect(shownAfter, "visible at 8 s, not earlier").toBeGreaterThanOrEqual(7.5);
  await expect(page.getByTestId("hydration-gate")).toHaveAttribute("data-hydrated", "false");
  // The plain link reloads the same address without JavaScript.
  const reload = page.waitForEvent("load");
  await line.getByRole("link", { name: "Bitte neu laden" }).click();
  await reload;
  expect(new URL(page.url()).pathname).toBe("/team");
  await ctx.close();
});

test("H1 / H5: after hydration the line is gone and the page controls are tappable (/team, /field)", async ({ browser }) => {
  const storageState = await signedInContextState(browser, NURSE);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, storageState });
  const page = await ctx.newPage();
  for (const route of ["/field", "/team"]) {
    await page.goto(route);
    const gate = page.getByTestId("hydration-gate");
    await expect(gate).toHaveAttribute("data-hydrated", "true");
    await expect(page.getByTestId("not-ready")).toHaveCount(0);
    await expect(page.getByTestId("not-ready-noscript")).toHaveCount(0);
    // The gate no longer disables anything: at least one control in the content is enabled.
    const enabled = await page.locator('[data-testid="shell-content"]').locator("button, input, select, textarea").evaluateAll(
      (els) => els.filter((el) => !el.matches(":disabled")).length,
    );
    expect(enabled, `${route}: controls are tappable after hydration`).toBeGreaterThan(0);
  }
  await ctx.close();
});
