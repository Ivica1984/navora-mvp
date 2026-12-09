import { expect, type Locator, type Page } from "@playwright/test";

// HEIM-VIEWS (founder order 2026-12-02, ADR-245): on /heim a shift's actions live in the opened shift («Geöffneter
// Dienst»), not in every box of the week. Tests open the shift the way a person does (station, then the box of the
// week) and then act inside it exactly as before; no assertion changes because of the new place.

/** The opened shift (its actions and checks), once `openShift` has opened it. */
export function shiftCell(page: Page, date: string, station: string, shift: string): Locator {
  return page.locator(
    `[data-testid="heim-shift-panel"][data-date="${date}"] [data-testid="heim-cell"][data-station="${station}"][data-shift="${shift}"]`,
  );
}

/** The box of one shift in the station week (status and names, a link that opens the shift). */
export function weekCell(page: Page, date: string, station: string, shift: string): Locator {
  return page.locator(`[data-testid="heim-week-cell"][data-date="${date}"][data-station="${station}"][data-shift="${shift}"]`);
}

/**
 * HEIM-VIEWS-F2 (UXR-381): the station view's station choice (one labelled select and «Zeigen» instead of a link per
 * station). Afterwards the view shows that station and the choice names it (the former `aria-current` check).
 */
export async function chooseStation(page: Page, station: string): Promise<void> {
  const view = page.getByTestId("heim-station-view");
  const select = page.getByTestId("heim-station-select");
  const reload = { used: false };
  await settleStationView(page, view, station, reload);
  if ((await view.getAttribute("data-station")) !== station) {
    await select.selectOption({ label: station });
    await page.getByTestId("heim-station-show").click();
    await settleStationView(page, view.and(page.locator(`[data-station=${JSON.stringify(station)}]`)), station, reload);
  }
  await expect(view).toHaveAttribute("data-station", station);
  await expect(select.locator("option:checked")).toHaveText(station);
}

/**
 * STG-SMK-H18 (`po` 2026-12-09 12:39, inside STG-SMK-HANG; `eng` proposal on #2352). When `institution_plan` cannot be
 * read (staging: statement timeout 57014), /heim shows the fail-closed line «Der Plan konnte nicht geladen werden.» with
 * «Erneut laden» (STG-DB-57014 criterion 6) and no station view. Before, `chooseStation` read `data-station` of a view
 * that never came, without a time limit, so smoke path 18 hung for its whole 15-min test timeout. Now the helper waits
 * at most `STATION_SETTLE_MS` for the station view (`target`) or that line; on the line it presses the product's own
 * «Erneut laden» once per helper call (no loop, no silent retry) and waits once more; otherwise it fails with a named
 * message. A test that reaches the station view sees exactly the assertions it saw before.
 */
const STATION_SETTLE_MS = 30_000;

async function settleStationView(page: Page, target: Locator, station: string, reload: { used: boolean }): Promise<void> {
  const unavailable = page.getByTestId("heim-plan-unavailable");
  const where = () => `station «${station}», ${new URL(page.url()).pathname}${new URL(page.url()).search}`;
  try {
    await expect(target.or(unavailable).first()).toBeVisible({ timeout: STATION_SETTLE_MS });
  } catch (cause) {
    throw new Error(
      `STG-SMK-H18: /heim showed neither the station view nor the plan-unavailable line within ${STATION_SETTLE_MS / 1000} s (${where()})`,
      { cause },
    );
  }
  if (await target.first().isVisible()) return;
  if (reload.used) {
    throw new Error(`STG-SMK-H18: /heim shows «Der Plan konnte nicht geladen werden.» again after the one «Erneut laden» of this step (${where()}); institution_plan read failed (STG-DB-57014)`);
  }
  reload.used = true;
  await page.getByTestId("heim-plan-reload").click();
  try {
    await expect(target.first()).toBeVisible({ timeout: STATION_SETTLE_MS });
  } catch (cause) {
    throw new Error(
      `STG-SMK-H18: no station view ${STATION_SETTLE_MS / 1000} s after one «Erneut laden» on «Der Plan konnte nicht geladen werden.» (${where()}); institution_plan read failed (STG-DB-57014)`,
      { cause },
    );
  }
}

/** The stations the station choice offers (HEIM-ACL: a station role gets only hers). */
export async function stationChoices(page: Page): Promise<string[]> {
  return (await page.getByTestId("heim-station-select").locator("option").allTextContents()).map((x) => x.trim());
}

/** Show the week of `date` for `station` (the station switch of the station view). */
export async function openStationWeek(page: Page, date: string, station: string): Promise<void> {
  const shown = page.locator(`[data-testid="heim-week-cell"][data-date="${date}"][data-station="${station}"]`);
  if ((await shown.count()) === 0) {
    await page.goto(`/heim?ansicht=woche&datum=${date}`);
    await chooseStation(page, station);
  }
  await expect(shown.first()).toBeVisible();
}

/** Open one shift of the station week and return it (the panel stays open after a write: the form returns to it). */
export async function openShift(page: Page, date: string, station: string, shift: string): Promise<Locator> {
  const opened = shiftCell(page, date, station, shift);
  // Already open: read it again from the server (a test may have changed the database meanwhile).
  if (await opened.count()) {
    await page.reload();
    await expect(opened).toBeVisible();
    return opened;
  }
  await openStationWeek(page, date, station);
  await weekCell(page, date, station, shift).click();
  await expect(opened).toBeVisible();
  return opened;
}

/** /heim opens on the overview for a home-wide role; the example home has its station cards there. */
export async function expectOverview(page: Page): Promise<void> {
  await expect(page.getByTestId("heim-overview")).toBeVisible();
  await expect(page.getByTestId("heim-station-card").first()).toBeVisible();
}

/** Show the day, week or month of `date` for `station` (the station view's own switches). */
export async function openStationPeriod(page: Page, date: string, station: string, period: "tag" | "woche" | "monat"): Promise<void> {
  await page.goto(`/heim?ansicht=${period}&datum=${date}`);
  await chooseStation(page, station);
  await expect(page.getByTestId("heim-station-view")).toHaveAttribute("data-period", period);
}

/** P1: open «Bearbeiten» of the shown person (the forms are folded by design; after a save the page shows them open). */
export async function openPersonEdit(page: Page): Promise<void> {
  const edit = page.getByTestId("heim-person-edit");
  await expect(edit).toBeVisible();
  if ((await edit.getAttribute("open")) === null) await page.getByTestId("heim-person-edit-toggle").click();
  await expect(edit).toHaveAttribute("open", "");
}

/** P1: choose a person in the list and open her forms. */
export async function selectPerson(page: Page, name: string): Promise<void> {
  await page.getByTestId("heim-staff-link").filter({ hasText: name }).first().click();
  await expect(page.getByTestId("heim-person")).toContainText(name);
  await openPersonEdit(page);
}
