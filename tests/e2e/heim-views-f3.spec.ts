import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { zurichDay } from "./support/durchgang-time";
import { PLANNING_RULES, addDays, weekStart } from "@/features/home-plan/rules";
import { weekCell } from "./support/heim-views";

// HEIM-VIEWS-F3 e2e (brief docs/agents/briefs/HEIM-VIEWS-F3.md, criteria 1–3 and 5). Fixture (local test database only):
// a synthetic station with a 24-character name and ONE staffing rule (Früh, one person) is added to «Testheim Rhein
// (synthetisch)» for this spec and deleted afterwards (stations, rule, person and row cascade). A synthetic person
// without Pensum and Monatssoll is stored on that Früh directly, so the database reports a breach nobody confirmed
// (`hours_unknown`), and the day is fully staffed. Weeks 504 and 511 days ahead (no other spec there), far outside the
// 14 days of «Zu erledigen». Workers: 1 (playwright.config.ts), so no other spec sees the extra station meanwhile.
const PASSWORD = "navora-local-only";
const HOME = "kundebs.test@navora.test";
const INST = "00000000-0000-4000-a000-0000000004c1";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;
/** UXR-389: a synthetic station name of 24 characters. */
const LONG = "Wohnbereich Sonnenhalden";
const DAYS = { 390: 504, 1440: 511 } as const;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("HEIM-VIEWS-F3 fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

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

test.describe.configure({ mode: "serial" });

let station = "";
let staff = "";
test.beforeAll(() => {
  expect(LONG).toHaveLength(24);
  psql(`delete from public.institution_stations where institution_id = '${INST}' and name = '${LONG}'`);
  station = psql(`insert into public.institution_stations (institution_id, name, sort) values ('${INST}', '${LONG}', 99) returning id`).split("\n")[0];
  psql(`insert into public.institution_staffing_rules (institution_id, station_id, shift_type_id, required_total)
        select '${INST}', '${station}', t.id, 1 from public.institution_shift_types t
        where t.institution_id = '${INST}' and t.code = 'F'`);
  staff = psql(`insert into public.institution_staff (institution_id, display_name, grade)
                values ('${INST}', 'Regelzeichen F3 (synthetisch)', 'fage_efz') returning id`).split("\n")[0];
});
test.afterAll(() => {
  if (staff) psql(`delete from public.institution_staff where id = '${staff}'`);
  if (station) psql(`delete from public.institution_stations where id = '${station}'`);
});

for (const width of [390, 1440] as const) {
  test(`HEIM-VIEWS-F3 at ${width} px: an open breach outside 14 days opens the A1 day field; a confirmed one keeps ⚠ and its words`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    const monday = weekStart(addDays(zurichDay(), DAYS[width]));
    const wed = addDays(monday, 2);
    const thu = addDays(monday, 3);
    psql(`insert into public.institution_assignments (institution_id, station_id, shift_type_id, work_date, staff_id)
          select '${INST}', '${station}', t.id, d::date, '${staff}' from public.institution_shift_types t,
          unnest(array['${wed}', '${thu}']) d where t.institution_id = '${INST}' and t.code = 'F'`);
    await signIn(page, HOME);

    // Criterion 2 (CGR-323): the A1 day field of the staffed day with an open breach shows ⚠ with words, not ✓; the
    // list keeps its window (the day is outside it).
    await page.goto(`/heim?ansicht=uebersicht&datum=${wed}`);
    const card = page.locator(`[data-testid="heim-station-card"][data-station="${LONG}"]`);
    await expect(card).toBeVisible();
    const field = card.locator(`[data-testid="heim-day-field"][data-date="${wed}"]`);
    await expect(field).toHaveAttribute("data-mark", "⚠");
    await expect(field).toContainText("Regel verletzt, nicht bestätigt");
    await expect(field).not.toContainText("✓");
    await expect(page.locator(`[data-testid="heim-todo"][data-date="${wed}"]`)).toHaveCount(0);
    // Negative: a day of the same station without any assignment is a gap (the number), not ✓ and not ⚠.
    await expect(card.locator(`[data-testid="heim-day-field"][data-date="${monday}"]`)).toHaveAttribute("data-mark", "1");
    // The legend stands once under all station cards (not inside a card).
    await expect(page.getByRole("region", { name: "Stationen diese Woche" })
      .getByText("⚠ = besetzt, eine Regel verletzt und nicht bestätigt")).toBeVisible();
    await noSidewaysScroll(page);

    // Criterion 1 (CGR-322): confirm Wednesday's row by hand (every rule code): the day field is ✓ again (in Ordnung
    // for the staffing; the breach stays readable in the week), the week box shows an outlined ⚠ with «Regelverletzung».
    psql(`update public.institution_assignments set override_rules = array[${PLANNING_RULES.map((r) => `'${r}'`).join(", ")}]
          where staff_id = '${staff}' and work_date = '${wed}'`);
    await page.reload();
    await expect(field).toHaveAttribute("data-mark", "✓");
    await expect(card.locator(`[data-testid="heim-day-field"][data-date="${thu}"]`)).toHaveAttribute("data-mark", "⚠");
    await page.goto(`/heim?ansicht=woche&datum=${wed}&station=${station}`);
    await expect(page.getByTestId("heim-station-view")).toHaveAttribute("data-station", LONG);
    const confirmed = weekCell(page, wed, LONG, "F").getByTestId("heim-rule-sign");
    await expect(confirmed).toHaveAttribute("data-mark", "confirmed");
    await expect(confirmed).toHaveText(/^⚠\s*Regelverletzung von Hand bestätigt$/);
    await expect(confirmed).not.toContainText("✓");
    const open = weekCell(page, thu, LONG, "F").getByTestId("heim-rule-sign");
    await expect(open).toHaveAttribute("data-mark", "open");
    await expect(open).toHaveText(/^⚠\s*Regel verletzt, nicht bestätigt$/);
    // The opened shift names the confirmed rule (the breach stays in words).
    await weekCell(page, wed, LONG, "F").click();
    await expect(page.getByTestId("heim-shift-panel").getByTestId("heim-assigned-warning"))
      .toHaveText(/^Regel: .*Stunden nicht prüfbar.*\(von Hand bestätigt\)$/);

    // Criterion 3 (UXR-389): below 640 px the label «Station» is hidden visually and stays the select's name.
    const select = page.getByTestId("heim-station-select");
    await expect(select).toHaveAccessibleName("Station");
    const label = page.locator('label[for="heim-station-select"]');
    if (width === 390) {
      expect(await label.evaluate((el) => el.getBoundingClientRect().width)).toBeLessThanOrEqual(1);
    } else {
      await expect(label).toBeVisible();
    }
    await expect(select.locator("option:checked")).toHaveText(LONG);
    // Criterion 3 restated (PO amendment 16:39): `scrollWidth <= clientWidth` cannot fail on a native <select>, so the
    // test compares the select's inner width with the measured width of the chosen name in the select's own font,
    // plus 24 px for the arrow. At 390 px this was red before layout (A): inner 96 px against about 189 px.
    const fit = await select.evaluate((el) => {
      const s = el as HTMLSelectElement;
      const cs = getComputedStyle(s);
      const ctx = document.createElement("canvas").getContext("2d")!;
      ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const text = ctx.measureText(s.options[s.selectedIndex].text).width;
      const inner = s.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      return { inner, text };
    });
    // At 390 px (the criterion): name + 24 px for the arrow. From 640 px the select keeps its native auto width (layout
    // unchanged by contract), which the browser sizes to the widest name plus its own arrow inside the content box
    // (CI on f84e9174: 209 px inner for a 189 px name); there the name itself must fit whole.
    expect(fit.inner, `inner width ${fit.inner} px, name ${fit.text} px`).toBeGreaterThanOrEqual(fit.text + (width === 390 ? 24 : 0));
    // At most three rows of controls above the content (distinct top of every visible operable control), and nothing
    // operable dropped: back, station choice, «Zeigen», Tag/Woche/Monat, «Heute», ◀ and ▶ are all there and visible.
    const controls = page.getByTestId("heim-station-controls").locator("a:visible, button:visible, select:visible");
    const tops = await controls.evaluateAll((els) => [...new Set(els.map((e) => Math.round(e.getBoundingClientRect().top)))]);
    expect(tops.length, `control rows at ${width} px: ${tops.join(", ")}`).toBeLessThanOrEqual(3);
    const visibleNames = await controls.evaluateAll((els) => els.map((e) => (e.getAttribute("aria-label") ?? e.textContent ?? "").trim()));
    for (const name of ["‹ Übersicht", "Zeigen", "Tag", "Woche", "Monat", "Heute", "Zurück", "Weiter"]) {
      expect(visibleNames, `control «${name}» visible at ${width} px`).toContain(name);
    }
    expect(await controls.count()).toBe(9);
    await noSidewaysScroll(page);
    psql(`delete from public.institution_assignments where staff_id = '${staff}'`);
  });
}
