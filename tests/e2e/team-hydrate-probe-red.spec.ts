import { expect, test, type Browser, type Page } from "@playwright/test";

// PROBE (do not merge): TEAM-HYDRATE (brief `docs/agents/briefs/TEAM-HYDRATE.md`, approved by `po` 2026-12-07 17:39),
// red reproductions for H1 and H2 and a measurement for H3, on recovery/main before the package starts (WORKING MODE 7:
// one red probe branch for the next package).
//
// Method: the page with JavaScript switched off. The server HTML is exactly what a nurse sees before React has
// hydrated (TEAM-1-F3: a tap in that window runs no handler and is never replayed), but without a slow-link timing
// window, so the result is deterministic and the test needs no network emulation. Sign-in happens with JavaScript on;
// the session cookies are then copied into a context with `javaScriptEnabled: false`. Read only: nothing is tapped and
// nothing is written, so the order against the other specs does not matter.
//
// Expected on recovery/main (9dbf9d4d): H1 red (no «nicht bereit» line), H2 red (write buttons enabled in the server
// HTML), H3 prints the inventory of forms and submit buttons in the server HTML (assertion red where a submit button
// of a client-function form is tappable: React renders such a form with a `javascript:` action that cannot work
// without JavaScript). Synthetic local-only accounts from supabase/seed.sql.
const PASSWORD = "navora-local-only";

async function serverHtmlPage(browser: Browser, email: string): Promise<Page> {
  const signInContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await signInContext.newPage();
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
  const storageState = await signInContext.storageState();
  await signInContext.close();
  const noJs = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false, storageState });
  return noJs.newPage();
}

type ButtonFact = { label: string; type: string; disabled: boolean; formAction: string | null };

/** Every button in the page content (not the shell menu or tab bar), as the server HTML has it. */
async function contentButtons(page: Page): Promise<ButtonFact[]> {
  return page.locator('[data-testid="shell-content"] button').evaluateAll((els) =>
    els.map((el) => {
      const b = el as HTMLButtonElement;
      return {
        label: (b.getAttribute("aria-label") ?? b.textContent ?? "").replace(/\s+/g, " ").trim(),
        type: b.type,
        disabled: b.disabled,
        formAction: b.form ? b.form.getAttribute("action") : null,
      };
    }),
  );
}

function report(route: string, facts: ButtonFact[]) {
  console.log(`[team-hydrate-probe] ${route}: ${JSON.stringify(facts)}`);
}

test.describe("TEAM-HYDRATE probe: server HTML before hydration (JavaScript off)", () => {
  test("H2 /team/einsatzgebiet: «Einsatzgebiet speichern» is not tappable before hydration", async ({ browser }) => {
    const page = await serverHtmlPage(browser, "teamc.test@navora.test");
    await page.goto("/team/einsatzgebiet");
    report("/team/einsatzgebiet", await contentButtons(page));
    const save = page.getByRole("button", { name: "Einsatzgebiet speichern" });
    await expect(save, "precondition: the save button is in the server HTML").toHaveCount(1);
    await expect(save, "CGR-342: a write button is disabled until hydration").toBeDisabled();
  });

  test("H2 /team/tagesplan: the team switch is not tappable before hydration", async ({ browser }) => {
    const page = await serverHtmlPage(browser, "teamh.test@navora.test");
    await page.goto("/team/tagesplan");
    const facts = await contentButtons(page);
    report("/team/tagesplan", facts);
    const sw = page.getByTestId("day-plan-switch");
    await expect(sw, "precondition: the switch is in the server HTML").toHaveCount(1);
    await expect(sw, "CGR-342: a write button is disabled until hydration").toBeDisabled();
    // H3 measurement: «Tag vorschlagen» (only when the team switch is on) submits a client-function form.
    const ask = page.getByRole("button", { name: "Tag vorschlagen" });
    if ((await ask.count()) > 0) {
      await expect(ask, "TEAM-1-F4 / H3: a client-function form cannot submit without JavaScript, so it is guarded").toBeDisabled();
    }
  });

  test("H2 /team/vorschlaege: the decision buttons of a suggestion are not tappable before hydration", async ({ browser }) => {
    const page = await serverHtmlPage(browser, "teame.test@navora.test");
    await page.goto("/team/vorschlaege");
    const facts = await contentButtons(page);
    report("/team/vorschlaege", facts);
    const writes = facts.filter((f) => /^(Bestätigen|Ablehnen|Als „.*“ bestätigen)$/.test(f.label));
    expect(writes.length, "precondition: at least one suggestion with decision buttons in the server HTML").toBeGreaterThan(0);
    expect(writes.filter((f) => !f.disabled), "CGR-342: every decision button is disabled until hydration").toEqual([]);
  });

  // H3 (TEAM-1-F4), found by the inventory of run 47951762340: on /field «Beobachtung speichern» is a submit button of a
  // form with an `onSubmit` handler and no `action`. Before hydration the handler does not exist, so the browser submits
  // natively: GET to the same page with the form fields in the query string. The typed observation is then lost AND
  // written into the URL (browser history; server and proxy request logs: UNKNOWN whether they keep the query). Here
  // with a synthetic marker text only. Red on recovery/main if the URL carries the text.
  test("H3 /field: a submit before hydration never puts the typed observation into the URL", async ({ browser }) => {
    const page = await serverHtmlPage(browser, "pflege.test@navora.test");
    await page.goto("/field");
    const save = page.getByRole("button", { name: "Beobachtung speichern" }).first();
    await expect(save, "precondition: an observation form is in the server HTML").toHaveCount(1);
    const form = save.locator("xpath=ancestor::form[1]");
    const marker = "SYNTHETIC-PROBE-OBSERVATION";
    await form.locator('textarea[name="content"]').fill(marker);
    const enabled = await save.isEnabled();
    console.log(`[team-hydrate-probe] /field «Beobachtung speichern» enabled before hydration: ${enabled}`);
    if (enabled) {
      await save.click();
      await page.waitForLoadState("domcontentloaded");
      console.log(`[team-hydrate-probe] /field URL after the submit before hydration: ${page.url().replace(/\?.*/, "?<query redacted in log>")}`);
      expect(page.url().includes(marker), "the typed observation is never written into the URL").toBe(false);
    }
    expect(enabled, "TEAM-1-F4 / H3: the submit button is disabled until hydration").toBe(false);
  });

  test("H1 /team and /field: a «nicht bereit» line is visible when the page never hydrates", async ({ browser }) => {
    const page = await serverHtmlPage(browser, "pflege.test@navora.test");
    for (const route of ["/field", "/team"]) {
      await page.goto(route);
      const facts = await contentButtons(page);
      report(route, facts);
      // H3 inventory: submit buttons of forms whose action cannot work without JavaScript.
      const deadSubmits = facts.filter((f) => f.type === "submit" && !f.disabled && (f.formAction ?? "").startsWith("javascript:"));
      console.log(`[team-hydrate-probe] ${route} tappable submit buttons of client-function forms: ${JSON.stringify(deadSubmits)}`);
      // Wording PROPOSED by `uxa` (brief H1); asserted loosely so the probe tests the state, not the final words.
      await expect.soft(page.getByText(/Seite ist noch nicht bereit/), `UXR-407 / CGR-343: ${route} says it is not ready`).toBeVisible();
    }
  });
});
