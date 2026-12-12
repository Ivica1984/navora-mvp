import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { zurichDay } from "./support/durchgang-time";
import { addDays, dayLabel, messageText, monthLabel, periodTitle, weekStart } from "@/features/home-plan/rules";
import { draftPeriodRange } from "@/features/home-plan/draft-screen";

// HD-3b-F-MONAT (founder decision 2026-12-01 ca. 01:30, #1994 7296174841): the Heimleitung proposes a whole MONTH from the
// month view; the proposal is stored (a reload shows the same rows), grouped by day (days with a gap open, the others
// closed, each day with its counts), one row changed by hand, «übernehmen» returns to the month plan. A newer week
// proposal inside an older month proposal replaces it (migration 0199), and its view links to the newer week.
// Months about 12 and 14 months ahead of the synthetic example home (no other e2e plans there). Fixed rules plus
// mathematical optimization; no AI. Synthetic local-only data.
const PASSWORD = "navora-local-only";
const HOME = "kundebs.test@navora.test";
const INST = "00000000-0000-4000-a000-0000000004c1";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("HD-3b-F-MONAT fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}
async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(HOME);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
  await page.goto("/heim");
  await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
  if (await page.getByTestId("heim-empty").isVisible()) {
    await page.getByTestId("heim-load-example").click();
    await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
  }
}
async function noSideScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}
async function proposeMonth(page: Page, day: string): Promise<string> {
  await page.goto(`/heim?ansicht=monat&datum=${day}`);
  await page.getByTestId("heim-draft-start").click();
  await expect(page).toHaveURL(/ansicht=vorschlag.*bereich=monat.*vorschlag=[0-9a-f-]{36}|bereich=monat.*ansicht=vorschlag.*vorschlag=[0-9a-f-]{36}/);
  return /vorschlag=([0-9a-f-]{36})/.exec(page.url())![1];
}
type Shown = { date: string; station: string; shift: string; person: string };
async function readRows(page: Page): Promise<Shown[]> {
  const out: Shown[] = [];
  for (const day of await page.getByTestId("heim-draft").getByTestId("heim-draft-day").all()) {
    const date = (await day.getAttribute("data-date")) as string;
    for (const r of await day.getByTestId("heim-draft-row").all()) {
      out.push({ date, station: (await r.getAttribute("data-station")) as string, shift: (await r.getAttribute("data-shift")) as string,
                 person: (await r.getAttribute("data-person")) as string });
    }
  }
  return out;
}

const usedMonths: Array<{ from: string; to: string }> = [];
test.describe.configure({ mode: "serial" });
test.afterAll(() => {
  for (const m of usedMonths) {
    psql(`delete from public.institution_assignments a using public.institution_staff s
          where s.id = a.staff_id and s.institution_id = '${INST}' and a.work_date between '${m.from}' and '${m.to}'`);
  }
});

test("HD-3b-F-MONAT: a stored month proposal, grouped by day, one row changed by hand, «übernehmen» (390 px)", async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const month = draftPeriodRange("monat", addDays(zurichDay(), 380));
  usedMonths.push(month);
  await signIn(page);
  const id = await proposeMonth(page, month.from);
  const draft = page.getByTestId("heim-draft");
  await expect(draft).toHaveAttribute("data-proposal", id);
  await expect(draft.getByRole("heading", { level: 2 })).toHaveText(`Planvorschlag · ${monthLabel(month.from)}`);
  // Stored for the whole month before it is shown.
  expect(psql(`select period_from || '|' || period_to from public.institution_draft_proposals where id = '${id}' and institution_id = '${INST}'`))
    .toBe(`${month.from}|${month.to}`);
  await expect(draft.getByTestId("heim-draft-apply-top")).toBeInViewport();

  // Grouping by day: a day with a gap is open, a day without one is closed; every day names its counts.
  const days = draft.getByTestId("heim-draft-day");
  expect(await days.count()).toBeGreaterThan(7);
  for (const day of await days.all()) {
    const hasGap = (await day.getByTestId("heim-draft-gap").count()) > 0;
    expect(await day.evaluate((d) => (d as HTMLDetailsElement).open)).toBe(hasGap);
    const date = (await day.getAttribute("data-date")) as string;
    await expect(day.getByTestId("heim-draft-day-summary")).toHaveText(new RegExp(`^${dayLabel(date).replaceAll(".", "\\.")} · (\\d+ Dienste?|\\d+ Lücken?)`));
  }
  await noSideScroll(page);

  // «Gleicher Vorschlag»: a reload shows the same rows (read back, not computed again).
  const first = await readRows(page);
  expect(first.length).toBeGreaterThan(0);
  await page.reload();
  expect(await readRows(page)).toEqual(first);

  // One row by hand: open its day if closed, remove the row (always allowed: «— Dienst entfernen —»).
  const row = draft.getByTestId("heim-draft-row").first();
  const day = draft.locator(`[data-testid="heim-draft-day"][data-date="${first[0].date}"]`);
  if (!(await day.evaluate((d) => (d as HTMLDetailsElement).open))) await day.getByTestId("heim-draft-day-summary").click();
  await row.getByTestId("heim-draft-row-select").selectOption("");
  await draft.getByTestId("heim-draft-apply-top").click();
  await expect(page).toHaveURL(/ansicht=monat/);
  await expect(page).not.toHaveURL(/vorschlag=/);
  await expect(page.getByTestId("heim-message")).toHaveText(/^Vorschlag (teilweise )?übernommen: \d+ Dienste? eingeteilt/);
  await expect(page.getByTestId("heim-hand-changes")).toHaveText("1 Zeile von Hand geändert.");
  const diff = JSON.parse(psql(`select diff::text from public.institution_draft_proposals where id = '${id}'`)) as Record<string, number>;
  expect(diff.removed).toBe(1);
  expect(diff.kept + diff.removed).toBe(first.length);
  await noSideScroll(page);
});

test("HD-3b-F-MONAT: a newer week proposal inside the month replaces the month proposal; its view links to the week (390 px)", async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const month = draftPeriodRange("monat", addDays(zurichDay(), 440));
  usedMonths.push(month);
  await signIn(page);
  const monthId = await proposeMonth(page, month.from);
  const monday = weekStart(addDays(month.from, 10));
  await page.goto(`/heim?ansicht=woche&datum=${monday}`);
  await page.getByTestId("heim-draft-start").click();
  await expect(page).toHaveURL(/bereich=woche.*vorschlag=[0-9a-f-]{36}|vorschlag=[0-9a-f-]{36}.*bereich=woche/);
  const weekId = /vorschlag=([0-9a-f-]{36})/.exec(page.url())![1];

  await page.goto(`/heim?ansicht=vorschlag&bereich=monat&datum=${month.from}&vorschlag=${monthId}`);
  // HD-TXT-F4 (UXR-368): the replaced month view names the week of the newer proposal, in the text and in the link.
  await expect(page.getByTestId("heim-draft-superseded")).toHaveText(/^Es gibt einen neueren Vorschlag für diesen Zeitraum oder einen Teil davon\. Der neuere Vorschlag gilt für KW \d+(\/\d{4})?\. Dieser hier kann nicht mehr übernommen werden\.$/);
  await expect(page.getByTestId("heim-draft-newest")).toHaveText(/^Neuesten Vorschlag öffnen \(KW \d+(\/\d{4})?\)$/);
  await expect(page.getByTestId("heim-draft-apply")).toHaveCount(0);
  await page.getByTestId("heim-draft-newest").click();
  await expect(page).toHaveURL(new RegExp(`vorschlag=${weekId}`));
  await expect(page).toHaveURL(/bereich=woche/);
  await expect(page.getByTestId("heim-draft")).toHaveAttribute("data-proposal", weekId);
  expect(psql(`select count(*) from public.institution_draft_runs where id in ('${monthId}', '${weekId}')`)).toBe("0");
  await noSideScroll(page);
});

// HD-TXT-F4 (UXR-367): «übernehmen» of a month proposal after a newer WEEK proposal inside it lands on that week; the
// hand changes cannot be made again there, so the message names the week and says they were not saved.
test("HD-TXT-F4: a refused month take-over names the newer week and says the hand changes were not saved (390 px)", async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const month = draftPeriodRange("monat", addDays(zurichDay(), 450));
  usedMonths.push(month);
  await signIn(page);
  await proposeMonth(page, month.from);
  const draft = page.getByTestId("heim-draft");
  const monday = weekStart(addDays(month.from, 10));
  const other = await page.context().newPage();
  await other.setViewportSize({ width: 390, height: 844 });
  await other.goto(`/heim?ansicht=woche&datum=${monday}`);
  await other.getByTestId("heim-draft-start").click();
  await expect(other).toHaveURL(/vorschlag=[0-9a-f-]{36}/);
  const weekId = /vorschlag=([0-9a-f-]{36})/.exec(other.url())![1];
  await other.close();

  await draft.getByTestId("heim-draft-apply-top").click();
  await expect(page).toHaveURL(new RegExp(`vorschlag=${weekId}`));
  const message = page.getByTestId("heim-message");
  await expect(message).toHaveAttribute("role", "alert");
  await expect(message).toHaveText(messageText("proposal_superseded_other", { applied: 0, refused: 0, periodTitle: periodTitle("woche", monday, zurichDay()) })!.text);
  await expect(message).toContainText("Ihre Änderungen wurden nicht gespeichert.");
  await expect(message).not.toContainText("hier noch einmal");
  expect(psql(`select count(*) from public.institution_assignments a join public.institution_staff s on s.id = a.staff_id
               where s.institution_id = '${INST}' and a.work_date between '${month.from}' and '${month.to}'`)).toBe("0");
  await noSideScroll(page);
});
