import { execFileSync } from "node:child_process";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { zurichDay } from "./support/durchgang-time";
import { addDays, weekStart } from "@/features/home-plan/rules";

// HD-3d-0 (founder decision 2026-11-30, #1994 7278483686; ADR-240): the home lead records an absence, opens «Ersatz
// suchen» on the absent person's shift, sees at most three checked options with their facts, picks the first one, and
// the week shows the replacement instead of the absent person; a second open of the same link says there is nothing to
// replace; a team nurse cannot reach the view. Weeks 49 and 53 ahead (no other e2e plans there). Fixed rules, no AI.
// Synthetic local-only data.
const PASSWORD = "navora-local-only";
const HOME = "kundebs.test@navora.test";
const NURSE = "pflegebs.test@navora.test";
const INST = "00000000-0000-4000-a000-0000000004c1";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("HD-3d-0 fixture: only the local Supabase database (port 54322)");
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
async function noSideScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}
function cell(page: Page, date: string, station: string, shift: string): Locator {
  return page.locator(`[data-testid="heim-day"][data-date="${date}"] [data-testid="heim-cell"][data-station="${station}"][data-shift="${shift}"]`);
}

const usedMondays = new Set<string>();
const madeStaff = new Set<string>();
test.describe.configure({ mode: "serial" });
test.afterAll(() => {
  for (const monday of usedMondays) {
    const sunday = addDays(monday, 6);
    psql(`delete from public.institution_assignments a using public.institution_staff s
          where s.id = a.staff_id and s.institution_id = '${INST}' and a.work_date between '${monday}' and '${sunday}'`);
    psql(`delete from public.institution_absences where institution_id = '${INST}'
          and starts_on between '${monday}' and '${sunday}'`);
  }
  for (const id of madeStaff) psql(`delete from public.institution_staff where id = '${id}' and institution_id = '${INST}'`);
});

for (const [width, days] of [[390, 343], [1440, 371]] as const) {
  test(`HD-3d-0: absence → «Ersatz suchen» → first option → the week shows the replacement (${width} px)`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height: 900 });
    const monday = weekStart(addDays(zurichDay(), days));
    usedMondays.add(monday);
    const wed = addDays(monday, 2);
    await signIn(page, HOME);
    await page.goto("/heim");
    await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
    if (await page.getByTestId("heim-empty").isVisible()) {
      await page.getByTestId("heim-load-example").click();
      await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
    }

    // Anna (HF) in Rhein 2 Früh, then absent that day.
    await page.goto(`/heim?ansicht=woche&datum=${wed}`);
    const c = cell(page, wed, "Rhein 2", "F");
    await c.getByTestId("heim-assign-select").selectOption({ label: "Anna Muster (HF)" });
    await c.getByTestId("heim-assign").click();
    await expect(page.getByTestId("heim-message")).toHaveText("Eingeteilt.");
    await page.goto(`/heim?ansicht=personal&datum=${wed}`);
    await page.getByTestId("heim-staff-link").filter({ hasText: "Anna Muster" }).click();
    const absence = page.getByTestId("heim-absence-form");
    await absence.getByLabel("Abwesend von").fill(wed);
    await absence.getByLabel("bis").fill(wed);
    await absence.getByRole("button", { name: "Abwesenheit erfassen" }).click();
    await expect(page.getByTestId("heim-message")).toHaveText("Abwesenheit erfasst. Betroffene Dienste zeigen jetzt die Lücke.");

    // The week: the absent shift offers «Ersatz suchen»; a present shift does not.
    await page.goto(`/heim?ansicht=woche&datum=${wed}`);
    const anna = cell(page, wed, "Rhein 2", "F").getByTestId("heim-assigned").filter({ hasText: "Anna Muster" });
    await expect(anna).toContainText("abwesend");
    await expect(page.getByTestId("heim-find-replacement")).toHaveCount(1);
    await anna.getByTestId("heim-find-replacement").click();
    await expect(page).toHaveURL(/ansicht=ersatz.*zuweisung=[0-9a-f-]{36}/);
    const replaceUrl = page.url();

    const view = page.getByTestId("heim-replacement");
    await expect(view.getByTestId("heim-replacement-head")).toContainText("Ersatz für Anna Muster · Früh");
    await expect(view.getByTestId("heim-replacement-head")).toContainText("Rhein 2");
    await expect(view).toContainText("Feste Regeln, keine KI.");
    const options = view.getByTestId("heim-replacement-option");
    const n = await options.count();
    expect(n).toBeGreaterThanOrEqual(1);
    expect(n + (await view.getByTestId("heim-replacement-external").count())).toBeLessThanOrEqual(3);
    // The cell is short of HF after the absence: the first option brings it (an HF of the home is free that day).
    await expect(view.getByTestId("heim-replacement-grade")).toHaveText("Es fehlt HF in diesem Dienst.");
    await expect(options.first().getByTestId("heim-replacement-reason")).toContainText("HF · bringt die fehlende Fachstufe");
    await expect(options.first().getByTestId("heim-replacement-reason")).toContainText("Std. in dieser Woche geplant");
    await noSideScroll(page);

    const name = ((await options.first().locator("p").first().textContent()) ?? "").replace(/^Option 1: /, "").trim();
    expect(name).not.toBe("");
    await options.first().getByTestId("heim-replacement-apply").click();
    await expect(page.getByTestId("heim-message")).toHaveText("Ersatz eingeteilt. Der Dienst der abwesenden Person ist freigegeben.");
    await expect(page).toHaveURL(/ansicht=woche/);
    const after = cell(page, wed, "Rhein 2", "F");
    await expect(after.getByTestId("heim-assigned").filter({ hasText: "Anna Muster" })).toHaveCount(0);
    await expect(after.getByTestId("heim-assigned").filter({ hasText: name })).toHaveCount(1);
    await expect(page.getByTestId("heim-find-replacement")).toHaveCount(0);
    await noSideScroll(page);

    // The database: one replacement event, Anna's shift released.
    expect(psql(`select count(*) from public.institution_audit_events where institution_id = '${INST}'
                 and command = 'institution_apply_replacement' and (changed ->> 'work_date')::date = '${wed}'`)).toBe("1");

    // The same link again: nothing to replace (no second row).
    await page.goto(replaceUrl);
    await expect(page.getByTestId("heim-replacement-none")).toBeVisible();
    await expect(page.getByTestId("heim-replacement-apply")).toHaveCount(0);
  });
}

// Brief acceptance: «Keine Option im Haus» is shown and option (c) stays reachable; an option with a planning warning
// (here Pensum) stands alone with its warning and is saved only through «Trotzdem einteilen». Every other person of the
// home is made absent that day by fixture; a synthetic person with a 10 % Pensum is added and removed again.
for (const [width, days] of [[390, 357], [1440, 385]] as const) {
  test(`HD-3d-0: «Keine Option im Haus», the external order stays; a Pensum warning only with «Trotzdem einteilen» (${width} px)`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height: 900 });
    const monday = weekStart(addDays(zurichDay(), days));
    usedMondays.add(monday);
    const wed = addDays(monday, 2);
    await signIn(page, HOME);
    await page.goto("/heim");
    if (await page.getByTestId("heim-empty").isVisible()) {
      await page.getByTestId("heim-load-example").click();
      await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
    }
    const anna = psql(`select id from public.institution_staff where institution_id = '${INST}' and display_name = 'Anna Muster'`);
    const w = psql(`insert into public.institution_staff (institution_id, display_name, grade, pensum_pct, shift_model)
                    values ('${INST}', 'W3d0 Teilzeit ${width}', 'fage_efz', 10, 'any') returning id`);
    madeStaff.add(w);
    await page.goto(`/heim?ansicht=woche&datum=${wed}`);
    const c = cell(page, wed, "Rhein 2", "F");
    await c.getByTestId("heim-assign-select").selectOption({ label: "Anna Muster (HF)" });
    await c.getByTestId("heim-assign").click();
    await expect(page.getByTestId("heim-message")).toHaveText("Eingeteilt.");
    // Anna and everybody else of the home absent that day (W too, first).
    psql(`insert into public.institution_absences (institution_id, staff_id, starts_on, ends_on, kind)
          select '${INST}', s.id, '${wed}', '${wed}', 'absent' from public.institution_staff s
          where s.institution_id = '${INST}' and not exists (select 1 from public.institution_absences a where a.staff_id = s.id
            and a.starts_on <= '${wed}' and a.ends_on >= '${wed}')`);
    await page.goto(`/heim?ansicht=woche&datum=${wed}`);
    await cell(page, wed, "Rhein 2", "F").getByTestId("heim-assigned").filter({ hasText: "Anna Muster" }).getByTestId("heim-find-replacement").click();
    const view = page.getByTestId("heim-replacement");
    await expect(view.getByTestId("heim-replacement-nobody")).toHaveText("Keine Option im Haus: niemand kann diesen Dienst nach den Regeln des Heims übernehmen.");
    await expect(view.getByTestId("heim-replacement-option")).toHaveCount(0);
    await expect(view.getByTestId("heim-replacement-external").getByTestId("heim-replacement-order")).toBeVisible();
    await expect(view.getByTestId("heim-replacement-blocked")).toContainText("abwesend");
    await noSideScroll(page);

    // W is back: she is offered, with her Pensum warning, and only «Trotzdem einteilen» saves her.
    psql(`delete from public.institution_absences where staff_id = '${w}'`);
    expect(anna).not.toBe("");
    await page.reload();
    const opt = view.getByTestId("heim-replacement-option");
    await expect(opt).toHaveCount(1);
    await expect(opt).toHaveAttribute("data-warning", "yes");
    await expect(opt.getByTestId("heim-replacement-warning")).toHaveText("Warnung: Pensum der Woche überschritten.");
    await expect(opt.getByTestId("heim-replacement-apply")).toHaveText(`Trotzdem einteilen: W3d0 Teilzeit ${width}`);
    await noSideScroll(page);
    await opt.getByTestId("heim-replacement-apply").click();
    await expect(page.getByTestId("heim-message")).toHaveText("Ersatz eingeteilt. Der Dienst der abwesenden Person ist freigegeben.");
    await expect(cell(page, wed, "Rhein 2", "F").getByTestId("heim-assigned").filter({ hasText: `W3d0 Teilzeit ${width}` })).toHaveCount(1);
    expect(psql(`select changed -> 'confirmed_rules' from public.institution_audit_events where institution_id = '${INST}'
                 and command = 'institution_apply_replacement' and changed ->> 'staff_id' = '${w}'`)).toBe('["pensum_full"]');
  });
}

test("HD-3d-0: a team nurse never reaches the replacement view", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await signIn(page, NURSE);
  await page.goto(`/heim?ansicht=ersatz&datum=${zurichDay()}&zuweisung=00000000-0000-4000-a000-000000000000`);
  await expect(page.getByTestId("heim-no-institution")).toBeVisible();
  await expect(page.getByTestId("heim-replacement")).toHaveCount(0);
});
