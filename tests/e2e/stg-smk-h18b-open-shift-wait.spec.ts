import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { zurichDay } from "./support/durchgang-time";
import { addDays, weekStart } from "@/features/home-plan/rules";
import { expectOverview, openShift, openStationWeek, shiftCell } from "./support/heim-views";

// STG-SMK-H18b (`po` 2026-12-10 00:39, follow-up of STG-SMK-H18; `eng` second-session finding on #2404): staging smoke
// 48411925894 failed path 18 in `openShift`, not in `chooseStation`: after the week-cell click `institution_plan` hit a
// statement timeout (57014), /heim showed the fail-closed line «Der Plan konnte nicht geladen werden.» and the helper
// waited for an opened shift that could not come, then failed with a generic locator message. `openShift` has two
// server renders of its own: the week-cell click and `page.reload()` when the shift is already open. Both now follow the
// STG-SMK-H18 rule: at most 30 s for the opened shift or that line, the product's «Erneut laden» once per helper call,
// then a named `STG-SMK-H18:` failure. Test infrastructure only.
// The failure is forced as in stg-smk-h18-station-wait.spec.ts: EXECUTE on `public.institution_plan` revoked from
// `authenticated` (42501, the same app path as 57014). Local Supabase only (port 54322); the grant is restored in
// `finally` and in afterAll (one worker, serial run). Synthetic seed account kundebs.test (lead of «Testheim Rhein
// (synthetisch)», supabase/seed.sql). Read only: no test writes plan data.
const PASSWORD = "navora-local-only";
const HOME = "kundebs.test@navora.test";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;
const FN = "public.institution_plan(uuid, date, date)";
const STATION = "Rhein 2";
const SHIFT = "F";

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("STG-SMK-H18b fixture: only the local Supabase database (port 54322)");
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

/** Server reads of /heim from the client router (cell link, «Erneut laden»): RSC requests that are not prefetches. */
function isRouterRead(headers: Record<string, string>, url: string): boolean {
  return headers["rsc"] === "1" && !headers["next-router-prefetch"] && new URL(url).pathname === "/heim";
}
function countRouterReads(page: Page): () => number {
  let n = 0;
  page.on("request", (r) => {
    if (isRouterRead(r.headers(), r.url())) n += 1;
  });
  return () => n;
}

// A week ten weeks ahead: read only, no example rows needed, no collision with plan-writing specs.
const day = () => addDays(weekStart(addDays(zurichDay(), 70)), 2);

async function expectNamedFailure(error: unknown, took: number) {
  expect(error, "openShift fails while the plan cannot be read").toBeInstanceOf(Error);
  const message = (error as Error).message;
  expect(message).toContain("STG-SMK-H18");
  expect(message).toContain("Erneut laden");
  expect(message).toContain(STATION);
  expect(took, "named failure within about one wait after the reload, not the test timeout").toBeLessThan(75_000);
}

test.describe("STG-SMK-H18b: openShift never waits without a rule on a plan that cannot be read", () => {
  test.afterAll(() => {
    restorePlan();
  });

  test("week-cell click while the plan read keeps failing: one «Erneut laden», then a named failure", async ({ page }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await signInHome(page);
    await openStationWeek(page, day(), STATION);
    const reads = countRouterReads(page);
    breakPlan();
    try {
      const started = Date.now();
      const error = await openShift(page, day(), STATION, SHIFT).then(() => null, (e: unknown) => e);
      await expectNamedFailure(error, Date.now() - started);
      // The cell link's read and exactly one press of the product's action: no loop, no silent retry.
      expect(reads()).toBe(2);
      // Fail closed stays: no opened shift, nothing older shown.
      await expect(page.getByTestId("heim-plan-unavailable")).toBeVisible();
      await expect(page.getByTestId("heim-shift-panel")).toHaveCount(0);
    } finally {
      restorePlan();
    }
  });

  test("week-cell click while the plan read fails once: the one «Erneut laden» brings the opened shift", async ({ page }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await signInHome(page);
    await openStationWeek(page, day(), STATION);
    // The cell link's read fails; the read started by «Erneut laden» (the second router read) finds the grant restored.
    let routerReads = 0;
    await page.route((url) => url.pathname === "/heim", async (route) => {
      if (isRouterRead(route.request().headers(), route.request().url())) {
        routerReads += 1;
        if (routerReads === 2) restorePlan();
      }
      await route.continue();
    });
    breakPlan();
    try {
      const opened = await openShift(page, day(), STATION, SHIFT);
      await expect(opened).toBeVisible();
      await expect(shiftCell(page, day(), STATION, SHIFT)).toBeVisible();
      await expect(page.getByTestId("heim-plan-unavailable")).toHaveCount(0);
      expect(routerReads, "the cell link's read and exactly one «Erneut laden»").toBe(2);
    } finally {
      await page.unrouteAll({ behavior: "ignoreErrors" });
      restorePlan();
    }
  });

  test("shift already open, reload while the plan read keeps failing: one «Erneut laden», then a named failure", async ({ page }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await signInHome(page);
    await openShift(page, day(), STATION, SHIFT);
    breakPlan();
    try {
      const reads = countRouterReads(page);
      const started = Date.now();
      const error = await openShift(page, day(), STATION, SHIFT).then(() => null, (e: unknown) => e);
      await expectNamedFailure(error, Date.now() - started);
      // page.reload() is a document load, not a router read: the only router read is the one «Erneut laden».
      expect(reads()).toBe(1);
      await expect(page.getByTestId("heim-plan-unavailable")).toBeVisible();
      await expect(page.getByTestId("heim-shift-panel")).toHaveCount(0);
    } finally {
      restorePlan();
    }
  });
});
