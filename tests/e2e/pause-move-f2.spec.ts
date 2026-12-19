import { expect, test, type Page } from "@playwright/test";
import { zurichDay } from "./support/durchgang-time";

// PAUSE-MOVE-F2 (UXR-473; brief docs/agents/briefs/PAUSE-MOVE-F2.md; ADR-281), at 390 px and 1440 px: after a refusal the forms
// «Fall pausieren» and «Fall abschliessen» keep reason, date and note; they open empty again. No case state changes here: every
// submit is refused (a missing note, or an end in the past refused by the server). Synthetic local-only accounts (seed.sql).
const PASSWORD = "navora-local-only";
const NURSE = "pflege.test@navora.test"; // registered nurse, Testteam Nord
const day = (n: number) => zurichDay(Date.now(), n);

const status = (page: Page) => page.getByRole("article", { name: /Fall Testfall 08/ }).getByTestId("case-lifecycle");
const noSidewaysScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

async function signIn(page: Page, width: number) {
  await page.setViewportSize({ width, height: 844 });
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(NURSE);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL(/\/field$/);
}

test.afterAll(async ({ browser }) => {
  // Should a refusal ever not come, Testfall 08 must not stay paused for the specs after this one.
  const page = await browser.newPage();
  await signIn(page, 390);
  await page.goto("/team");
  await expect(status(page)).toBeVisible();
  const resume = status(page).getByRole("button", { name: "Fortsetzen" });
  if (await resume.count()) {
    await resume.click();
    await expect(status(page).getByRole("button", { name: "Pausieren" })).toBeVisible();
  }
  await page.close();
});

for (const width of [390, 1440]) {
  test(`refused pause and closing keep her entries; the forms open empty again (${width} px)`, async ({ page }) => {
    await signIn(page, width);
    await page.goto("/team");
    await expect(status(page).getByRole("button", { name: "Pausieren" })).toBeVisible();

    // «Fall pausieren»: «Anderer Grund» without a note is refused in the form.
    await status(page).getByRole("button", { name: "Pausieren" }).click();
    const pause = status(page).getByRole("form", { name: "Fall pausieren" });
    await pause.getByRole("combobox", { name: /^Grund/ }).selectOption("other");
    await pause.getByLabel("Voraussichtliches Ende (optional)").fill(day(5));
    await pause.getByRole("button", { name: "Pausieren" }).click();
    await expect(status(page).getByTestId("command-error")).toContainText("Anderer Grund");
    await expect(pause.getByRole("combobox", { name: /^Grund/ })).toHaveValue("other");
    await expect(pause.getByLabel("Voraussichtliches Ende (optional)")).toHaveValue(day(5));

    // A refusal of the server (an end in the past) keeps reason, date and note too.
    await pause.getByRole("combobox", { name: /^Grund/ }).selectOption("hospital_stay");
    await pause.getByLabel("Voraussichtliches Ende (optional)").fill(day(-1));
    await pause.getByLabel("Notiz (bei «Anderer Grund» nötig)").fill("Synthetische Notiz");
    await pause.getByRole("button", { name: "Pausieren" }).click();
    await expect(status(page).getByTestId("command-error")).toBeVisible();
    await expect(status(page).getByTestId("case-paused")).toHaveCount(0);
    await expect(pause.getByRole("combobox", { name: /^Grund/ })).toHaveValue("hospital_stay");
    await expect(pause.getByLabel("Voraussichtliches Ende (optional)")).toHaveValue(day(-1));
    await expect(pause.getByLabel("Notiz (bei «Anderer Grund» nötig)")).toHaveValue("Synthetische Notiz");
    await noSidewaysScroll(page);
    await pause.getByRole("button", { name: "Abbrechen" }).click();
    await status(page).getByRole("button", { name: "Pausieren" }).click();
    await expect(pause.getByRole("combobox", { name: /^Grund/ })).toHaveValue("");
    await expect(pause.getByLabel("Voraussichtliches Ende (optional)")).toHaveValue("");
    await expect(pause.getByLabel("Notiz (bei «Anderer Grund» nötig)")).toHaveValue("");
    await pause.getByRole("button", { name: "Abbrechen" }).click();

    // «Fall abschliessen»: «Anderer Grund» with a note too short is refused; reason and note stay.
    await status(page).getByRole("button", { name: "Fall abschliessen" }).click();
    const close = status(page).getByRole("form", { name: "Fall abschliessen" });
    await close.getByRole("combobox", { name: /^Grund/ }).selectOption("other");
    await close.getByLabel("Notiz (bei «Anderer Grund» nötig)").fill("ab");
    await close.getByRole("button", { name: "Abschliessen" }).click();
    await expect(status(page).getByTestId("command-error")).toContainText("Anderer Grund");
    await expect(close.getByRole("combobox", { name: /^Grund/ })).toHaveValue("other");
    await expect(close.getByLabel("Notiz (bei «Anderer Grund» nötig)")).toHaveValue("ab");
    await noSidewaysScroll(page);
    await close.getByRole("button", { name: "Abbrechen" }).click();
    await status(page).getByRole("button", { name: "Fall abschliessen" }).click();
    await expect(close.getByRole("combobox", { name: /^Grund/ })).toHaveValue("");
    await expect(close.getByLabel("Notiz (bei «Anderer Grund» nötig)")).toHaveValue("");
    await close.getByRole("button", { name: "Abbrechen" }).click();
    await expect(status(page).getByRole("button", { name: "Pausieren" })).toBeVisible();
  });
}

// UXR-473, «no sideways scroll at 320 px» (brief, acceptance): both forms open and fit the narrowest width. Only the forms are
// measured: the rest of /team at 320 px belongs to TEAM-WIDTH-390-F2 (UXR-471, UXR-472), outside this package.
test("at 320 px «Fall pausieren» and «Fall abschliessen» fit the width", async ({ page }) => {
  await signIn(page, 320);
  await page.goto("/team");
  await expect(status(page).getByRole("button", { name: "Pausieren" })).toBeVisible();
  for (const [button, name] of [["Pausieren", "Fall pausieren"], ["Fall abschliessen", "Fall abschliessen"]] as const) {
    await status(page).getByRole("button", { name: button }).click();
    const form = status(page).getByRole("form", { name });
    await expect(form).toBeVisible();
    const overflow = await form.evaluate((f) => {
      const parts = [f, ...Array.from(f.querySelectorAll("select, input, button, p, label"))];
      return parts
        .map((el) => ({ tag: el.tagName, r: el.getBoundingClientRect(), inner: el.scrollWidth - el.clientWidth }))
        .filter(({ r, inner }) => r.left < 0 || r.right > window.innerWidth || inner > 0)
        .map(({ tag, r, inner }) => `${tag} ${Math.round(r.left)}–${Math.round(r.right)} (+${inner})`);
    });
    expect(overflow, `${name}: nothing wider than 320 px`).toEqual([]);
    await form.getByRole("button", { name: "Abbrechen" }).click();
  }
});
