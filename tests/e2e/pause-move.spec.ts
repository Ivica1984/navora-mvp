import { expect, test, type Page } from "@playwright/test";
import { zurichDay } from "./support/durchgang-time";

// PAUSE-MOVE (CGR-386, CGR-385, AUT-403; contract docs/agents/briefs/PAUSE-MOVE.md; ADR-268), at 390 px: a visit can not be
// moved into the pause of its case, the form says why, and a longer stay gets a new end in one act.
// Synthetic local-only accounts from supabase/seed.sql. The spec removes its visit and resumes the case.
const PASSWORD = "navora-local-only";
const NURSE = "pflege.test@navora.test"; // registered nurse, Testteam Nord
const SLOT = { start: "04:10", end: "04:40" }; // no other spec uses it
const day = (n: number) => zurichDay(Date.now(), n);
const swiss = (iso: string) => iso.split("-").reverse().join(".");

const card08 = (page: Page) => page.getByRole("article", { name: /Fall Testfall 08/ });
const status = (page: Page) => card08(page).getByTestId("case-lifecycle");
const item = (page: Page) => card08(page).getByRole("list", { name: "Geplante Einsätze" }).getByRole("listitem").filter({ hasText: `${SLOT.start}–${SLOT.end}` });
const noSidewaysScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

async function signIn(page: Page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(NURSE);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL(/\/field$/);
}

async function moveTo(page: Page, to: string) {
  const form = item(page).getByRole("form", { name: "Einsatz verschieben" });
  if ((await form.count()) === 0) await item(page).getByRole("button", { name: "Verschieben" }).click();
  await form.getByLabel("Datum").fill(to);
  await form.getByLabel("Grund").fill("Synthetischer Grund");
  await form.getByRole("button", { name: "Verschieben" }).click();
}

test.afterAll(async ({ browser }) => {
  // A case that failed half-way must not leave Testfall 08 paused, or this visit behind, for the specs after this one.
  const page = await browser.newPage();
  await signIn(page);
  await page.goto("/team");
  await expect(status(page)).toBeVisible();
  const resume = status(page).getByRole("button", { name: "Fortsetzen" });
  if (await resume.count()) {
    await resume.click();
    await expect(status(page).getByRole("button", { name: "Pausieren" })).toBeVisible();
  }
  if (await item(page).count()) {
    await item(page).getByRole("button", { name: "Entfernen" }).click();
    const form = item(page).getByRole("form", { name: "Einsatz entfernen" });
    await form.getByLabel("Grund").fill("Testeinsatz entfernt");
    await form.getByRole("button", { name: "Entfernen" }).click();
    await expect(item(page)).toHaveCount(0);
  }
  await page.close();
});

test("a visit can not be moved into the pause; the form says why; a new end is one act (390 px)", async ({ page }) => {
  await signIn(page);
  await page.goto("/team");

  // A visit in nine days, then a pause with an expected end in three days: the visit stays planned.
  await card08(page).getByRole("button", { name: "Einsatz planen" }).click();
  const plan = card08(page).getByRole("form", { name: "Einsatz planen" });
  await plan.getByLabel("Datum").fill(day(9));
  await plan.getByLabel("Von").fill(SLOT.start);
  await plan.getByLabel("Bis").fill(SLOT.end);
  await plan.getByLabel("A", { exact: true }).fill("30");
  await plan.getByRole("button", { name: "Einsatz speichern" }).click();
  await expect(item(page)).toHaveCount(1);

  await expect(status(page).getByRole("button", { name: "Neues Ende" })).toHaveCount(0); // a case that runs has no pause
  await status(page).getByRole("button", { name: "Pausieren" }).click();
  const pause = status(page).getByRole("form", { name: "Fall pausieren" });
  await pause.locator("select[name=code]").selectOption("hospital_stay");
  await pause.getByLabel("Voraussichtliches Ende (optional)").fill(day(3));
  await pause.getByRole("button", { name: "Pausieren" }).click();
  await expect(status(page).getByTestId("case-paused")).toContainText(`bis voraussichtlich ${swiss(day(3))}`);

  // 1. A move to the last day of the pause is refused, with the end in the sentence; the visit has not moved.
  const error = item(page).getByTestId("command-error");
  await moveTo(page, day(3));
  await expect(error).toContainText(`voraussichtlich bis ${swiss(day(3))} pausiert`);
  await expect(item(page).getByRole("form", { name: "Einsatz verschieben" }).getByLabel("Datum")).toHaveValue(day(3)); // her entries stay
  await noSidewaysScroll(page);
  await page.goto(`/field?datum=${day(9)}`);
  const visit = page.getByRole("article", { name: new RegExp(`${SLOT.start} – ${SLOT.end}, Testfall 08`) });
  await expect(visit).toBeVisible();

  // 2. «Heute machen» on her phone during the pause: the same answer.
  await visit.getByRole("button", { name: "Heute machen" }).click();
  const today = visit.getByTestId("move-to-today-form");
  await today.getByLabel("Von").fill("23:10");
  await today.getByLabel("Bis").fill("23:40");
  await today.getByLabel("Grund der Verschiebung").fill("Synthetischer Grund");
  await today.getByRole("button", { name: "Auf heute verschieben" }).click();
  await expect(visit.getByTestId("move-to-today-error")).toContainText("Nicht verschoben: Der Fall ist voraussichtlich bis");
  // PAUSE-MOVE-F1 (UXR-468): this form has no day field, so it does not ask for a later day.
  await expect(visit.getByTestId("move-to-today-error")).toContainText("Der Einsatz bleibt am geplanten Tag.");
  await expect(visit.getByTestId("move-to-today-error")).not.toContainText("späteren Tag");
  await noSidewaysScroll(page);

  // 3. The stay lasts longer: the same end is refused, a later one is stored in one act and suspends the visit.
  await page.goto("/team");
  const open = status(page).getByRole("button", { name: "Neues Ende" });
  expect((await open.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await open.click();
  const extend = status(page).getByRole("form", { name: "Neues Ende der Pause" });
  const end = extend.getByLabel("Neues voraussichtliches Ende");
  const save = extend.getByRole("button", { name: "Ende speichern" });
  for (const control of [end, save]) expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await noSidewaysScroll(page);
  await end.fill(day(3));
  await save.click();
  await expect(status(page).getByTestId("command-error")).toContainText("muss nach dem bisherigen liegen");
  // PAUSE-MOVE-F1 (UXR-470): her entry stays, and «Abbrechen» takes the red sentence away. The form opens empty again.
  await expect(end).toHaveValue(day(3));
  await noSidewaysScroll(page);
  await extend.getByRole("button", { name: "Abbrechen" }).click();
  await expect(status(page).getByTestId("command-error")).toHaveCount(0);
  await open.click();
  await expect(end).toHaveValue("");
  await end.fill(day(9));
  await save.click();
  await expect(status(page).getByTestId("case-paused")).toContainText(`bis voraussichtlich ${swiss(day(9))}`);
  await expect(status(page).getByTestId("case-paused")).toContainText("Spitalaufenthalt");
  await page.goto(`/field?datum=${day(9)}`);
  await expect(visit.getByTestId("visit-status")).toHaveText(/^pausiert · Spital/);

  // 4. Moved to the day after the new end, the visit counts as planned again.
  await page.goto("/team");
  await moveTo(page, day(10));
  await expect(item(page).getByRole("form", { name: "Einsatz verschieben" })).toHaveCount(0);
  await page.goto(`/field?datum=${day(10)}`);
  await expect(visit.getByTestId("visit-status")).not.toHaveText(/pausiert/);
  await expect(visit.getByRole("button", { name: "Heute machen" })).toBeVisible();

  // 5. «Fortsetzen» ends the pause as before.
  await page.goto("/team");
  await status(page).getByRole("button", { name: "Fortsetzen" }).click();
  await expect(status(page).getByTestId("case-paused")).toHaveCount(0);
});
