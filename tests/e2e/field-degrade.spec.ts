import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// FIELD-DEGRADE, red reproduction (eng, 2026-12-15; do not merge). PO challenge E (2026-12-14 12:39 / 16:39): a carer's
// whole day view disappears when one side panel cannot be read. `/field` awaits all its reads in one `Promise.all`; every
// list below throws on an error, so the route falls to `error.tsx` («route-error») and her visits are gone.
// On staging the failure is a statement timeout (57014); here EXECUTE is revoked from `authenticated` (42501): the same
// path in the app (PostgREST error), no timing dependence (pattern of `perf1-field-degrade.spec.ts`).
//
// RED on the base, on purpose: the six page-level lists that feed no visit card.
// GREEN on the base, and must stay green: the visits themselves and the safety list (CGR-273: its failure form is a
// decision of the Clinical Owner, UNKNOWN). This probe asks for no change there.
// Not asserted, because not decided: the notice text per list (`uxa`, `cra`) and every list that feeds a visit card.
// Fixture: local Supabase only (port 54322); grants restored in `finally` and in afterAll. No row is written.
const NURSE = "pflege.test@navora.test"; // org A, nurse, Testteam Nord (supabase/seed.sql)
const PASSWORD = "navora-local-only";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

const PAGE_LEVEL_LISTS = [
  "field_countersign_queue",
  "field_returned_reports",
  "cover_offers",
  "team_absences",
  "team_open_visits",
  "team_open_reports",
] as const;
const STAY_FAIL_HARD = ["field_visits", "field_safety_alerts"] as const;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("FIELD-DEGRADE probe fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

/** `public.<name>` with its argument types; exactly one overload, or the fixture fails. */
function signature(name: string): string {
  const found = psql(`select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = '${name}'`);
  if (found === "" || found.includes("\n")) throw new Error(`expected exactly one public.${name}, got «${found}»`);
  return found;
}
const breakList = (name: string) => psql(`revoke execute on function ${signature(name)} from authenticated`);
const restoreList = (name: string) => psql(`grant execute on function ${signature(name)} to authenticated`);

async function signIn(page: Page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(NURSE);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL(/\/field$/);
  await expect(page.getByRole("navigation", { name: "Tag wechseln" })).toBeVisible();
}

test.describe("FIELD-DEGRADE: /field when one list cannot be read (390 px)", () => {
  test.afterAll(() => {
    for (const name of [...PAGE_LEVEL_LISTS, "field_since_last", ...STAY_FAIL_HARD]) restoreList(name);
  });

  for (const name of PAGE_LEVEL_LISTS) {
    test(`${name} fails: her day view stays`, async ({ page }) => {
      await signIn(page);
      breakList(name);
      try {
        await page.reload();
        // Either the day view or the route error is there before anything is judged.
        await expect(page.getByRole("navigation", { name: "Tag wechseln" }).or(page.getByTestId("route-error"))).toBeVisible();
        await expect(page.getByTestId("route-error")).toHaveCount(0);
        await expect(page.getByRole("navigation", { name: "Tag wechseln" })).toBeVisible();
      } finally {
        restoreList(name);
      }
    });
  }

  // FIELD-DEGRADE-1 (brief approved 2026-12-17): the fault of staging windows 66, 70 and 73. The new words are not decided
  // (gate `uxa`, `cra`); asserted is only that her visits stay and that nothing says «nothing new».
  test("field_since_last fails: her visits stay, and nothing reads like «nothing new»", async ({ page }) => {
    await signIn(page);
    const cards = page.locator("article");
    const before = await cards.count();
    expect(before).toBeGreaterThan(0);
    breakList("field_since_last");
    try {
      await page.reload();
      await expect(page.getByRole("navigation", { name: "Tag wechseln" }).or(page.getByTestId("route-error"))).toBeVisible();
      await expect(page.getByTestId("route-error")).toHaveCount(0);
      await expect(cards).toHaveCount(before);
      await expect(page.getByText(/Nichts Neues|Noch nichts erfasst\./)).toHaveCount(0);
    } finally {
      restoreList("field_since_last");
    }
  });

  for (const name of STAY_FAIL_HARD) {
    test(`${name} fails: the page still refuses to show a day (unchanged)`, async ({ page }) => {
      await signIn(page);
      breakList(name);
      try {
        await page.reload();
        await expect(page.getByTestId("route-error")).toBeVisible();
        await expect(page.getByRole("navigation", { name: "Tag wechseln" })).toHaveCount(0);
      } finally {
        restoreList(name);
      }
    });
  }
});
