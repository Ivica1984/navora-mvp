import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { expectOverview } from "./support/heim-views";

// STG-DB-57014 criterion 6 (brief docs/agents/briefs/STG-DB-57014.md; ADR-243 (3); `uxa` gate). Before this package a
// failed plan read on /heim showed only «Der Plan konnte nicht geladen werden.», with no way back except the browser's
// reload. Now the line keeps its wording and gets one action «Erneut laden» on the overview (A1), the station views and a
// person's view; the page never shows an older plan or «Zu erledigen» while the read fails (HEIM-VIEWS-F2 criterion 3).
// The failure is forced deterministically by revoking EXECUTE on `public.institution_plan` from `authenticated`
// (42501): the same app path as the 8 s statement timeout (57014) on staging, a PostgREST error, with no timing
// dependence. Fixture: local Supabase only (port 54322); the grant is restored in `finally` and again in afterAll (one
// worker, serial run, playwright.config.ts), so no later spec sees the revoked state. The restored grant is exactly the
// one of the source file supabase/schema/functions/public.institution_plan.sql. Synthetic seed account only:
// kundebs.test is the lead of «Testheim Rhein (synthetisch)» (supabase/seed.sql). No row is written by the failure part.
const PASSWORD = "navora-local-only";
const HOME = "kundebs.test@navora.test";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;
const UNAVAILABLE = "Der Plan konnte nicht geladen werden.";
const FN = "public.institution_plan(uuid, date, date)";

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("STG-DB-57014 fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}
const breakPlan = () => psql(`revoke execute on function ${FN} from authenticated`);
const restorePlan = () => psql(`grant execute on function ${FN} to authenticated`);

async function signIn(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

/** The failure state: the reason as an alert, one enabled «Erneut laden» outside the alert, and no plan of any kind. */
async function expectUnavailable(page: Page, width: number) {
  const box = page.getByTestId("heim-plan-unavailable");
  await expect(box).toBeVisible();
  await expect(box.getByRole("alert")).toHaveText(UNAVAILABLE);
  const reload = box.getByRole("button", { name: "Erneut laden" });
  await expect(reload).toBeVisible();
  await expect(reload).toBeEnabled();
  // The action is not inside the live region (it is not read out again with every announcement).
  await expect(box.getByRole("alert").getByRole("button")).toHaveCount(0);
  // Nothing older or partial stands in for the plan: no overview, no station view, no list, no «Zu erledigen».
  for (const id of ["heim-overview", "heim-station-view", "heim-todo-list", "heim-todo", "heim-week-table", "heim-staff-list"]) {
    await expect(page.getByTestId(id)).toHaveCount(0);
  }
  // The page around it stays usable: the areas are still there.
  await expect(page.getByRole("navigation", { name: "Ansicht" })).toBeVisible();
  // Focusable, with a touch target of at least 44 px, and inside the screen on the phone.
  await reload.focus();
  await expect(reload).toBeFocused();
  const b = await reload.boundingBox();
  expect(b, "«Erneut laden» has a box").not.toBeNull();
  expect(b!.height).toBeGreaterThanOrEqual(44);
  expect(b!.x).toBeGreaterThanOrEqual(0);
  expect(b!.x + b!.width).toBeLessThanOrEqual(width);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

test.describe("STG-DB-57014: a plan that cannot be read offers «Erneut laden» and never shows an older plan", () => {
  test.afterAll(() => {
    restorePlan();
  });

  for (const width of [390, 1440]) {
    test(`/heim at ${width} px: overview, station and person view show the reason and «Erneut laden»; after success the plan`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await signIn(page, HOME);
      await page.goto("/heim");
      await expect(page.getByRole("heading", { name: "Dienstplanung" })).toBeVisible();
      if (await page.getByTestId("heim-empty").isVisible()) {
        await page.getByTestId("heim-load-example").click();
        await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
      }
      // Control: with the read working there is no failure box.
      await expectOverview(page);
      await expect(page.getByTestId("heim-plan-unavailable")).toHaveCount(0);

      breakPlan();
      try {
        // Station view (week) and a person's view: same box.
        await page.goto("/heim?ansicht=woche");
        await expectUnavailable(page, width);
        await page.goto("/heim?ansicht=monat");
        await expectUnavailable(page, width);
        await page.goto("/heim?ansicht=personal");
        await expectUnavailable(page, width);

        // Overview A1.
        await page.goto("/heim");
        await expectUnavailable(page, width);
        // Still failing: one press reads once; when the read is done the button is enabled again and the box stays.
        // (Wait for the end of the read before any later step; LEARNINGS «S1-RETRY-RACE».)
        const reload = page.getByTestId("heim-plan-reload");
        await reload.click();
        await expect(reload).toBeEnabled();
        await expectUnavailable(page, width);
      } finally {
        restorePlan();
      }
      // Recovery with the keyboard, without a browser reload: the focused «Erneut laden» reads again and the plan is shown.
      const reload = page.getByTestId("heim-plan-reload");
      await reload.focus();
      await page.keyboard.press("Enter");
      await expect(page.getByTestId("heim-plan-unavailable")).toHaveCount(0);
      await expectOverview(page);
      await expect(page.getByTestId("heim-scope")).toBeVisible();
    });
  }
});
