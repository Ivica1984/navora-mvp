import { expect, test, type Locator, type Page } from "@playwright/test";
import { zurichDay } from "./support/durchgang-time";
import { ABSENCE_KINDS, absenceKindLabel, addDays, messageText, weekStart } from "@/features/home-plan/rules";
import { openPersonEdit, openShift, shiftCell } from "./support/heim-views";

// HEIM-ACL e2e (founder decision FE-148, brief docs/agents/briefs/HEIM-ACL.md): «die Stationsleitung soll nur ihre
// eigene Station sehen dürfen, mit Passwort einloggen, und genau das gleiche gilt für die Mitarbeitenden und die
// Heimleitung». Synthetic local-only accounts from supabase/seed.sql:
//   kundebs.test           lead of «Testheim Rhein (synthetisch)»: gives and withdraws the station accesses;
//   stationsleitung.test   «Stationsleitung · Rhein 2»: sees only Rhein 2, assigns and records absences there;
//   stationsleitung2.test  «Stationsleitung · Rhein 1»: sees only Rhein 1;
//   mitarbeit.test         «Mitarbeitende · Rhein 2»: sees only Rhein 2, changes nothing, absences only «abwesend».
// The example has Rhein 1 (Eva Fiktiv, Felix Demo, Hugo Platz) and Rhein 2 (Anna Muster, Ben Beispiel, …).
// Besides what a person sees, the HTML the server sends is checked (criterion 5), and one command is forged in the
// browser (the hidden station of an assign form set to Rhein 1): the database refuses it (criterion 3). The full
// function × role matrix is pgTAP 203/204. At 390 × 844 and at 1440 px.
const PASSWORD = "navora-local-only";
const LEAD = "kundebs.test@navora.test";
const LEAD_A = "stationsleitung.test@navora.test";
const LEAD_B = "stationsleitung2.test@navora.test";
const STAFF = "mitarbeit.test@navora.test";

async function signIn(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

async function noSidewaysScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

// HEIM-VIEWS: the opened shift (`openShift` opens it; a write returns to it).
function cell(page: Page, date: string, station: string, shift: string): Locator {
  return shiftCell(page, date, station, shift);
}

/** The HTML the server sends for one address, read with this browser's session (criterion 5: no other station's data). */
async function served(page: Page, url: string): Promise<string> {
  const res = await page.request.get(url);
  expect(res.status()).toBe(200);
  return res.text();
}

async function ensureExample(page: Page) {
  await page.goto("/heim");
  await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
  if (await page.getByTestId("heim-empty").isVisible()) {
    await page.getByTestId("heim-load-example").click();
    await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
  }
}

async function grant(page: Page, email: string, role: string, station: string) {
  await page.goto("/heim?ansicht=einstellungen");
  const form = page.getByTestId("heim-access-form");
  await form.getByTestId("heim-access-email").fill(email);
  await form.getByTestId("heim-access-role").selectOption({ label: role });
  await form.getByTestId("heim-access-station").selectOption({ label: station });
  await form.getByTestId("heim-access-grant").click();
  await expect(page.getByTestId("heim-message")).toHaveText(messageText("access_granted")!.text);
  await expect(page.getByTestId("heim-access-member").filter({ hasText: email })).toContainText(`${role} · Station ${station}`);
}

async function revoke(page: Page, email: string) {
  await page.goto("/heim?ansicht=einstellungen");
  await page.getByTestId("heim-access-member").filter({ hasText: email }).getByTestId("heim-access-revoke").click();
  await expect(page.getByTestId("heim-message")).toHaveText(messageText("access_revoked")!.text);
  await expect(page.getByTestId("heim-access-member").filter({ hasText: email })).toHaveCount(0);
}

async function onlyStation(page: Page, station: string) {
  await expect(page.locator('[data-testid="heim-week-cell"]').first()).toBeVisible();
  await expect(page.locator(`[data-testid="heim-week-cell"]:not([data-station="${station}"])`)).toHaveCount(0);
  // HEIM-VIEWS: the station switch offers only her station (HEIM-VIEWS-F2: one choice in the station select).
  await expect(page.getByTestId("heim-station-select").locator("option")).toHaveCount(1);
  await expect(page.getByTestId("heim-station-select").locator("option")).toHaveText([station]);
}

for (const width of [390, 1440]) {
  test(`HEIM-ACL at ${width} px: lead gives accesses; each station role sees only her station; a forged command is refused; withdrawal ends it`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width, height: 900 });
    // Five and six weeks ahead: no example rows; other home-plan tests may hold rows there, so only named rows count.
    const monday = weekStart(addDays(zurichDay(), width === 390 ? 35 : 42));
    const wed = addDays(monday, 2);
    const thu = addDays(monday, 3);
    const week = `/heim?ansicht=woche&datum=${wed}`;

    // 1. The home lead sees every station and gives the three accesses.
    await signIn(page, LEAD);
    await ensureExample(page);
    await expect(page.getByTestId("heim-scope")).toHaveText("Heimleitung · alle Stationen");
    await expect(page.getByRole("navigation", { name: "Ansicht" }).getByRole("link", { name: "Einstellungen" })).toHaveCount(1);
    await grant(page, LEAD_A, "Stationsleitung", "Rhein 2");
    await grant(page, STAFF, "Mitarbeitende", "Rhein 2");
    await grant(page, LEAD_B, "Stationsleitung", "Rhein 1");
    const rhein1 = await page.getByTestId("heim-access-station").locator("option", { hasText: "Rhein 1" }).getAttribute("value");
    expect(rhein1).toMatch(/^[0-9a-f-]{36}$/);
    await noSidewaysScroll(page);

    // 2. Station lead of Rhein 2: own login, lands on her plan, sees only Rhein 2, assigns there.
    await signIn(page, LEAD_A);
    await expect(page).toHaveURL(/\/heim/);
    await expect(page.getByTestId("heim-scope")).toHaveText("Stationsleitung · Station Rhein 2");
    // The plan's own view menu (the app shell has an account item «Einstellungen» for everyone).
    await expect(page.getByRole("navigation", { name: "Ansicht" }).getByRole("link", { name: "Einstellungen" })).toHaveCount(0);
    await page.goto(week);
    await onlyStation(page, "Rhein 2");
    const html = await served(page, week);
    expect(html).not.toContain("Rhein 1");
    expect(html).not.toContain("Eva Fiktiv");
    const c = await openShift(page, wed, "Rhein 2", "F");
    await expect(c.getByTestId("heim-assign-select").locator("option", { hasText: "Eva Fiktiv" })).toHaveCount(0);
    await c.getByTestId("heim-assign-select").selectOption({ label: "Anna Muster (HF)" });
    await c.getByTestId("heim-assign").click();
    await expect(page.getByTestId("heim-message")).toHaveText("Eingeteilt.");
    await expect(cell(page, wed, "Rhein 2", "F").getByTestId("heim-assigned").filter({ hasText: "Anna Muster" })).toHaveCount(1);
    // A forged command: the same assign form, its hidden station set to Rhein 1 in the browser. The database refuses.
    await openShift(page, thu, "Rhein 2", "F");
    const forged = cell(page, thu, "Rhein 2", "F").locator("form").filter({ has: page.getByTestId("heim-assign") });
    await forged.getByTestId("heim-assign-select").selectOption({ label: "Ben Beispiel (FaGe)" });
    await forged.locator('input[name="station"]').evaluate((el, id) => { (el as HTMLInputElement).value = id as string; }, rhein1);
    await forged.getByTestId("heim-assign").click();
    await expect(page.getByTestId("heim-message")).toHaveText(messageText("rejected")!.text);
    await expect(cell(page, thu, "Rhein 2", "F").getByTestId("heim-assigned").filter({ hasText: "Ben Beispiel" })).toHaveCount(0);
    await noSidewaysScroll(page);
    // Her staff list: Rhein 2 only, no «add person»; she records a vacation for Ben (shown to staff only as «abwesend»).
    await page.goto(`/heim?ansicht=personal&datum=${thu}`);
    await expect(page.getByTestId("heim-staff-link").filter({ hasText: "Eva Fiktiv" })).toHaveCount(0);
    await expect(page.getByTestId("heim-add-staff")).toHaveCount(0);
    await page.getByTestId("heim-staff-link").filter({ hasText: "Ben Beispiel" }).click();
    await openPersonEdit(page);
    const absence = page.getByTestId("heim-absence-form");
    await absence.locator('input[name="from"]').fill(thu);
    await absence.locator('input[name="to"]').fill(thu);
    await absence.getByTestId("heim-absence-kind").selectOption({ label: "Ferien" });
    await absence.getByRole("button", { name: "Abwesenheit erfassen" }).click();
    await expect(page.getByTestId("heim-message")).toHaveText("Abwesenheit erfasst. Betroffene Dienste zeigen jetzt die Lücke.");
    // The settings by address show the week, not the settings.
    await page.goto("/heim?ansicht=einstellungen");
    await expect(page.getByTestId("heim-access")).toHaveCount(0);

    // 3. Staff member of Rhein 2: own login, only Rhein 2, no form, the vacation only as «abwesend».
    await signIn(page, STAFF);
    await expect(page).toHaveURL(/\/heim/);
    await expect(page.getByTestId("heim-scope")).toHaveText("Mitarbeitende · Station Rhein 2");
    await page.goto(week);
    await onlyStation(page, "Rhein 2");
    // HEIM-VIEWS: she may open a shift; the opened shift has no form that would write.
    await openShift(page, wed, "Rhein 2", "F");
    await expect(cell(page, wed, "Rhein 2", "F").getByTestId("heim-assigned").filter({ hasText: "Anna Muster" })).toHaveCount(1);
    await expect(page.getByTestId("heim-assign")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /entfernen/ })).toHaveCount(0);
    await expect(page.getByTestId("heim-shift-panel").locator("form")).toHaveCount(0);
    expect(await served(page, week)).not.toContain("Rhein 1");
    await page.goto(`/heim?ansicht=personal&datum=${thu}`);
    const benHref = await page.getByTestId("heim-staff-link").filter({ hasText: "Ben Beispiel" }).first().getAttribute("href");
    const benId = new URL(benHref ?? "", "http://x").searchParams.get("person");
    expect(benId).toMatch(/^[0-9a-f-]{36}$/);
    await page.getByTestId("heim-staff-link").filter({ hasText: "Ben Beispiel" }).click();
    await expect(page.locator(`[data-testid="heim-person-day"][data-date="${thu}"]`)).toContainText("abwesend");
    await expect(page.getByTestId("heim-absence-form")).toHaveCount(0);
    await expect(page.getByTestId("heim-person-edit")).toHaveCount(0);
    await expect(page.locator("#heim-staff-planning")).toHaveCount(0);
    expect(await served(page, page.url())).not.toContain("Ferien");
    await noSidewaysScroll(page);
    // HEIM-VIEWS-F2 criterion 9 (HEIM-VIEWS-F-lca2), e2e 1 of 2: the A4 print the server sends to a staff member names
    // Ben's vacation only as «abwesend», never its kind.
    const print = `/heim/druck?person=${benId}&datum=${thu}`;
    const printed = await served(page, print);
    expect(printed).toContain("Ben Beispiel");
    expect(printed).toContain("abwesend");
    for (const kind of ABSENCE_KINDS.filter((k) => k !== "absent")) {
      expect(printed).not.toContain(absenceKindLabel(kind));
      expect(printed).not.toContain(`"${kind}"`);
    }
    await page.goto(print);
    await expect(page.locator(`[data-testid="heim-print-row"][data-date="${thu}"]`)).toContainText("abwesend");

    // 4. Station lead of Rhein 1 sees only Rhein 1, nothing of Rhein 2.
    await signIn(page, LEAD_B);
    await expect(page.getByTestId("heim-scope")).toHaveText("Stationsleitung · Station Rhein 1");
    await page.goto(week);
    await onlyStation(page, "Rhein 1");
    const htmlB = await served(page, week);
    expect(htmlB).not.toContain("Rhein 2");
    expect(htmlB).not.toContain("Anna Muster");
    // HEIM-VIEWS-F2 criterion 9 (HEIM-VIEWS-F-lca2), e2e 2 of 2: a forged `person` of another station (Ben, Rhein 2) in
    // the print address gives «nicht gedruckt», and the HTML sent carries nothing of him.
    await page.goto(`/heim/druck?person=${benId}&datum=${thu}`);
    await expect(page.getByTestId("heim-print-none")).toBeVisible();
    await expect(page.getByTestId("heim-print-table")).toHaveCount(0);
    const forgedPrint = await served(page, `/heim/druck?person=${benId}&datum=${thu}`);
    expect(forgedPrint).not.toContain("Ben Beispiel");
    expect(forgedPrint).not.toContain("Rhein 2");

    // 5. Clean the week, then the lead withdraws every access; the staff member sees no home any more.
    await signIn(page, LEAD_A);
    await openShift(page, wed, "Rhein 2", "F");
    await cell(page, wed, "Rhein 2", "F").getByRole("button", { name: "Anna Muster entfernen" }).click();
    await expect(page.getByTestId("heim-message")).toHaveText("Aus dem Dienst entfernt.");
    await page.goto(`/heim?ansicht=personal&datum=${thu}`);
    await page.getByTestId("heim-staff-link").filter({ hasText: "Ben Beispiel" }).click();
    await openPersonEdit(page);
    await page.getByTestId("heim-absences").getByRole("button", { name: "entfernen" }).first().click();
    await expect(page.getByTestId("heim-message")).toHaveText("Abwesenheit entfernt.");
    await signIn(page, LEAD);
    await revoke(page, STAFF);
    await revoke(page, LEAD_A);
    await revoke(page, LEAD_B);
    await signIn(page, STAFF);
    await page.goto("/heim");
    await expect(page.getByTestId("heim-no-institution")).toBeVisible();
    await expect(page.locator('[data-testid="heim-cell"], [data-testid="heim-week-cell"]')).toHaveCount(0);
  });
}
