import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { chooseStation, expectOverview } from "./support/heim-views";

// STG-SMK-H18 (`po` 2026-12-09 12:39, inside STG-SMK-HANG; `eng` proposal on #2352, run 48274436805): on staging,
// smoke path 18 hung for its whole 15-min test timeout in `chooseStation`, because /heim showed the fail-closed line
// «Der Plan konnte nicht geladen werden.» (statement timeout 57014 on `institution_plan`) and the helper read
// `data-station` of a station view that never came, without a time limit. Test infrastructure only: the helper now waits
// at most 30 s, presses the product's «Erneut laden» once, and otherwise fails with a named message.
// The failure is forced as in stg-db-57014-plan-reload.spec.ts: EXECUTE on `public.institution_plan` revoked from
// `authenticated` (42501, the same app path as 57014). Local Supabase only (port 54322); the grant is restored in
// `finally` and in afterAll (one worker, serial run). Synthetic seed account kundebs.test (lead of «Testheim Rhein
// (synthetisch)», supabase/seed.sql). Nothing is written while the read fails.
const PASSWORD = "navora-local-only";
const HOME = "kundebs.test@navora.test";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;
const FN = "public.institution_plan(uuid, date, date)";

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("STG-SMK-H18 fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}
const breakPlan = () => psql(`revoke execute on function ${FN} from authenticated`);
const restorePlan = () => psql(`grant execute on function ${FN} to authenticated`);

async function signInHome(page: Page) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(HOME);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
  await page.goto("/heim");
  if (await page.getByTestId("heim-empty").isVisible()) {
    await page.getByTestId("heim-load-example").click();
    await expect(page.getByTestId("heim-message")).toHaveText("Beispieldaten geladen (synthetisch).");
  }
  await expectOverview(page);
}

/** Server re-reads of /heim started by «Erneut laden» (router.refresh: an RSC request that is not a prefetch). */
function countRefreshes(page: Page): () => number {
  let n = 0;
  page.on("request", (r) => {
    const h = r.headers();
    if (h["rsc"] === "1" && !h["next-router-prefetch"] && new URL(r.url()).pathname === "/heim") n += 1;
  });
  return () => n;
}

test.describe("STG-SMK-H18: the station helper never waits without a limit on a plan that cannot be read", () => {
  test.afterAll(() => {
    restorePlan();
  });

  test("plan read keeps failing: one «Erneut laden», then a named failure well inside the test timeout", async ({ page }) => {
    // Before the fix the helper waited for the whole test timeout (the red of this test).
    test.setTimeout(150_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await signInHome(page);
    breakPlan();
    try {
      await page.goto("/heim?ansicht=woche");
      await expect(page.getByTestId("heim-plan-unavailable")).toBeVisible();
      const refreshes = countRefreshes(page);
      const started = Date.now();
      const error = await chooseStation(page, "Rhein 2").then(() => null, (e: unknown) => e);
      const took = Date.now() - started;
      expect(error, "chooseStation fails while the plan cannot be read").toBeInstanceOf(Error);
      expect((error as Error).message).toContain("STG-SMK-H18");
      expect((error as Error).message).toContain("Erneut laden");
      expect((error as Error).message).toContain("Rhein 2");
      expect(took, "named failure within about one wait after the reload, not the test timeout").toBeLessThan(75_000);
      // Exactly one press of the product's action: no loop, no silent retry.
      expect(refreshes()).toBe(1);
      // Fail closed stays: no station view, nothing older shown.
      await expect(page.getByTestId("heim-plan-unavailable")).toBeVisible();
      await expect(page.getByTestId("heim-station-view")).toHaveCount(0);
    } finally {
      restorePlan();
    }
  });

  test("plan read fails once and then works: the one «Erneut laden» brings the station view and the station is chosen", async ({ page }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await signInHome(page);
    breakPlan();
    try {
      await page.goto("/heim?ansicht=woche");
      await expect(page.getByTestId("heim-plan-unavailable")).toBeVisible();
    } finally {
      // The read works again; the page still shows the failure line rendered before.
      restorePlan();
    }
    const refreshes = countRefreshes(page);
    await chooseStation(page, "Rhein 2");
    await expect(page.getByTestId("heim-station-view")).toHaveAttribute("data-station", "Rhein 2");
    await expect(page.getByTestId("heim-plan-unavailable")).toHaveCount(0);
    expect(refreshes()).toBe(1);
  });
});
