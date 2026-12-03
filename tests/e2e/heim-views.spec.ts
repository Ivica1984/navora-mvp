import { expect, test, type Page } from "@playwright/test";
import { zurichDay } from "./support/durchgang-time";
import { addDays, dayLabel, weekStart } from "@/features/home-plan/rules";
import { expectOverview, shiftCell, weekCell } from "./support/heim-views";

// HEIM-VIEWS e2e (founder order 2026-12-02, #1994 7356737606; brief docs/agents/briefs/HEIM-VIEWS.md): the views of the
// design canvas replace the long /heim page. A1 overview («Zu erledigen» and seven day fields per station) → «Station
// öffnen» → A2 station week → a box opens the shift → «Einteilen» in the opened shift → the overview counts one gap
// less; A3 day with «Dienst öffnen»; P1 personal month calendar → «Drucken» → P2 A4 print. Synthetic seed accounts only
// (supabase/seed.sql): kundebs.test is the lead of «Testheim Rhein (synthetisch)». At 390 × 844 and at 1440 px.
const PASSWORD = "navora-local-only";
const HOME = "kundebs.test@navora.test";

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

// UXR-380 (#2124): the opened shift is in the viewport and its heading has the focus (not only «visible» somewhere below).
async function panelInView(page: Page) {
  await expect(page.getByTestId("heim-shift-panel")).toBeInViewport();
  await expect(page.getByTestId("heim-shift-panel-title")).toBeFocused();
}

// UXR-380 criterion 5: from 1440 px the panel stands beside the week table, not below it.
async function panelBesideTable(page: Page) {
  const table = await page.getByTestId("heim-week-table").boundingBox();
  const panel = await page.getByTestId("heim-shift-panel").boundingBox();
  expect(table && panel).toBeTruthy();
  expect(panel!.x).toBeGreaterThan(table!.x + table!.width - 8);
  expect(panel!.y).toBeLessThan(table!.y + table!.height);
}

async function ensureExample(page: Page) {
  await page.goto("/heim");
  await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
  if (await page.getByTestId("heim-empty").isVisible()) {
    await page.getByTestId("heim-load-example").click();
    await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
  }
}

for (const width of [390, 1440]) {
  test(`HEIM-VIEWS at ${width} px: overview → station week → opened shift → assign; day; personal plan → A4 print`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    // Own weeks far ahead (no example rows, no other spec there).
    const monday = weekStart(addDays(zurichDay(), width === 390 ? 448 : 455));
    const wed = addDays(monday, 2);

    await signIn(page, HOME);
    await ensureExample(page);
    // The lead starts on the overview; the areas of the canvas are the navigation.
    await expectOverview(page);
    const areas = page.getByRole("navigation", { name: "Ansicht" }).getByTestId("heim-area-link");
    await expect(areas).toHaveText(["Übersicht", "Stationen", "Mitarbeitende", "Einstellungen"]);
    await expect(page.getByRole("navigation", { name: "Ansicht" }).getByRole("link", { name: "Übersicht" })).toHaveAttribute("aria-current", "page");

    // HEIM-VIEWS-F2 criterion 3 (UXR-383, AUT-308): «Zu erledigen» reads today + 13 days, whatever week is shown; its
    // count is the number of its items. On today's overview every item lies in that window.
    const today = zurichDay();
    const last = addDays(today, 13);
    const todos = page.getByTestId("heim-todo");
    await page.goto(`/heim?ansicht=uebersicht`);
    await expect(page.getByTestId("heim-todo-list").getByRole("heading")).toContainText("Zu erledigen · nächste 14 Tage");
    for (const d of await todos.evaluateAll((els) => els.map((e) => e.getAttribute("data-date") ?? ""))) {
      expect(d >= today && d <= last, `to-do on ${d} outside ${today}…${last}`).toBe(true);
    }
    await expect(page.getByTestId("heim-todo-count")).toHaveText(`(${await todos.count()})`);

    // A1 of a week far ahead: its day fields follow the shown week, the to-do list does not (that week is past the 14
    // days, so its gaps are not listed); each station has seven days.
    await page.goto(`/heim?ansicht=uebersicht&datum=${wed}`);
    await expect(todos.filter({ hasText: `${dayLabel(wed)} · Rhein 2 · Früh` })).toHaveCount(0);
    await expect(page.getByTestId("heim-todo-count")).toHaveText(`(${await todos.count()})`);
    const card = page.getByTestId("heim-station-card").filter({ hasText: "Rhein 2" });
    await expect(card.getByTestId("heim-day-field")).toHaveCount(7);
    const field = card.locator(`[data-testid="heim-day-field"][data-date="${wed}"]`);
    const before = Number(await field.getAttribute("data-mark"));
    expect(before).toBeGreaterThan(0);
    await noSidewaysScroll(page);

    // «Station öffnen» → the station's week of the shown date; a box opens the shift.
    await card.getByTestId("heim-station-open").click();
    await expect(page.getByTestId("heim-station-view")).toHaveAttribute("data-station", "Rhein 2");
    await expect(page.getByTestId("heim-station-view")).toHaveAttribute("data-period", "woche");
    await weekCell(page, wed, "Rhein 2", "F").click();
    const opened = shiftCell(page, wed, "Rhein 2", "F");
    await expect(opened).toHaveAttribute("data-status", "gap");
    // Actions only in the opened shift: the week's boxes carry no form.
    await expect(page.getByTestId("heim-week-table").locator("form")).toHaveCount(0);
    await expect(weekCell(page, wed, "Rhein 2", "F")).toHaveAttribute("aria-current", "true");
    await panelInView(page);
    if (width === 1440) await panelBesideTable(page);
    // UXR-380 criterion 4: «Dienst schliessen» clears the opened shift and returns to its box, in view.
    await page.getByTestId("heim-shift-close").click();
    await expect(page.getByTestId("heim-shift-panel")).toHaveCount(0);
    expect(new URL(page.url()).searchParams.get("dienst")).toBeNull();
    await expect(weekCell(page, wed, "Rhein 2", "F")).toBeInViewport();
    // UXR-380 criterion 2: a box of the week opens the shift in view.
    await weekCell(page, wed, "Rhein 2", "F").click();
    await expect(opened).toBeVisible();
    await panelInView(page);
    await opened.getByTestId("heim-assign-select").selectOption({ label: "Anna Muster (HF)" });
    await opened.getByTestId("heim-assign").click();
    await expect(page.getByTestId("heim-message")).toHaveText("Eingeteilt.");
    // UXR-380 criterion 3: the result line of a write in the opened shift is inside it and in view.
    await expect(page.getByTestId("heim-shift-panel").getByTestId("heim-message")).toBeInViewport();
    // The write returns to the same opened shift; the week's box shows the name.
    await expect(shiftCell(page, wed, "Rhein 2", "F").getByTestId("heim-assigned").filter({ hasText: "Anna Muster" })).toHaveCount(1);
    await expect(weekCell(page, wed, "Rhein 2", "F")).toContainText("Anna Muster");
    await noSidewaysScroll(page);

    // A3: the day of the same station; each shift a card with «Dienst öffnen».
    await page.getByRole("navigation", { name: "Zeitraum" }).getByRole("link", { name: "Tag" }).click();
    await expect(page.getByTestId("heim-station-view")).toHaveAttribute("data-period", "tag");
    await expect(page.getByTestId("heim-day-list")).toHaveAttribute("data-date", wed);
    const early = page.locator('[data-testid="heim-day-shift"][data-shift="F"]');
    await expect(early).toContainText("Anna Muster");
    await early.getByTestId("heim-day-shift-open").click();
    await expect(shiftCell(page, wed, "Rhein 2", "F")).toBeVisible();
    // UXR-380 criterion 1: «Dienst öffnen» of the day brings the opened shift into view with the focus on its heading.
    await panelInView(page);
    await noSidewaysScroll(page);

    // Back on the overview the day counts one gap less only if the shift is now staffed; here 1 of 3 is still a gap,
    // so the mark stays the same number (the to-do list of today + 13 days does not reach this week).
    await page.goto(`/heim?ansicht=uebersicht&datum=${wed}`);
    await expect(page.getByTestId("heim-station-card").filter({ hasText: "Rhein 2" })
      .locator(`[data-testid="heim-day-field"][data-date="${wed}"]`)).toHaveAttribute("data-mark", String(before));
    await page.getByTestId("heim-station-card").filter({ hasText: "Rhein 2" }).getByTestId("heim-station-open").click();
    await expect(weekCell(page, wed, "Rhein 2", "F")).toContainText("1 von 3");

    // P1 → P2: Anna's month as a calendar, then the A4 print with the same shift and no app menu.
    await page.goto(`/heim?ansicht=personal&datum=${wed}`);
    await page.getByTestId("heim-staff-link").filter({ hasText: "Anna Muster" }).click();
    const day = page.locator(`[data-testid="heim-person-day"][data-date="${wed}"]`);
    await expect(day).toContainText("Früh 07:00–15:30 · Rhein 2");
    await expect(page.getByTestId("heim-person-edit")).not.toHaveAttribute("open", "");
    await noSidewaysScroll(page);
    await page.getByTestId("heim-person-print").click();
    await expect(page.getByTestId("heim-print-person")).toContainText("Anna Muster");
    await expect(page.getByTestId("heim-print-title")).toContainText("Dienstplan ");
    const row = page.locator(`[data-testid="heim-print-row"][data-date="${wed}"]`);
    await expect(row).toContainText("Früh");
    await expect(row).toContainText("07:00–15:30");
    await expect(row).toContainText("Rhein 2");
    await page.emulateMedia({ media: "print" });
    await expect(page.getByTestId("main-menu")).toBeHidden();
    await expect(page.getByTestId("heim-print-start")).toBeHidden();
    await page.emulateMedia({ media: "screen" });

    // Clean up: the opened shift again, Anna removed.
    await page.goto(`/heim?ansicht=woche&datum=${wed}`);
    await page.getByRole("navigation", { name: "Station" }).getByRole("link", { name: "Rhein 2", exact: true }).click();
    await weekCell(page, wed, "Rhein 2", "F").click();
    await shiftCell(page, wed, "Rhein 2", "F").getByRole("button", { name: "Anna Muster entfernen" }).click();
    await expect(page.getByTestId("heim-message")).toHaveText("Aus dem Dienst entfernt.");
  });
}

test("HEIM-VIEWS: a forged station in the URL falls back to a station of the plan, never reads more", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, HOME);
  await ensureExample(page);
  await page.goto("/heim?ansicht=woche&station=00000000-0000-4000-a000-000000000000");
  await expect(page.getByTestId("heim-station-view")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Station" }).getByRole("link").first()).toHaveAttribute("aria-current", "page");
  // A forged shift key opens nothing.
  await page.goto("/heim?ansicht=woche&dienst=2026-01-01~not-a-uuid");
  await expect(page.getByTestId("heim-shift-panel")).toHaveCount(0);
  await expect(page.getByTestId("heim-shift-hint")).toBeVisible();
});
