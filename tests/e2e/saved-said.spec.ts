import { expect, test, type Locator, type Page, type Request, type Route } from "@playwright/test";
import { zurichDay } from "./support/durchgang-time";

// SAVED-SAID (brief docs/agents/briefs/SAVED-SAID.md; UXR-475 to UXR-478, CGR-396; ADR-282). Red first: every case below
// showed a fault of recovery/main on /team (probe #2860). Words are PROPOSED (`cra` confirms, `uxa` decides form).
// Synthetic local accounts from supabase/seed.sql. The spec owns the slots 00:40 to 02:15 on Testfall 08 on day +11 (inside
// the 14-day bound of `team_client_overlaps`) and day +17 (no other spec uses them; a save on day +23 did not show in CI run 50564933565, cause not read) and removes its visits in afterAll.
const PASSWORD = "navora-local-only";
const NURSE = "pflege.test@navora.test"; // registered nurse, Testteam Nord
const ASSIST = "assist.test@navora.test"; // care assistant, Testteam Nord
const DAY = zurichDay(Date.now(), 11);
const LATER = zurichDay(Date.now(), 17);
const FIRST = { from: "00:40", to: "01:05" };
const SECOND = { from: "00:50", to: "01:15" }; // overlaps FIRST, same client
const THIRD = { from: "01:20", to: "01:45" };
const OWN = /00:40–01:05|00:50–01:15|01:20–01:45|01:50–02:15/;
const HELD_MS = 8_000;

const card = (page: Page) => page.getByRole("article", { name: /Fall Testfall 08/ });
const planForm = (page: Page) => card(page).getByRole("form", { name: "Einsatz planen" });
const items = (page: Page, times: string | RegExp) =>
  // By the visit's own time (SAVED-SAID: a visit's overlap line may name the times of another visit).
  card(page).getByRole("list", { name: "Geplante Einsätze" }).getByRole("listitem")
    .filter({ has: page.getByTestId("planned-visit-time").filter({ hasText: times }) });

const isSave = (r: Request) => r.method() === "POST" && (r.postData() ?? "").includes("idempotencyKey");
/** The overlap check of a form: it names a slot and, unlike a save, carries no key. */
const isCheck = (r: Request) => {
  const body = r.method() === "POST" ? r.postData() ?? "" : "";
  return body.includes('"start"') && !body.includes("idempotencyKey");
};

/** Every request of this kind waits `ms` before it goes on. */
async function hold(page: Page, kind: (r: Request) => boolean, ms: number) {
  await page.route("**/*", async (route: Route) => {
    if (!kind(route.request())) return route.fallback();
    await new Promise((resolve) => setTimeout(resolve, ms));
    await route.continue().catch(() => undefined);
  });
}

async function signIn(page: Page, width = 390, email = NURSE) {
  await page.setViewportSize({ width, height: 844 });
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
  await page.goto("/team");
  await expect(card(page)).toBeVisible();
}

/** `read`: wait until the form's overlap check answered for these times (B0-3 part 3); false where the check is held on purpose. */
async function fillPlan(page: Page, day: string, slot: { from: string; to: string }, read = true): Promise<Locator> {
  await card(page).getByRole("button", { name: "Einsatz planen" }).click();
  const form = planForm(page);
  await form.getByLabel("Datum").fill(day);
  await form.getByLabel("Von").fill(slot.from);
  await form.getByLabel("Bis").fill(slot.to);
  await form.getByLabel("A", { exact: true }).fill("25");
  if (read) await expect(form.getByTestId("overlap-note")).toHaveAttribute("data-read", "yes");
  return form;
}

async function plan(page: Page, day: string, slot: { from: string; to: string }) {
  const form = await fillPlan(page, day, slot);
  await form.getByRole("button", { name: "Einsatz speichern" }).click();
  await expect(items(page, `${slot.from}–${slot.to}`)).toHaveCount(1);
  await expect(card(page).getByTestId("write-committed")).toHaveCount(0); // the new render has landed
}

test.afterAll(async ({ browser }) => {
  const page = await browser.newPage();
  await signIn(page);
  for (let left = await items(page, OWN).count(); left > 0; left -= 1) {
    const item = items(page, OWN).first();
    await item.getByRole("button", { name: "Entfernen" }).click();
    const form = item.getByRole("form", { name: "Einsatz entfernen" });
    await form.getByLabel("Grund").fill("Testeinsatz entfernt");
    await form.getByRole("button", { name: "Entfernen" }).click();
    await expect(items(page, OWN)).toHaveCount(left - 1);
  }
  await page.close();
});

// Not `serial`: a red case must not skip the next ones (the probe shows each fault). The file runs in order (workers 1).

test("UXR-475: after a save with an overlap she reads that her visit is saved, with day and time, then the overlap", async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page);
  await plan(page, DAY, FIRST);
  // The form's own check is held, so the form does not show the overlap; the server states it after the save (VIS2-5).
  await hold(page, isCheck, 60_000);
  const form = await fillPlan(page, DAY, SECOND, false);
  // On purpose before the check answered (it is held): the form shows no overlap, the server names it after the save.
  await expect(form.getByTestId("overlap-note")).toHaveAttribute("data-read", "no");
  const save = form.getByRole("button", { name: "Einsatz speichern" });
  await save.click();
  await expect(items(page, `${SECOND.from}–${SECOND.to}`)).toHaveCount(1);
  await expect(card(page).getByTestId("write-committed")).toHaveCount(0); // the committed line has gone
  await expect(card(page).getByText(/bereits ein Einsatz geplant/)).toBeVisible(); // existing overlap sentence (control)
  // Red on recovery/main: nothing near her says that her visit was saved.
  await expect(card(page).getByTestId("saved-sentence")).toHaveCount(1);
  const saved = card(page).getByRole("status").filter({ hasText: /Einsatz gespeichert: .*00:50–01:15\./ });
  await expect(saved).toBeVisible();
  await expect(saved).toContainText(/bereits ein Einsatz geplant/); // one region, saved first, then the overlap
  await expect(saved).toBeInViewport();
  const text = (await saved.textContent()) ?? "";
  expect(text.indexOf("Einsatz gespeichert")).toBeLessThan(text.indexOf("bereits ein Einsatz geplant"));
  await expect(items(page, `${SECOND.from}–${SECOND.to}`)).toHaveCount(1); // no second save
});

test("UXR-475 (PO E2): without an overlap the same saved sentence stands (1440 px)", async ({ page }) => {
  await signIn(page, 1440);
  await plan(page, LATER, { from: "01:50", to: "02:15" });
  // Every card has its own (empty) region; the one with a sentence is the plan form's.
  const saved = card(page).getByTestId("saved-after-save").filter({ has: page.getByTestId("saved-sentence") });
  await expect(saved).toHaveText(/^Einsatz gespeichert: am .*01:50–02:15\.$/);
  await expect(saved.getByTestId("overlap-after-save")).toHaveCount(0);
  // It stays after the new render; opening the form again clears it.
  await card(page).getByRole("button", { name: "Einsatz planen" }).click();
  await expect(card(page).getByTestId("saved-sentence")).toHaveCount(0);
  await planForm(page).getByRole("button", { name: "Abbrechen" }).click();
});

test("CGR-396: after a reload the planned visit still says that it overlaps another visit of the same client", async ({ page }) => {
  await signIn(page);
  // Red on recovery/main: the overlap of the client lives only in the open page; /team reads the person's overlap only.
  await expect(items(page, `${SECOND.from}–${SECOND.to}`)).toContainText(/Überschneidet sich mit einem anderen Einsatz bei dieser Person/);
  await expect(items(page, `${SECOND.from}–${SECOND.to}`).getByTestId("client-overlap"))
    .toHaveText(`Überschneidet sich mit einem anderen Einsatz bei dieser Person (${FIRST.from}–${FIRST.to}).`);
  await expect(items(page, `${SECOND.from}–${SECOND.to}`)).not.toContainText(/Testteam/); // never names the other team
});

test("CGR-396: a second member of the team sees the same line", async ({ page }) => {
  await signIn(page, 390, ASSIST);
  await expect(items(page, `${SECOND.from}–${SECOND.to}`).getByTestId("client-overlap"))
    .toHaveText(`Überschneidet sich mit einem anderen Einsatz bei dieser Person (${FIRST.from}–${FIRST.to}).`);
});

test("UXR-477: «Abbrechen» of the plan form does nothing while the save runs", async ({ page }) => {
  test.setTimeout(60_000);
  await signIn(page);
  await hold(page, isSave, HELD_MS);
  const form = await fillPlan(page, LATER, THIRD);
  await form.getByRole("button", { name: "Einsatz speichern" }).click();
  await expect(form.getByRole("button", { name: "Wird gespeichert …" })).toBeVisible();
  const cancel = form.getByRole("button", { name: "Abbrechen" });
  // Red on recovery/main: «Abbrechen» is active; the form closes while the request still runs.
  await expect(cancel).toHaveAttribute("aria-disabled", "true");
  await cancel.click({ force: true });
  await expect(form).toBeVisible();
  await expect(items(page, `${THIRD.from}–${THIRD.to}`)).toHaveCount(1, { timeout: HELD_MS + 15_000 });
});

test("UXR-477, UXR-478: the move form says «Wird gespeichert …» and «Abbrechen» does nothing while the move runs", async ({ page }) => {
  test.setTimeout(60_000);
  await signIn(page);
  const item = items(page, `${THIRD.from}–${THIRD.to}`);
  await item.getByRole("button", { name: "Verschieben" }).click();
  const form = item.getByRole("form", { name: "Einsatz verschieben" });
  await form.getByLabel("Datum").fill(DAY);
  await form.getByLabel("Grund").fill("Probe SAVED-SAID");
  await hold(page, isSave, HELD_MS);
  await form.getByRole("button", { name: "Verschieben" }).click();
  // Red on recovery/main: the button keeps «Verschieben» and only turns grey.
  await expect(form.getByRole("button", { name: "Wird gespeichert …" })).toBeVisible();
  await expect(form.getByRole("button", { name: "Abbrechen" })).toHaveAttribute("aria-disabled", "true");
});

test("UXR-476: after «Verschieben» to a later day the moved card is in view and the focus is on its saved sentence (320 px)", async ({ page }) => {
  test.setTimeout(60_000);
  await signIn(page, 320);
  await page.addStyleTag({ content: "* { overflow-anchor: none !important; }" });
  const item = items(page, `${FIRST.from}–${FIRST.to}`);
  await item.getByRole("button", { name: "Verschieben" }).click();
  const form = item.getByRole("form", { name: "Einsatz verschieben" });
  await form.getByLabel("Datum").fill(LATER);
  await form.getByLabel("Grund").fill("Probe SAVED-SAID");
  await form.getByRole("button", { name: "Verschieben" }).click();
  await expect(card(page).getByTestId("write-committed")).toHaveCount(0);
  // Red on recovery/main: no saved sentence, and the focus falls to <body>.
  const focused = page.locator(":focus");
  await expect(focused).toHaveText(/Einsatz verschoben auf .*00:40–01:05\./);
  await expect(focused).toBeInViewport();
});
